import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Unsent-form drafts (launch checklist: data persistence).
 *
 * A long form (a blood request, a feedback message) survives a reload, an
 * accidental back-swipe or a dropped connection. Drafts live in
 * sessionStorage on purpose: they disappear when the tab closes and are
 * wiped on sign-out (lib/auth.tsx), because a draft can contain health
 * details and LifeLink is often used on shared hospital computers. Storage
 * can be unavailable (private mode, blocked site data), so every access is
 * guarded and the form simply works without a draft.
 */

const PREFIX = "lifelink:draft:";

function read<T>(key: string): T | null {
  try {
    const raw = window.sessionStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    window.sessionStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: the form still works, just without a draft */
  }
}

export function clearDraft(key: string): void {
  try {
    window.sessionStorage.removeItem(PREFIX + key);
  } catch {
    /* ignore */
  }
}

export function clearAllDrafts(): void {
  try {
    const store = window.sessionStorage;
    for (let i = store.length - 1; i >= 0; i--) {
      const k = store.key(i);
      if (k?.startsWith(PREFIX)) store.removeItem(k);
    }
  } catch {
    /* ignore */
  }
}

/**
 * `const [draft, setDraft, discard, restored] = useSessionDraft("feedback", {...})`
 * `restored` is true when the initial value came from a saved draft, so the
 * form can say "We kept what you typed".
 */
export function useSessionDraft<T extends object>(
  key: string,
  initial: T,
): [T, (next: T | ((prev: T) => T)) => void, () => void, boolean] {
  const saved = useRef<T | null>(null);
  if (saved.current === null) saved.current = read<T>(key);
  const [restored] = useState(() => saved.current !== null);
  const [value, setValue] = useState<T>(() => ({ ...initial, ...(saved.current ?? {}) }));
  const skipNext = useRef(false);

  useEffect(() => {
    if (skipNext.current) {
      skipNext.current = false;
      return;
    }
    const t = setTimeout(() => write(key, value), 300);
    return () => clearTimeout(t);
  }, [key, value]);

  const discard = useCallback(() => {
    skipNext.current = true;
    clearDraft(key);
    setValue(initial);
    // `initial` is deliberately left out of the dependencies: it is a fresh
    // object every render, and the reset should use the value the form
    // started with.
  }, [key]);

  return [value, setValue, discard, restored];
}
