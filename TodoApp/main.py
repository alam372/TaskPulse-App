

from fastapi import Depends, FastAPI, Path
from fastapi.middleware.cors import CORSMiddleware
import models

from database import engine
from routes import auth
from routes import todos
from routes import works

app = FastAPI()

origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:8000",
    "http://127.0.0.1:8000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(works.router)
app.include_router(todos.router)
models.Base.metadata.create_all(bind=engine)
