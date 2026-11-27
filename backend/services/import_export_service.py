from __future__ import annotations

import csv
import io
import json
from typing import Any
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from models.entities import Connection, Network, NetworkPerson, Person
from schemas.graph import ImportPreviewRow, ImportResponse
from services.graph_service import build_network_graph


def export_network_json(db: Session, user_id: UUID, network: Network) -> str:
    graph = build_network_graph(db, user_id, network)
    payload = {
        "format": "friendgraph-v1",
        "network": {
            "id": str(graph.network.id),
            "name": graph.network.name,
            "description": graph.network.description,
            "settings": graph.network.settings,
        },
        "nodes": [
            {
                "person_id": str(n.person_id),
                "node_position_x": n.node_position_x,
                "node_position_y": n.node_position_y,
                "node_style": n.node_style,
                "person": n.person.model_dump(mode="json"),
            }
            for n in graph.nodes
        ],
        "connections": [e.model_dump(mode="json") for e in graph.edges],
    }
    return json.dumps(payload, indent=2)


def export_network_csv(db: Session, user_id: UUID, network: Network) -> str:
    graph = build_network_graph(db, user_id, network)
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "name",
            "nickname",
            "email",
            "phone",
            "location",
            "company",
            "job_title",
            "education",
            "relationship_category",
            "birthday",
            "tags",
            "groups",
            "notes",
        ]
    )
    for node in graph.nodes:
        p = node.person
        writer.writerow(
            [
                p.name,
                p.nickname or "",
                p.email or "",
                p.phone or "",
                p.location or "",
                p.company or "",
                p.job_title or "",
                p.education or "",
                p.relationship_category or "",
                p.birthday.isoformat() if p.birthday else "",
                ", ".join(p.tags or []),
                ", ".join(g.name for g in p.groups),
                p.notes or "",
            ]
        )
    return output.getvalue()


def _existing_person_lookup(db: Session, user_id: UUID) -> tuple[dict[str, Person], dict[str, Person]]:
    people = list(
        db.scalars(
            select(Person).where(Person.user_id == user_id, Person.is_deleted.is_(False))
        ).all()
    )
    by_email: dict[str, Person] = {}
    by_name: dict[str, Person] = {}
    for p in people:
        if p.email:
            by_email[p.email.strip().lower()] = p
        by_name[p.name.strip().lower()] = p
    return by_email, by_name


def _detect_duplicate(
    row: dict[str, Any],
    by_email: dict[str, Person],
    by_name: dict[str, Person],
) -> tuple[Person | None, str | None]:
    email = (row.get("email") or "").strip().lower()
    name = (row.get("name") or "").strip().lower()
    if email and email in by_email:
        return by_email[email], f"Matching email: {row.get('email')}"
    if name and name in by_name:
        return by_name[name], f"Matching full name: {row.get('name')}"
    return None, None


def import_into_network(
    db: Session,
    user_id: UUID,
    network: Network,
    fmt: str,
    content: str,
    dry_run: bool = False,
    skip_duplicates: bool = True,
) -> ImportResponse:
    by_email, by_name = _existing_person_lookup(db, user_id)
    warnings: list[str] = []
    parsed_nodes: list[dict[str, Any]] = []
    parsed_edges: list[dict[str, Any]] = []

    if fmt == "csv":
        reader = csv.DictReader(io.StringIO(content.strip()))
        if not reader.fieldnames or "name" not in [f.strip().lower() for f in reader.fieldnames]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="CSV must include a 'name' header column.",
            )
        col_map = {f.strip().lower(): f for f in reader.fieldnames}
        for idx, raw_row in enumerate(reader):
            def val(key: str) -> str | None:
                orig = col_map.get(key)
                if not orig:
                    return None
                v = (raw_row.get(orig) or "").strip()
                return v or None

            name = val("name")
            if not name:
                warnings.append(f"Row {idx + 2} skipped: missing name.")
                continue
            tags_raw = val("tags")
            tags = [t.strip() for t in tags_raw.split(",") if t.strip()] if tags_raw else []
            parsed_nodes.append(
                {
                    "person": {
                        "name": name,
                        "nickname": val("nickname"),
                        "email": val("email"),
                        "phone": val("phone"),
                        "location": val("location"),
                        "company": val("company"),
                        "job_title": val("job_title"),
                        "education": val("education"),
                        "relationship_category": val("relationship_category"),
                        "notes": val("notes"),
                        "tags": tags,
                    },
                    "node_position_x": 120.0 + (idx % 5) * 280.0,
                    "node_position_y": 100.0 + (idx // 5) * 180.0,
                    "node_style": {},
                }
            )
    else:
        try:
            data = json.loads(content)
        except json.JSONDecodeError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid JSON payload: {exc.msg}",
            )
        if not isinstance(data, dict) or "nodes" not in data:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="FriendGraph JSON must be an object containing a 'nodes' array.",
            )
        for idx, n in enumerate(data.get("nodes", [])):
            p_data = n.get("person") if isinstance(n, dict) else None
            if not isinstance(p_data, dict) or not p_data.get("name"):
                warnings.append(f"Node index {idx} skipped: missing person.name.")
                continue
            parsed_nodes.append(
                {
                    "old_person_id": str(n.get("person_id") or p_data.get("id") or ""),
                    "person": p_data,
                    "node_position_x": float(n.get("node_position_x", 120.0 + (idx % 5) * 280.0)),
                    "node_position_y": float(n.get("node_position_y", 100.0 + (idx // 5) * 180.0)),
                    "node_style": n.get("node_style") or {},
                }
            )
        parsed_edges = data.get("connections", []) if isinstance(data.get("connections"), list) else []

    preview_rows: list[ImportPreviewRow] = []
    duplicate_count = 0
    seen_names: set[str] = set()

    for item in parsed_nodes:
        p = item["person"]
        dup_person, dup_reason = _detect_duplicate(p, by_email, by_name)
        nm_lower = p["name"].strip().lower()
        if not dup_person and nm_lower in seen_names:
            dup_reason = f"Duplicate in import file: {p['name']}"
        seen_names.add(nm_lower)
        is_dup = bool(dup_person or dup_reason)
        if is_dup:
            duplicate_count += 1
        preview_rows.append(
            ImportPreviewRow(
                name=p["name"],
                nickname=p.get("nickname"),
                email=p.get("email"),
                phone=p.get("phone"),
                location=p.get("location"),
                company=p.get("company"),
                job_title=p.get("job_title"),
                relationship_category=p.get("relationship_category"),
                notes=p.get("notes"),
                is_duplicate=is_dup,
                duplicate_reason=dup_reason,
            )
        )

    if dry_run:
        return ImportResponse(
            dry_run=True,
            parsed_count=len(preview_rows),
            duplicate_count=duplicate_count,
            imported_people_count=0,
            imported_connections_count=0,
            rows=preview_rows,
            warnings=warnings,
        )

    old_to_new_id: dict[str, UUID] = {}
    imported_people = 0
    existing_in_network = set(
        db.scalars(
            select(NetworkPerson.person_id).where(NetworkPerson.network_id == network.id)
        ).all()
    )

    for item in parsed_nodes:
        p = item["person"]
        dup_person, _ = _detect_duplicate(p, by_email, by_name)
        if dup_person and skip_duplicates:
            target_person = dup_person
        else:
            target_person = Person(
                user_id=user_id,
                name=p["name"][:160],
                nickname=p.get("nickname"),
                email=p.get("email"),
                phone=p.get("phone"),
                location=p.get("location"),
                address=p.get("address"),
                company=p.get("company"),
                job_title=p.get("job_title"),
                education=p.get("education"),
                relationship_category=p.get("relationship_category"),
                personal_website=p.get("personal_website"),
                social_links=p.get("social_links") or {},
                important_dates=p.get("important_dates") or [],
                tags=p.get("tags") or [],
                custom_fields=p.get("custom_fields") or [],
                notes=p.get("notes"),
            )
            db.add(target_person)
            db.flush()
            imported_people += 1
            if target_person.email:
                by_email[target_person.email.strip().lower()] = target_person
            by_name[target_person.name.strip().lower()] = target_person

        if item.get("old_person_id"):
            old_to_new_id[item["old_person_id"]] = target_person.id

        if target_person.id not in existing_in_network:
            db.add(
                NetworkPerson(
                    network_id=network.id,
                    person_id=target_person.id,
                    node_position_x=item["node_position_x"],
                    node_position_y=item["node_position_y"],
                    node_style=item["node_style"],
                )
            )
            existing_in_network.add(target_person.id)

    imported_edges = 0
    for edge in parsed_edges:
        if not isinstance(edge, dict):
            continue
        src = old_to_new_id.get(str(edge.get("source_person_id", "")))
        tgt = old_to_new_id.get(str(edge.get("target_person_id", "")))
        if not src or not tgt or src == tgt:
            continue
        db.add(
            Connection(
                network_id=network.id,
                source_person_id=src,
                target_person_id=tgt,
                relationship_type=str(edge.get("relationship_type") or "Friend")[:100],
                description=edge.get("description"),
                notes=edge.get("notes"),
                is_directed=bool(edge.get("is_directed", False)),
                color=str(edge.get("color") or "#635BDB")[:32],
            )
        )
        imported_edges += 1

    db.commit()
    return ImportResponse(
        dry_run=False,
        parsed_count=len(preview_rows),
        duplicate_count=duplicate_count,
        imported_people_count=imported_people,
        imported_connections_count=imported_edges,
        rows=preview_rows,
        warnings=warnings,
    )
