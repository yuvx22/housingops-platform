import { test, expect, type Page } from "@playwright/test";

async function loginAs(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("housingops-dev");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

// Batch 17: every one of these routes now requires a session (proxy.ts) --
// this sweep used to visit them all unauthenticated, which was exactly the
// gap that batch closed (see docs/security/ROUTE_AUTHENTICATION_FIX.md).
// Log in as admin (broadest permissions -- covers /administration,
// /administration/audit-log, and /assistant too) once, up front, so this
// sweep still exercises real page content instead of asserting on a
// redirect-to-login every time.
const protectedRoutes = [
  "/",
  "/units",
  "/readiness-map",
  "/checkout",
  "/checkout/new",
  "/inspections",
  "/inspections/new",
  "/issues",
  "/issues/new",
  "/tasks",
  "/tasks/new",
  "/vendors",
  "/administration",
  "/administration/audit-log",
  "/daily-summary",
  "/assistant",
  "/feedback",
];

// Intentionally public per proxy.ts's PUBLIC_PAGE_ROUTES -- no login here.
const publicRoutes = ["/pilot"];

test.describe("Authenticated smoke sweep", () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, "admin@housingops.dev");
  });

  for (const route of protectedRoutes) {
    test(`${route} loads without error`, async ({ page }) => {
      const consoleErrors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      page.on("pageerror", (err) => consoleErrors.push(err.message));

      const response = await page.goto(route);

      expect(response?.status(), `${route} should return a successful status`).toBeLessThan(400);
      await expect(page.locator("body")).toBeVisible();
      expect(consoleErrors, `${route} should not log console errors`).toEqual([]);
    });
  }
});

test.describe("Public route smoke sweep", () => {
  for (const route of publicRoutes) {
    test(`${route} loads without error, unauthenticated`, async ({ page }) => {
      const consoleErrors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      page.on("pageerror", (err) => consoleErrors.push(err.message));

      const response = await page.goto(route);

      expect(response?.status(), `${route} should return a successful status`).toBeLessThan(400);
      await expect(page.locator("body")).toBeVisible();
      expect(consoleErrors, `${route} should not log console errors`).toEqual([]);
    });
  }
});

test.describe("Route authentication (Batch 17)", () => {
  test("unauthenticated request to / redirects to /login with redirectTo set", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login\?redirectTo=%2F$/);
  });

  test("unauthenticated request to /checkout redirects to /login with redirectTo set", async ({ page }) => {
    await page.goto("/checkout");
    await expect(page).toHaveURL(/\/login\?redirectTo=%2Fcheckout$/);
  });

  test("logging in from a redirectTo lands back on the originally requested page", async ({ page }) => {
    await page.goto("/checkout");
    await expect(page).toHaveURL(/\/login\?redirectTo=%2Fcheckout$/);

    await page.getByLabel("Email").fill("admin@housingops.dev");
    await page.getByLabel("Password").fill("housingops-dev");
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/checkout$/);
  });

  test("unauthenticated request to a protected API route returns JSON 401", async ({ request }) => {
    const response = await request.get("/api/reports/daily-summary");

    expect(response.status()).toBe(401);
    expect(await response.json()).toEqual({ error: "Unauthorized" });
  });

  test("GET /api/health is reachable without a session", async ({ request }) => {
    const response = await request.get("/api/health");

    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({
      status: "ok",
      database: "ok",
      seeded: true,
    });
  });

  test("GET /api/me returns { user: null } without a session, not a 401", async ({ request }) => {
    const response = await request.get("/api/me");

    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ user: null });
  });
});
