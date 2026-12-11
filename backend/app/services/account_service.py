"""Self-service account lifecycle (launch checklist, Dec 2026).

* ``export_user_data``  -- everything LifeLink holds about the signed-in
  user, as one JSON document (right of access under India's DPDP Act 2023
  and GDPR art. 15/20).
* ``deletion_blockers`` / ``delete_account`` -- right to erasure.

Why deletion erases instead of removing the row
-----------------------------------------------
The audit log is append-only and hash-chained (app/core/audit_guard.py), and
blood requests, donations and transfusion pathways are clinical records that
the hospital must keep. A hard ``DELETE FROM users`` would either be refused
by the audit guard or cascade into those records. So the account row stays,
but every field that identifies the person is overwritten, all their
personal-only data (profiles, notifications, preferences, tokens, identity
documents) is erased, the account can never sign in again, and the email
address is freed so they can register again later if they want.

What blocks deletion
--------------------
Things that would leave someone else stranded: an open emergency or blood
request the user filed, or an accepted donor commitment on one that is still
open. Facility (HOSPITAL) and ADMIN accounts are organisational and are closed
by an administrator instead.
"""

from __future__ import annotations

import secrets
import uuid
from datetime import date, datetime
from decimal import Decimal
from enum import Enum
from typing import Any

from fastapi import Request
from sqlalchemy import delete, or_, select, update
from sqlalchemy.orm import Session

from app.core import storage
from app.core.request_lifecycle import OPEN_STATUSES
from app.core.security import hash_password
from app.core.time import utcnow
from app.models.appointment import DonorAppointment
from app.models.blood_request import BloodRequest, DonorResponse
from app.models.certificate import Certificate
from app.models.donation import Donation
from app.models.email_verification_token import EmailVerificationToken
from app.models.emergency import Emergency, EmergencyResponse
from app.models.enums import (
    EMERGENCY_OPEN_STATUSES,
    AppointmentStatus,
    DonorAvailabilityState,
    DonorResponseStatus,
    FamilyLinkStatus,
)
from app.models.family import FamilyLink
from app.models.notification import Notification
from app.models.notification_preference import NotificationPreference
from app.models.password_reset_otp import PasswordResetOTP
from app.models.product import ProductFeedback
from app.models.profile import DonorProfile, PatientProfile
from app.models.user import User, UserRole
from app.models.verification import VerificationRequest
from app.services import audit_service, session_service

ERASED_NAME = "Deleted user"
ERASED_EMAIL_DOMAIN = "erased.lifelink.example.com"
ERASED_FEEDBACK = "[removed when the account was deleted]"

# Columns that are never exported: secrets, and internal bookkeeping that
# says nothing about the person.
_EXPORT_EXCLUDE = {"password_hash", "token_hash", "otp_hash", "idempotency_key", "storage_key"}

EXPORT_FORMAT_VERSION = 1


def _plain(value: Any) -> Any:
    if isinstance(value, uuid.UUID):
        return str(value)
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, Enum):
        return value.value
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, list):
        return [_plain(v) for v in value]
    if isinstance(value, dict):
        return {k: _plain(v) for k, v in value.items()}
    return value


def _row(obj: Any) -> dict[str, Any]:
    return {
        c.key: _plain(getattr(obj, c.key))
        for c in obj.__table__.columns
        if c.key not in _EXPORT_EXCLUDE
    }


def _rows(db: Session, stmt: Any) -> list[dict[str, Any]]:
    return [_row(o) for o in db.scalars(stmt).all()]


def export_user_data(db: Session, user: User) -> dict[str, Any]:
    uid = user.id
    patient = db.scalar(select(PatientProfile).where(PatientProfile.user_id == uid))
    donor = db.scalar(select(DonorProfile).where(DonorProfile.user_id == uid))
    prefs = db.scalar(select(NotificationPreference).where(NotificationPreference.user_id == uid))
    verifications = db.scalars(
        select(VerificationRequest).where(VerificationRequest.user_id == uid)
    ).all()
    return {
        "format_version": EXPORT_FORMAT_VERSION,
        "exported_at": utcnow().isoformat(),
        "note": (
            "Everything LifeLink stores about your account. Identity documents are "
            "listed by file name only; download them from the verification page."
        ),
        "account": _row(user),
        "patient_profile": _row(patient) if patient else None,
        "donor_profile": _row(donor) if donor else None,
        "notification_preferences": _row(prefs) if prefs else None,
        "blood_requests": _rows(
            db,
            select(BloodRequest)
            .where(or_(BloodRequest.requester_user_id == uid, BloodRequest.patient_user_id == uid))
            .order_by(BloodRequest.created_at),
        ),
        "emergencies": _rows(
            db,
            select(Emergency)
            .where(or_(Emergency.created_by_user_id == uid, Emergency.patient_user_id == uid))
            .order_by(Emergency.created_at),
        ),
        "donor_responses": _rows(
            db, select(DonorResponse).where(DonorResponse.donor_user_id == uid)
        ),
        "emergency_responses": _rows(
            db, select(EmergencyResponse).where(EmergencyResponse.responder_user_id == uid)
        ),
        "donations": _rows(
            db, select(Donation).where(Donation.donor_user_id == uid).order_by(Donation.created_at)
        ),
        "certificates": _rows(db, select(Certificate).where(Certificate.donor_user_id == uid)),
        "appointments": _rows(
            db, select(DonorAppointment).where(DonorAppointment.donor_user_id == uid)
        ),
        "family_links": _rows(
            db,
            select(FamilyLink).where(
                or_(FamilyLink.family_user_id == uid, FamilyLink.patient_user_id == uid)
            ),
        ),
        "identity_verifications": [
            {
                **{k: v for k, v in _row(v).items() if k != "documents"},
                "documents": [
                    {"filename": d.get("filename"), "content_type": d.get("content_type")}
                    for d in (v.documents or [])
                    if isinstance(d, dict)
                ],
            }
            for v in verifications
        ],
        "notifications": _rows(
            db,
            select(Notification)
            .where(Notification.user_id == uid)
            .order_by(Notification.created_at.desc())
            .limit(1000),
        ),
        "feedback": _rows(db, select(ProductFeedback).where(ProductFeedback.user_id == uid)),
    }


def deletion_blockers(db: Session, user: User) -> list[str]:
    """Plain-language reasons the account can't be deleted yet (empty = OK)."""
    if user.role in (UserRole.HOSPITAL, UserRole.ADMIN):
        return [
            "Facility and administrator accounts are closed by a LifeLink administrator, "
            "so records the facility is responsible for stay with the facility. "
            "Contact support to close this account."
        ]
    uid = user.id
    reasons: list[str] = []
    open_emergencies = db.scalar(
        select(Emergency.id).where(
            Emergency.created_by_user_id == uid,
            Emergency.status.in_(EMERGENCY_OPEN_STATUSES),
        ).limit(1)
    )
    if open_emergencies:
        reasons.append("You have an emergency that is still open. Resolve or cancel it first.")
    open_requests = db.scalar(
        select(BloodRequest.id).where(
            or_(BloodRequest.requester_user_id == uid, BloodRequest.patient_user_id == uid),
            BloodRequest.status.in_(OPEN_STATUSES),
        ).limit(1)
    )
    if open_requests:
        reasons.append(
            "You have a blood request that is still open. Cancel it or wait until it closes."
        )
    accepted_request = db.scalar(
        select(DonorResponse.id)
        .join(BloodRequest, BloodRequest.id == DonorResponse.request_id)
        .where(
            DonorResponse.donor_user_id == uid,
            DonorResponse.status == DonorResponseStatus.ACCEPTED,
            BloodRequest.status.in_(OPEN_STATUSES),
        )
        .limit(1)
    )
    accepted_emergency = db.scalar(
        select(EmergencyResponse.id)
        .join(Emergency, Emergency.id == EmergencyResponse.emergency_id)
        .where(
            EmergencyResponse.responder_user_id == uid,
            EmergencyResponse.status == DonorResponseStatus.ACCEPTED,
            Emergency.status.in_(EMERGENCY_OPEN_STATUSES),
        )
        .limit(1)
    )
    if accepted_request or accepted_emergency:
        reasons.append(
            "You've agreed to donate for a request that is still open. Withdraw from it "
            "first so the hospital can find someone else."
        )
    return reasons


def _erase_identity_documents(db: Session, uid: uuid.UUID) -> int:
    removed = 0
    stmt = select(VerificationRequest).where(VerificationRequest.user_id == uid)
    for v in db.scalars(stmt).all():
        for d in v.documents or []:
            key = d.get("key") if isinstance(d, dict) else None
            if key:
                try:
                    storage.delete_key(key)
                    removed += 1
                except Exception:  # noqa: BLE001 -- storage outage must not block erasure
                    pass
        v.documents = []
        v.note = None
    # Donation certificate PDFs print the donor's name. The certificate row
    # stays (its public verify code keeps working and now shows the erased
    # name); the rendered PDF is removed.
    cert_keys = select(Certificate.storage_key).where(Certificate.donor_user_id == uid)
    for key in db.scalars(cert_keys).all():
        try:
            storage.delete_key(key)
            removed += 1
        except Exception:  # noqa: BLE001
            pass
    return removed


def delete_account(db: Session, user: User, request: Request | None = None) -> None:
    """Erase the account. Caller must have checked ``deletion_blockers``."""
    uid = user.id
    now = utcnow()

    patient = db.scalar(select(PatientProfile).where(PatientProfile.user_id == uid))
    if patient:
        for f in (
            "date_of_birth", "phone", "address", "city", "medical_notes",
            "emergency_contact_name", "emergency_contact_phone", "blood_type",
        ):
            setattr(patient, f, None)

    donor = db.scalar(select(DonorProfile).where(DonorProfile.user_id == uid))
    if donor:
        for f in (
            "phone", "city", "latitude", "longitude", "medical_conditions",
            "availability_note", "weight_kg", "location_updated_at",
        ):
            setattr(donor, f, None)
        donor.share_location = False
        donor.is_available = False
        donor.availability_state = DonorAvailabilityState.UNAVAILABLE

    documents_removed = _erase_identity_documents(db, uid)

    db.execute(delete(Notification).where(Notification.user_id == uid))
    db.execute(delete(NotificationPreference).where(NotificationPreference.user_id == uid))
    db.execute(delete(EmailVerificationToken).where(EmailVerificationToken.user_id == uid))
    db.execute(delete(PasswordResetOTP).where(PasswordResetOTP.user_id == uid))
    db.execute(
        update(FamilyLink)
        .where(
            or_(FamilyLink.family_user_id == uid, FamilyLink.patient_user_id == uid),
            FamilyLink.status.in_([FamilyLinkStatus.PENDING, FamilyLinkStatus.ACCEPTED]),
        )
        .values(status=FamilyLinkStatus.REVOKED, expires_at=None)
    )
    db.execute(
        update(DonorAppointment)
        .where(
            DonorAppointment.donor_user_id == uid,
            DonorAppointment.status.in_([AppointmentStatus.REQUESTED, AppointmentStatus.CONFIRMED]),
        )
        .values(status=AppointmentStatus.CANCELLED)
    )
    db.execute(
        update(ProductFeedback)
        .where(ProductFeedback.user_id == uid)
        .values(user_id=None, message=ERASED_FEEDBACK)
    )

    user.full_name = ERASED_NAME
    user.email = f"deleted-{uid.hex}@{ERASED_EMAIL_DOMAIN}"
    user.password_hash = hash_password(secrets.token_urlsafe(32))
    user.password_changed_at = now
    user.is_active = False
    user.is_email_verified = False
    user.analytics_consent = None
    user.analytics_consent_at = None
    user.deleted_at = now
    db.flush()

    session_service.delete_user_sessions(uid)
    # The audit entry records THAT the account was erased, never who it was.
    audit_service.record(
        db,
        "user.account_deleted",
        actor_user_id=uid,
        target_type="user",
        target_id=uid,
        request=request,
        meta={"documents_removed": documents_removed},
    )
