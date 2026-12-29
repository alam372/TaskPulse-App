from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Query
from sqlalchemy.orm import Session
from starlette import status

from database import SessionLocal
from models import Todo, Work
from schemas.todo import TodoRequest

from .auth import get_current_user

router = APIRouter(
    prefix="/todos",
    tags=["todos"],
)

UserDependency = Annotated[dict, Depends(get_current_user)]


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


db_dependency = Annotated[Session, Depends(get_db)]


def _get_user_todo_or_404(db: Session, todo_id: int, user_id: int) -> Todo:
    todo = (
        db.query(Todo)
        .join(Work, Work.id == Todo.work_id)
        .filter(Todo.id == todo_id, Work.user_id == user_id)
        .first()
    )
    if todo is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Todo not found")
    return todo


@router.get("/", status_code=status.HTTP_200_OK)
def get_todos(
    db: db_dependency,
    current_user: UserDependency,
    work_id: int | None = Query(default=None, gt=0),
):
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication failed")

    query = (
        db.query(Todo)
        .join(Work, Work.id == Todo.work_id)
        .filter(Work.user_id == current_user.get("id"))
    )
    if work_id is not None:
        query = query.filter(Todo.work_id == work_id)

    return query.order_by(Todo.id.desc()).all()


@router.get("/{todo_id}", status_code=status.HTTP_200_OK)
def get_todo_by_id(
    current_user: UserDependency,
    db: db_dependency,
    todo_id: int = Path(gt=0),
):
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication failed")
    return _get_user_todo_or_404(db, todo_id, current_user.get("id"))


def _apply_todo_update(
    db: Session,
    todo_id: int,
    user_id: int,
    todo_request: TodoRequest,
) -> Todo:
    todo_by_id = _get_user_todo_or_404(db, todo_id, user_id)

    todo_by_id.title = todo_request.title
    todo_by_id.description = todo_request.description
    todo_by_id.priority = todo_request.priority
    todo_by_id.complete = todo_request.complete

    db.add(todo_by_id)
    db.commit()
    db.refresh(todo_by_id)
    return todo_by_id


@router.put("/update-todo/{todo_id}", status_code=status.HTTP_200_OK)
def update_todo(
    current_user: UserDependency,
    db: db_dependency,
    todo_request: TodoRequest,
    todo_id: int = Path(gt=0),
):
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication failed")
    return _apply_todo_update(db, todo_id, current_user.get("id"), todo_request)


@router.patch("/update-todo/{todo_id}", status_code=status.HTTP_200_OK)
def patch_todo(
    current_user: UserDependency,
    db: db_dependency,
    todo_request: TodoRequest,
    todo_id: int = Path(gt=0),
):
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication failed")
    return _apply_todo_update(db, todo_id, current_user.get("id"), todo_request)


@router.delete("/delete-todo/{todo_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_todo(
    current_user: UserDependency,
    db: db_dependency,
    todo_id: int = Path(gt=0),
):
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication failed")
    todo = _get_user_todo_or_404(db, todo_id, current_user.get("id"))
    db.delete(todo)
    db.commit()
