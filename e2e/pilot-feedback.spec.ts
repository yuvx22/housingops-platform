import { test, expect, type Page } from "@playwright/test";

async function loginAs(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("housingops-dev");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

test.describe("Pilot guide", () => {
  test("shows role walkthroughs and known limitations without signing in", async ({ page }) => {
    await page.goto("/pilot");

    await expect(page.getByRole("heading", { name: "Pilot Guide" })).toBeVisible();
    await expect(page.getByText("RA", { exact: true })).toBeVisible();
    await expect(page.getByText("Supervisor", { exact: true })).toBeVisible();
    await expect(page.getByText("Admin", { exact: true })).toBeVisible();
    await expect(page.getByText("Known limitations")).toBeVisible();
    await expect(page.getByRole("link", { name: "Send feedback" }).first()).toBeVisible();
  });
});

test.describe("Pilot feedback", () => {
  test("requires sign-in before submitting", async ({ page }) => {
    // Batch 17: /feedback now requires a session at the route level
    // (proxy.ts) -- an unauthenticated visit redirects to /login before
    // the page's own content ever renders. This replaces the page-level
    // "Sign in required" content-swap that used to run on a 200 response
    // (see docs/security/ROUTE_AUTHENTICATION_FIX.md).
    await page.goto("/feedback");

    await expect(page).toHaveURL(/\/login\?redirectTo=%2Ffeedback$/);
    await expect(page.getByRole("button", { name: "Send feedback" })).toHaveCount(0);

    // Confirm the redirectTo round-trip actually lands the user back on the
    // page they originally asked for, with its real (protected) content --
    // not just that the URL pattern is right (smoke.spec.ts already covers
    // the generic redirectTo mechanism against /checkout; this adds
    // feedback-specific content confirmation, not a duplicate of that).
    await page.getByLabel("Email").fill("ra@housingops.dev");
    await page.getByLabel("Password").fill("housingops-dev");
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/feedback$/);
    await expect(page.getByRole("button", { name: "Send feedback" })).toBeVisible();
  });

  test("submits feedback and shows it back to the submitter", async ({ page }) => {
    await loginAs(page, "ra@housingops.dev");
    await page.goto("/feedback");

    await page.getByLabel("Category").selectOption("Suggestion");
    await page.getByLabel("Where in the app? (optional)").fill("Inspections / New inspection");
    const message = `Pilot e2e note ${Date.now()}`;
    await page.getByLabel("Message").fill(message);
    await page.getByRole("button", { name: "Send feedback" }).click();

    await expect(page.getByText("Thanks — your feedback was saved.")).toBeVisible();
    await expect(page.getByText(message)).toBeVisible();
    await expect(page.getByText("All pilot feedback")).toHaveCount(0);
  });

  test("shows all pilot feedback to supervisors", async ({ page }) => {
    await loginAs(page, "supervisor@housingops.dev");
    await page.goto("/feedback");

    await expect(page.getByText("All pilot feedback")).toBeVisible();
  });
});
