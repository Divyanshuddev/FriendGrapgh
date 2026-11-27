from datetime import datetime, timezone
import secrets
from fastapi import Cookie, Depends, Header, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from auth.security import hash_token
from config import settings
from database.connection import get_db
from models.entities import User, UserSession


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
    session_token: str | None = Cookie(default=None, alias=settings.SESSION_COOKIE_NAME),
) -> User:
    if not session_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )

    token_digest = hash_token(session_token)
    now = datetime.now(timezone.utc)
    stmt = (
        select(UserSession)
        .where(UserSession.token_hash == token_digest, UserSession.expires_at > now)
    )
    user_session = db.scalar(stmt)
    if not user_session:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired or invalid",
        )

    user = db.get(User, user_session.user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
        )
    return user


def verify_csrf(
    request: Request,
    csrf_cookie: str | None = Cookie(default=None, alias=settings.CSRF_COOKIE_NAME),
    x_csrf_token: str | None = Header(default=None, alias="X-CSRF-Token"),
) -> None:
    if request.method in ("GET", "HEAD", "OPTIONS"):
        return
    # Skip CSRF check if no session cookie is present (e.g. login/register)
    if not request.cookies.get(settings.SESSION_COOKIE_NAME):
        return
    if not csrf_cookie or not x_csrf_token or not secrets.compare_digest(csrf_cookie, x_csrf_token):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="CSRF validation failed",
        )
