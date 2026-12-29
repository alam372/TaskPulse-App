from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class WorkCreateRequest(BaseModel):
    title: str = Field(min_length=1)
    description: str | None = None


class WorkUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1)
    description: str | None = None


class WorkResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str | None = None
    user_id: int
    created_at: datetime
    total_tasks: int = 0
    completed_tasks: int = 0
