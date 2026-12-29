from datetime import datetime, timedelta
import os
from pathlib import Path
from typing import Annotated

from dotenv import load_dotenv
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict
from models import Users
from passlib.context import CryptContext
from database import SessionLocal
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from starlette import status
from fastapi.security import OAuth2PasswordRequestForm, OAuth2PasswordBearer
from jose import JWTError, jwt

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

bcrypt_context = CryptContext(schemes=['bcrypt'], deprecated='auto')

SECRET_KEY = os.getenv("SECRET_KEY")
if not SECRET_KEY:
    raise ValueError("SECRET_KEY environment variable is not set")
ALGORITHM = "HS256"

router = APIRouter(
    prefix="/auth",
    tags=['auth']
)
oauth_bearer = OAuth2PasswordBearer(tokenUrl="auth/token", auto_error=False)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def create_access_token(username: str, password: str, expires_delta: timedelta):
    encode = {
        'sub': username,
        'id': password
    }
    expire = datetime.now() + expires_delta
    encode.update({
        "exp": expire 
    })

    encode_jwt = jwt.encode(encode, SECRET_KEY, algorithm=ALGORITHM)
    return encode_jwt

db_dependency = Annotated[Session, Depends(get_db)]

def get_current_user(request: Request, token: Annotated[str | None, Depends(oauth_bearer)] = None):
    credential_execption = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="could not validate credentials",
        headers={"WWW-authenticate": 'Bearer'}
    )

    # Extract token from HTTP-Only Cookie if present
    cookie_token = request.cookies.get("access_token")
    if cookie_token:
        if cookie_token.startswith("Bearer "):
            token = cookie_token[7:]
        else:
            token = cookie_token

    if not token:
        raise credential_execption

    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get('sub')
        user_id: int = payload.get("id")

        if username is None or user_id is None:
            raise credential_execption

        return {"username": username, "id": user_id}

    except JWTError:
        raise credential_execption


def authenticate_user(username: str, password: str, db):
    user = db.query(Users).filter(Users.username== username).first()

    if not user:
        return False
    if not bcrypt_context.verify(password, user.hashed_password):
        return False
    return user

class UserRequest(BaseModel):
    email: str
    username: str
    first_name: str
    last_name : str
    hashed_password: str
    is_active: bool
    role: str

class Token(BaseModel):
    access_token: str
    type: str

class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    username: str
    first_name: str
    last_name: str
    is_active: bool
    role: str

@router.post('/', status_code=status.HTTP_201_CREATED)
def create_user(db: db_dependency, create_user_request: UserRequest):
    create_user_mode = Users(
        email = create_user_request.email,
        username = create_user_request.username,
        first_name = create_user_request.first_name,
        last_name = create_user_request.last_name,
        hashed_password = bcrypt_context.hash(create_user_request.hashed_password),
        role = create_user_request.role
    )
    try:
        db.add(create_user_mode)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username or email is already registered"
        )

@router.post("/token", response_model=Token)
def login_for_access_token(response: Response, form_data: Annotated[OAuth2PasswordRequestForm, Depends()], db: db_dependency):
    user = authenticate_user(form_data.username, form_data.password, db)
    if not user:
       raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, 
            detail="Authentication Failed",
            headers={"WWW-Authenticate": "Bearer"}
        )
    token = create_access_token(user.username, user.id, timedelta(minutes=20))

    # Set HTTP-Only Cookie
    response.set_cookie(
        key="access_token",
        value=f"Bearer {token}",
        httponly=True,
        samesite="lax",
        secure=False
    )

    return {
        'access_token': token,
        'type': 'bearer'
    }

@router.get("/me", response_model=UserResponse, status_code=status.HTTP_200_OK)
def get_me(
    current_user: Annotated[dict, Depends(get_current_user)],
    db: db_dependency,
):
    user = db.query(Users).filter(Users.id == current_user.get("id")).first()
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
        )
    return user

@router.post('/logout')
def logout(response: Response):
    response.delete_cookie("access_token")
    return {"message": "Logged out successfully"}
