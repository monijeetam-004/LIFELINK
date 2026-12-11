import { useEffect, useRef, useState } from "react";
import { Wifi, WifiOff } from "lucide-react";

import { track } from "../lib/product";

/**
 * Slim top banner for the network state (launch checklist item 10).
 *
 * Offline: says so. Queries and mutations run through TanStack Query pause
 * while the browser is offline and resume on reconnect; anything else fails
 * with the "Can't reach the server" message from lib/api.ts.
 * Back online: a short confirmation that data is refreshing, then it hides.
 */
export default function OfflineBanner() {
  const [online, setOnline] = useState(navigator.onLine);
  const [justReconnected, setJustReconnected] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const goOnline = () => {
      setOnline(true);
      setJustReconnected(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setJustReconnected(false), 4000);
    };
    const goOffline = () => {
      setOnline(false);
      setJustReconnected(false);
      track("offline_seen");
    };
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  if (online && !justReconnected) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed top-0 inset-x-0 z-[90] text-body-sm flex items-center justify-center gap-2 py-2 px-4 text-center print:hidden ${
        online ? "bg-secondary text-on-secondary" : "bg-on-surface text-inverse-on-surface"
      }`}
    >
      {online ? (
        <>
          <Wifi aria-hidden="true" className="h-4 w-4 shrink-0" />
          Back online. Refreshing your data…
        </>
      ) : (
        <>
          <WifiOff aria-hidden="true" className="h-4 w-4 shrink-0" />
          You're offline. Some actions will wait until your connection is back.
        </>
      )}
    </div>
  );
}
