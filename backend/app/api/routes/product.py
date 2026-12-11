"""Beta feedback, opt-in product analytics and crash reports (launch
checklist, Dec 2026). Everything is stored in LifeLink's own database; see
app/services/telemetry_service.py for the privacy rules."""

from __future__ import annotations

import random
import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, get_optional_user, require_roles, verify_origin
from app.core.config import settings
from app.core.ratelimit import enforce_rate_limit
from app.core.time import utcnow
from app.models.product import (
    ClientErrorReport,
    FeedbackCategory,
    FeedbackStatus,
    ProductFeedback,
)
from app.models.user import User, UserRole
from app.services import audit_service, notification_service, telemetry_service

router = APIRouter(tags=["product"], dependencies=[Depends(verify_origin)])
_admin = require_roles(UserRole.ADMIN)


# ---------------------------------------------------------------- feedback --


class FeedbackIn(BaseModel):
    category: FeedbackCategory
    message: str = Field(min_length=3, max_length=2000)
    path: str | None = Field(default=None, max_length=500)


class FeedbackOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    role: str
    category: FeedbackCategory
    message: str
    path: str | None
    is_beta: bool
    status: FeedbackStatus
    admin_note: str | None
    created_at: datetime
    updated_at: datetime


class FeedbackListOut(BaseModel):
    items: list[FeedbackOut]
    counts: dict[str, int]


class FeedbackUpdateIn(BaseModel):
    status: FeedbackStatus
    admin_note: str | None = Field(default=None, max_length=1000)


@router.post("/feedback", response_model=FeedbackOut, status_code=status.HTTP_201_CREATED)
def send_feedback(
    payload: FeedbackIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProductFeedback:
    limit, window = settings.rl_feedback_account
    enforce_rate_limit("feedback:account", str(user.id), limit, window)
    fb = ProductFeedback(
        user_id=user.id,
        role=user.role.value,
        category=payload.category,
        message=payload.message.strip(),
        path=telemetry_service.normalize_path(payload.path),
        is_beta=user.is_beta_tester,
    )
    db.add(fb)
    db.commit()
    db.refresh(fb)
    return fb


@router.get("/admin/feedback", response_model=FeedbackListOut)
def list_feedback(
    status_filter: FeedbackStatus | None = Query(default=None, alias="status"),
    beta_only: bool = False,
    _: User = Depends(_admin),
    db: Session = Depends(get_db),
) -> FeedbackListOut:
    stmt = select(ProductFeedback).order_by(ProductFeedback.created_at.desc()).limit(200)
    if status_filter is not None:
        stmt = stmt.where(ProductFeedback.status == status_filter)
    if beta_only:
        stmt = stmt.where(ProductFeedback.is_beta.is_(True))
    items = db.scalars(stmt).all()
    counts = {
        s.value: c
        for s, c in db.execute(
            select(ProductFeedback.status, func.count()).group_by(ProductFeedback.status)
        ).all()
    }
    return FeedbackListOut(
        items=[FeedbackOut.model_validate(i) for i in items],
        counts={s.value: counts.get(s.value, 0) for s in FeedbackStatus},
    )


_STATUS_MESSAGE = {
    FeedbackStatus.TRIAGED: "We've read your feedback and added it to our list.",
    FeedbackStatus.DONE: "Something you reported has been fixed or added. Thank you!",
    FeedbackStatus.WONT_FIX: "We've reviewed your feedback and decided not to change this for now.",
}


@router.patch("/admin/feedback/{feedback_id}", response_model=FeedbackOut)
def update_feedback(
    feedback_id: uuid.UUID,
    payload: FeedbackUpdateIn,
    admin: User = Depends(_admin),
    db: Session = Depends(get_db),
) -> ProductFeedback:
    fb = db.get(ProductFeedback, feedback_id)
    if fb is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Feedback not found")
    old = fb.status
    fb.status = payload.status
    fb.admin_note = payload.admin_note
    audit_service.record(
        db, "admin.feedback_updated", actor_user_id=admin.id,
        target_type="feedback", target_id=fb.id,
        meta={"old_status": old.value, "new_status": payload.status.value},
    )
    # Close the loop with the person who wrote it.
    if fb.user_id and old != payload.status and payload.status in _STATUS_MESSAGE:
        notification_service.notify(
            db, fb.user_id,
            type="feedback.status_changed",
            title="Update on your feedback",
            body=_STATUS_MESSAGE[payload.status],
            data={"feedback_id": str(fb.id), "link": "/help"},
        )
    db.commit()
    db.refresh(fb)
    return fb


class BetaIn(BaseModel):
    is_beta_tester: bool


class BetaOut(BaseModel):
    id: uuid.UUID
    is_beta_tester: bool


@router.put("/admin/users/{user_id}/beta", response_model=BetaOut)
def set_beta_tester(
    user_id: uuid.UUID,
    payload: BetaIn,
    admin: User = Depends(_admin),
    db: Session = Depends(get_db),
) -> BetaOut:
    target = db.get(User, user_id)
    if target is None or target.deleted_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    if target.is_beta_tester != payload.is_beta_tester:
        target.is_beta_tester = payload.is_beta_tester
        audit_service.record(
            db, "admin.beta_tester_set", actor_user_id=admin.id,
            target_type="user", target_id=target.id,
            meta={"is_beta_tester": payload.is_beta_tester},
        )
        if payload.is_beta_tester:
            notification_service.notify(
                db, target.id,
                type="beta.invited",
                title="You're invited to the LifeLink beta",
                body=(
                    "You'll see new features first. Use the Feedback button on any page to "
                    "tell us what works and what doesn't."
                ),
                data={"link": "/help"},
            )
        db.commit()
    return BetaOut(id=target.id, is_beta_tester=target.is_beta_tester)


# --------------------------------------------------------------- telemetry --


class EventIn(BaseModel):
    name: str = Field(max_length=60)
    path: str | None = Field(default=None, max_length=500)


class EventsIn(BaseModel):
    events: list[EventIn] = Field(max_length=50)


class EventsOut(BaseModel):
    accepted: int


@router.post("/telemetry/events", response_model=EventsOut, status_code=status.HTTP_202_ACCEPTED)
def collect_events(
    payload: EventsIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> EventsOut:
    # Consent is enforced on the server too: a client that ignores the
    # setting still records nothing.
    if user.analytics_consent is not True:
        return EventsOut(accepted=0)
    limit, window = settings.rl_telemetry_account
    enforce_rate_limit("telemetry:account", str(user.id), limit, window)
    events = [e.model_dump() for e in payload.events]
    n = telemetry_service.record_events(db, user.role.value, events)
    if random.random() < 0.01:  # noqa: S311 -- housekeeping, not security
        telemetry_service.purge_old_events(db)
    db.commit()
    return EventsOut(accepted=n)


class ClientErrorIn(BaseModel):
    kind: str = Field(pattern="^(render|uncaught|unhandledrejection|chunk_load)$")
    message: str = Field(max_length=2000)
    stack: str | None = Field(default=None, max_length=8000)
    path: str | None = Field(default=None, max_length=500)
    release: str | None = Field(default=None, max_length=40)


@router.post("/telemetry/errors", status_code=status.HTTP_202_ACCEPTED)
def collect_error(
    payload: ClientErrorIn,
    request: Request,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> dict[str, bool]:
    # Signed-out pages can crash too, so this accepts anonymous reports,
    # rate-limited per IP. A signed-in user who switched crash reports off
    # is respected.
    if user is not None and not user.crash_reports_enabled:
        return {"recorded": False}
    limit, window = settings.rl_client_error_ip
    ip = audit_service.client_ip(request) or "unknown"
    enforce_rate_limit("client_error:ip", ip, limit, window)
    telemetry_service.record_error(
        db,
        kind=payload.kind,
        message=payload.message,
        stack=payload.stack,
        path=payload.path,
        release=payload.release,
        user_agent=audit_service.user_agent(request),
    )
    db.commit()
    return {"recorded": True}


class ClientErrorOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    kind: str
    message: str
    stack: str | None
    path: str | None
    release: str | None
    browser: str | None
    occurrences: int
    first_seen_at: datetime
    last_seen_at: datetime
    resolved_at: datetime | None


@router.get("/admin/client-errors", response_model=list[ClientErrorOut])
def list_client_errors(
    include_resolved: bool = False,
    _: User = Depends(_admin),
    db: Session = Depends(get_db),
) -> list[ClientErrorReport]:
    stmt = select(ClientErrorReport).order_by(ClientErrorReport.last_seen_at.desc()).limit(100)
    if not include_resolved:
        stmt = stmt.where(ClientErrorReport.resolved_at.is_(None))
    return list(db.scalars(stmt).all())


@router.post("/admin/client-errors/{report_id}/resolve", response_model=ClientErrorOut)
def resolve_client_error(
    report_id: uuid.UUID,
    admin: User = Depends(_admin),
    db: Session = Depends(get_db),
) -> ClientErrorReport:
    rep = db.get(ClientErrorReport, report_id)
    if rep is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")
    rep.resolved_at = utcnow()
    audit_service.record(
        db, "admin.client_error_resolved", actor_user_id=admin.id,
        target_type="client_error", target_id=rep.id,
    )
    db.commit()
    db.refresh(rep)
    return rep


@router.get("/admin/product-analytics")
def product_analytics(
    days: int = Query(default=30, ge=1, le=180),
    _: User = Depends(_admin),
    db: Session = Depends(get_db),
) -> dict:
    summary = telemetry_service.analytics_summary(db, days)
    summary["consented_users"] = db.scalar(
        select(func.count()).select_from(User).where(User.analytics_consent.is_(True))
    )
    summary["beta_testers"] = db.scalar(
        select(func.count()).select_from(User).where(User.is_beta_tester.is_(True))
    )
    return summary
