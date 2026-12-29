from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path
from sqlalchemy import case, func
from sqlalchemy.orm import Session
from starlette import status

from database import SessionLocal
from models import Todo, Work
from schemas.todo import (
    BulkTodoCreateRequest,
    GeneratedTaskList,
    TaskGenerationRequest,
    TodoRequest,
)
from schemas.work import WorkCreateRequest, WorkResponse, WorkUpdateRequest
from services.llm import LLMServiceError, generate_tasks_from_description

from .auth import get_current_user

router = APIRouter(
    prefix="/works",
    tags=["works"],
)

UserDependency = Annotated[dict, Depends(get_current_user)]


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


db_dependency = Annotated[Session, Depends(get_db)]


def _get_user_work_or_404(db: Session, work_id: int, user_id: int) -> Work:
    work = (
        db.query(Work)
        .filter(Work.id == work_id, Work.user_id == user_id)
        .first()
    )
    if work is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Work not found")
    return work


def _serialize_work_with_counts(db: Session, work: Work) -> WorkResponse:
    total_tasks, completed_tasks = (
        db.query(
            func.count(Todo.id),
            func.coalesce(func.sum(case((Todo.complete.is_(True), 1), else_=0)), 0),
        )
        .filter(Todo.work_id == work.id)
        .one()
    )
    return WorkResponse(
        id=work.id,
        title=work.title,
        description=work.description,
        user_id=work.user_id,
        created_at=work.created_at,
        total_tasks=int(total_tasks or 0),
        completed_tasks=int(completed_tasks or 0),
    )


@router.get("/", response_model=list[WorkResponse], status_code=status.HTTP_200_OK)
def get_works(db: db_dependency, current_user: UserDependency):
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication failed")

    rows = (
        db.query(
            Work,
            func.count(Todo.id).label("total_tasks"),
            func.coalesce(
                func.sum(case((Todo.complete.is_(True), 1), else_=0)), 0
            ).label("completed_tasks"),
        )
        .outerjoin(Todo, Todo.work_id == Work.id)
        .filter(Work.user_id == current_user.get("id"))
        .group_by(Work.id)
        .order_by(Work.created_at.desc(), Work.id.desc())
        .all()
    )

    return [
        WorkResponse(
            id=work.id,
            title=work.title,
            description=work.description,
            user_id=work.user_id,
            created_at=work.created_at,
            total_tasks=int(total_tasks or 0),
            completed_tasks=int(completed_tasks or 0),
        )
        for work, total_tasks, completed_tasks in rows
    ]


@router.get("/{work_id}", response_model=WorkResponse, status_code=status.HTTP_200_OK)
def get_work_by_id(
    db: db_dependency,
    current_user: UserDependency,
    work_id: int = Path(gt=0),
):
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication failed")

    work = _get_user_work_or_404(db, work_id, current_user.get("id"))
    return _serialize_work_with_counts(db, work)


@router.post("/", response_model=WorkResponse, status_code=status.HTTP_201_CREATED)
def create_work(
    db: db_dependency,
    current_user: UserDependency,
    work_request: WorkCreateRequest,
):
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication failed")

    work = Work(
        title=work_request.title.strip(),
        description=work_request.description.strip()
        if work_request.description and work_request.description.strip()
        else None,
        user_id=current_user.get("id"),
    )
    db.add(work)
    db.commit()
    db.refresh(work)
    return _serialize_work_with_counts(db, work)


def _apply_work_update(
    db: Session,
    work_id: int,
    user_id: int,
    work_request: WorkUpdateRequest,
) -> WorkResponse:
    work = _get_user_work_or_404(db, work_id, user_id)
    update_data = work_request.model_dump(exclude_unset=True)

    if "title" in update_data:
        if update_data["title"] is None or not update_data["title"].strip():
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Title cannot be empty",
            )
        work.title = update_data["title"].strip()

    if "description" in update_data:
        desc = update_data["description"]
        work.description = desc.strip() if desc and desc.strip() else None

    db.add(work)
    db.commit()
    db.refresh(work)
    return _serialize_work_with_counts(db, work)


@router.put("/{work_id}", response_model=WorkResponse, status_code=status.HTTP_200_OK)
def update_work_put(
    db: db_dependency,
    current_user: UserDependency,
    work_request: WorkUpdateRequest,
    work_id: int = Path(gt=0),
):
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication failed")
    return _apply_work_update(db, work_id, current_user.get("id"), work_request)


@router.patch("/{work_id}", response_model=WorkResponse, status_code=status.HTTP_200_OK)
def update_work_patch(
    db: db_dependency,
    current_user: UserDependency,
    work_request: WorkUpdateRequest,
    work_id: int = Path(gt=0),
):
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication failed")
    return _apply_work_update(db, work_id, current_user.get("id"), work_request)


@router.delete("/{work_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_work(
    db: db_dependency,
    current_user: UserDependency,
    work_id: int = Path(gt=0),
):
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication failed")

    work = _get_user_work_or_404(db, work_id, current_user.get("id"))
    db.delete(work)
    db.commit()


@router.get("/{work_id}/tasks", status_code=status.HTTP_200_OK)
def get_work_tasks(
    db: db_dependency,
    current_user: UserDependency,
    work_id: int = Path(gt=0),
):
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication failed")

    _get_user_work_or_404(db, work_id, current_user.get("id"))
    return (
        db.query(Todo)
        .filter(Todo.work_id == work_id)
        .order_by(Todo.id.desc())
        .all()
    )


@router.post("/{work_id}/tasks", status_code=status.HTTP_201_CREATED)
def create_work_task(
    db: db_dependency,
    current_user: UserDependency,
    todo_request: TodoRequest,
    work_id: int = Path(gt=0),
):
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication failed")

    work = _get_user_work_or_404(db, work_id, current_user.get("id"))
    todo_item = Todo(
        **todo_request.model_dump(),
        owner_id=current_user.get("id"),
        work_id=work.id,
    )
    db.add(todo_item)
    db.commit()
    db.refresh(todo_item)
    return todo_item


@router.post("/{work_id}/tasks/bulk", status_code=status.HTTP_201_CREATED)
def create_work_tasks_bulk(
    db: db_dependency,
    current_user: UserDependency,
    bulk_request: BulkTodoCreateRequest,
    work_id: int = Path(gt=0),
):
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication failed")

    work = _get_user_work_or_404(db, work_id, current_user.get("id"))
    todo_items = [
        Todo(
            **todo.model_dump(),
            owner_id=current_user.get("id"),
            work_id=work.id,
        )
        for todo in bulk_request.todos
    ]
    db.add_all(todo_items)
    db.commit()
    for item in todo_items:
        db.refresh(item)
    return todo_items


@router.post(
    "/{work_id}/generate-tasks",
    response_model=GeneratedTaskList,
    status_code=status.HTTP_200_OK,
)
def generate_work_tasks(
    db: db_dependency,
    current_user: UserDependency,
    generation_request: TaskGenerationRequest,
    work_id: int = Path(gt=0),
):
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication failed")

    work = _get_user_work_or_404(db, work_id, current_user.get("id"))
    try:
        return generate_tasks_from_description(
            generation_request.description,
            work_title=work.title,
            work_description=work.description,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except LLMServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc
