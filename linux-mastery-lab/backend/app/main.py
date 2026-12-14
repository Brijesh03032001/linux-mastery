from fastapi import Depends, FastAPI, HTTPException, Request, Response, status
from pydantic import ValidationError
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from . import mailer
from .config import get_settings
from .db import get_db
from .models import LoginToken, User
from .ratelimit import RateLimiter
from .schemas import MagicLinkRequest, TokenResponse, UserData, VerifyRequest
from .security import current_user, hash_token, issue_access_token, new_login_token, now_ms
from .sync import load_snapshot, merge_snapshot

settings = get_settings()
app = FastAPI(title="Linux Mastery Lab API", version="0.1.0")
app.add_middleware(RateLimiter)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_list,
    allow_methods=["GET", "PUT", "POST", "DELETE"],
    allow_headers=["authorization", "content-type"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/auth/magic-link", status_code=status.HTTP_202_ACCEPTED)
def request_magic_link(body: MagicLinkRequest, db: Session = Depends(get_db)) -> dict[str, str]:
    """Always answers 202 so the endpoint does not reveal which emails have accounts."""
    token, digest = new_login_token()
    db.add(LoginToken(email=body.email.lower(), token_hash=digest, expires_at=now_ms() + settings.magic_link_ttl_minutes * 60_000))
    db.commit()
    mailer.send_magic_link(body.email.lower(), f"{settings.magic_link_base_url.rstrip('/')}/auth/callback?token={token}")
    return {"detail": "If the address is valid, a sign-in link is on its way."}


@app.post("/auth/verify", response_model=TokenResponse)
def verify(body: VerifyRequest, db: Session = Depends(get_db)) -> TokenResponse:
    row = db.scalar(select(LoginToken).where(LoginToken.token_hash == hash_token(body.token)))
    if not row or row.used or row.expires_at < now_ms():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "This link is invalid or has expired")
    row.used = True
    user = db.scalar(select(User).where(User.email == row.email))
    if not user:
        user = User(email=row.email, created_at=now_ms())
        db.add(user)
    db.commit()
    token, ttl = issue_access_token(user.id)
    return TokenResponse(access_token=token, expires_in=ttl)


@app.get("/sync", response_model=UserData, response_model_by_alias=True)
def get_sync(user: User = Depends(current_user), db: Session = Depends(get_db)) -> UserData:
    return load_snapshot(db, user.id)


@app.put("/sync", response_model=UserData, response_model_by_alias=True)
async def put_sync(request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)) -> UserData:
    raw = await request.body()
    if len(raw) > settings.max_sync_bytes:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, "Snapshot too large")
    try:
        incoming = UserData.model_validate_json(raw)
    except ValidationError as e:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, e.errors(include_url=False, include_input=False)) from e
    return merge_snapshot(db, user.id, incoming)


@app.delete("/account", status_code=status.HTTP_204_NO_CONTENT)
def delete_account(user: User = Depends(current_user), db: Session = Depends(get_db)) -> Response:
    """Deletes the user and, through ON DELETE CASCADE, every row that belongs to them."""
    email = user.email
    db.delete(user)
    db.execute(delete(LoginToken).where(LoginToken.email == email))
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
