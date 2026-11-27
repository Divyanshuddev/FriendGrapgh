from datetime import datetime, timezone
from uuid import UUID
from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from sqlalchemy import delete, func, or_, select
from sqlalchemy.orm import Session, selectinload

from auth.dependencies import get_current_user, verify_csrf
from database.connection import get_db
from models.entities import (
    Connection,
    Favorite,
    Group,
    GroupMember,
    Network,
    NetworkPerson,
    Person,
    User,
)
from schemas.person import PersonCreate, PersonListResponse, PersonResponse, PersonUpdate
from services.person_serializer import (
    get_person_connection_counts,
    get_user_favorite_ids,
    load_people_with_relations,
    serialize_person,
)
from services.storage_service import save_profile_photo

router = APIRouter(prefix="/api/people", tags=["people"])


def _get_owned_person(db: Session, user_id: UUID, person_id: UUID) -> Person:
    person = db.scalar(
        select(Person)
        .options(
            selectinload(Person.group_memberships).selectinload(GroupMember.group),
            selectinload(Person.network_memberships),
        )
        .where(Person.id == person_id, Person.user_id == user_id)
    )
    if not person:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Person not found")
    return person


def _sync_person_groups(db: Session, user_id: UUID, person_id: UUID, group_ids: list[UUID]) -> None:
    db.execute(delete(GroupMember).where(GroupMember.person_id == person_id))
    if not group_ids:
        return
    valid_groups = list(
        db.scalars(
            select(Group.id).where(Group.user_id == user_id, Group.id.in_(group_ids))
        ).all()
    )
    for gid in valid_groups:
        db.add(GroupMember(group_id=gid, person_id=person_id))


@router.get("", response_model=PersonListResponse)
def list_people(
    limit: int = Query(default=50, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    search: str | None = Query(default=None),
    group_id: UUID | None = Query(default=None),
    relationship_type: str | None = Query(default=None),
    favorites_only: bool = Query(default=False),
    recently_added: bool = Query(default=False),
    trashed: bool = Query(default=False),
    unconnected_in_network_id: UUID | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    filters = [Person.user_id == current_user.id, Person.is_deleted.is_(trashed)]

    if search and search.strip():
        q = f"%{search.strip()}%"
        filters.append(
            or_(
                Person.name.ilike(q),
                Person.nickname.ilike(q),
                Person.phone.ilike(q),
                Person.email.ilike(q),
                Person.company.ilike(q),
                Person.location.ilike(q),
                Person.relationship_category.ilike(q),
                Person.notes.ilike(q),
            )
        )

    if relationship_type and relationship_type.strip():
        filters.append(Person.relationship_category.ilike(relationship_type.strip()))

    if group_id is not None:
        member_pids = select(GroupMember.person_id).where(GroupMember.group_id == group_id)
        filters.append(Person.id.in_(member_pids))

    if favorites_only:
        fav_pids = select(Favorite.person_id).where(Favorite.user_id == current_user.id)
        filters.append(Person.id.in_(fav_pids))

    if unconnected_in_network_id is not None:
        in_net = select(NetworkPerson.person_id).where(
            NetworkPerson.network_id == unconnected_in_network_id
        )
        connected_src = select(Connection.source_person_id).where(
            Connection.network_id == unconnected_in_network_id
        )
        connected_tgt = select(Connection.target_person_id).where(
            Connection.network_id == unconnected_in_network_id
        )
        filters.append(Person.id.in_(in_net))
        filters.append(~Person.id.in_(connected_src))
        filters.append(~Person.id.in_(connected_tgt))

    total = db.scalar(select(func.count(Person.id)).where(*filters)) or 0

    order_col = Person.created_at.desc() if recently_added else Person.updated_at.desc()
    pid_rows = list(
        db.scalars(
            select(Person.id).where(*filters).order_by(order_col).limit(limit).offset(offset)
        ).all()
    )

    people = load_people_with_relations(db, current_user.id, pid_rows)
    by_id = {p.id: p for p in people}
    ordered_people = [by_id[pid] for pid in pid_rows if pid in by_id]

    fav_ids = get_user_favorite_ids(db, current_user.id)
    conn_counts = get_person_connection_counts(db, pid_rows)

    return PersonListResponse(
        items=[serialize_person(p, fav_ids, conn_counts) for p in ordered_people],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.post("", response_model=PersonResponse, status_code=status.HTTP_201_CREATED)
def create_person(
    payload: PersonCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: None = Depends(verify_csrf),
):
    person = Person(
        user_id=current_user.id,
        name=payload.name.strip(),
        nickname=payload.nickname,
        photo_url=payload.photo_url,
        phone=payload.phone,
        email=payload.email,
        birthday=payload.birthday,
        gender=payload.gender,
        location=payload.location,
        address=payload.address,
        company=payload.company,
        job_title=payload.job_title,
        education=payload.education,
        relationship_category=payload.relationship_category,
        personal_website=payload.personal_website,
        social_links=payload.social_links or {},
        important_dates=[d.model_dump() for d in payload.important_dates],
        tags=payload.tags or [],
        custom_fields=[f.model_dump() for f in payload.custom_fields],
        notes=payload.notes,
    )
    db.add(person)
    db.flush()

    if payload.group_ids:
        _sync_person_groups(db, current_user.id, person.id, payload.group_ids)

    if payload.is_favorite:
        db.add(Favorite(user_id=current_user.id, person_id=person.id))

    if payload.network_id is not None:
        network = db.scalar(
            select(Network).where(
                Network.id == payload.network_id, Network.user_id == current_user.id
            )
        )
        if not network:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Target network not found"
            )
        db.add(
            NetworkPerson(
                network_id=network.id,
                person_id=person.id,
                node_position_x=payload.node_position_x,
                node_position_y=payload.node_position_y,
                node_style=payload.node_style or {},
            )
        )

    db.commit()
    refreshed = _get_owned_person(db, current_user.id, person.id)
    fav_ids = get_user_favorite_ids(db, current_user.id)
    conn_counts = get_person_connection_counts(db, [person.id])
    return serialize_person(refreshed, fav_ids, conn_counts)


@router.get("/{person_id}", response_model=PersonResponse)
def get_person(
    person_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    person = _get_owned_person(db, current_user.id, person_id)
    fav_ids = get_user_favorite_ids(db, current_user.id)
    conn_counts = get_person_connection_counts(db, [person.id])
    return serialize_person(person, fav_ids, conn_counts)


@router.put("/{person_id}", response_model=PersonResponse)
def update_person(
    person_id: UUID,
    payload: PersonUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: None = Depends(verify_csrf),
):
    person = _get_owned_person(db, current_user.id, person_id)
    data = payload.model_dump(exclude_unset=True)

    group_ids = data.pop("group_ids", None)
    is_favorite = data.pop("is_favorite", None)

    for key, value in data.items():
        if key == "name" and value is not None:
            value = value.strip()
        elif key == "important_dates" and value is not None:
            value = [d.model_dump() if hasattr(d, "model_dump") else d for d in value]
        elif key == "custom_fields" and value is not None:
            value = [f.model_dump() if hasattr(f, "model_dump") else f for f in value]
        setattr(person, key, value)

    if group_ids is not None:
        _sync_person_groups(db, current_user.id, person.id, group_ids)

    if is_favorite is not None:
        existing_fav = db.scalar(
            select(Favorite).where(
                Favorite.user_id == current_user.id, Favorite.person_id == person.id
            )
        )
        if is_favorite and not existing_fav:
            db.add(Favorite(user_id=current_user.id, person_id=person.id))
        elif not is_favorite and existing_fav:
            db.delete(existing_fav)

    db.commit()
    refreshed = _get_owned_person(db, current_user.id, person.id)
    fav_ids = get_user_favorite_ids(db, current_user.id)
    conn_counts = get_person_connection_counts(db, [person.id])
    return serialize_person(refreshed, fav_ids, conn_counts)


@router.delete("/{person_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_person(
    person_id: UUID,
    permanent: bool = Query(default=False),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: None = Depends(verify_csrf),
):
    person = _get_owned_person(db, current_user.id, person_id)
    if permanent:
        db.delete(person)
    else:
        person.is_deleted = True
        person.deleted_at = datetime.now(timezone.utc)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{person_id}/restore", response_model=PersonResponse)
def restore_person(
    person_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: None = Depends(verify_csrf),
):
    person = _get_owned_person(db, current_user.id, person_id)
    person.is_deleted = False
    person.deleted_at = None
    db.commit()
    refreshed = _get_owned_person(db, current_user.id, person.id)
    fav_ids = get_user_favorite_ids(db, current_user.id)
    conn_counts = get_person_connection_counts(db, [person.id])
    return serialize_person(refreshed, fav_ids, conn_counts)


@router.post("/{person_id}/favorite", status_code=status.HTTP_204_NO_CONTENT)
def add_favorite(
    person_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: None = Depends(verify_csrf),
):
    _get_owned_person(db, current_user.id, person_id)
    existing = db.scalar(
        select(Favorite).where(
            Favorite.user_id == current_user.id, Favorite.person_id == person_id
        )
    )
    if not existing:
        db.add(Favorite(user_id=current_user.id, person_id=person_id))
        db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/{person_id}/favorite", status_code=status.HTTP_204_NO_CONTENT)
def remove_favorite(
    person_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: None = Depends(verify_csrf),
):
    _get_owned_person(db, current_user.id, person_id)
    db.execute(
        delete(Favorite).where(
            Favorite.user_id == current_user.id, Favorite.person_id == person_id
        )
    )
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{person_id}/photo", response_model=PersonResponse)
async def upload_person_photo(
    person_id: UUID,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: None = Depends(verify_csrf),
):
    person = _get_owned_person(db, current_user.id, person_id)
    photo_url = await save_profile_photo(current_user.id, file)
    person.photo_url = photo_url
    db.commit()
    refreshed = _get_owned_person(db, current_user.id, person.id)
    fav_ids = get_user_favorite_ids(db, current_user.id)
    conn_counts = get_person_connection_counts(db, [person.id])
    return serialize_person(refreshed, fav_ids, conn_counts)
