import React from "react";
import ReactDOM from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "./App";
import { AuthProvider, useAuth } from "./lib/auth";
import { RealtimeProvider } from "./lib/realtime";
import { ToastProvider } from "./lib/toast";
import ErrorBoundary from "./components/ErrorBoundary";
import { toApiError } from "./lib/api";
import { installGlobalErrorHandlers } from "./lib/product";
// Hardening: fonts are self-hosted (bundled from npm, OFL/Apache licensed),
// so the app renders identically offline and the CSP allows no font host.
import "@fontsource-variable/public-sans";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/ibm-plex-mono/latin-600.css";
import "./index.css";

// Network states (launch checklist item 10): retry only what can succeed on
// a retry -- a dropped connection, a timeout or a 5xx/429 -- never a 4xx,
// which would just repeat the same refusal three times while the user waits.
function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= 2) return false;
  const e = toApiError(error);
  if (e.code === "NETWORK" || e.code === "TIMEOUT") return true;
  return e.status === undefined || e.status >= 500 || e.status === 429;
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: shouldRetry, refetchOnReconnect: true },
  },
});

installGlobalErrorHandlers();

const signalSessionEnded = () =>
  window.dispatchEvent(
    new CustomEvent("lifelink:session-expired", { detail: { from: window.location.pathname } }),
  );

/** Phase F: one live event stream per signed-in user (re-keyed on user
 * change so a different account never inherits the previous stream). */
function RealtimeGate({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  return (
    <RealtimeProvider key={user?.id ?? "anon"} enabled={!!user} onSessionEnded={signalSessionEnded}>
      {children}
    </RealtimeProvider>
  );
}

// Redesign (Dec 2026): a data router (instead of <BrowserRouter>) so links
// can use the View Transitions API (`viewTransition` on Link/NavLink). The
// whole existing app mounts under one catch-all route; App's own <Routes>
// are unchanged, so every route, guard and lazy chunk behaves as before.
const router = createBrowserRouter([
  {
    path: "*",
    element: (
      <AuthProvider>
        <RealtimeGate>
          <ToastProvider>
            <App />
          </ToastProvider>
        </RealtimeGate>
      </AuthProvider>
    ),
  },
]);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ErrorBoundary>
  </React.StrictMode>,
);
