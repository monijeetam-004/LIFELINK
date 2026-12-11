/**
 * Launch checklist (Dec 2026): onboarding, analytics consent, privacy & data,
 * feedback, drafts and the shared loading/empty/error states.
 * Mocking boundary: `../lib/auth` (the signed-in user) and the network calls
 * in `../lib/product`.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";

import { renderWithProviders } from "../test/test-utils";
import { ToastProvider } from "../lib/toast";
import type { User } from "../lib/types";

const authState: { user: User | null } = { user: null };
const updateUser = vi.fn((u: User) => {
  authState.user = u;
});
const forgetUser = vi.fn();

vi.mock("../lib/auth", () => ({
  useAuth: () => ({ user: authState.user, updateUser, forgetUser, logout: vi.fn(), refresh: vi.fn() }),
}));

const product = vi.hoisted(() => ({
  finishOnboarding: vi.fn(),
  updatePrivacy: vi.fn(),
  getDeletionStatus: vi.fn(),
  deleteAccount: vi.fn(),
  downloadMyData: vi.fn(),
  sendFeedback: vi.fn(),
  track: vi.fn(),
}));

vi.mock("../lib/product", async (orig) => {
  const real = await orig<typeof import("../lib/product")>();
  return { ...real, ...product };
});

import GettingStarted from "./GettingStarted";
import PrivacyAndData from "./PrivacyAndData";
import { FeedbackDialog } from "./FeedbackLauncher";
import { EmptyState, ErrorState, LoadingState } from "./ui/states";
import { clearAllDrafts } from "../lib/drafts";

function user(over: Partial<User> = {}): User {
  return {
    id: "u1",
    email: "ada@example.com",
    full_name: "Ada Lovelace",
    role: "DONOR",
    is_email_verified: true,
    is_active: true,
    onboarding_completed_at: null,
    analytics_consent: null,
    crash_reports_enabled: true,
    is_beta_tester: false,
    ...over,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

describe("GettingStarted", () => {
  it("shows the role's checklist to a new account and saves a skip", async () => {
    authState.user = user();
    product.finishOnboarding.mockResolvedValue(user({ onboarding_completed_at: "2026-12-08T10:00:00Z" }));
    renderWithProviders(<GettingStarted />);

    expect(screen.getByRole("heading", { name: /Welcome, Ada/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Check when you can donate next/ })).toHaveAttribute(
      "href",
      "/donor/eligibility",
    );
    expect(screen.getByRole("progressbar", { name: "Setup progress" })).toHaveAttribute("aria-valuenow", "0");

    fireEvent.click(screen.getByRole("link", { name: /Add your blood type and city/ }));
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");

    fireEvent.click(screen.getByRole("button", { name: /Skip for now/ }));
    await waitFor(() => expect(product.finishOnboarding).toHaveBeenCalledWith("skipped"));
    expect(updateUser).toHaveBeenCalled();
  });

  it("asks only the consent question once onboarding is done, and 'No' is one click", async () => {
    authState.user = user({ onboarding_completed_at: "2026-12-01T00:00:00Z" });
    product.updatePrivacy.mockResolvedValue(user({ onboarding_completed_at: "x", analytics_consent: false }));
    renderWithProviders(<GettingStarted />);

    expect(screen.queryByRole("heading", { name: /Welcome/ })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Help improve LifeLink?" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "No thanks" }));
    await waitFor(() => expect(product.updatePrivacy).toHaveBeenCalledWith({ analytics_consent: false }));
  });

  it("renders nothing once both are answered", () => {
    authState.user = user({ onboarding_completed_at: "x", analytics_consent: true });
    const { container } = renderWithProviders(<GettingStarted />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("PrivacyAndData", () => {
  it("lists why the account can't be deleted yet", async () => {
    authState.user = user();
    product.getDeletionStatus.mockResolvedValue({
      can_delete: false,
      blockers: ["You have a blood request that is still open."],
    });
    renderWithProviders(
      <ToastProvider>
        <PrivacyAndData />
      </ToastProvider>,
    );
    expect(await screen.findByText("You have a blood request that is still open.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Delete my account/ })).not.toBeInTheDocument();
  });

  it("needs the password and the word DELETE before deleting", async () => {
    authState.user = user();
    product.getDeletionStatus.mockResolvedValue({ can_delete: true, blockers: [] });
    product.deleteAccount.mockResolvedValue(undefined);
    renderWithProviders(
      <ToastProvider>
        <PrivacyAndData />
      </ToastProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: /Delete my account/ }));
    const confirm = screen.getByRole("button", { name: "Delete my account" });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Your password"), { target: { value: "pw" } });
    fireEvent.change(screen.getByLabelText("Type DELETE to confirm"), { target: { value: "delete" } });
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);
    await waitFor(() => expect(product.deleteAccount).toHaveBeenCalledWith("pw", "delete"));
    expect(forgetUser).toHaveBeenCalled();
  });

  it("saves the analytics switch", async () => {
    authState.user = user({ analytics_consent: false });
    product.getDeletionStatus.mockResolvedValue({ can_delete: true, blockers: [] });
    product.updatePrivacy.mockResolvedValue(user({ analytics_consent: true }));
    renderWithProviders(
      <ToastProvider>
        <PrivacyAndData />
      </ToastProvider>,
    );
    const sw = screen.getByRole("switch", { name: "Share anonymous usage" });
    expect(sw).toHaveAttribute("aria-checked", "false");
    fireEvent.click(sw);
    await waitFor(() => expect(product.updatePrivacy).toHaveBeenCalledWith({ analytics_consent: true }));
  });
});

describe("FeedbackDialog", () => {
  it("validates, sends with the page path, and keeps a draft until sent", async () => {
    authState.user = user({ is_beta_tester: true });
    product.sendFeedback.mockResolvedValue({});
    const onClose = vi.fn();
    const { unmount } = renderWithProviders(
      <ToastProvider>
        <FeedbackDialog open onClose={onClose} />
      </ToastProvider>,
      { route: "/donor/eligibility" },
    );
    expect(screen.getByText(/You're in the LifeLink beta/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Send feedback" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/at least a few words/);

    fireEvent.change(screen.getByLabelText("Tell us more"), { target: { value: "The date picker is tiny" } });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 350)); // draft debounce
    });
    unmount();

    renderWithProviders(
      <ToastProvider>
        <FeedbackDialog open onClose={onClose} />
      </ToastProvider>,
      { route: "/donor/eligibility" },
    );
    expect(screen.getByLabelText("Tell us more")).toHaveValue("The date picker is tiny");
    expect(screen.getByText("We kept what you typed earlier.")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText(/Something is confusing/));
    fireEvent.click(screen.getByRole("button", { name: "Send feedback" }));
    await waitFor(() =>
      expect(product.sendFeedback).toHaveBeenCalledWith({
        category: "CONFUSING",
        message: "The date picker is tiny",
        path: "/donor/eligibility",
      }),
    );
    expect(onClose).toHaveBeenCalled();
    expect(window.sessionStorage.getItem("lifelink:draft:feedback")).toBeNull();
  });
});

describe("drafts", () => {
  it("clearAllDrafts removes only LifeLink drafts", () => {
    window.sessionStorage.setItem("lifelink:draft:a", "{}");
    window.sessionStorage.setItem("other", "keep");
    clearAllDrafts();
    expect(window.sessionStorage.getItem("lifelink:draft:a")).toBeNull();
    expect(window.sessionStorage.getItem("other")).toBe("keep");
  });
});

describe("shared states", () => {
  it("loading is announced, empty explains, error offers a retry", () => {
    const retry = vi.fn();
    renderWithProviders(
      <>
        <LoadingState label="Loading units…" />
        <EmptyState title="No units yet" hint="Add stock first." />
        <ErrorState error={{ detail: "Server said no", status: 500 }} onRetry={retry} />
      </>,
    );
    expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("No units yet")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Server said no");
    fireEvent.click(screen.getByRole("button", { name: /Try again/ }));
    expect(retry).toHaveBeenCalled();
  });

  it("a network failure reads as offline", () => {
    renderWithProviders(<ErrorState error={{ detail: "Can't reach the server.", code: "NETWORK" }} />);
    expect(screen.getByRole("alert")).toHaveTextContent("You're offline");
  });
});
