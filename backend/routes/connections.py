from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from auth.dependencies import get_current_user, verify_csrf
from database.connection import get_db
from models.entities import Connection, Network, NetworkPerson, Person, User
from schemas.connection import ConnectionCreate, ConnectionResponse, ConnectionUpdate

router = APIRouter(tags=["connections"])


def _verify_network(db: Session, user_id: UUID, network_id: UUID) -> Network:
    network = db.scalar(
        select(Network).where(Network.id == network_id, Network.user_id == user_id)
    )
    if not network:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Network not found")
    return network


@router.get("/api/networks/{network_id}/connections", response_model=list[ConnectionResponse])
def list_connections(
    network_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _verify_network(db, current_user.id, network_id)
    rows = list(
        db.scalars(
            select(Connection)
            .where(Connection.network_id == network_id)
            .order_by(Connection.created_at.asc())
        ).all()
    )
    return rows


@router.post(
    "/api/networks/{network_id}/connections",
    response_model=ConnectionResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_connection(
    network_id: UUID,
    payload: ConnectionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: None = Depends(verify_csrf),
):
    _verify_network(db, current_user.id, network_id)
    if payload.source_person_id == payload.target_person_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot connect a person to themselves.",
        )

    valid_people = set(
        db.scalars(
            select(Person.id).where(
                Person.user_id == current_user.id,
                Person.id.in_([payload.source_person_id, payload.target_person_id]),
                Person.is_deleted.is_(False),
            )
        ).all()
    )
    if len(valid_people) != 2:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="One or both people do not exist.",
        )

    # Ensure both people are members of the network
    existing_members = set(
        db.scalars(
            select(NetworkPerson.person_id).where(
                NetworkPerson.network_id == network_id,
                NetworkPerson.person_id.in_([payload.source_person_id, payload.target_person_id]),
            )
        ).all()
    )
    for pid in (payload.source_person_id, payload.target_person_id):
        if pid not in existing_members:
            db.add(NetworkPerson(network_id=network_id, person_id=pid, node_position_x=150.0, node_position_y=150.0))

    conn = Connection(
        network_id=network_id,
        source_person_id=payload.source_person_id,
        target_person_id=payload.target_person_id,
        relationship_type=payload.relationship_type.strip(),
        description=payload.description,
        notes=payload.notes,
        is_directed=payload.is_directed,
        color=payload.color,
    )
    db.add(conn)
    db.commit()
    db.refresh(conn)
    return conn


@router.put("/api/connections/{connection_id}", response_model=ConnectionResponse)
def update_connection(
    connection_id: UUID,
    payload: ConnectionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: None = Depends(verify_csrf),
):
    conn = db.scalar(
        select(Connection)
        .join(Network, Network.id == Connection.network_id)
        .where(Connection.id == connection_id, Network.user_id == current_user.id)
    )
    if not conn:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Connection not found")

    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        if key == "relationship_type" and value is not None:
            value = value.strip()
        setattr(conn, key, value)

    db.commit()
    db.refresh(conn)
    return conn


@router.delete("/api/connections/{connection_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_connection(
    connection_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: None = Depends(verify_csrf),
):
    conn = db.scalar(
        select(Connection)
        .join(Network, Network.id == Connection.network_id)
        .where(Connection.id == connection_id, Network.user_id == current_user.id)
    )
    if not conn:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Connection not found")

    db.delete(conn)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
