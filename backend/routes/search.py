from fastapi import APIRouter, Depends, Query
from sqlalchemy import cast, or_, select, String
from sqlalchemy.orm import Session, selectinload

from auth.dependencies import get_current_user
from database.connection import get_db
from models.entities import Group, GroupMember, Network, Person, User
from schemas.graph import SearchResultResponse
from schemas.network import NetworkResponse
from services.person_serializer import (
    get_person_connection_counts,
    get_user_favorite_ids,
    serialize_person,
)

router = APIRouter(prefix="/api/search", tags=["search"])


@router.get("", response_model=SearchResultResponse)
def global_search(
    q: str = Query(default=""),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    term = q.strip()
    if not term:
        return SearchResultResponse(people=[], groups=[], networks=[])

    like_term = f"%{term}%"
    people = list(
        db.scalars(
            select(Person)
            .options(
                selectinload(Person.group_memberships).selectinload(GroupMember.group),
                selectinload(Person.network_memberships),
            )
            .where(
                Person.user_id == current_user.id,
                Person.is_deleted.is_(False),
                or_(
                    Person.name.ilike(like_term),
                    Person.nickname.ilike(like_term),
                    Person.phone.ilike(like_term),
                    Person.email.ilike(like_term),
                    Person.company.ilike(like_term),
                    Person.location.ilike(like_term),
                    Person.relationship_category.ilike(like_term),
                    Person.notes.ilike(like_term),
                    cast(Person.tags, String).ilike(like_term),
                ),
            )
            .order_by(Person.name.asc())
            .limit(40)
        ).all()
    )

    # Also match people belonging to matching groups
    matched_groups = list(
        db.scalars(
            select(Group)
            .options(selectinload(Group.members))
            .where(Group.user_id == current_user.id, Group.name.ilike(like_term))
            .limit(20)
        ).all()
    )

    matched_networks = list(
        db.scalars(
            select(Network)
            .where(
                Network.user_id == current_user.id,
                or_(Network.name.ilike(like_term), Network.description.ilike(like_term)),
            )
            .limit(20)
        ).all()
    )

    fav_ids = get_user_favorite_ids(db, current_user.id)
    conn_counts = get_person_connection_counts(db, [p.id for p in people])

    return SearchResultResponse(
        people=[serialize_person(p, fav_ids, conn_counts) for p in people],
        groups=[
            {"id": str(g.id), "name": g.name, "color": g.color, "icon": g.icon}
            for g in matched_groups
        ],
        networks=[
            NetworkResponse(
                id=n.id,
                user_id=n.user_id,
                name=n.name,
                description=n.description,
                settings=n.settings or {},
                created_at=n.created_at,
                updated_at=n.updated_at,
            )
            for n in matched_networks
        ],
    )
