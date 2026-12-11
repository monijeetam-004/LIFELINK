import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AlertTriangle, Info, XCircle, X } from "lucide-react";
import { DrawnCheck } from "../components/ui/motion";

export type ToastVariant = "success" | "error" | "warning" | "info";

export interface ToastInput {
  title: string;
  description?: string;
  variant?: ToastVariant;
  /** ms before auto-dismiss; 0 disables auto-dismiss. Default 5000. */
  duration?: number;
}

interface ToastItem extends Required<Pick<ToastInput, "title" | "variant" | "duration">> {
  id: string;
  description?: string;
  leaving?: boolean;
}

interface ToastContextValue {
  toast: (input: ToastInput) => string;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

const ICONS: Record<Exclude<ToastVariant, "success">, typeof XCircle> = {
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
};

const VARIANT_CLASS: Record<ToastVariant, string> = {
  success: "border-l-success",
  error: "border-l-error",
  warning: "border-l-warning",
  info: "border-l-secondary",
};
const BAR_CLASS: Record<ToastVariant, string> = {
  success: "bg-success",
  error: "bg-error",
  warning: "bg-warning",
  info: "bg-secondary",
};
const EXIT_MS = 220;

const ICON_CLASS: Record<ToastVariant, string> = {
  success: "text-success",
  error: "text-error",
  warning: "text-warning",
  info: "text-secondary",
};

/**
 * App-wide toast notification system. Mount <ToastProvider> once near the
 * root (see main.tsx) and call useToast() anywhere to surface a transient
 * message. Never used to fake success for an action that didn't actually
 * happen server-side — callers fire a toast only from a real mutation
 * result (onSuccess/onError), same as the rest of LifeLink's honesty rule.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const [expanded, setExpandedState] = useState(false);
  const hovering = useRef(false);
  const setExpanded = useCallback((v: boolean) => {
    hovering.current = v;
    setExpandedState(v);
  }, []);

  const dismiss = useCallback((id: string) => {
    // play the exit animation, then remove (reduced motion: the CSS clamps it)
    setItems((prev) => prev.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), EXIT_MS);
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const toast = useCallback(
    (input: ToastInput) => {
      const id = crypto.randomUUID();
      const duration = input.duration ?? 5000;
      const item: ToastItem = {
        id,
        title: input.title,
        description: input.description,
        variant: input.variant ?? "info",
        duration,
      };
      setItems((prev) => [...prev, item]);
      if (duration > 0) {
        // while the stack is hovered/focused the countdown pauses (the CSS
        // progress bar pauses too); check again shortly after.
        const fire = () => {
          if (hovering.current) {
            timers.current.set(id, setTimeout(fire, 800));
            return;
          }
          dismiss(id);
        };
        const timer = setTimeout(fire, duration);
        timers.current.set(id, timer);
      }
      return id;
    },
    [dismiss],
  );

  const value = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* Stacked toasts: the newest sits in front, older ones tuck behind it.
          Hover or focus the stack to fan it out and read them all; the
          auto-dismiss countdown pauses meanwhile. */}
      <section
        className="toast-stack fixed bottom-4 right-4 z-[100] w-[calc(100vw-2rem)] max-w-sm print:hidden"
        aria-label="Notifications"
        onMouseEnter={() => setExpanded(true)}
        onMouseLeave={() => setExpanded(false)}
        onFocus={() => setExpanded(true)}
        onBlur={() => setExpanded(false)}
      >
        <ol className="relative grid">
          {items.map((item, i) => {
            const depth = items.length - 1 - i; // 0 = newest
            const collapsed = !expanded && depth > 0;
            const Glyph = item.variant === "success" ? null : ICONS[item.variant];
            return (
              <li
                key={item.id}
                className="toast [grid-area:1/1] self-end"
                data-leaving={item.leaving ? "true" : undefined}
                style={{
                  zIndex: 100 - depth,
                  transform: expanded
                    ? `translateY(calc(${-depth} * (100% + 8px)))`
                    : `translateY(${-depth * 10}px) scale(${1 - Math.min(depth, 3) * 0.05})`,
                  opacity: depth > 2 && !expanded ? 0 : 1,
                  pointerEvents: collapsed ? "none" : undefined,
                }}
                aria-hidden={collapsed ? true : undefined}
              >
                <div
                  role={item.variant === "error" ? "alert" : "status"}
                  className={`relative overflow-hidden rounded-lg border border-outline-variant border-l-4 bg-surface-container-lowest shadow-level-3 px-4 py-3 flex items-start gap-3 text-on-surface ${VARIANT_CLASS[item.variant]}`}
                >
                  {Glyph ? (
                    <Glyph aria-hidden="true" className={`h-5 w-5 mt-0.5 flex-shrink-0 ${ICON_CLASS[item.variant]}`} />
                  ) : (
                    <DrawnCheck className={`mt-0.5 flex-shrink-0 ${ICON_CLASS.success}`} />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-label-lg text-label-lg text-on-surface">{item.title}</p>
                    {item.description && (
                      <p className="text-body-sm text-on-surface-variant mt-0.5">{item.description}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="Dismiss"
                    onClick={() => dismiss(item.id)}
                    className="p-1 rounded text-on-surface-variant hover:bg-surface-container flex-shrink-0"
                  >
                    <X className="h-4 w-4" />
                  </button>
                  {item.duration > 0 && (
                    <span
                      aria-hidden="true"
                      className={`toast-progress absolute bottom-0 left-0 h-0.5 w-full opacity-60 ${BAR_CLASS[item.variant]}`}
                      style={{ animationDuration: `${item.duration}ms` }}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within <ToastProvider>");
  return ctx;
}
