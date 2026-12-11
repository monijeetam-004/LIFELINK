import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

import { ScrollProgress } from "../../components/ui/motion";
import { useAuth } from "../../lib/auth";
import { homeForRole } from "../../lib/roles";

export interface LegalSection {
  id: string;
  title: string;
  body: ReactNode;
}

/**
 * Shared reading layout for the Terms and Privacy pages: a reading-progress
 * bar, a sticky contents list that tracks the section in view, and sections
 * that fade in as they are reached. Public: no sign-in needed.
 */
export default function LegalDocument({
  title,
  intro,
  updated,
  sections,
  sibling,
}: {
  title: string;
  intro: ReactNode;
  updated: string;
  sections: LegalSection[];
  sibling: { to: string; label: string };
}) {
  const { user } = useAuth();
  const [active, setActive] = useState(sections[0]?.id);

  useEffect(() => {
    document.title = `${title} · LifeLink`;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-20% 0px -65% 0px" },
    );
    sections.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [sections, title]);

  const back = user ? { to: homeForRole(user.role), label: "Back to your dashboard" } : { to: "/login", label: "Back to sign in" };

  return (
    <div className="min-h-screen bg-background">
      <ScrollProgress />
      <header className="border-b border-outline-variant bg-surface-container-lowest">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link viewTransition to="/" className="flex items-center gap-2.5">
            <img alt="" aria-hidden="true" className="h-7 w-7" src="/brand/lifelink-logo.svg" />
            <span className="text-[18px] font-bold tracking-tight text-on-surface">LifeLink</span>
          </Link>
          <Link viewTransition to={back.to} className="inline-flex items-center gap-1.5 text-body-md text-on-surface-variant hover:text-on-surface">
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            <span className="hidden sm:inline">{back.label}</span>
            <span className="sm:hidden">Back</span>
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-5 pb-24 pt-12 sm:px-8 lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-14">
        <nav aria-label="Contents" className="hidden lg:block">
          <div className="sticky top-8">
            <p className="text-label-caps font-label-caps uppercase text-on-surface-variant">Contents</p>
            <ol className="mt-3 space-y-0.5 border-l border-outline-variant">
              {sections.map((s, i) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    aria-current={active === s.id ? "location" : undefined}
                    className={`-ml-px block border-l-2 py-1.5 pl-3 text-body-sm transition-colors duration-base ${
                      active === s.id
                        ? "border-primary text-on-surface font-semibold"
                        : "border-transparent text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    <span className="font-mono text-[11px] text-on-surface-variant mr-1.5">{String(i + 1).padStart(2, "0")}</span>
                    {s.title}
                  </a>
                </li>
              ))}
            </ol>
            <Link viewTransition to={sibling.to} className="mt-8 block text-body-sm text-secondary underline-offset-4 hover:underline">
              {sibling.label} →
            </Link>
          </div>
        </nav>

        <article className="max-w-[68ch]">
          <p className="font-mono text-[12px] text-on-surface-variant">Last updated {updated}</p>
          <h1 className="mt-3 text-[36px] leading-tight font-bold tracking-tight text-on-surface">{title}</h1>
          <div className="mt-5 text-body-lg leading-relaxed text-on-surface-variant">{intro}</div>

          <div className="mt-12 space-y-12">
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} data-reveal className="scroll-mt-8">
                <h2 className="flex items-baseline gap-3 text-[20px] font-bold tracking-tight text-on-surface">
                  <span className="font-mono text-[13px] font-medium text-primary">{String(i + 1).padStart(2, "0")}</span>
                  {s.title}
                </h2>
                <div className="legal-prose mt-4 space-y-4 text-body-lg leading-relaxed text-on-surface-variant">{s.body}</div>
              </section>
            ))}
          </div>

          <p className="mt-16 border-t border-outline-variant pt-6 text-body-sm text-on-surface-variant">
            Also read the <Link viewTransition to={sibling.to} className="text-secondary underline underline-offset-4">{sibling.label}</Link> and the{" "}
            <Link viewTransition to="/help" className="text-secondary underline underline-offset-4">Help centre</Link>.
          </p>
        </article>
      </div>
    </div>
  );
}
