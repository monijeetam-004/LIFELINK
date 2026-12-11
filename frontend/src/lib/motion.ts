/**
 * Motion helpers for the December 2026 redesign. No animation library: CSS
 * does the drawing (see the "motion layer" block in index.css) and these
 * hooks only set classes, CSS variables and View Transition names.
 *
 * Every helper respects `prefers-reduced-motion`.
 */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useLocation } from "react-router-dom";

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(prefersReducedMotion);
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return;
    const on = () => setReduced(mq.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  return reduced;
}

/**
 * Scroll reveal for every `[data-reveal]` element in the document, mounted
 * once near the root. Uses one IntersectionObserver plus a MutationObserver so
 * content that arrives later (query results) is picked up too. Siblings that
 * enter together are staggered through the `--reveal-i` CSS variable.
 */
export function useRevealObserver(): void {
  const { pathname } = useLocation();
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined" || prefersReducedMotion()) {
      document.documentElement.classList.add("reveal-off");
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        let i = 0;
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          el.style.setProperty("--reveal-i", String(Math.min(i++, 8)));
          el.classList.add("is-revealed");
          io.unobserve(el);
        }
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.01 },
    );
    const scan = () =>
      document.querySelectorAll<HTMLElement>("[data-reveal]:not(.is-revealed):not([data-reveal-watched])").forEach((el) => {
        el.setAttribute("data-reveal-watched", "");
        io.observe(el);
      });
    scan();
    let queued = 0;
    const mo = new MutationObserver(() => {
      if (queued) return;
      queued = requestAnimationFrame(() => {
        queued = 0;
        scan();
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });
    // Safety net: nothing may stay invisible if an observer callback is missed.
    const failsafe = window.setTimeout(
      () => document.querySelectorAll("[data-reveal]:not(.is-revealed)").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.top < window.innerHeight) el.classList.add("is-revealed");
      }),
      1200,
    );
    return () => {
      io.disconnect();
      mo.disconnect();
      cancelAnimationFrame(queued);
      clearTimeout(failsafe);
    };
  }, [pathname]);
}

/**
 * Direction-aware page transitions via the View Transitions API (Chrome,
 * Edge, Safari 18+; other browsers simply navigate without animation).
 * Moving "deeper" (longer path) slides forward; going back or up slides back.
 * The routed content needs `style={{ viewTransitionName: "page" }}`.
 */
export function useNavDirection(): void {
  const { pathname } = useLocation();
  const prev = useRef(pathname);
  useLayoutEffect(() => {
    const depth = (p: string) => p.split("/").filter(Boolean).length;
    const back = depth(pathname) < depth(prev.current);
    document.documentElement.dataset.navDir = back ? "back" : "forward";
    prev.current = pathname;
  }, [pathname]);
  useEffect(() => {
    const onPop = () => (document.documentElement.dataset.navDir = "back");
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
}

/**
 * FLIP layout animation for a list: when children are added, removed or
 * reordered, the ones that stay glide from their old position to the new one.
 * Children need a stable `data-flip-key`.
 */
export function useFlip<T extends HTMLElement>(ref: RefObject<T | null>, deps: unknown[]): void {
  const last = useRef(new Map<string, DOMRect>());
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const next = new Map<string, DOMRect>();
    root.querySelectorAll<HTMLElement>("[data-flip-key]").forEach((el) => {
      const key = el.dataset.flipKey!;
      const box = el.getBoundingClientRect();
      next.set(key, box);
      const before = last.current.get(key);
      if (!before || prefersReducedMotion()) return;
      const dx = before.left - box.left;
      const dy = before.top - box.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], {
        duration: 320,
        easing: "cubic-bezier(0.16, 1, 0.3, 1)",
      });
    });
    last.current = next;
  }, deps);
}

/**
 * Pointer-driven 3D tilt with a light sheen, for objects that are physical in
 * real life (the donation certificate). Fine pointers only.
 */
export function useTilt<T extends HTMLElement>(maxDeg = 6): RefObject<T | null> {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion() || !window.matchMedia?.("(hover: hover) and (pointer: fine)").matches) return;
    el.classList.add("tilt");
    let frame = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        el.dataset.tilting = "true";
        el.style.setProperty("--ry", `${(px - 0.5) * 2 * maxDeg}deg`);
        el.style.setProperty("--rx", `${(0.5 - py) * 2 * maxDeg}deg`);
        el.style.setProperty("--mx", `${px * 100}%`);
        el.style.setProperty("--my", `${py * 100}%`);
        el.style.setProperty("--sheen", "1");
      });
    };
    const leave = () => {
      cancelAnimationFrame(frame);
      el.dataset.tilting = "false";
      el.style.setProperty("--rx", "0deg");
      el.style.setProperty("--ry", "0deg");
      el.style.setProperty("--sheen", "0");
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      el.classList.remove("tilt");
    };
  }, [maxDeg]);
  return ref;
}

/** Re-trigger a one-shot CSS animation class (e.g. `shake` on a failed submit). */
export function useRetrigger<T extends HTMLElement>(className: string): [RefObject<T | null>, () => void] {
  const ref = useRef<T>(null);
  const fire = () => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    el.classList.remove(className);
    void el.offsetWidth; // restart the animation
    el.classList.add(className);
  };
  return [ref, fire];
}

/** Scroll-progress fallback for browsers without CSS scroll-driven animations. */
export function useScrollProgressFallback(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    if (typeof CSS !== "undefined" && CSS.supports?.("animation-timeline: scroll()")) return;
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      el.style.setProperty("--progress", String(max > 0 ? Math.min(1, window.scrollY / max) : 0));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [ref]);
}
