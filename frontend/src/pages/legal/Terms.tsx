import { Link } from "react-router-dom";

import LegalDocument, { type LegalSection } from "./LegalDocument";
import { OPERATOR_LABEL, SUPPORT_EMAIL } from "../../lib/site";

/**
 * Terms of use for the LifeLink software. Plain-language rules that match
 * what the app enforces. The operator of a real deployment must add its legal
 * entity, governing law and liability terms, reviewed by counsel.
 */
const SECTIONS: LegalSection[] = [
  {
    id: "service",
    title: "What LifeLink is",
    body: (
      <>
        <p>
          LifeLink helps patients, families, donors and hospitals coordinate blood requests, emergencies, donations and
          transfers of stock. It is run by {OPERATOR_LABEL}.
        </p>
        <p>
          <strong>LifeLink is not a medical provider and not an emergency service.</strong> It cannot guarantee that a
          donor or a unit of blood will be found in time. In a life-threatening situation, call local emergency services
          first.
        </p>
      </>
    ),
  },
  {
    id: "accounts",
    title: "Your account",
    body: (
      <ul>
        <li>Use your real name and an email address you control. You must verify it before using a dashboard.</li>
        <li>Choose the role that matches what you do. Administrator accounts are created only by the operator.</li>
        <li>Keep your password to yourself. Hospital staff should sign out of shared workstations.</li>
        <li>Tell the operator straight away if you think someone else has used your account.</li>
        <li>
          You can delete your account yourself in Settings → Privacy &amp; data once nothing you started is still open.
          Records hospitals must keep stay, without your name.
        </li>
      </ul>
    ),
  },
  {
    id: "honesty",
    title: "Accurate information",
    body: (
      <>
        <p>People act on what you enter, sometimes urgently. So:</p>
        <ul>
          <li>Patients and families: describe requests and emergencies truthfully, including urgency and location.</li>
          <li>Donors: keep availability and health declarations current, and only accept a request you can attend.</li>
          <li>Hospitals: keep inventory figures accurate and record donations and transfers when they happen.</li>
          <li>Upload only your own documents, or documents you are authorised to share, for verification.</li>
        </ul>
      </>
    ),
  },
  {
    id: "donors",
    title: "Donating",
    body: (
      <p>
        Accepting a request is a commitment to attend, not a medical clearance. The hospital decides on the day whether
        you can donate, after its own screening. Eligibility shown in LifeLink is guidance based on what you declared.
        Donation is voluntary and unpaid: LifeLink never pays donors and never takes payment from anyone.
      </p>
    ),
  },
  {
    id: "acceptable-use",
    title: "What is not allowed",
    body: (
      <ul>
        <li>False or test emergencies on a live deployment.</li>
        <li>Contacting donors or patients outside the purpose of a request, or selling blood or donor contacts.</li>
        <li>Trying to reach data your role does not allow, scraping, or getting round rate limits.</li>
        <li>Interfering with the service or other people's accounts.</li>
      </ul>
    ),
  },
  {
    id: "suspension",
    title: "Verification and suspension",
    body: (
      <p>
        Administrators may verify, decline or revoke identity and facility checks, revoke certificates issued in error,
        and suspend accounts that break these terms or put people at risk. Suspensions and their reasons are recorded in
        the audit log.
      </p>
    ),
  },
  {
    id: "records",
    title: "Records and certificates",
    body: (
      <p>
        Donation certificates are issued after the hospital confirms the donation. Anyone with a certificate's link can
        check that it is genuine. Records may be kept after a request closes so that history and certificates remain
        verifiable, as described in the <Link viewTransition to="/privacy">Privacy notice</Link>.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes and contact",
    body: (
      <p>
        These terms may change as the service changes; the date at the top shows the latest version. Questions:{" "}
        {SUPPORT_EMAIL ? <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> : <strong>the administrator of this LifeLink service</strong>}.
      </p>
    ),
  },
];

export default function Terms() {
  return (
    <LegalDocument
      title="Terms of use"
      updated="8 December 2026"
      intro={<p>The rules for using LifeLink, in plain language. By creating an account you agree to them.</p>}
      sections={SECTIONS}
      sibling={{ to: "/privacy", label: "Privacy notice" }}
    />
  );
}
