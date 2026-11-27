from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field


class GroupCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=1000)
    color: str = Field(default="#635BDB", max_length=32)
    icon: str = Field(default="Users", max_length=50)
    member_ids: list[UUID] = Field(default_factory=list)


class GroupUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=1000)
    color: str | None = Field(default=None, max_length=32)
    icon: str | None = Field(default=None, max_length=50)
    member_ids: list[UUID] | None = None


class GroupMembersUpdate(BaseModel):
    person_ids: list[UUID]


class GroupResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    name: str
    description: str | None
    color: str
    icon: str
    is_default: bool
    created_at: datetime
    member_count: int = 0
    member_ids: list[UUID] = Field(default_factory=list)
