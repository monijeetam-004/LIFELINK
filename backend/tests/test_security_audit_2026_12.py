"""Regression tests for the December 2026 security audit fixes.

1. The interactive API docs and OpenAPI schema are not served in production.
2. Public certificate verification is rate-limited per IP and rejects
   malformed codes before touching the database.
3. Configuration guards no longer rely on `assert` (stripped by `python -O`).
"""

from __future__ import annotations

import importlib
import pathlib

import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app

APP_DIR = pathlib.Path(__file__).resolve().parents[1] / "app"


# --- 1. API docs ------------------------------------------------------------


def test_docs_are_available_outside_production(client):
    assert not settings.is_production
    assert client.get("/openapi.json").status_code == 200
    assert client.get("/docs").status_code == 200


def test_docs_and_schema_are_not_served_in_production(monkeypatch):
    import app.main as main_module

    monkeypatch.setattr(type(settings), "is_production", property(lambda self: True))
    try:
        prod_main = importlib.reload(main_module)
        prod_app = prod_main.app
        assert prod_app.docs_url is None
        assert prod_app.redoc_url is None
        assert prod_app.openapi_url is None
        paths = {getattr(r, "path", None) for r in prod_app.routes}
        assert not {"/docs", "/redoc", "/openapi.json"} & paths
    finally:
        monkeypatch.undo()
        importlib.reload(main_module)


# --- 2. Certificate verification ------------------------------------------


def test_certificate_verify_is_rate_limited_per_ip(monkeypatch):
    monkeypatch.setattr(settings, "rl_certificate_verify_ip", (3, 600))
    c = TestClient(app, base_url="http://testserver")
    for _ in range(3):
        assert c.get("/certificates/verify/AAAAAAAAAAAAAAAAAAAAAA").status_code == 404
    r = c.get("/certificates/verify/AAAAAAAAAAAAAAAAAAAAAA")
    assert r.status_code == 429
    assert int(r.headers["Retry-After"]) > 0


@pytest.mark.parametrize(
    "code",
    [
        "x" * 65,  # longer than any real code
        "short",  # shorter than any real code
        "has%20space",  # outside the URL-safe alphabet
        "semi;colon00",
    ],
)
def test_certificate_verify_rejects_malformed_codes(client, code):
    assert client.get(f"/certificates/verify/{code}").status_code == 422


# --- 3. No assert-based configuration guards --------------------------------


@pytest.mark.parametrize("rel", ["services/sms/msg91.py", "core/graph.py"])
def test_configuration_guards_do_not_use_assert(rel):
    source = (APP_DIR / rel).read_text(encoding="utf-8")
    assert "\n        assert " not in source and "\n                assert " not in source


# --- 4. Tighter sessions for hospital staff and admins ---------------------


def _backdate(client, field: str, seconds: int) -> None:
    from datetime import timedelta

    from app.core.redis import redis_client
    from app.core.time import utcnow

    sid = client.cookies.get(settings.session_cookie_name)
    assert sid
    redis_client.hset(f"session:{sid}", field, (utcnow() - timedelta(seconds=seconds)).isoformat())


@pytest.mark.parametrize("role", ["HOSPITAL", "ADMIN"])
def test_privileged_session_ends_after_idle_limit(role):
    from tests.helpers import auth_client

    c, _ = auth_client(role)
    assert c.get("/auth/me").status_code == 200
    _backdate(c, "last_seen", settings.session_privileged_idle_seconds + 60)
    assert c.get("/auth/me").status_code == 401


def _password_set_long_ago(email: str) -> None:
    """So a backdated issued_at is not rejected as 'issued before the
    password changed' -- that would make these tests pass for the wrong reason."""
    from datetime import timedelta

    from sqlalchemy import update

    from app.core.time import utcnow
    from app.db.session import SessionLocal
    from app.models.user import User

    with SessionLocal() as db:
        long_ago = utcnow() - timedelta(days=400)
        db.execute(update(User).where(User.email == email).values(password_changed_at=long_ago))
        db.commit()


@pytest.mark.parametrize("role", ["HOSPITAL", "ADMIN"])
def test_privileged_session_ends_after_absolute_limit_even_if_active(role):
    from tests.helpers import auth_client

    c, email = auth_client(role)
    _password_set_long_ago(email)
    assert c.get("/auth/me").status_code == 200  # recent activity, so idle is fine
    _backdate(c, "issued_at", settings.session_privileged_absolute_seconds + 60)
    assert c.get("/auth/me").status_code == 401


@pytest.mark.parametrize("role", ["PATIENT", "DONOR", "FAMILY"])
def test_other_roles_keep_the_default_session_lifetime(role):
    from tests.helpers import auth_client

    c, email = auth_client(role)
    _password_set_long_ago(email)
    _backdate(c, "last_seen", settings.session_privileged_idle_seconds + 60)
    _backdate(c, "issued_at", settings.session_privileged_absolute_seconds + 60)
    assert c.get("/auth/me").status_code == 200


def test_activity_refreshes_last_seen():
    from app.core.redis import redis_client
    from tests.helpers import auth_client

    c, _ = auth_client("HOSPITAL")
    _backdate(c, "last_seen", 3600)
    sid = c.cookies.get(settings.session_cookie_name)
    before = redis_client.hget(f"session:{sid}", "last_seen")
    assert c.get("/auth/me").status_code == 200
    assert redis_client.hget(f"session:{sid}", "last_seen") > before
