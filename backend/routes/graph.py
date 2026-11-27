from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from auth.dependencies import get_current_user, verify_csrf
from database.connection import get_db
from models.entities import Network, User
from schemas.graph import (
    AutoLayoutRequest,
    GraphResponse,
    GraphSaveRequest,
    ImportRequest,
    ImportResponse,
    MutualConnectionsResponse,
    NetworkStatisticsResponse,
    PathResponse,
)
from services.graph_service import (
    apply_auto_layout,
    build_network_graph,
    find_shortest_path,
    get_mutual_connections,
    get_network_statistics,
    save_network_graph,
)
from services.import_export_service import (
    export_network_csv,
    export_network_json,
    import_into_network,
)

router = APIRouter(prefix="/api/networks/{network_id}", tags=["graph"])


def _get_owned_network(db: Session, user_id: UUID, network_id: UUID) -> Network:
    network = db.scalar(
        select(Network).where(Network.id == network_id, Network.user_id == user_id)
    )
    if not network:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Network not found")
    return network


@router.get("/graph", response_model=GraphResponse)
def get_graph(
    network_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    network = _get_owned_network(db, current_user.id, network_id)
    return build_network_graph(db, current_user.id, network)


@router.put("/graph", response_model=GraphResponse)
def put_graph(
    network_id: UUID,
    payload: GraphSaveRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: None = Depends(verify_csrf),
):
    network = _get_owned_network(db, current_user.id, network_id)
    return save_network_graph(db, current_user.id, network, payload)


@router.post("/auto-layout", response_model=GraphResponse)
def auto_layout(
    network_id: UUID,
    payload: AutoLayoutRequest = AutoLayoutRequest(),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: None = Depends(verify_csrf),
):
    network = _get_owned_network(db, current_user.id, network_id)
    return apply_auto_layout(
        db,
        current_user.id,
        network,
        algorithm=payload.algorithm,
        center_person_id=payload.center_person_id,
    )


@router.get("/path", response_model=PathResponse)
def shortest_path(
    network_id: UUID,
    from_id: UUID = Query(...),
    to_id: UUID = Query(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    network = _get_owned_network(db, current_user.id, network_id)
    return find_shortest_path(db, current_user.id, network, from_id, to_id)


@router.get("/mutual-connections", response_model=MutualConnectionsResponse)
def mutual_connections(
    network_id: UUID,
    person_id: UUID = Query(...),
    other_person_id: UUID | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    network = _get_owned_network(db, current_user.id, network_id)
    return get_mutual_connections(db, current_user.id, network, person_id, other_person_id)


@router.get("/statistics", response_model=NetworkStatisticsResponse)
def statistics(
    network_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    network = _get_owned_network(db, current_user.id, network_id)
    return get_network_statistics(db, current_user.id, network)


@router.post("/import", response_model=ImportResponse)
def import_network(
    network_id: UUID,
    payload: ImportRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: None = Depends(verify_csrf),
):
    network = _get_owned_network(db, current_user.id, network_id)
    return import_into_network(
        db,
        current_user.id,
        network,
        fmt=payload.format,
        content=payload.content,
        dry_run=payload.dry_run,
        skip_duplicates=payload.skip_duplicates,
    )


@router.get("/export")
def export_network(
    network_id: UUID,
    format: str = Query(default="json", pattern="^(json|csv)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    network = _get_owned_network(db, current_user.id, network_id)
    slug = "".join(c if c.isalnum() or c in ("-", "_") else "-" for c in network.name.lower()).strip("-") or "network"
    if format == "csv":
        csv_text = export_network_csv(db, current_user.id, network)
        return Response(
            content=csv_text,
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="{slug}-contacts.csv"'},
        )
    json_text = export_network_json(db, current_user.id, network)
    return Response(
        content=json_text,
        media_type="application/json",
        headers={"Content-Disposition": f'attachment; filename="{slug}-graph.json"'},
    )
