from fastapi import APIRouter, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from ..dependencies import CurrentUser, Db
from ..models import User
from ..schemas import Credentials, Registration, Token, UserView
from ..security import create_access_token, password_hash

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", status_code=201)
def register(data: Registration, db: Db) -> UserView:
    user = User(email=data.email.lower(), password_hash=password_hash.hash(data.password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Email đã được đăng ký") from None
    return UserView.model_validate(user)


@router.post("/login")
def login(data: Credentials, db: Db) -> Token:
    user = db.scalar(select(User).where(User.email == data.email.lower()))
    if user is None or not password_hash.verify(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Email hoặc mật khẩu không đúng")
    return Token(access_token=create_access_token(user.id))


@router.get("/me")
def me(user: CurrentUser) -> UserView:
    return UserView.model_validate(user)
