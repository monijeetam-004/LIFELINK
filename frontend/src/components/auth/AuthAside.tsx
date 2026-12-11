import { useState } from "react";
import { Link } from "react-router-dom";
import { MapPinOff, MailCheck, ScrollText } from "lucide-react";

import { BLOOD_LABEL, BLOOD_TYPES, type BloodType } from "../../lib/domain";

/**
 * Red-cell compatibility by the standard ABO/Rh rule: a recipient can take
 * red cells whose A/B/RhD antigens are all present on their own cells. This
 * is a public reference chart for the sign-in screen (the authoritative
 * matrix from /matching/blood-compatibility needs a session). The unit test
 * pins every row to the textbook table.
 */
const ANTIGENS: Record<BloodType, string[]> = {
  O_NEG: [], O_POS: ["D"], A_NEG: ["A"], A_POS: ["A", "D"],
  B_NEG: ["B"], B_POS: ["B", "D"], AB_NEG: ["A", "B"], AB_POS: ["A", "B", "D"],
};
export function canReceive(recipient: BloodType, donor: BloodType): boolean {
  return ANTIGENS[donor].every((a) => ANTIGENS[recipient].includes(a));
}

/** Facts the code base actually enforces -- each one is checked in the audit report. */
const FACTS = [
  {
    icon: MailCheck,
    text: "Every account verifies its email before it can open a dashboard.",
  },
  {
    icon: MapPinOff,
    text: "Donors choose whether to appear on the map. Positions are rounded and carry no name.",
  },
  {
    icon: ScrollText,
    text: "Sensitive actions are written to a hash-chained audit log that shows tampering.",
  },
];

function CompatibilityMatrix() {
  const [recipient, setRecipient] = useState<BloodType>("A_POS");
  const count = BLOOD_TYPES.filter((d) => canReceive(recipient, d)).length;
  return (
    <figure className="mt-10" aria-labelledby="compat-caption">
      <figcaption id="compat-caption" className="flex items-baseline justify-between gap-4">
        <span className="text-label-caps font-label-caps uppercase text-inverse-on-surface/60">Who can receive from whom</span>
        <span className="font-mono text-[12px] text-inverse-on-surface/60">red cells · ABO/Rh</span>
      </figcaption>
      <div className="mt-4 grid grid-cols-[auto_repeat(8,minmax(0,1fr))] gap-[3px] text-center" role="group" aria-label="Choose a recipient blood group">
        <span />
        <span className="col-span-8 pb-1 text-left font-mono text-[10px] uppercase tracking-[0.12em] text-inverse-on-surface/70">donor →</span>
        <span className="pr-3 text-right font-mono text-[10px] uppercase tracking-[0.12em] text-inverse-on-surface/70">recip.</span>
        {BLOOD_TYPES.map((d) => (
          <span key={d} className="font-mono text-[11px] text-inverse-on-surface/55 pb-1">{BLOOD_LABEL[d]}</span>
        ))}
        {BLOOD_TYPES.map((r) => {
          const active = r === recipient;
          return (
            <div key={r} className="contents">
              <button
                type="button"
                onClick={() => setRecipient(r)}
                onMouseEnter={() => setRecipient(r)}
                onFocus={() => setRecipient(r)}
                aria-pressed={active}
                className={`font-mono text-[12px] pr-3 text-right rounded-sm transition-colors duration-base ${active ? "text-white" : "text-inverse-on-surface/55 hover:text-white"}`}
              >
                {BLOOD_LABEL[r]}
              </button>
              {BLOOD_TYPES.map((d) => {
                const ok = canReceive(r, d);
                return (
                  <span
                    key={d}
                    aria-hidden="true"
                    className={`h-5 rounded-[3px] transition-[background-color,opacity] duration-base ease-out ${
                      ok ? (active ? "bg-primary-container" : "bg-primary-container/35") : active ? "bg-white/10" : "bg-white/[0.04]"
                    }`}
                  />
                );
              })}
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-body-sm text-inverse-on-surface/75" aria-live="polite">
        A <span className="font-mono text-white">{BLOOD_LABEL[recipient]}</span> recipient can receive red cells from{" "}
        <span className="font-mono text-white">{count}</span> of 8 groups.
      </p>
    </figure>
  );
}

export default function AuthAside({ variant = "full" }: { variant?: "full" | "compact" }) {
  return (
    <aside className="relative hidden lg:flex lg:w-[44%] xl:w-[40%] flex-col justify-between bg-inverse-surface text-inverse-on-surface p-12 xl:p-14">
      <Link viewTransition to="/" className="flex items-center gap-3 self-start">
        <img alt="" aria-hidden="true" className="h-9 w-9" src="/brand/lifelink-logo.svg" />
        <span className="text-[22px] font-bold tracking-tight text-white">LifeLink</span>
      </Link>

      <div className="max-w-md">
        <p className="text-label-caps font-label-caps uppercase text-inverse-primary">Blood request coordination</p>
        <h1 className="mt-4 text-[34px] leading-[1.15] font-bold tracking-tight text-white">
          Patients, donors and hospitals on one shared record.
        </h1>
        {variant === "full" && <CompatibilityMatrix />}
        <ul className="mt-10 space-y-4">
          {FACTS.map(({ icon: Glyph, text }) => (
            <li key={text} className="flex gap-3 text-body-md text-inverse-on-surface/80">
              <Glyph aria-hidden="true" className="h-[18px] w-[18px] mt-0.5 shrink-0 text-inverse-primary" strokeWidth={1.75} />
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </div>

      <nav aria-label="Legal" className="flex gap-5 text-body-sm text-inverse-on-surface/60">
        <Link viewTransition className="hover:text-white underline-offset-4 hover:underline" to="/terms">Terms</Link>
        <Link viewTransition className="hover:text-white underline-offset-4 hover:underline" to="/privacy">Privacy</Link>
        <Link viewTransition className="hover:text-white underline-offset-4 hover:underline" to="/help">Help</Link>
      </nav>
    </aside>
  );
}
