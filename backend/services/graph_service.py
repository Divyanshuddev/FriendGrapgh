from __future__ import annotations

from collections import Counter, defaultdict, deque
import math
from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.orm import Session, selectinload

from models.entities import Connection, GroupMember, Network, NetworkPerson, Person
from schemas.connection import ConnectionResponse
from schemas.graph import (
    GraphNodeResponse,
    GraphResponse,
    GraphSaveRequest,
    MutualConnectionItem,
    MutualConnectionsResponse,
    NetworkStatisticsResponse,
    PathResponse,
    PathStep,
)
from schemas.network import NetworkResponse
from services.person_serializer import (
    get_person_connection_counts,
    get_user_favorite_ids,
    serialize_person,
)


def build_network_graph(db: Session, user_id: UUID, network: Network) -> GraphResponse:
    np_rows = list(
        db.scalars(
            select(NetworkPerson)
            .join(Person, Person.id == NetworkPerson.person_id)
            .options(
                selectinload(NetworkPerson.person)
                .selectinload(Person.group_memberships)
                .selectinload(GroupMember.group),
                selectinload(NetworkPerson.person).selectinload(Person.network_memberships),
            )
            .where(
                NetworkPerson.network_id == network.id,
                Person.user_id == user_id,
                Person.is_deleted.is_(False),
            )
        ).all()
    )

    person_ids = [np.person_id for np in np_rows]
    person_id_set = set(person_ids)

    edges = list(
        db.scalars(
            select(Connection).where(
                Connection.network_id == network.id,
                Connection.source_person_id.in_(person_ids) if person_ids else False,
                Connection.target_person_id.in_(person_ids) if person_ids else False,
            )
        ).all()
    ) if person_ids else []

    fav_ids = get_user_favorite_ids(db, user_id)
    conn_counts = get_person_connection_counts(db, person_ids, network_id=network.id)

    nodes = [
        GraphNodeResponse(
            id=np.id,
            person_id=np.person_id,
            node_position_x=np.node_position_x,
            node_position_y=np.node_position_y,
            node_style=np.node_style or {},
            person=serialize_person(np.person, fav_ids, conn_counts),
        )
        for np in np_rows
        if np.person_id in person_id_set
    ]

    net_resp = NetworkResponse(
        id=network.id,
        user_id=network.user_id,
        name=network.name,
        description=network.description,
        settings=network.settings or {},
        created_at=network.created_at,
        updated_at=network.updated_at,
        node_count=len(nodes),
        connection_count=len(edges),
    )

    return GraphResponse(
        network=net_resp,
        nodes=nodes,
        edges=[ConnectionResponse.model_validate(e) for e in edges],
    )


def save_network_graph(
    db: Session, user_id: UUID, network: Network, payload: GraphSaveRequest
) -> GraphResponse:
    if payload.remove_person_ids:
        db.execute(
            delete(NetworkPerson).where(
                NetworkPerson.network_id == network.id,
                NetworkPerson.person_id.in_(payload.remove_person_ids),
            )
        )
        db.execute(
            delete(Connection).where(
                Connection.network_id == network.id,
                (Connection.source_person_id.in_(payload.remove_person_ids))
                | (Connection.target_person_id.in_(payload.remove_person_ids)),
            )
        )

    if payload.nodes:
        requested_pids = [n.person_id for n in payload.nodes]
        valid_pids = set(
            db.scalars(
                select(Person.id).where(
                    Person.user_id == user_id,
                    Person.id.in_(requested_pids),
                    Person.is_deleted.is_(False),
                )
            ).all()
        )
        existing_map = {
            np.person_id: np
            for np in db.scalars(
                select(NetworkPerson).where(
                    NetworkPerson.network_id == network.id,
                    NetworkPerson.person_id.in_(valid_pids),
                )
            ).all()
        }

        for node_in in payload.nodes:
            if node_in.person_id not in valid_pids:
                continue
            existing = existing_map.get(node_in.person_id)
            if existing:
                existing.node_position_x = node_in.node_position_x
                existing.node_position_y = node_in.node_position_y
                if node_in.node_style:
                    merged = dict(existing.node_style or {})
                    merged.update(node_in.node_style)
                    existing.node_style = merged
            else:
                db.add(
                    NetworkPerson(
                        network_id=network.id,
                        person_id=node_in.person_id,
                        node_position_x=node_in.node_position_x,
                        node_position_y=node_in.node_position_y,
                        node_style=node_in.node_style or {},
                    )
                )

    if payload.settings is not None:
        merged_settings = dict(network.settings or {})
        merged_settings.update(payload.settings)
        network.settings = merged_settings

    db.commit()
    db.refresh(network)
    return build_network_graph(db, user_id, network)


def apply_auto_layout(
    db: Session,
    user_id: UUID,
    network: Network,
    algorithm: str = "hierarchical",
    center_person_id: UUID | None = None,
) -> GraphResponse:
    np_rows = list(
        db.scalars(
            select(NetworkPerson)
            .join(Person, Person.id == NetworkPerson.person_id)
            .where(
                NetworkPerson.network_id == network.id,
                Person.user_id == user_id,
                Person.is_deleted.is_(False),
            )
            .order_by(Person.name.asc())
        ).all()
    )
    if not np_rows:
        return build_network_graph(db, user_id, network)

    person_ids = [np.person_id for np in np_rows]
    edges = list(
        db.scalars(select(Connection).where(Connection.network_id == network.id)).all()
    )
    adj: dict[UUID, list[UUID]] = defaultdict(list)
    for e in edges:
        adj[e.source_person_id].append(e.target_person_id)
        adj[e.target_person_id].append(e.source_person_id)

    positions: dict[UUID, tuple[float, float]] = {}

    if algorithm == "grid":
        cols = max(1, math.ceil(math.sqrt(len(np_rows))))
        spacing_x = 320.0
        spacing_y = 200.0
        for idx, np in enumerate(np_rows):
            row = idx // cols
            col = idx % cols
            positions[np.person_id] = (col * spacing_x + 80.0, row * spacing_y + 80.0)

    elif algorithm == "radial":
        root = center_person_id if center_person_id in person_ids else max(
            person_ids, key=lambda pid: len(adj[pid])
        )
        levels: dict[UUID, int] = {root: 0}
        q = deque([root])
        while q:
            curr = q.popleft()
            for nb in adj[curr]:
                if nb not in levels and nb in person_ids:
                    levels[nb] = levels[curr] + 1
                    q.append(nb)
        max_lvl = max(levels.values(), default=0)
        for pid in person_ids:
            if pid not in levels:
                max_lvl_val = max_lvl + 1
                levels[pid] = max_lvl_val

        by_level: dict[int, list[UUID]] = defaultdict(list)
        for pid, lvl in levels.items():
            by_level[lvl].append(pid)

        cx, cy = 500.0, 400.0
        for lvl, pids in by_level.items():
            if lvl == 0:
                positions[pids[0]] = (cx, cy)
            else:
                radius = 240.0 * lvl
                n = len(pids)
                for idx, pid in enumerate(pids):
                    angle = (2 * math.pi * idx) / max(1, n)
                    positions[pid] = (
                        round(cx + radius * math.cos(angle), 1),
                        round(cy + radius * math.sin(angle), 1),
                    )

    else:  # hierarchical BFS layers
        visited: set[UUID] = set()
        layers: list[list[UUID]] = []
        ordered_roots = sorted(person_ids, key=lambda pid: -len(adj[pid]))
        if center_person_id and center_person_id in person_ids:
            ordered_roots.remove(center_person_id)
            ordered_roots.insert(0, center_person_id)

        for root in ordered_roots:
            if root in visited:
                continue
            q = deque([(root, 0)])
            visited.add(root)
            local_layers: dict[int, list[UUID]] = defaultdict(list)
            while q:
                curr, depth = q.popleft()
                local_layers[depth].append(curr)
                for nb in adj[curr]:
                    if nb not in visited and nb in person_ids:
                        visited.add(nb)
                        q.append((nb, depth + 1))
            base_idx = len(layers)
            for d in sorted(local_layers.keys()):
                while len(layers) <= base_idx + d:
                    layers.append([])
                layers[base_idx + d].extend(local_layers[d])

        x_step = 340.0
        y_step = 190.0
        for col_idx, layer in enumerate(layers):
            if not layer:
                continue
            total_height = (len(layer) - 1) * y_step
            start_y = 320.0 - total_height / 2.0
            for row_idx, pid in enumerate(layer):
                positions[pid] = (80.0 + col_idx * x_step, start_y + row_idx * y_step)

    for np in np_rows:
        if np.person_id in positions:
            np.node_position_x, np.node_position_y = positions[np.person_id]

    db.commit()
    return build_network_graph(db, user_id, network)


def find_shortest_path(
    db: Session,
    user_id: UUID,
    network: Network,
    from_id: UUID,
    to_id: UUID,
) -> PathResponse:
    if from_id == to_id:
        person = db.scalar(
            select(Person).where(Person.id == from_id, Person.user_id == user_id)
        )
        if not person:
            return PathResponse(connected=False, distance=-1, person_ids=[], connection_ids=[], steps=[])
        return PathResponse(
            connected=True,
            distance=0,
            person_ids=[from_id],
            connection_ids=[],
            steps=[PathStep(person_id=from_id, name=person.name)],
        )

    np_pids = set(
        db.scalars(
            select(NetworkPerson.person_id)
            .join(Person, Person.id == NetworkPerson.person_id)
            .where(
                NetworkPerson.network_id == network.id,
                Person.user_id == user_id,
                Person.is_deleted.is_(False),
            )
        ).all()
    )
    if from_id not in np_pids or to_id not in np_pids:
        return PathResponse(connected=False, distance=-1, person_ids=[], connection_ids=[], steps=[])

    people_map = {
        p.id: p
        for p in db.scalars(select(Person).where(Person.id.in_(np_pids))).all()
    }
    edges = list(
        db.scalars(select(Connection).where(Connection.network_id == network.id)).all()
    )

    adj: dict[UUID, list[tuple[UUID, Connection]]] = defaultdict(list)
    for e in edges:
        adj[e.source_person_id].append((e.target_person_id, e))
        # Path discovery explores mutual social reachability across both directions,
        # while preferring directed forward edges first.
        adj[e.target_person_id].append((e.source_person_id, e))

    visited: set[UUID] = {from_id}
    parent: dict[UUID, tuple[UUID, Connection]] = {}
    q = deque([from_id])
    found = False

    while q:
        curr = q.popleft()
        if curr == to_id:
            found = True
            break
        for nb, edge in adj[curr]:
            if nb not in visited and nb in np_pids:
                visited.add(nb)
                parent[nb] = (curr, edge)
                q.append(nb)

    if not found:
        return PathResponse(connected=False, distance=-1, person_ids=[], connection_ids=[], steps=[])

    rev_nodes: list[UUID] = []
    rev_edges: list[Connection | None] = []
    curr = to_id
    while curr != from_id:
        prev, edge = parent[curr]
        rev_nodes.append(curr)
        rev_edges.append(edge)
        curr = prev
    rev_nodes.append(from_id)
    rev_edges.append(None)

    person_ids = list(reversed(rev_nodes))
    ordered_edges = list(reversed(rev_edges))
    connection_ids = [e.id for e in ordered_edges if e is not None]

    steps: list[PathStep] = []
    for idx, pid in enumerate(person_ids):
        edge = ordered_edges[idx] if idx > 0 else None
        steps.append(
            PathStep(
                person_id=pid,
                name=people_map[pid].name if pid in people_map else "Unknown",
                connection_id=edge.id if edge else None,
                relationship_type=edge.relationship_type if edge else None,
            )
        )

    return PathResponse(
        connected=True,
        distance=len(person_ids) - 1,
        person_ids=person_ids,
        connection_ids=connection_ids,
        steps=steps,
    )


def get_mutual_connections(
    db: Session,
    user_id: UUID,
    network: Network,
    person_id: UUID,
    other_person_id: UUID | None = None,
) -> MutualConnectionsResponse:
    np_pids = set(
        db.scalars(
            select(NetworkPerson.person_id)
            .join(Person, Person.id == NetworkPerson.person_id)
            .where(
                NetworkPerson.network_id == network.id,
                Person.user_id == user_id,
                Person.is_deleted.is_(False),
            )
        ).all()
    )
    edges = list(
        db.scalars(select(Connection).where(Connection.network_id == network.id)).all()
    )
    adj: dict[UUID, set[UUID]] = defaultdict(set)
    for e in edges:
        if e.source_person_id in np_pids and e.target_person_id in np_pids:
            adj[e.source_person_id].add(e.target_person_id)
            adj[e.target_person_id].add(e.source_person_id)

    people_rows = list(
        db.scalars(
            select(Person)
            .options(
                selectinload(Person.group_memberships).selectinload(GroupMember.group),
                selectinload(Person.network_memberships),
            )
            .where(Person.user_id == user_id, Person.id.in_(np_pids))
        ).all()
    )
    fav_ids = get_user_favorite_ids(db, user_id)
    conn_counts = {pid: len(adj[pid]) for pid in np_pids}
    serialized = {
        p.id: serialize_person(p, fav_ids, conn_counts) for p in people_rows
    }

    direct_ids = adj.get(person_id, set())
    direct_connections = [serialized[pid] for pid in direct_ids if pid in serialized]

    # 2nd degree connections ranked by mutual friend count
    second_deg_map: dict[UUID, list[UUID]] = defaultdict(list)
    for friend_id in direct_ids:
        for fof_id in adj.get(friend_id, set()):
            if fof_id != person_id and fof_id not in direct_ids:
                second_deg_map[fof_id].append(friend_id)

    suggestions = [
        MutualConnectionItem(
            person=serialized[fof_id],
            mutual_with_ids=m_ids,
            mutual_count=len(m_ids),
        )
        for fof_id, m_ids in sorted(second_deg_map.items(), key=lambda x: -len(x[1]))
        if fof_id in serialized
    ]

    mutual_between_pair = []
    if other_person_id and other_person_id in np_pids:
        common = direct_ids & adj.get(other_person_id, set())
        mutual_between_pair = [serialized[pid] for pid in common if pid in serialized]

    return MutualConnectionsResponse(
        person_id=person_id,
        direct_connections=direct_connections,
        second_degree_suggestions=suggestions,
        mutual_between_pair=mutual_between_pair,
    )


def get_network_statistics(
    db: Session,
    user_id: UUID,
    network: Network,
) -> NetworkStatisticsResponse:
    np_rows = list(
        db.scalars(
            select(NetworkPerson)
            .join(Person, Person.id == NetworkPerson.person_id)
            .options(
                selectinload(NetworkPerson.person)
                .selectinload(Person.group_memberships)
                .selectinload(GroupMember.group)
            )
            .where(
                NetworkPerson.network_id == network.id,
                Person.user_id == user_id,
                Person.is_deleted.is_(False),
            )
        ).all()
    )
    person_ids = [np.person_id for np in np_rows]
    person_set = set(person_ids)
    edges = list(
        db.scalars(select(Connection).where(Connection.network_id == network.id)).all()
    )
    valid_edges = [
        e for e in edges if e.source_person_id in person_set and e.target_person_id in person_set
    ]

    degree: dict[UUID, int] = {pid: 0 for pid in person_ids}
    rel_counts: Counter[str] = Counter()
    for e in valid_edges:
        degree[e.source_person_id] = degree.get(e.source_person_id, 0) + 1
        degree[e.target_person_id] = degree.get(e.target_person_id, 0) + 1
        rel_counts[e.relationship_type] += 1

    isolated = [pid for pid, deg in degree.items() if deg == 0]
    max_deg = max(degree.values(), default=0)
    most_connected = [pid for pid, deg in degree.items() if deg == max_deg and deg > 0]

    group_counts: Counter[str] = Counter()
    for np in np_rows:
        for gm in np.person.group_memberships:
            if gm.group:
                group_counts[gm.group.name] += 1

    return NetworkStatisticsResponse(
        network_id=network.id,
        total_people=len(person_ids),
        total_connections=len(valid_edges),
        isolated_person_ids=isolated,
        most_connected_person_ids=most_connected,
        degree_by_person={str(k): v for k, v in degree.items()},
        relationship_type_counts=dict(rel_counts),
        group_counts=dict(group_counts),
    )
