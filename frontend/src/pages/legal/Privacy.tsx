import { Link } from "react-router-dom";

import LegalDocument, { type LegalSection } from "./LegalDocument";
import { OPERATOR_LABEL, OPERATOR_NAME, SUPPORT_EMAIL } from "../../lib/site";

/**
 * Privacy notice. Every statement here describes behaviour the code base
 * actually has (models, settings and endpoints are cited in
 * docs/LIFELINK_REDESIGN_AND_AUDIT_2026-12.md). It is written for the
 * software; the operator of a real deployment must add its legal entity,
 * lawful basis under its own jurisdiction and contact details, and have it
 * reviewed by counsel before going live.
 */
function Contact() {
  return SUPPORT_EMAIL ? (
    <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
  ) : (
    <strong>the administrator of this LifeLink service</strong>
  );
}

const SECTIONS: LegalSection[] = [
  {
    id: "who",
    title: "Who is responsible",
    body: (
      <>
        <p>
          LifeLink is software for coordinating blood requests between patients, their families, donors and hospitals.
          Your data is controlled by {OPERATOR_NAME ? <strong>{OPERATOR_NAME}</strong> : OPERATOR_LABEL}, which decides
          who may use it and answers your requests about it.
        </p>
        <p>
          Questions and requests: <Contact />.
        </p>
      </>
    ),
  },
  {
    id: "what",
    title: "What we store",
    body: (
      <>
        <p>Only what the role you signed up for needs:</p>
        <table>
          <thead>
            <tr>
              <th scope="col">Who</th>
              <th scope="col">Data</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Everyone</td>
              <td>Name, email, role, whether your email is verified. Your password is stored only as an Argon2id hash.</td>
            </tr>
            <tr>
              <td>Patients</td>
              <td>Blood group, date of birth, phone, address and city, medical notes you choose to add, an emergency contact.</td>
            </tr>
            <tr>
              <td>Donors</td>
              <td>
                Blood group, phone, city, last donation date, availability, weight, medical conditions you declare, alert
                preferences and, only if you switch it on, your location.
              </td>
            </tr>
            <tr>
              <td>Families</td>
              <td>Which patient you are linked to and the relationship you state.</td>
            </tr>
            <tr>
              <td>Hospital staff</td>
              <td>Facility name, licence number, phone, address and location, blood inventory and its change log.</td>
            </tr>
          </tbody>
        </table>
        <p>
          We also keep the records the service exists for: blood requests, emergencies (including the location you
          give), donor responses, donations, shipments and certificates, and documents you upload for identity or
          facility verification.
        </p>
      </>
    ),
  },
  {
    id: "use",
    title: "How it is used",
    body: (
      <ul>
        <li>To match a request with compatible donors and stock, using blood group, distance and availability.</li>
        <li>To check whether a donor is eligible to give again (for example, time since the last donation).</li>
        <li>To notify the right people in the app, by email and, where the operator has enabled it, by SMS.</li>
        <li>To verify donors' identity and hospitals' licences before they can take part in certain steps.</li>
        <li>To keep the service secure and to investigate misuse.</li>
      </ul>
    ),
  },
  {
    id: "sharing",
    title: "Who sees what",
    body: (
      <>
        <ul>
          <li>
            <strong>The donor map</strong> shows only donors who switched location sharing on. Each pin carries a blood
            group and a position rounded to about one kilometre. No name, phone or exact address.
          </li>
          <li>
            <strong>Hospitals</strong> see the requests and emergencies addressed to them and the information needed to
            act on them.
          </li>
          <li>
            <strong>Family members</strong> see a patient's requests only after the patient accepts the link, and lose
            access when it is revoked or expires.
          </li>
          <li>
            <strong>Donation certificates</strong> can be checked by anyone holding the certificate's link. The check
            shows the donor's name, the donation date, units, the hospital and whether the certificate is still valid.
          </li>
          <li>
            <strong>Administrators</strong> of this deployment can see accounts and records in order to verify,
            suspend or support them. Their actions are recorded in the audit log.
          </li>
        </ul>
        <p>
          We do not sell personal data and the app contains no advertising or third-party analytics trackers. LifeLink's
          own, opt-in usage analytics are described below.
        </p>
      </>
    ),
  },
  {
    id: "processors",
    title: "Services that may receive data",
    body: (
      <>
        <p>Depending on how the operator configures LifeLink:</p>
        <ul>
          <li>An email provider (SMTP) delivers verification, password-reset and alert emails.</li>
          <li>MSG91, an SMS gateway, delivers text alerts when SMS is enabled.</li>
          <li>S3-compatible object storage holds uploaded documents and certificate files; uploads are scanned for malware.</li>
          <li>
            Map tiles are loaded by your browser from OpenStreetMap's tile servers (or another tile server the operator
            sets), which therefore see your IP address when you open a map.
          </li>
          <li>A geocoding service may turn an emergency's typed location into coordinates, if the operator enables one.</li>
        </ul>
      </>
    ),
  },
  {
    id: "product",
    title: "Usage analytics, crash reports and feedback",
    body: (
      <>
        <p>All three are stored by LifeLink itself. No outside analytics or error-tracking company receives them.</p>
        <ul>
          <li>
            <strong>Usage analytics are off unless you turn them on</strong> (when you first sign in, or in Settings →
            Privacy &amp; data). An event records only its name (for example "page view"), the page's route with any
            IDs replaced, your role and the time. It never records your name, email, IP address, health details or
            anything you type, so it can't be traced back to you. Events are deleted after 180 days.
          </li>
          <li>
            <strong>Crash reports</strong> are sent when a page breaks. Before they're stored, email addresses, phone
            numbers, IDs and long tokens are removed from the error text, and the report isn't linked to your account.
            You can switch them off in Settings.
          </li>
          <li>
            <strong>Feedback</strong> you send is stored with your account so we can reply in the app. Please don't
            include patient names or medical details. If you delete your account, your feedback text is erased too.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "security",
    title: "Security",
    body: (
      <ul>
        <li>Sign-in uses a single httpOnly session cookie; there are no tracking cookies.</li>
        <li>
          Sessions end after inactivity: 12 hours for hospital staff and administrators, 14 days for other accounts,
          and every session ends after a fixed maximum regardless of activity.
        </li>
        <li>Changing or resetting your password signs out all your other sessions.</li>
        <li>Repeated sign-in attempts and other sensitive actions are rate-limited.</li>
        <li>
          Sensitive actions are written to an audit log with the time, the account, the IP address and browser. Each
          entry is chained to the previous one by a hash, so later edits are detectable.
        </li>
      </ul>
    ),
  },
  {
    id: "retention",
    title: "How long we keep it",
    body: (
      <>
        <p>
          Account, request, donation and certificate records are kept while your account exists, so your history and
          certificates stay valid. Live-update events are pruned after 72 hours. A donor location not refreshed for 90
          days is treated as out of date and no longer used for matching.
        </p>
        <p>
          The operator sets any longer-term retention schedule and must apply it in line with the law that applies to
          it.
        </p>
      </>
    ),
  },
  {
    id: "rights",
    title: "Your choices and rights",
    body: (
      <>
        <ul>
          <li>Edit your profile and alert preferences in Settings.</li>
          <li>Donors can switch off availability and location sharing at any time.</li>
          <li>Patients can revoke a family member's access at any time.</li>
          <li>
            <strong>Download your data</strong> any time in Settings → Privacy &amp; data. You get one file with your
            profile, requests, donations, notifications and settings.
          </li>
          <li>
            <strong>Delete your account</strong> in the same place. Your name, email, phone, address, medical notes,
            location, identity documents, notifications and settings are erased, and you're signed out everywhere.
            Records a hospital must keep (blood requests, donations and the audit log) stay, showing "Deleted user"
            instead of you. While you have an open request or emergency, or have agreed to donate for one, you'll be
            asked to close or withdraw from it first. Facility and administrator accounts are closed by an
            administrator.
          </li>
          <li>To correct something you can't edit yourself, contact <Contact />.</li>
        </ul>
        <p>
          Depending on where you live you may also have the right to complain to a data-protection authority (in India,
          the Data Protection Board under the DPDP Act, 2023).
        </p>
      </>
    ),
  },
  {
    id: "medical",
    title: "Not a medical service",
    body: (
      <p>
        LifeLink coordinates people and blood stock. It does not give medical advice. In a life-threatening emergency,
        call local emergency services first. See the <Link viewTransition to="/terms">Terms of use</Link>.
      </p>
    ),
  },
];

export default function Privacy() {
  return (
    <LegalDocument
      title="Privacy notice"
      updated="8 December 2026"
      intro={
        <p>
          This notice explains what LifeLink stores about you, why, who can see it and for how long. It describes how
          the software actually behaves. {OPERATOR_NAME ? `${OPERATOR_NAME} runs this service.` : null}
        </p>
      }
      sections={SECTIONS}
      sibling={{ to: "/terms", label: "Terms of use" }}
    />
  );
}
