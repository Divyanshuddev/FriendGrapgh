from typing import Any
from uuid import UUID
from pydantic import BaseModel, Field

from schemas.connection import ConnectionResponse
from schemas.network import NetworkResponse
from schemas.person import PersonResponse


class GraphNodeInput(BaseModel):
    person_id: UUID
    node_position_x: float
    node_position_y: float
    node_style: dict[str, Any] = Field(default_factory=dict)


class GraphNodeResponse(BaseModel):
    id: UUID
    person_id: UUID
    node_position_x: float
    node_position_y: float
    node_style: dict[str, Any]
    person: PersonResponse


class GraphResponse(BaseModel):
    network: NetworkResponse
    nodes: list[GraphNodeResponse]
    edges: list[ConnectionResponse]


class GraphSaveRequest(BaseModel):
    nodes: list[GraphNodeInput] = Field(default_factory=list)
    remove_person_ids: list[UUID] = Field(default_factory=list)
    settings: dict[str, Any] | None = None


class AutoLayoutRequest(BaseModel):
    algorithm: str = Field(default="hierarchical", pattern="^(hierarchical|radial|grid)$")
    center_person_id: UUID | None = None


class PathStep(BaseModel):
    person_id: UUID
    name: str
    connection_id: UUID | None = None
    relationship_type: str | None = None


class PathResponse(BaseModel):
    connected: bool
    distance: int
    person_ids: list[UUID]
    connection_ids: list[UUID]
    steps: list[PathStep]


class MutualConnectionItem(BaseModel):
    person: PersonResponse
    mutual_with_ids: list[UUID]
    mutual_count: int


class MutualConnectionsResponse(BaseModel):
    person_id: UUID
    direct_connections: list[PersonResponse]
    second_degree_suggestions: list[MutualConnectionItem]
    mutual_between_pair: list[PersonResponse] = Field(default_factory=list)


class NetworkStatisticsResponse(BaseModel):
    network_id: UUID
    total_people: int
    total_connections: int
    isolated_person_ids: list[UUID]
    most_connected_person_ids: list[UUID]
    degree_by_person: dict[str, int]
    relationship_type_counts: dict[str, int]
    group_counts: dict[str, int]


class ImportPreviewRow(BaseModel):
    name: str
    nickname: str | None = None
    email: str | None = None
    phone: str | None = None
    location: str | None = None
    company: str | None = None
    job_title: str | None = None
    relationship_category: str | None = None
    notes: str | None = None
    is_duplicate: bool = False
    duplicate_reason: str | None = None


class ImportRequest(BaseModel):
    format: str = Field(pattern="^(csv|json)$")
    content: str
    dry_run: bool = False
    skip_duplicates: bool = True


class ImportResponse(BaseModel):
    dry_run: bool
    parsed_count: int
    duplicate_count: int
    imported_people_count: int
    imported_connections_count: int
    rows: list[ImportPreviewRow]
    warnings: list[str] = Field(default_factory=list)


class SearchResultResponse(BaseModel):
    people: list[PersonResponse]
    groups: list[dict[str, Any]]
    networks: list[NetworkResponse]
