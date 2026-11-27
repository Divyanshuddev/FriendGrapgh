from __future__ import annotations

from uuid import UUID
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from models.entities import Connection, Favorite, Group, GroupMember, NetworkPerson, Person
from schemas.person import GroupSummary, PersonResponse


def serialize_person(
    person: Person,
    favorite_ids: set[UUID],
    connection_counts: dict[UUID, int],
) -> PersonResponse:
    groups = [
        GroupSummary(
            id=gm.group.id,
            name=gm.group.name,
            color=gm.group.color,
            icon=gm.group.icon,
        )
        for gm in person.group_memberships
        if gm.group is not None
    ]
    network_ids = [nm.network_id for nm in person.network_memberships]
    return PersonResponse(
        id=person.id,
        user_id=person.user_id,
        name=person.name,
        nickname=person.nickname,
        photo_url=person.photo_url,
        phone=person.phone,
        email=person.email,
        birthday=person.birthday,
        gender=person.gender,
        location=person.location,
        address=person.address,
        company=person.company,
        job_title=person.job_title,
        education=person.education,
        relationship_category=person.relationship_category,
        personal_website=person.personal_website,
        social_links=person.social_links or {},
        important_dates=person.important_dates or [],
        tags=person.tags or [],
        custom_fields=person.custom_fields or [],
        notes=person.notes,
        is_deleted=person.is_deleted,
        deleted_at=person.deleted_at,
        created_at=person.created_at,
        updated_at=person.updated_at,
        is_favorite=person.id in favorite_ids,
        groups=groups,
        connection_count=connection_counts.get(person.id, 0),
        network_ids=network_ids,
    )


def get_user_favorite_ids(db: Session, user_id: UUID) -> set[UUID]:
    rows = db.scalars(select(Favorite.person_id).where(Favorite.user_id == user_id)).all()
    return set(rows)


def get_person_connection_counts(
    db: Session,
    person_ids: list[UUID],
    network_id: UUID | None = None,
) -> dict[UUID, int]:
    if not person_ids:
        return {}
    counts: dict[UUID, int] = {pid: 0 for pid in person_ids}

    q1 = select(Connection.source_person_id, func.count(Connection.id)).where(
        Connection.source_person_id.in_(person_ids)
    )
    q2 = select(Connection.target_person_id, func.count(Connection.id)).where(
        Connection.target_person_id.in_(person_ids)
    )
    if network_id is not None:
        q1 = q1.where(Connection.network_id == network_id)
        q2 = q2.where(Connection.network_id == network_id)

    for pid, cnt in db.execute(q1.group_by(Connection.source_person_id)):
        counts[pid] = counts.get(pid, 0) + cnt
    for pid, cnt in db.execute(q2.group_by(Connection.target_person_id)):
        counts[pid] = counts.get(pid, 0) + cnt
    return counts


def load_people_with_relations(db: Session, user_id: UUID, person_ids: list[UUID]) -> list[Person]:
    if not person_ids:
        return []
    stmt = (
        select(Person)
        .options(
            selectinload(Person.group_memberships).selectinload(GroupMember.group),
            selectinload(Person.network_memberships),
        )
        .where(Person.user_id == user_id, Person.id.in_(person_ids))
    )
    return list(db.scalars(stmt).all())
