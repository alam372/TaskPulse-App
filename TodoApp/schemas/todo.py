from pydantic import BaseModel, Field


class TodoRequest(BaseModel):
    title: str = Field(min_length=1)
    description: str = Field(min_length=1)
    priority: int = Field(gt=0)
    complete: bool = False


class GeneratedTask(TodoRequest):
    priority: int = Field(ge=1, le=5, default=3)
    complete: bool = Field(default=False)


class GeneratedTaskList(BaseModel):
    tasks: list[GeneratedTask] = Field(min_length=1)


class TaskGenerationRequest(BaseModel):
    description: str = Field(min_length=1)


class BulkTodoCreateRequest(BaseModel):
    todos: list[TodoRequest] = Field(min_length=1)
