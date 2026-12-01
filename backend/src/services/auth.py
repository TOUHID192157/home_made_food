from datetime import UTC, datetime, timedelta
import secrets
from uuid import UUID, uuid4

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from src.core.config import settings
from src.core.security import DUMMY_PASSWORD_HASH, client_digest, hash_password, issue_access_token, new_refresh_token, refresh_expiry, token_digest, verify_password
from src.db.models import LoginAttempt, RefreshToken, User
from src.schemas.auth import LoginInput, RegisterInput


def _issue_pair(db: Session, user: User, family_id: UUID | None = None, family_expires_at: datetime | None = None, persistent: bool = True) -> dict:
    raw_refresh = new_refresh_token()
    absolute_expiry = family_expires_at or refresh_expiry() if persistent else family_expires_at or datetime.now(UTC) + timedelta(hours=12)
    db.add(RefreshToken(user_id=user.id, token_hash=token_digest(raw_refresh), family_id=family_id or uuid4(), expires_at=absolute_expiry, family_expires_at=absolute_expiry, persistent=persistent))
    access, expires = issue_access_token(user.id)
    db.commit()
    remaining = max(0, int((absolute_expiry - datetime.now(UTC)).total_seconds()))
    return {"access_token": access, "refresh_token": raw_refresh, "cookie_max_age": remaining if persistent else None, "token_type": "bearer", "expires_in": expires, "user": user}


def register(db: Session, payload: RegisterInput) -> dict:
    email = str(payload.email).strip().lower()
    if db.scalar(select(User.id).where(User.email == email)):
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    if payload.role == "admin":
        configured_code = settings.admin_bootstrap_code
        if not configured_code or not payload.admin_code or not secrets.compare_digest(payload.admin_code, configured_code):
            raise HTTPException(status_code=403, detail="Admin signup requires the configured bootstrap code")
        if db.scalar(select(func.count()).select_from(User).where(User.role == "admin")):
            raise HTTPException(status_code=403, detail="An administrator account already exists; ask an administrator to provision access")
    user = User(name=payload.name.strip(), email=email, password_hash=hash_password(payload.password),
                role=payload.role, status="pending" if payload.role in {"chef", "supplier", "delivery"} else "active")
    db.add(user)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="An account with this email already exists") from None
    return _issue_pair(db, user, persistent=payload.remember_me)


def login(db: Session, payload: LoginInput, client_ip: str) -> dict:
    key = client_digest(client_ip)
    now = datetime.now(UTC)
    attempt = db.scalar(select(LoginAttempt).where(LoginAttempt.client_digest == key).with_for_update())
    window_started = attempt.window_started_at if attempt and attempt.window_started_at.tzinfo else (attempt.window_started_at.replace(tzinfo=UTC) if attempt else None)
    if attempt and window_started + timedelta(minutes=15) > now and attempt.attempts >= 5:
        raise HTTPException(status_code=429, detail="Too many sign-in attempts. Try again in 15 minutes.", headers={"Retry-After": "900"})
    if attempt and window_started + timedelta(minutes=15) <= now:
        attempt.attempts = 0
        attempt.window_started_at = now
    user = db.scalar(select(User).where(User.email == str(payload.email).strip().lower()))
    verified = verify_password(payload.password, user.password_hash if user else DUMMY_PASSWORD_HASH)
    if user and verified and user.status == "pending":
        raise HTTPException(status_code=403, detail="Your partner account is waiting for administrator approval")
    if user and verified and user.status != "active":
        raise HTTPException(status_code=403, detail="This account is currently suspended")
    if not user or not verified or user.status != "active":
        if attempt is None:
            attempt = LoginAttempt(client_digest=key, attempts=0, window_started_at=now)
            db.add(attempt)
        attempt.attempts += 1
        db.commit()
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if attempt:
        db.delete(attempt)
        db.flush()
    return _issue_pair(db, user, persistent=payload.remember_me)


def refresh(db: Session, raw_token: str) -> dict:
    record = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == token_digest(raw_token)).with_for_update())
    if not record:
        raise HTTPException(status_code=401, detail="Invalid refresh token")
    if record.revoked_at is not None:
        db.query(RefreshToken).filter(RefreshToken.family_id == record.family_id).update({RefreshToken.revoked_at: datetime.now(UTC)}, synchronize_session=False)
        db.commit()
        raise HTTPException(status_code=401, detail="Refresh token reuse detected; session revoked")
    expires_at = record.expires_at if record.expires_at.tzinfo else record.expires_at.replace(tzinfo=UTC)
    if expires_at <= datetime.now(UTC):
        record.revoked_at = datetime.now(UTC)
        db.commit()
        raise HTTPException(status_code=401, detail="Refresh token expired")
    user = db.get(User, record.user_id)
    if not user or user.status != "active":
        raise HTTPException(status_code=401, detail="Account unavailable")
    record.revoked_at = datetime.now(UTC)
    family_id = record.family_id
    family_expiry = record.family_expires_at if record.family_expires_at.tzinfo else record.family_expires_at.replace(tzinfo=UTC)
    persistent = record.persistent
    db.flush()
    return _issue_pair(db, user, family_id, family_expiry, persistent)


def logout(db: Session, raw_token: str) -> None:
    record = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == token_digest(raw_token)))
    if record and record.revoked_at is None:
        record.revoked_at = datetime.now(UTC)
        db.commit()


def logout_all(db: Session, user: User) -> None:
    db.query(RefreshToken).filter(RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_(None)).update({RefreshToken.revoked_at: datetime.now(UTC)}, synchronize_session=False)
    db.commit()
