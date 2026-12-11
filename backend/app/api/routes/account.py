"""Account self-service (launch checklist, Dec 2026): onboarding, privacy
choices, data export and account deletion. See app/services/account_service.py
for what deletion erases and why the row is kept."""

from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.cookies import clear_session_cookie
from app.api.deps import get_current_user, get_db, verify_origin
from app.core.config import settings
from app.core.ratelimit import enforce_rate_limit
from app.core.security import verify_password
from app.core.time import utcnow
from app.models.user import User
from app.schemas.auth import UserOut
from app.services import account_service, audit_service

router = APIRouter(prefix="/account", tags=["account"], dependencies=[Depends(verify_origin)])

DELETE_CONFIRMATION = "DELETE"


class OnboardingIn(BaseModel):
    # "completed" when every step was done, "skipped" when dismissed early.
    outcome: str = Field(pattern="^(completed|skipped)$")


class PrivacyIn(BaseModel):
    analytics_consent: bool | None = None
    crash_reports_enabled: bool | None = None


class DeletionStatusOut(BaseModel):
    can_delete: bool
    blockers: list[str]


class DeleteAccountIn(BaseModel):
    password: str = Field(min_length=1, max_length=128)
    confirmation: str = Field(min_length=1, max_length=20)


@router.post("/onboarding", response_model=UserOut)
def finish_onboarding(
    payload: OnboardingIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> User:
    if user.onboarding_completed_at is None:
        user.onboarding_completed_at = utcnow()
        audit_service.record(
            db, f"user.onboarding_{payload.outcome}", actor_user_id=user.id,
            target_type="user", target_id=user.id,
        )
        db.commit()
        db.refresh(user)
    return user


@router.put("/privacy", response_model=UserOut)
def update_privacy(
    payload: PrivacyIn,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> User:
    changed: dict[str, bool] = {}
    consent = payload.analytics_consent
    if consent is not None and consent != user.analytics_consent:
        user.analytics_consent = payload.analytics_consent
        user.analytics_consent_at = utcnow()
        changed["analytics_consent"] = payload.analytics_consent
    if (
        payload.crash_reports_enabled is not None
        and payload.crash_reports_enabled != user.crash_reports_enabled
    ):
        user.crash_reports_enabled = payload.crash_reports_enabled
        changed["crash_reports_enabled"] = payload.crash_reports_enabled
    if changed:
        audit_service.record(
            db, "user.privacy_updated", actor_user_id=user.id,
            target_type="user", target_id=user.id, request=request, meta=changed,
        )
        db.commit()
        db.refresh(user)
    return user


@router.get("/export")
def export_my_data(
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    limit, window = settings.rl_account_export
    enforce_rate_limit("account_export:account", str(user.id), limit, window)
    data = account_service.export_user_data(db, user)
    audit_service.record(
        db, "user.data_exported", actor_user_id=user.id,
        target_type="user", target_id=user.id, request=request,
    )
    db.commit()
    stamp = utcnow().strftime("%Y-%m-%d")
    return Response(
        content=json.dumps(data, indent=2, ensure_ascii=False),
        media_type="application/json",
        headers={
            "Content-Disposition": f'attachment; filename="lifelink-my-data-{stamp}.json"',
            "Cache-Control": "no-store",
        },
    )


@router.get("/deletion", response_model=DeletionStatusOut)
def deletion_status(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> DeletionStatusOut:
    blockers = account_service.deletion_blockers(db, user)
    return DeletionStatusOut(can_delete=not blockers, blockers=blockers)


@router.post("/delete", status_code=status.HTTP_204_NO_CONTENT)
def delete_my_account(
    payload: DeleteAccountIn,
    request: Request,
    response: Response,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    limit, window = settings.rl_account_delete
    enforce_rate_limit("account_delete:account", str(user.id), limit, window)
    if payload.confirmation.strip().upper() != DELETE_CONFIRMATION:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f'Type "{DELETE_CONFIRMATION}" to confirm.',
        )
    if not verify_password(user.password_hash, payload.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Password is incorrect"
        )
    blockers = account_service.deletion_blockers(db, user)
    if blockers:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=" ".join(blockers))
    account_service.delete_account(db, user, request)
    db.commit()
    clear_session_cookie(response)
    response.status_code = status.HTTP_204_NO_CONTENT
    return response
