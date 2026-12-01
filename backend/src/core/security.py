import hashlib
import hmac
import secrets
from datetime import UTC, datetime, timedelta
from uuid import UUID

import jwt
from pwdlib import PasswordHash

from src.core.config import settings

password_hash = PasswordHash.recommended()
ALGORITHM = "HS256"
# A real Argon2 hash keeps unknown-email failures close to the normal password-check cost.
DUMMY_PASSWORD_HASH = password_hash.hash("dummy-password-not-for-users")


def hash_password(value: str) -> str:
    return password_hash.hash(value)


def verify_password(value: str, hashed: str) -> bool:
    try:
        return password_hash.verify(value, hashed)
    except Exception:
        return False


def issue_access_token(user_id: UUID) -> tuple[str, int]:
    if len(settings.jwt_secret) < 32:
        raise RuntimeError("JWT_SECRET must be set to a random secret of at least 32 characters")
    expires = timedelta(minutes=settings.access_token_minutes)
    now = datetime.now(UTC)
    token = jwt.encode({"sub": str(user_id), "iat": now, "exp": now + expires, "iss": settings.jwt_issuer, "aud": settings.jwt_audience, "type": "access"}, settings.jwt_secret, algorithm=ALGORITHM)
    return token, int(expires.total_seconds())


def decode_access_token(token: str) -> UUID:
    claims = jwt.decode(token, settings.jwt_secret, algorithms=[ALGORITHM], issuer=settings.jwt_issuer, audience=settings.jwt_audience, options={"require": ["sub", "exp", "iat", "iss", "aud", "type"]})
    if claims.get("type") != "access":
        raise jwt.InvalidTokenError("Invalid token type")
    return UUID(claims["sub"])


def new_refresh_token() -> str:
    return secrets.token_urlsafe(48)


def token_digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def client_digest(client_ip: str) -> str:
    if len(settings.jwt_secret) < 32:
        raise RuntimeError("JWT_SECRET must be set to a random secret of at least 32 characters")
    return hmac.new(settings.jwt_secret.encode(), client_ip.encode(), hashlib.sha256).hexdigest()


def refresh_expiry() -> datetime:
    return datetime.now(UTC) + timedelta(days=settings.refresh_token_days)
