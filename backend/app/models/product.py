"""Launch-checklist tables (Dec 2026): beta feedback, opt-in product
analytics and client crash reports.

Privacy rules these tables are built around (see also the Privacy notice
in the frontend, section "Product analytics, crash reports and feedback"):

* ``product_events`` never stores a user id, email, IP address or free
  text. Only an allow-listed event name, the route pattern and the role.
  Rows are written only for users who opted in.
* ``client_error_reports`` stores a scrubbed message and stack (emails,
  long digit runs, tokens and UUIDs are masked before insert) grouped by a
  fingerprint. It never stores who was signed in.
* ``product_feedback`` is the one table that does keep the author's id,
  because the user wrote the message to us and we reply through an in-app
  notification. It is erased with the account (ON DELETE SET NULL plus the
  message is blanked by app.services.account_service).
"""

from __future__ import annotations

import enum
import uuid
from datetime import datetime

from sqlalchemy import DateTime, Enum, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin


class FeedbackCategory(str, enum.Enum):
    BUG = "BUG"
    IDEA = "IDEA"
    CONFUSING = "CONFUSING"
    OTHER = "OTHER"


class FeedbackStatus(str, enum.Enum):
    NEW = "NEW"
    TRIAGED = "TRIAGED"
    DONE = "DONE"
    WONT_FIX = "WONT_FIX"


class ProductFeedback(TimestampMixin, Base):
    __tablename__ = "product_feedback"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    role: Mapped[str] = mapped_column(String(20), nullable=False)
    category: Mapped[FeedbackCategory] = mapped_column(
        Enum(FeedbackCategory, name="feedback_category"), nullable=False
    )
    message: Mapped[str] = mapped_column(String(2000), nullable=False)
    # Route pattern only (query string stripped client- and server-side).
    path: Mapped[str | None] = mapped_column(String(200), nullable=True)
    is_beta: Mapped[bool] = mapped_column(nullable=False, server_default="false")
    status: Mapped[FeedbackStatus] = mapped_column(
        Enum(FeedbackStatus, name="feedback_status"),
        nullable=False,
        server_default=FeedbackStatus.NEW.value,
        index=True,
    )
    admin_note: Mapped[str | None] = mapped_column(String(1000), nullable=True)


class ProductEvent(Base):
    __tablename__ = "product_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    path: Mapped[str | None] = mapped_column(String(200), nullable=True)
    role: Mapped[str] = mapped_column(String(20), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), index=True
    )


class ClientErrorReport(Base):
    __tablename__ = "client_error_reports"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    fingerprint: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    kind: Mapped[str] = mapped_column(String(30), nullable=False)
    message: Mapped[str] = mapped_column(String(500), nullable=False)
    stack: Mapped[str | None] = mapped_column(String(4000), nullable=True)
    path: Mapped[str | None] = mapped_column(String(200), nullable=True)
    release: Mapped[str | None] = mapped_column(String(40), nullable=True)
    browser: Mapped[str | None] = mapped_column(String(40), nullable=True)
    occurrences: Mapped[int] = mapped_column(Integer, nullable=False, server_default="1")
    first_seen_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    last_seen_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), index=True
    )
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
