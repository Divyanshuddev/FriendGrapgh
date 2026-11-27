from datetime import date, datetime
from typing import Any
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field


class CustomField(BaseModel):
    label: str = Field(min_length=1, max_length=100)
    value: str = Field(max_length=1000)


class ImportantDate(BaseModel):
    label: str = Field(min_length=1, max_length=100)
    date: str = Field(min_length=1, max_length=50)


class GroupSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    color: str
    icon: str


class PersonBase(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    nickname: str | None = Field(default=None, max_length=100)
    photo_url: str | None = Field(default=None, max_length=500)
    phone: str | None = Field(default=None, max_length=60)
    email: str | None = Field(default=None, max_length=255)
    birthday: date | None = None
    gender: str | None = Field(default=None, max_length=50)
    location: str | None = Field(default=None, max_length=200)
    address: str | None = Field(default=None, max_length=1000)
    company: str | None = Field(default=None, max_length=160)
    job_title: str | None = Field(default=None, max_length=160)
    education: str | None = Field(default=None, max_length=200)
    relationship_category: str | None = Field(default=None, max_length=100)
    personal_website: str | None = Field(default=None, max_length=300)
    social_links: dict[str, str] = Field(default_factory=dict)
    important_dates: list[ImportantDate] = Field(default_factory=list)
    tags: list[str] = Field(default_factory=list)
    custom_fields: list[CustomField] = Field(default_factory=list)
    notes: str | None = Field(default=None, max_length=10000)


class PersonCreate(PersonBase):
    group_ids: list[UUID] = Field(default_factory=list)
    is_favorite: bool = False
    network_id: UUID | None = None
    node_position_x: float = 120.0
    node_position_y: float = 120.0
    node_style: dict[str, Any] = Field(default_factory=dict)


class PersonUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    nickname: str | None = Field(default=None, max_length=100)
    photo_url: str | None = Field(default=None, max_length=500)
    phone: str | None = Field(default=None, max_length=60)
    email: str | None = Field(default=None, max_length=255)
    birthday: date | None = None
    gender: str | None = Field(default=None, max_length=50)
    location: str | None = Field(default=None, max_length=200)
    address: str | None = Field(default=None, max_length=1000)
    company: str | None = Field(default=None, max_length=160)
    job_title: str | None = Field(default=None, max_length=160)
    education: str | None = Field(default=None, max_length=200)
    relationship_category: str | None = Field(default=None, max_length=100)
    personal_website: str | None = Field(default=None, max_length=300)
    social_links: dict[str, str] | None = None
    important_dates: list[ImportantDate] | None = None
    tags: list[str] | None = None
    custom_fields: list[CustomField] | None = None
    notes: str | None = Field(default=None, max_length=10000)
    group_ids: list[UUID] | None = None
    is_favorite: bool | None = None


class PersonResponse(PersonBase):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    is_deleted: bool
    deleted_at: datetime | None
    created_at: datetime
    updated_at: datetime
    is_favorite: bool = False
    groups: list[GroupSummary] = Field(default_factory=list)
    connection_count: int = 0
    network_ids: list[UUID] = Field(default_factory=list)


class PersonListResponse(BaseModel):
    items: list[PersonResponse]
    total: int
    limit: int
    offset: int
