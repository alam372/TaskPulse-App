from typing import Annotated
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from starlette import status

from fastapi import Depends, HTTPException, Path, APIRouter
from models import Todo

from database import SessionLocal
from .auth import get_current_user

router = APIRouter(
    prefix="/todos",
    tags=["todos"]
)

UserDependency = Annotated[dict, Depends(get_current_user)]

class TodoRequest(BaseModel):
    title: str = Field(min_length=1)
    description: str = Field(min_length=1)
    priority: int = Field(gt=0)
    complete: bool

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

db_dependency = Annotated[Session, Depends(get_db)]

@router.get("/", status_code=status.HTTP_200_OK)
def get_todos(db: db_dependency, current_user: UserDependency):
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication failed")
    return db.query(Todo).filter(Todo.owner_id == current_user.get("id")).all()


@router.get("/{todo_id}", status_code=status.HTTP_200_OK)
def get_todo_by_id(current_user: UserDependency, db: db_dependency, todo_id: int = Path(gt=0)):
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication failed")
    todo_by_id = db.query(Todo).filter(Todo.id == todo_id, Todo.owner_id == current_user.get("id")).first()
    if todo_by_id is not None:
        return todo_by_id
    raise HTTPException(status_code=404, detail="Todo not found")


@router.post("/create-todo", status_code=status.HTTP_201_CREATED)
def add_todo(current_user: UserDependency, db: db_dependency, todo_request: TodoRequest):
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication failed")
    
    todo_item = Todo(**todo_request.model_dump(), owner_id=current_user.get("id"))
    db.add(todo_item)
    db.commit()
    db.refresh(todo_item)
    return todo_item


@router.put("/update-todo/{todo_id}", status_code=status.HTTP_200_OK)
def update_todo(current_user: UserDependency, db: db_dependency, todo_request: TodoRequest, todo_id: int = Path(gt=0)):
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication failed")
    todo_by_id = db.query(Todo).filter(Todo.id == todo_id, Todo.owner_id == current_user.get("id")).first()
    if todo_by_id is None:
        raise HTTPException(status_code=404, detail="Todo not found")

    todo_by_id.title = todo_request.title
    todo_by_id.description = todo_request.description
    todo_by_id.priority = todo_request.priority
    todo_by_id.complete = todo_request.complete
   
    db.add(todo_by_id)
    db.commit()


@router.delete("/delete-todo/{todo_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_todo(current_user: UserDependency, db: db_dependency, todo_id: int = Path(gt=0)):
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication failed")
    todo = db.query(Todo).filter(Todo.id == todo_id, Todo.owner_id == current_user.get("id")).first()
    if todo is None:
        raise HTTPException(status_code=404, detail="Todo not found")

    db.query(Todo).filter(Todo.id == todo_id, Todo.owner_id == current_user.get("id")).delete()
    db.commit()
