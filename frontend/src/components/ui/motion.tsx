/**
 * Small, dependency-free motion components (December 2026 redesign).
 * The animation itself lives in index.css ("motion layer"); these only
 * render the markup and respect reduced motion.
 */
import { useId, useRef, useState, type ReactNode } from "react";
import { prefersReducedMotion, useScrollProgressFallback, useTilt } from "../../lib/motion";

/** Placeholder block with a soft sweep while data loads. */
export function Skeleton({ className = "", lines }: { className?: string; lines?: number }) {
  if (lines && lines > 1) {
    return (
      <div className={`space-y-2 ${className}`} aria-hidden="true">
        {Array.from({ length: lines }, (_, i) => (
          <div key={i} className="skeleton h-3" style={{ width: `${i === lines - 1 ? 60 : 100 - i * 6}%` }} />
        ))}
      </div>
    );
  }
  return <div aria-hidden="true" className={`skeleton ${className}`} />;
}

/** A checkmark that draws itself: used once a real server action succeeded. */
export function DrawnCheck({ size = 20, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={`drawn-check ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M7.5 12.5l3 3 6-6.5" />
    </svg>
  );
}

/** Three pulsing dots: "the system is working on it" (matching, searching). */
export function TypingDots({ label, className = "" }: { label: string; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`} role="status">
      <span className="typing-dots" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      <span>{label}</span>
    </span>
  );
}

/**
 * Text that arrives word by word, like a dispatcher reading it out. The full
 * text is in the accessibility tree immediately; only the visuals stream.
 */
export function StreamText({ text, className = "", wordMs = 28 }: { text: string; className?: string; wordMs?: number }) {
  const words = text.split(/(\s+)/);
  if (prefersReducedMotion()) return <span className={className}>{text}</span>;
  let w = 0;
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((part, i) =>
          /^\s+$/.test(part) ? (
            part
          ) : (
            <span key={i} className="stream-word" style={{ animationDelay: `${Math.min(w++ * wordMs, 1600)}ms` }}>
              {part}
            </span>
          ),
        )}
      </span>
    </span>
  );
}

/** Accessible disclosure whose panel animates its height (no measuring). */
export function Disclosure({
  summary,
  children,
  defaultOpen = false,
  className = "",
}: {
  summary: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="group flex w-full items-center justify-between gap-4 py-3 text-left font-label-lg text-label-lg text-on-surface"
      >
        <span>{summary}</span>
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          aria-hidden="true"
          className={`shrink-0 text-on-surface-variant transition-transform duration-base ease-out ${open ? "rotate-45" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
      <div id={id} className="disclosure-panel" data-open={open} aria-hidden={!open}>
        <div inert={!open}>{children}</div>
      </div>
    </div>
  );
}

/** Thin reading-progress bar along the top of long documents. */
export function ScrollProgress() {
  const ref = useRef<HTMLDivElement>(null);
  useScrollProgressFallback(ref);
  return <div ref={ref} className="scroll-progress print:hidden" aria-hidden="true" />;
}

/** Hamburger that morphs into a close cross. */
export function MenuMorphIcon({ open }: { open: boolean }) {
  return (
    <span className="morph-menu" data-open={open} aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}

/** Eye that closes (pupil shrinks, slash draws in) when the value is hidden. */
export function EyeMorphIcon({ hidden, className = "" }: { hidden: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      className={`morph-eye ${className}`}
      data-hidden={hidden}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle className="pupil" cx="12" cy="12" r="3" />
      <path className="slash" d="M4 4l16 16" />
    </svg>
  );
}

/**
 * Wraps a physical-feeling object (the donation certificate) so it tilts
 * toward the pointer with a soft sheen. Fine pointers only; off for reduced
 * motion and in print.
 */
export function Tilt({ children, className = "", maxDeg = 4 }: { children: ReactNode; className?: string; maxDeg?: number }) {
  const ref = useTilt<HTMLDivElement>(maxDeg);
  return (
    <div ref={ref} className={`relative ${className}`}>
      {children}
      <span className="tilt-sheen print:hidden" aria-hidden="true" />
    </div>
  );
}
