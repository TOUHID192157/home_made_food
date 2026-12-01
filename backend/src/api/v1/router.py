from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session

from src.api.dependencies import get_current_user
from src.core.config import settings
from src.db.models import User
from src.db.session import get_db
from src.schemas.auth import LoginInput, RegisterInput, TokenOutput, UserOutput
from src.services import auth
from src.services.catalog import get_groceries, get_meals
from src.api.v1.marketplace import router as marketplace_router

router = APIRouter(prefix="/api/v1")
router.include_router(marketplace_router)


def _require_trusted_origin(request: Request) -> None:
    origin = request.headers.get("origin")
    if origin not in settings.allowed_origins:
        raise HTTPException(status_code=403, detail="Request origin is not allowed")


def _token_response(payload: dict, response: Response) -> dict:
    response.set_cookie("hmf_refresh", payload["refresh_token"], httponly=True, secure=settings.secure_cookies, samesite="none" if settings.secure_cookies else "lax", max_age=payload["cookie_max_age"], path="/api/v1/auth")
    return {key: payload[key] for key in ("access_token", "token_type", "expires_in", "user")}


@router.post("/auth/register", response_model=TokenOutput, status_code=201)
def register(payload: RegisterInput, response: Response, db: Session = Depends(get_db)):
    return _token_response(auth.register(db, payload), response)


@router.post("/auth/login", response_model=TokenOutput)
def login(payload: LoginInput, request: Request, response: Response, db: Session = Depends(get_db)):
    return _token_response(auth.login(db, payload, request.client.host if request.client else "unknown"), response)


@router.post("/auth/refresh", response_model=TokenOutput)
def refresh(request: Request, response: Response, refresh_cookie: str | None = Cookie(default=None, alias="hmf_refresh"), db: Session = Depends(get_db)):
    _require_trusted_origin(request)
    if not refresh_cookie:
        raise HTTPException(status_code=401, detail="Refresh session unavailable")
    return _token_response(auth.refresh(db, refresh_cookie), response)


@router.post("/auth/logout", status_code=204)
def logout(request: Request, response: Response, refresh_cookie: str | None = Cookie(default=None, alias="hmf_refresh"), db: Session = Depends(get_db)):
    _require_trusted_origin(request)
    if refresh_cookie:
        auth.logout(db, refresh_cookie)
    response.delete_cookie("hmf_refresh", path="/api/v1/auth", httponly=True, secure=settings.secure_cookies, samesite="none" if settings.secure_cookies else "lax")


@router.post("/auth/logout-all", status_code=204)
def logout_all(response: Response, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    auth.logout_all(db, user)
    response.delete_cookie("hmf_refresh", path="/api/v1/auth", httponly=True, secure=settings.secure_cookies, samesite="none" if settings.secure_cookies else "lax")


@router.get("/auth/me", response_model=UserOutput)
def me(user: User = Depends(get_current_user)):
    return user


@router.get("/catalog/meals")
def list_meals(db: Session = Depends(get_db)):
    return get_meals(db)


@router.get("/catalog/groceries")
def list_groceries(db: Session = Depends(get_db)):
    return get_groceries(db)
