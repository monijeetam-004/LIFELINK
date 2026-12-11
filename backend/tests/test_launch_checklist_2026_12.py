"""Launch checklist (Dec 2026): onboarding, privacy choices, data export,
account deletion, beta feedback, opt-in analytics and crash reports."""

from __future__ import annotations

import uuid

from fastapi.testclient import TestClient
from sqlalchemy import select

from app.db.session import SessionLocal
from app.main import app
from app.models.audit_log import AuditLog
from app.models.product import ClientErrorReport, ProductEvent
from app.models.user import User
from app.services import telemetry_service
from tests.helpers import _PW, auth_client

CONFIRM = {"password": _PW, "confirmation": "DELETE"}


def _user(email: str) -> User:
    db = SessionLocal()
    try:
        return db.scalar(select(User).where(User.email == email))
    finally:
        db.close()


def _by_id(uid: str) -> User:
    db = SessionLocal()
    try:
        return db.get(User, uuid.UUID(uid))
    finally:
        db.close()


# --- onboarding -------------------------------------------------------------


def test_new_user_sees_onboarding_until_finished() -> None:
    c, _ = auth_client("DONOR")
    me = c.get("/auth/me").json()
    assert me["onboarding_completed_at"] is None
    assert me["analytics_consent"] is None
    assert me["crash_reports_enabled"] is True
    assert me["is_beta_tester"] is False

    r = c.post("/account/onboarding", json={"outcome": "completed"})
    assert r.status_code == 200
    first = r.json()["onboarding_completed_at"]
    assert first is not None
    # Idempotent: a second call doesn't move the timestamp.
    assert c.post("/account/onboarding", json={"outcome": "skipped"}).json()[
        "onboarding_completed_at"
    ] == first


def test_onboarding_outcome_is_validated() -> None:
    c, _ = auth_client("PATIENT")
    assert c.post("/account/onboarding", json={"outcome": "maybe"}).status_code == 422


# --- privacy ----------------------------------------------------------------


def test_privacy_choices_are_saved_and_audited() -> None:
    c, email = auth_client("PATIENT")
    body = {"analytics_consent": True, "crash_reports_enabled": False}
    r = c.put("/account/privacy", json=body)
    assert r.status_code == 200
    assert r.json()["analytics_consent"] is True
    assert r.json()["crash_reports_enabled"] is False
    u = _user(email)
    assert u.analytics_consent_at is not None
    db = SessionLocal()
    try:
        assert db.scalar(
            select(AuditLog).where(
                AuditLog.action == "user.privacy_updated", AuditLog.target_id == u.id
            )
        )
    finally:
        db.close()


# --- export -----------------------------------------------------------------


def test_export_contains_my_data_and_no_secrets() -> None:
    c, email = auth_client("DONOR")
    c.put("/donors/me", json={"blood_type": "O_NEG", "city": "Vellore", "phone": "+91 90000 00000"})
    r = c.get("/account/export")
    assert r.status_code == 200
    assert "attachment" in r.headers["content-disposition"]
    assert r.headers["cache-control"] == "no-store"
    data = r.json()
    assert data["account"]["email"] == email
    assert data["donor_profile"]["city"] == "Vellore"
    body = r.text
    assert "password_hash" not in body
    assert "$argon2" not in body


def test_export_requires_sign_in() -> None:
    anon = TestClient(app, base_url="http://testserver")
    assert anon.get("/account/export").status_code == 401


# --- deletion ---------------------------------------------------------------


def test_delete_account_erases_personal_data_and_blocks_sign_in() -> None:
    c, email = auth_client("DONOR")
    c.put("/donors/me", json={"blood_type": "O_NEG", "city": "Vellore", "phone": "+91 90000 00000"})
    c.post("/feedback", json={"category": "IDEA", "message": "My phone is 9000000000"})
    uid = c.get("/auth/me").json()["id"]

    assert c.get("/account/deletion").json() == {"can_delete": True, "blockers": []}

    # Wrong confirmation word / wrong password are refused.
    wrong_word = {"password": _PW, "confirmation": "yes"}
    wrong_pw = {"password": "nope", "confirmation": "DELETE"}
    assert c.post("/account/delete", json=wrong_word).status_code == 400
    assert c.post("/account/delete", json=wrong_pw).status_code == 401

    r = c.post("/account/delete", json={"password": _PW, "confirmation": "delete"})
    assert r.status_code == 204

    u = _by_id(uid)
    assert u.deleted_at is not None and u.is_active is False
    assert u.full_name == "Deleted user"
    assert email not in u.email and u.email.startswith("deleted-")

    # The session is gone and the old credentials no longer work.
    assert c.get("/auth/me").status_code == 401
    fresh = TestClient(app, base_url="http://testserver")
    fresh.headers["Origin"] = "http://localhost:5173"
    assert fresh.post("/auth/login", json={"email": email, "password": _PW}).status_code == 401

    db = SessionLocal()
    try:
        from app.models.product import ProductFeedback
        from app.models.profile import DonorProfile

        prof = db.scalar(select(DonorProfile).where(DonorProfile.user_id == u.id))
        assert prof.phone is None and prof.city is None and prof.is_available is False
        fb = db.scalars(select(ProductFeedback)).all()
        assert fb and all(f.user_id is None and "9000000000" not in f.message for f in fb)
        entry = db.scalar(select(AuditLog).where(AuditLog.action == "user.account_deleted"))
        assert entry is not None and entry.target_id == u.id
    finally:
        db.close()

    # The address is free to register again.
    again = TestClient(app, base_url="http://testserver")
    again.headers["Origin"] = "http://localhost:5173"
    r = again.post(
        "/auth/register",
        json={"full_name": "Back Again", "email": email, "password": "correct horse battery",
              "role": "DONOR"},
    )
    assert r.status_code == 201, r.text


def test_open_blood_request_blocks_deletion() -> None:
    c, _ = auth_client("PATIENT")
    rid = c.post("/blood-requests", json={"blood_type": "A_POS"}).json()["id"]
    status = c.get("/account/deletion").json()
    assert status["can_delete"] is False
    assert any("blood request" in b for b in status["blockers"])
    r = c.post("/account/delete", json=CONFIRM)
    assert r.status_code == 409
    c.post(f"/blood-requests/{rid}/cancel", json={"reason": "found elsewhere"})
    assert c.get("/account/deletion").json()["can_delete"] is True


def test_facility_accounts_cannot_self_delete() -> None:
    c, _ = auth_client("HOSPITAL")
    status = c.get("/account/deletion").json()
    assert status["can_delete"] is False
    assert c.post("/account/delete", json=CONFIRM).status_code == 409


def test_deleted_account_cannot_be_reactivated_by_admin() -> None:
    c, _ = auth_client("FAMILY")
    uid = c.get("/auth/me").json()["id"]
    assert c.post("/account/delete", json=CONFIRM).status_code == 204
    admin, _ = auth_client("ADMIN")
    assert admin.post(f"/admin/users/{uid}/reactivate").status_code == 409


# --- feedback & beta --------------------------------------------------------


def test_feedback_round_trip_and_admin_triage_notifies_author() -> None:
    c, _ = auth_client("PATIENT")
    r = c.post(
        "/feedback",
        json={"category": "BUG", "message": "Map does not load", "path": "/patient/abc?x=secret"},
    )
    assert r.status_code == 201
    fid = r.json()["id"]
    assert r.json()["path"] == "/patient/abc"

    assert c.get("/admin/feedback").status_code == 403
    admin, _ = auth_client("ADMIN")
    lst = admin.get("/admin/feedback").json()
    assert lst["counts"]["NEW"] == 1 and lst["items"][0]["id"] == fid

    r = admin.patch(
        f"/admin/feedback/{fid}", json={"status": "DONE", "admin_note": "Fixed in 1.4"}
    )
    assert r.status_code == 200 and r.json()["status"] == "DONE"
    notes = c.get("/notifications").json()
    items = notes["items"] if isinstance(notes, dict) else notes
    assert any(n["type"] == "feedback.status_changed" for n in items)


def test_feedback_is_validated() -> None:
    c, _ = auth_client("DONOR")
    assert c.post("/feedback", json={"category": "BUG", "message": "x"}).status_code == 422
    rant = {"category": "RANT", "message": "hello there"}
    assert c.post("/feedback", json=rant).status_code == 422


def test_admin_can_invite_beta_tester() -> None:
    c, _ = auth_client("DONOR")
    uid = c.get("/auth/me").json()["id"]
    admin, _ = auth_client("ADMIN")
    assert c.put(f"/admin/users/{uid}/beta", json={"is_beta_tester": True}).status_code == 403
    r = admin.put(f"/admin/users/{uid}/beta", json={"is_beta_tester": True})
    assert r.status_code == 200 and r.json()["is_beta_tester"] is True
    assert c.get("/auth/me").json()["is_beta_tester"] is True
    fb = c.post("/feedback", json={"category": "IDEA", "message": "Dark mode please"}).json()
    assert fb["is_beta"] is True


# --- analytics --------------------------------------------------------------


def test_events_are_dropped_without_consent() -> None:
    c, _ = auth_client("DONOR")
    r = c.post("/telemetry/events", json={"events": [{"name": "page_view", "path": "/donor"}]})
    assert r.status_code == 202 and r.json()["accepted"] == 0
    c.put("/account/privacy", json={"analytics_consent": False})
    r = c.post("/telemetry/events", json={"events": [{"name": "page_view"}]})
    assert r.json()["accepted"] == 0


def test_events_with_consent_store_no_identity() -> None:
    c, _ = auth_client("DONOR")
    c.put("/account/privacy", json={"analytics_consent": True})
    rid = str(uuid.uuid4())
    r = c.post(
        "/telemetry/events",
        json={"events": [
            {"name": "page_view", "path": f"/hospital/requests/{rid}?token=abc"},
            {"name": "not_allowed_event", "path": "/x"},
        ]},
    )
    assert r.json()["accepted"] == 1
    db = SessionLocal()
    try:
        rows = db.scalars(select(ProductEvent)).all()
        assert len(rows) == 1
        assert rows[0].path == "/hospital/requests/:id"
        assert rows[0].role == "DONOR"
        assert not hasattr(rows[0], "user_id")
    finally:
        db.close()
    admin, _ = auth_client("ADMIN")
    s = admin.get("/admin/product-analytics").json()
    assert s["total_events"] == 1 and s["consented_users"] == 1


# --- crash reports ----------------------------------------------------------


def test_crash_reports_are_scrubbed_and_grouped() -> None:
    anon = TestClient(app, base_url="http://testserver")
    anon.headers["Origin"] = "http://localhost:5173"
    body = {
        "kind": "render",
        "message": (
            "Cannot read 'x' of undefined for priya@example.com "
            "id 3f1c1a2e-1111-4222-8333-444455556666"
        ),
        "stack": "TypeError: boom\n    at Dashboard (https://app/assets/index-abc.js:10:20)",
        "path": "/patient/requests/3f1c1a2e-1111-4222-8333-444455556666?email=priya@example.com",
        "release": "1.4.0",
    }
    assert anon.post("/telemetry/errors", json=body).status_code == 202
    body["stack"] = body["stack"].replace(":10:20", ":11:5")  # new build, same bug
    assert anon.post("/telemetry/errors", json=body).status_code == 202
    db = SessionLocal()
    try:
        reps = db.scalars(select(ClientErrorReport)).all()
        assert len(reps) == 1
        rep = reps[0]
        assert rep.occurrences == 2
        assert "priya@" not in rep.message and "<email>" in rep.message
        assert "3f1c1a2e" not in rep.message
        assert rep.path == "/patient/requests/:id"
    finally:
        db.close()
    admin, _ = auth_client("ADMIN")
    lst = admin.get("/admin/client-errors").json()
    assert len(lst) == 1
    assert admin.post(f"/admin/client-errors/{lst[0]['id']}/resolve").status_code == 200
    assert admin.get("/admin/client-errors").json() == []


def test_crash_reports_respect_opt_out() -> None:
    c, _ = auth_client("PATIENT")
    c.put("/account/privacy", json={"crash_reports_enabled": False})
    r = c.post("/telemetry/errors", json={"kind": "uncaught", "message": "boom"})
    assert r.json() == {"recorded": False}


def test_crash_report_kind_is_validated() -> None:
    anon = TestClient(app, base_url="http://testserver")
    anon.headers["Origin"] = "http://localhost:5173"
    bad = {"kind": "<script>", "message": "x"}
    assert anon.post("/telemetry/errors", json=bad).status_code == 422


def test_scrubber_unit() -> None:
    raw = "call +91 98765 43210 or a@b.co token abcdefghijklmnopqrstuvwxyz123"
    out = telemetry_service.scrub(raw, 500)
    assert "98765" not in out and "a@b.co" not in out and "abcdefghijklmnop" not in out
