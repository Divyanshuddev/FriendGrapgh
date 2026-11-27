from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from auth.dependencies import get_current_user, verify_csrf
from database.connection import get_db
from models.entities import Connection, Network, NetworkPerson, Person, User
from schemas.network import NetworkCreate, NetworkResponse, NetworkUpdate

router = APIRouter(prefix="/api/networks", tags=["networks"])


def _get_owned_network(db: Session, user_id: UUID, network_id: UUID) -> Network:
    network = db.scalar(
        select(Network).where(Network.id == network_id, Network.user_id == user_id)
    )
    if not network:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Network not found")
    return network


def _serialize_network(db: Session, network: Network) -> NetworkResponse:
    node_count = (
        db.scalar(
            select(func.count(NetworkPerson.id))
            .join(Person, Person.id == NetworkPerson.person_id)
            .where(NetworkPerson.network_id == network.id, Person.is_deleted.is_(False))
        )
        or 0
    )
    conn_count = (
        db.scalar(
            select(func.count(Connection.id)).where(Connection.network_id == network.id)
        )
        or 0
    )
    return NetworkResponse(
        id=network.id,
        user_id=network.user_id,
        name=network.name,
        description=network.description,
        settings=network.settings or {},
        created_at=network.created_at,
        updated_at=network.updated_at,
        node_count=node_count,
        connection_count=conn_count,
    )


@router.get("", response_model=list[NetworkResponse])
def list_networks(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    networks = list(
        db.scalars(
            select(Network)
            .where(Network.user_id == current_user.id)
            .order_by(Network.updated_at.desc())
        ).all()
    )
    return [_serialize_network(db, n) for n in networks]


@router.post("", response_model=NetworkResponse, status_code=status.HTTP_201_CREATED)
def create_network(
    payload: NetworkCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: None = Depends(verify_csrf),
):
    default_settings = {
        "viewport": {"x": 0, "y": 0, "zoom": 1},
        "snapToGrid": True,
        "gridSize": 20,
        "showMinimap": True,
        "defaultNodeShape": "rounded",
    }
    default_settings.update(payload.settings or {})
    network = Network(
        user_id=current_user.id,
        name=payload.name.strip(),
        description=payload.description,
        settings=default_settings,
    )
    db.add(network)
    db.commit()
    db.refresh(network)
    return _serialize_network(db, network)


@router.get("/{network_id}", response_model=NetworkResponse)
def get_network(
    network_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    network = _get_owned_network(db, current_user.id, network_id)
    return _serialize_network(db, network)


@router.put("/{network_id}", response_model=NetworkResponse)
def update_network(
    network_id: UUID,
    payload: NetworkUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: None = Depends(verify_csrf),
):
    network = _get_owned_network(db, current_user.id, network_id)
    if payload.name is not None:
        network.name = payload.name.strip()
    if payload.description is not None:
        network.description = payload.description
    if payload.settings is not None:
        merged = dict(network.settings or {})
        merged.update(payload.settings)
        network.settings = merged
    db.commit()
    db.refresh(network)
    return _serialize_network(db, network)


@router.delete("/{network_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_network(
    network_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: None = Depends(verify_csrf),
):
    network = _get_owned_network(db, current_user.id, network_id)
    db.delete(network)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
