"""Self-hosted, privacy-first product analytics and crash reporting.

No third-party service is involved: events and crash reports are written to
LifeLink's own database and read on the admin "Product health" page.

Analytics
  Only for users who opted in (``users.analytics_consent is True``). An event
  is an allow-listed name, a route *pattern* (ids replaced by ``:id``) and the
  user's role. No user id, email, IP, query string or free text is stored, so
  an event can't be traced back to a person.

Crash reports
  Sent by the browser when the app hits an uncaught error. Before insert the
  message and stack are scrubbed (emails, phone-like digit runs, UUIDs, long
  tokens, query strings) and the report is grouped by fingerprint so a bug
  that happens 500 times is one row with ``occurrences = 500``. Nothing
  identifies who was signed in.
"""

from __future__ import annotations

import hashlib
import re
from datetime import timedelta
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from app.core.time import utcnow
from app.models.product import ClientErrorReport, ProductEvent

# Event names the frontend may send. Anything else is dropped, so a bug (or
# a hostile client) can't turn the events table into a free-text store.
ALLOWED_EVENTS: frozenset[str] = frozenset(
    {
        "page_view",
        "onboarding_started",
        "onboarding_step_done",
        "onboarding_completed",
        "onboarding_skipped",
        "sos_opened",
        "sos_submitted",
        "blood_request_started",
        "blood_request_submitted",
        "donor_response_sent",
        "donation_logged",
        "feedback_opened",
        "feedback_sent",
        "data_export_downloaded",
        "search_used",
        "offline_seen",
    }
)

_UUID = re.compile(r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")
_EMAIL = re.compile(r"[\w.+-]+@[\w-]+(\.[\w-]+)+")
# Long opaque strings (session ids, API keys, reset tokens). Bundle file
# names such as "RequestManagementDetail-Dq2.js" are kept: they are what
# makes a stack trace useful and they say nothing about a person.
_LONG_TOKEN = re.compile(r"(?<![A-Za-z0-9_\-])[A-Za-z0-9_\-]{24,}+(?!\.(?:js|mjs|css|tsx?|map)\b)")
_DIGITS = re.compile(r"\+?\d[\d\s-]{6,}\d")
_QUERY = re.compile(r"\?[^\s)\"']*")
_PATH_ID = re.compile(r"/(?:[0-9a-fA-F-]{8,}|\d+)(?=/|$)")


def scrub(text: str | None, limit: int) -> str | None:
    if text is None:
        return None
    out = _QUERY.sub("?…", text)
    out = _EMAIL.sub("<email>", out)
    out = _UUID.sub("<id>", out)
    out = _LONG_TOKEN.sub("<token>", out)
    out = _DIGITS.sub("<number>", out)
    return out[:limit]


def normalize_path(path: str | None) -> str | None:
    """Route pattern only: no query, no fragment, ids collapsed to ``:id``."""
    if not path:
        return None
    p = path.split("?", 1)[0].split("#", 1)[0]
    if not p.startswith("/"):
        return None
    p = _PATH_ID.sub("/:id", p)
    return p[:200]


def browser_family(user_agent: str | None) -> str | None:
    if not user_agent:
        return None
    ua = user_agent
    for name, token in (
        ("Edge", "Edg/"),
        ("Opera", "OPR/"),
        ("Samsung Internet", "SamsungBrowser/"),
        ("Chrome", "Chrome/"),
        ("Firefox", "Firefox/"),
        ("Safari", "Safari/"),
    ):
        if token in ua:
            return name
    return "Other"


def record_events(db: Session, role: str, events: list[dict[str, Any]]) -> int:
    rows = [
        ProductEvent(name=e["name"], path=normalize_path(e.get("path")), role=role)
        for e in events
        if e.get("name") in ALLOWED_EVENTS
    ]
    db.add_all(rows)
    return len(rows)


def fingerprint(kind: str, message: str, stack: str | None) -> str:
    # The first stack frame that points into our own bundle, minus line and
    # column numbers that shift with every build.
    frame = ""
    for line in (stack or "").splitlines()[1:6]:
        line = re.sub(r":\d+:\d+", "", line.strip())
        if line:
            frame = line
            break
    return hashlib.sha256(f"{kind}|{message}|{frame}".encode()).hexdigest()


def record_error(
    db: Session,
    *,
    kind: str,
    message: str,
    stack: str | None,
    path: str | None,
    release: str | None,
    user_agent: str | None,
) -> None:
    msg = scrub(message, 500) or "(no message)"
    stk = scrub(stack, 4000)
    fp = fingerprint(kind, msg, stk)
    now = utcnow()
    stmt = pg_insert(ClientErrorReport).values(
        fingerprint=fp,
        kind=kind,
        message=msg,
        stack=stk,
        path=normalize_path(path),
        release=(release or None) and release[:40],
        browser=browser_family(user_agent),
        occurrences=1,
        first_seen_at=now,
        last_seen_at=now,
    )
    stmt = stmt.on_conflict_do_update(
        index_elements=[ClientErrorReport.fingerprint],
        set_={
            "occurrences": ClientErrorReport.occurrences + 1,
            "last_seen_at": now,
            # A crash that comes back after being marked fixed reopens.
            "resolved_at": None,
            "path": stmt.excluded.path,
            "release": stmt.excluded.release,
            "browser": stmt.excluded.browser,
        },
    )
    db.execute(stmt)


def analytics_summary(db: Session, days: int = 30) -> dict[str, Any]:
    since = utcnow() - timedelta(days=days)
    by_event = db.execute(
        select(ProductEvent.name, func.count())
        .where(ProductEvent.created_at >= since)
        .group_by(ProductEvent.name)
        .order_by(func.count().desc())
    ).all()
    by_page = db.execute(
        select(ProductEvent.path, func.count())
        .where(ProductEvent.created_at >= since, ProductEvent.name == "page_view")
        .group_by(ProductEvent.path)
        .order_by(func.count().desc())
        .limit(15)
    ).all()
    by_role = db.execute(
        select(ProductEvent.role, func.count())
        .where(ProductEvent.created_at >= since)
        .group_by(ProductEvent.role)
        .order_by(func.count().desc())
    ).all()
    started = sum(c for n, c in by_event if n == "onboarding_started")
    completed = sum(c for n, c in by_event if n == "onboarding_completed")
    return {
        "days": days,
        "total_events": sum(c for _, c in by_event),
        "events": [{"name": n, "count": c} for n, c in by_event],
        "top_pages": [{"path": p or "(unknown)", "count": c} for p, c in by_page],
        "by_role": [{"role": r, "count": c} for r, c in by_role],
        "onboarding_completion_rate": (round(completed / started, 3) if started else None),
    }


def purge_old_events(db: Session, keep_days: int = 180) -> int:
    """Analytics are aggregate-only and kept for six months at most."""
    from sqlalchemy import delete

    cutoff = utcnow() - timedelta(days=keep_days)
    res = db.execute(delete(ProductEvent).where(ProductEvent.created_at < cutoff))
    return res.rowcount or 0
