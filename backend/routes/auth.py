from datetime import datetime, timedelta, timezone
import json
from fastapi import APIRouter, Cookie, Depends, HTTPException, Response, status
from fastapi.responses import JSONResponse
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from auth.dependencies import get_current_user, verify_csrf
from auth.rate_limit import check_auth_rate_limit
from auth.security import (
    generate_csrf_token,
    generate_session_token,
    hash_password,
    hash_token,
    verify_password,
)
from config import settings
from database.connection import get_db
from models.entities import (
    Connection,
    Favorite,
    Group,
    Network,
    Person,
    User,
    UserSession,
)
from schemas.auth import LoginRequest, RegisterRequest, UserResponse, UserUpdateRequest
from services.seed_service import seed_user_defaults

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _set_auth_cookies(response: Response, session_token: str, csrf_token: str) -> None:
    max_age = settings.SESSION_EXPIRE_DAYS * 24 * 60 * 60
    secure = settings.effective_cookie_secure
    samesite = settings.COOKIE_SAMESITE.lower()
    if samesite not in ("lax", "strict", "none"):
        samesite = "lax"
    response.set_cookie(
        key=settings.SESSION_COOKIE_NAME,
        value=session_token,
        httponly=True,
        secure=secure,
        samesite=samesite,
        max_age=max_age,
        path="/",
    )
    response.set_cookie(
        key=settings.CSRF_COOKIE_NAME,
        value=csrf_token,
        httponly=False,
        secure=secure,
        samesite=samesite,
        max_age=max_age,
        path="/",
    )


def _clear_auth_cookies(response: Response) -> None:
    secure = settings.effective_cookie_secure
    samesite = settings.COOKIE_SAMESITE.lower()
    if samesite not in ("lax", "strict", "none"):
        samesite = "lax"
    response.delete_cookie(
        key=settings.SESSION_COOKIE_NAME, path="/", secure=secure, samesite=samesite
    )
    response.delete_cookie(
        key=settings.CSRF_COOKIE_NAME, path="/", secure=secure, samesite=samesite
    )


def _create_session(db: Session, user: User) -> tuple[str, str]:
    raw_token = generate_session_token()
    csrf_token = generate_csrf_token()
    expires_at = datetime.now(timezone.utc) + timedelta(days=settings.SESSION_EXPIRE_DAYS)
    db.add(
        UserSession(
            user_id=user.id,
            token_hash=hash_token(raw_token),
            expires_at=expires_at,
        )
    )
    db.commit()
    return raw_token, csrf_token


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    response: Response,
    db: Session = Depends(get_db),
    _: None = Depends(check_auth_rate_limit),
):
    email_norm = payload.email.strip().lower()
    existing = db.scalar(select(User).where(User.email == email_norm))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        name=payload.name.strip(),
        email=email_norm,
        password_hash=hash_password(payload.password),
        theme_preference="light",
    )
    db.add(user)
    db.flush()

    seed_user_defaults(db, user.id)
    raw_token, csrf_token = _create_session(db, user)
    db.refresh(user)
    _set_auth_cookies(response, raw_token, csrf_token)
    return user


@router.post("/login", response_model=UserResponse)
def login(
    payload: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
    _: None = Depends(check_auth_rate_limit),
):
    email_norm = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email_norm))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    raw_token, csrf_token = _create_session(db, user)
    _set_auth_cookies(response, raw_token, csrf_token)
    return user


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    response: Response,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: None = Depends(verify_csrf),
):
    db.execute(delete(UserSession).where(UserSession.user_id == current_user.id))
    db.commit()
    _clear_auth_cookies(response)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/session")
def get_session(
    db: Session = Depends(get_db),
    session_token: str | None = Cookie(default=None, alias=settings.SESSION_COOKIE_NAME),
):
    if not session_token:
        return {"authenticated": False, "user": None}
    token_digest = hash_token(session_token)
    now = datetime.now(timezone.utc)
    user_session = db.scalar(
        select(UserSession).where(
            UserSession.token_hash == token_digest, UserSession.expires_at > now
        )
    )
    if not user_session:
        return {"authenticated": False, "user": None}
    user = db.get(User, user_session.user_id)
    if not user:
        return {"authenticated": False, "user": None}
    return {
        "authenticated": True,
        "user": UserResponse.model_validate(user),
    }


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.put("/me", response_model=UserResponse)
def update_me(
    payload: UserUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: None = Depends(verify_csrf),
):
    if payload.name is not None:
        current_user.name = payload.name.strip()
    if payload.theme_preference is not None:
        current_user.theme_preference = payload.theme_preference
    db.commit()
    db.refresh(current_user)
    return current_user


@router.get("/export-data")
def export_personal_data(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    networks = list(db.scalars(select(Network).where(Network.user_id == current_user.id)).all())
    people = list(db.scalars(select(Person).where(Person.user_id == current_user.id)).all())
    groups = list(db.scalars(select(Group).where(Group.user_id == current_user.id)).all())
    fav_ids = [
        str(pid)
        for pid in db.scalars(select(Favorite.person_id).where(Favorite.user_id == current_user.id)).all()
    ]
    network_ids = [n.id for n in networks]
    connections = (
        list(db.scalars(select(Connection).where(Connection.network_id.in_(network_ids))).all())
        if network_ids
        else []
    )

    bundle = {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "user": {
            "id": str(current_user.id),
            "name": current_user.name,
            "email": current_user.email,
            "theme_preference": current_user.theme_preference,
            "created_at": current_user.created_at.isoformat(),
        },
        "networks": [
            {
                "id": str(n.id),
                "name": n.name,
                "description": n.description,
                "settings": n.settings,
            }
            for n in networks
        ],
        "people": [
            {
                "id": str(p.id),
                "name": p.name,
                "nickname": p.nickname,
                "email": p.email,
                "phone": p.phone,
                "location": p.location,
                "company": p.company,
                "job_title": p.job_title,
                "notes": p.notes,
                "tags": p.tags,
                "custom_fields": p.custom_fields,
                "is_deleted": p.is_deleted,
            }
            for p in people
        ],
        "connections": [
            {
                "id": str(c.id),
                "network_id": str(c.network_id),
                "source_person_id": str(c.source_person_id),
                "target_person_id": str(c.target_person_id),
                "relationship_type": c.relationship_type,
                "is_directed": c.is_directed,
            }
            for c in connections
        ],
        "groups": [{"id": str(g.id), "name": g.name, "color": g.color} for g in groups],
        "favorite_person_ids": fav_ids,
    }
    return JSONResponse(
        content=json.loads(json.dumps(bundle, default=str)),
        headers={"Content-Disposition": 'attachment; filename="friendgraph-personal-data.json"'},
    )


@router.delete("/account", status_code=status.HTTP_204_NO_CONTENT)
def delete_account(
    response: Response,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: None = Depends(verify_csrf),
):
    db.delete(current_user)
    db.commit()
    _clear_auth_cookies(response)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
