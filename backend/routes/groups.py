from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session, selectinload

from auth.dependencies import get_current_user, verify_csrf
from database.connection import get_db
from models.entities import Group, GroupMember, Person, User
from schemas.group import GroupCreate, GroupMembersUpdate, GroupResponse, GroupUpdate

router = APIRouter(prefix="/api/groups", tags=["groups"])


def _serialize_group(group: Group) -> GroupResponse:
    active_ids = [
        gm.person_id
        for gm in group.members
        if gm.person is not None and not gm.person.is_deleted
    ]
    return GroupResponse(
        id=group.id,
        user_id=group.user_id,
        name=group.name,
        description=group.description,
        color=group.color,
        icon=group.icon,
        is_default=group.is_default,
        created_at=group.created_at,
        member_count=len(active_ids),
        member_ids=active_ids,
    )


def _get_owned_group(db: Session, user_id: UUID, group_id: UUID) -> Group:
    group = db.scalar(
        select(Group)
        .options(selectinload(Group.members).selectinload(GroupMember.person))
        .where(Group.id == group_id, Group.user_id == user_id)
    )
    if not group:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Group not found")
    return group


def _sync_members(db: Session, user_id: UUID, group_id: UUID, person_ids: list[UUID]) -> None:
    db.execute(delete(GroupMember).where(GroupMember.group_id == group_id))
    if not person_ids:
        return
    valid_pids = list(
        db.scalars(
            select(Person.id).where(
                Person.user_id == user_id,
                Person.id.in_(person_ids),
                Person.is_deleted.is_(False),
            )
        ).all()
    )
    for pid in valid_pids:
        db.add(GroupMember(group_id=group_id, person_id=pid))


@router.get("", response_model=list[GroupResponse])
def list_groups(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    groups = list(
        db.scalars(
            select(Group)
            .options(selectinload(Group.members).selectinload(GroupMember.person))
            .where(Group.user_id == current_user.id)
            .order_by(Group.is_default.desc(), Group.name.asc())
        ).all()
    )
    return [_serialize_group(g) for g in groups]


@router.post("", response_model=GroupResponse, status_code=status.HTTP_201_CREATED)
def create_group(
    payload: GroupCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: None = Depends(verify_csrf),
):
    name_clean = payload.name.strip()
    existing = db.scalar(
        select(Group).where(Group.user_id == current_user.id, Group.name == name_clean)
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A group with this name already exists.",
        )

    group = Group(
        user_id=current_user.id,
        name=name_clean,
        description=payload.description,
        color=payload.color,
        icon=payload.icon,
        is_default=False,
    )
    db.add(group)
    db.flush()

    if payload.member_ids:
        _sync_members(db, current_user.id, group.id, payload.member_ids)

    db.commit()
    return _serialize_group(_get_owned_group(db, current_user.id, group.id))


@router.put("/{group_id}", response_model=GroupResponse)
def update_group(
    group_id: UUID,
    payload: GroupUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: None = Depends(verify_csrf),
):
    group = _get_owned_group(db, current_user.id, group_id)
    if payload.name is not None:
        name_clean = payload.name.strip()
        dup = db.scalar(
            select(Group).where(
                Group.user_id == current_user.id,
                Group.name == name_clean,
                Group.id != group.id,
            )
        )
        if dup:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Another group already uses this name.",
            )
        group.name = name_clean
    if payload.description is not None:
        group.description = payload.description
    if payload.color is not None:
        group.color = payload.color
    if payload.icon is not None:
        group.icon = payload.icon
    if payload.member_ids is not None:
        _sync_members(db, current_user.id, group.id, payload.member_ids)

    db.commit()
    return _serialize_group(_get_owned_group(db, current_user.id, group.id))


@router.put("/{group_id}/members", response_model=GroupResponse)
def update_group_members(
    group_id: UUID,
    payload: GroupMembersUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: None = Depends(verify_csrf),
):
    group = _get_owned_group(db, current_user.id, group_id)
    _sync_members(db, current_user.id, group.id, payload.person_ids)
    db.commit()
    return _serialize_group(_get_owned_group(db, current_user.id, group.id))


@router.delete("/{group_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_group(
    group_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: None = Depends(verify_csrf),
):
    group = _get_owned_group(db, current_user.id, group_id)
    db.delete(group)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
