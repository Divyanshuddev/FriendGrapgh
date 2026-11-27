from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field


class ConnectionCreate(BaseModel):
    source_person_id: UUID
    target_person_id: UUID
    relationship_type: str = Field(default="Friend", min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=1000)
    notes: str | None = Field(default=None, max_length=5000)
    is_directed: bool = False
    color: str = Field(default="#635BDB", max_length=32)


class ConnectionUpdate(BaseModel):
    relationship_type: str | None = Field(default=None, min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=1000)
    notes: str | None = Field(default=None, max_length=5000)
    is_directed: bool | None = None
    color: str | None = Field(default=None, max_length=32)


class ConnectionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    network_id: UUID
    source_person_id: UUID
    target_person_id: UUID
    relationship_type: str
    description: str | None
    notes: str | None
    is_directed: bool
    color: str
    created_at: datetime
