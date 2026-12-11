import { readFileSync } from "node:fs";

import { expect, request as pwRequest, test, type Page } from "@playwright/test";

import {
  loginAsUi,
  logout,
  resetLoginLimitForE2E,
  resetRegistrationLimitForE2E,
  verifyEmailViaRealEndpoint,
} from "./helpers";
import { API_BASE_URL, E2E_PASSWORD, USERS, apiLogin } from "./setup";

/**
 * Launch checklist (Dec 2026), end to end against the real API:
 * onboarding, analytics consent, feedback → admin inbox → notification,
 * data export, account deletion, crash reports and the offline banner.
 */

const ORIGIN = { Origin: "http://localhost:5173" };

async function freshAccount(role: "DONOR" | "PATIENT" | "FAMILY", tag: string) {
  resetRegistrationLimitForE2E();
  const email = `e2e.launch.${tag}.${Date.now()}@example.com`;
  const ctx = await pwRequest.newContext({ baseURL: API_BASE_URL });
  const r = await ctx.post("/auth/register", {
    data: { full_name: "Lena Launch", email, password: E2E_PASSWORD, role },
    headers: ORIGIN,
  });
  expect(r.status(), await r.text()).toBe(201);
  await verifyEmailViaRealEndpoint(ctx, email);
  await ctx.dispose();
  return email;
}

async function signIn(page: Page, email: string) {
  resetLoginLimitForE2E();
  await loginAsUi(page, email);
}

test.describe("Launch checklist", () => {
  test("a new donor gets the setup checklist, then the consent question, and both stay answered", async ({ page }) => {
    const email = await freshAccount("DONOR", "onboard");
    await signIn(page, email);

    const card = page.getByTestId("getting-started");
    await expect(card.getByRole("heading", { name: /Welcome, Lena/ })).toBeVisible();
    await expect(card.getByRole("progressbar", { name: "Setup progress" })).toHaveAttribute("aria-valuenow", "0");

    await card.getByRole("link", { name: /Check when you can donate next/ }).click();
    await page.waitForURL(/\/donor\/eligibility$/);
    await page.goBack();
    await expect(page.getByTestId("getting-started").getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");

    await page.getByTestId("getting-started").getByRole("button", { name: "No thanks" }).click();
    await expect(page.getByTestId("getting-started").getByText(/nothing is shared/)).toBeVisible();
    await page.getByRole("button", { name: /I'm done for now|Finish setup/ }).click();
    await expect(page.getByTestId("getting-started")).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole("heading", { name: /Welcome back/ })).toBeVisible();
    await expect(page.getByTestId("getting-started")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Help improve LifeLink?" })).toHaveCount(0);
  });

  test("feedback reaches the admin inbox, and triage notifies the sender", async ({ page }) => {
    const email = await freshAccount("PATIENT", "feedback");
    await signIn(page, email);
    const message = `Launch e2e: the request form scrolls oddly ${Date.now()}`;

    await page.getByTestId("feedback-launcher").click();
    const dialog = page.getByRole("dialog", { name: "Send feedback" });
    await dialog.getByLabel(/Something is confusing/).check();
    await dialog.getByLabel("Tell us more").fill(message);
    await dialog.getByRole("button", { name: "Send feedback" }).click();
    await expect(page.getByText("Thanks, we got it")).toBeVisible();

    await logout(page);
    await signIn(page, USERS.admin);
    await page.goto("/admin/product-health");
    const item = page.getByRole("listitem").filter({ hasText: message });
    await expect(item).toBeVisible();
    await expect(item.getByText("/patient")).toBeVisible();
    await item.getByLabel("Status").selectOption("DONE");
    await item.getByRole("button", { name: "Save" }).click();
    await page.getByRole("button", { name: /^Done/ }).click();
    await expect(page.getByRole("listitem").filter({ hasText: message })).toBeVisible();

    resetLoginLimitForE2E();
    const patient = await apiLogin(email); // fresh accounts use the shared E2E password
    const notes = await (await patient.get("/notifications")).json();
    const items = Array.isArray(notes) ? notes : notes.items;
    expect(items.some((n: { type: string }) => n.type === "feedback.status_changed")).toBe(true);
    await patient.dispose();
  });

  test("settings: download my data, then delete the account", async ({ page }) => {
    const email = await freshAccount("FAMILY", "delete");
    await signIn(page, email);
    await page.goto("/settings");

    const privacy = page.locator("#privacy");
    await expect(privacy.getByRole("heading", { name: /Privacy & data/ })).toBeVisible();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      privacy.getByRole("button", { name: "Download my data" }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^lifelink-my-data-\d{4}-\d{2}-\d{2}\.json$/);
    const body = JSON.parse(readFileSync(await download.path(), "utf8"));
    expect(body.account.email).toBe(email);
    expect(JSON.stringify(body)).not.toContain("password_hash");

    await privacy.getByRole("button", { name: /Delete my account/ }).click();
    const dialog = page.getByRole("dialog", { name: "Delete your account?" });
    const confirm = dialog.getByRole("button", { name: "Delete my account" });
    await expect(confirm).toBeDisabled();
    await dialog.getByLabel("Your password").fill(E2E_PASSWORD);
    await dialog.getByLabel("Type DELETE to confirm").fill("DELETE");
    await confirm.click();

    await page.waitForURL(/\/login/);
    await expect(page.getByRole("status").filter({ hasText: "Your account was deleted." })).toBeVisible();

    resetLoginLimitForE2E();
    const ctx = await pwRequest.newContext({ baseURL: API_BASE_URL });
    const r = await ctx.post("/auth/login", { data: { email, password: E2E_PASSWORD }, headers: ORIGIN });
    expect(r.status()).toBe(401);
    await ctx.dispose();
  });

  test("an uncaught error becomes a scrubbed crash report the admin can see", async ({ page }) => {
    // Letters only: the scrubber masks digit runs, so a timestamp would be hidden.
    const marker = `launch e2e crash ${Array.from({ length: 8 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join("")}`;
    await signIn(page, USERS.donor);
    await page.evaluate((m) => {
      setTimeout(() => {
        throw new Error(`${m} for someone@example.com`);
      }, 0);
    }, marker);

    const admin = await apiLogin(USERS.admin);
    await expect
      .poll(async () => {
        const list = await (await admin.get("/admin/client-errors")).json();
        return list.find((r: { message: string }) => r.message.includes(marker))?.message ?? null;
      }, { timeout: 10_000 })
      .toContain("<email>");
    const list = await (await admin.get("/admin/client-errors")).json();
    const rep = list.find((r: { message: string }) => r.message.includes(marker));
    expect(rep.message).not.toContain("someone@example.com");
    await admin.post(`/admin/client-errors/${rep.id}/resolve`, { headers: ORIGIN });
    await admin.dispose();
  });

  test("the network banner says when the connection drops and comes back", async ({ page, context }) => {
    await signIn(page, USERS.patient);
    await context.setOffline(true);
    await expect(page.getByRole("status").filter({ hasText: "You're offline" })).toBeVisible();
    await context.setOffline(false);
    await expect(page.getByRole("status").filter({ hasText: "Back online" })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "Back online" })).toHaveCount(0, { timeout: 8000 });
  });

  test("the help page explains why there is no payment", async ({ page }) => {
    await page.goto("/help#free");
    await expect(page.getByText("Is LifeLink free? Why is there no payment?")).toBeVisible();
    await expect(page.getByText(/paying donors has been banned since 1998/)).toBeVisible();
  });
});
