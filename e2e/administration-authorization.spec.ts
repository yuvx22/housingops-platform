import { test, expect, type Page, type Browser, type BrowserContext, type Cookie } from "@playwright/test";

// Batch 17 Stage B 17.6 -- regression coverage for the missing authorization
// check on lib/actions/inventory-admin.ts's loadAdminBuildingDetail Server
// Action. The bug: it returned real building/unit admin data to ANY
// authenticated caller, regardless of role, relying entirely on
// /administration's own page-level gate to keep unauthorized roles from
// ever rendering the component that calls it. A Server Action is directly
// invocable over HTTP once its action ID is known, independent of which
// page rendered it -- so these tests drive the actual action request under
// a different role's real session (swapped into the browser's own cookie
// jar via context.addCookies, not a header override -- Chromium re-asserts
// its own Cookie header over route-level overrides, which silently defeats
// a route.continue({headers}) approach) rather than only checking what
// each role's own UI happens to show.
//
// Response bodies are captured from *inside* the page's own JS runtime (a
// window.fetch wrapper installed via addInitScript, reading via the
// standard Response API) rather than via Playwright/CDP's
// Network.getResponseBody -- under real parallel-suite load the CDP path
// can hit a transient "No data found for resource with given identifier"
// once Chromium evicts a response body from its buffer, which has nothing
// to do with the response's actual content.

const DEV_PASSWORD = "housingops-dev";
const SESSION_COOKIE_NAME = "housingops_session";
const ROLE_EMAILS = {
  admin: "admin@housingops.dev",
  supervisor: "supervisor@housingops.dev",
  ra: "ra@housingops.dev",
  operations: "operations@housingops.dev",
  vendor_coordinator: "vendor-coordinator@housingops.dev",
} as const;
type RoleKey = keyof typeof ROLE_EMAILS;

type ActionResult = { status: number; body: string };
type RecorderWindow = { __actionResult: ActionResult | null };

async function loginAs(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(DEV_PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

// Logs in as `role` in a throwaway context just to harvest its real session
// cookie, then discards that context.
async function getSessionCookie(browser: Browser, role: RoleKey): Promise<Cookie> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await loginAs(page, ROLE_EMAILS[role]);
  const cookies = await context.cookies();
  const session = cookies.find((c) => c.name === SESSION_COOKIE_NAME);
  await context.close();
  if (!session) throw new Error(`No ${SESSION_COOKIE_NAME} cookie found after logging in as ${role}`);
  return session;
}

// Overwrites the session cookie in `context`'s own cookie jar. Requests
// from any page already open in this context will use the new value going
// forward -- this is genuine browser-native cookie storage, not a
// per-request header override, so it isn't fighting the browser's own
// cookie re-attachment the way route-level header rewriting does.
async function switchSession(context: BrowserContext, cookie: Cookie) {
  await context.addCookies([{ ...cookie }]);
}

// Must be called before the first page.goto() (via addInitScript, which
// runs before any of the page's own scripts) -- Next's client bundle
// captures its own reference to window.fetch on load, so patching it via a
// plain page.evaluate() after navigation has no effect on calls Next
// itself makes.
async function installActionRecorder(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as RecorderWindow;
    const originalFetch = window.fetch.bind(window);
    w.__actionResult = null;
    window.fetch = async (...args: Parameters<typeof fetch>) => {
      const response = await originalFetch(...args);
      const headersInit = args[1]?.headers;
      // Next's client runtime sends this as a lowercase plain-object key,
      // not a Headers instance -- check both shapes case-insensitively.
      let hasNextAction = false;
      if (headersInit instanceof Headers) hasNextAction = headersInit.has("next-action");
      else if (headersInit && typeof headersInit === "object") {
        hasNextAction = Object.keys(headersInit).some((key) => key.toLowerCase() === "next-action");
      }
      if (hasNextAction) {
        const clone = response.clone();
        const status = response.status;
        clone.text().then((body) => {
          w.__actionResult = { status, body };
        });
      }
      return response;
    };
  });
}

async function captureActionResult(page: Page, trigger: () => Promise<void>): Promise<ActionResult> {
  await page.evaluate(() => {
    (window as unknown as RecorderWindow).__actionResult = null;
  });
  await trigger();
  await page.waitForFunction(() => (window as unknown as RecorderWindow).__actionResult !== null, {
    timeout: 10_000,
  });
  return page.evaluate(() => (window as unknown as RecorderWindow).__actionResult as ActionResult);
}

test.describe("Administration page-level access per role", () => {
  test("Admin sees the real inventory editor", async ({ page }) => {
    await loginAs(page, ROLE_EMAILS.admin);
    await page.goto("/administration");
    await expect(page.getByText(/Restricted to Supervisor and Admin/i)).toHaveCount(0);
    await expect(page.getByText("Building & Unit Editor")).toBeVisible();
  });

  test("Supervisor sees Administration reports but not the inventory editor", async ({ page }) => {
    await loginAs(page, ROLE_EMAILS.supervisor);
    await page.goto("/administration");
    await expect(page.getByText(/Restricted to Supervisor and Admin/i)).toHaveCount(0);
    // Supervisor has canAccessAdministration but not canEditInventory --
    // InventoryAdminEditor (and therefore loadAdminBuildingDetail) is never
    // rendered into their session at all. This is exactly why the server
    // action itself, not just this page, must enforce authorization.
    await expect(page.getByText("Building & Unit Editor")).toHaveCount(0);
  });

  for (const role of ["ra", "operations", "vendor_coordinator"] as const) {
    test(`${role}: /administration shows the restricted state, not real data`, async ({ page }) => {
      await loginAs(page, ROLE_EMAILS[role]);
      await page.goto("/administration");
      await expect(page.getByText(/Restricted to Supervisor and Admin/i)).toBeVisible();
      await expect(page.getByText("Building & Unit Editor")).toHaveCount(0);
    });
  }
});

test.describe("loadAdminBuildingDetail server action -- direct invocation, bypassing the page gate", () => {
  test("Admin and Supervisor allowed; RA, Operations, Vendor Coordinator denied", async ({ browser }) => {
    const supervisorCookie = await getSessionCookie(browser, "supervisor");
    const raCookie = await getSessionCookie(browser, "ra");
    const operationsCookie = await getSessionCookie(browser, "operations");
    const vendorCookie = await getSessionCookie(browser, "vendor_coordinator");

    const context = await browser.newContext();
    const page = await context.newPage();
    try {
      await installActionRecorder(page);
      await loginAs(page, ROLE_EMAILS.admin);
      await page.goto("/administration");

      const buildingButtons = page.getByTestId("admin-building-button");
      await expect(buildingButtons.nth(1)).toBeVisible();
      const secondBuildingName = (await buildingButtons.nth(1).innerText()).split("\n")[0].trim();
      expect(secondBuildingName.length).toBeGreaterThan(0);

      // Baseline: Admin's own real click, unmodified session.
      const adminResult = await captureActionResult(page, () => buildingButtons.nth(1).click());
      expect(adminResult.status).toBe(200);
      expect(adminResult.body).toContain(secondBuildingName);

      // Supervisor: canAccessAdministration is true -- must be allowed to
      // read, even though Supervisor's own UI never surfaces this action.
      await switchSession(context, supervisorCookie);
      const supervisorResult = await captureActionResult(page, () => buildingButtons.nth(1).click());
      expect(supervisorResult.body).toContain(secondBuildingName);

      // RA, Operations, Vendor Coordinator: canAccessAdministration is
      // false -- must be denied (the action returns null), and must not
      // leak the real building name in the response.
      for (const [role, cookie] of [
        ["ra", raCookie],
        ["operations", operationsCookie],
        ["vendor_coordinator", vendorCookie],
      ] as const) {
        await switchSession(context, cookie);
        const result = await captureActionResult(page, () => buildingButtons.nth(1).click());
        expect(result.body, `${role} must not receive the real building name`).not.toContain(secondBuildingName);
        expect(result.body, `${role} should get the denied (null) response`).toContain(":null");
      }
    } finally {
      await context.close();
    }
  });
});

test.describe("Inventory-edit authorization is unaffected by the fix", () => {
  test("Admin can toggle a building's status (and the test reverts it)", async ({ page }) => {
    await loginAs(page, ROLE_EMAILS.admin);
    await page.goto("/administration");

    const buildingButtons = page.getByTestId("admin-building-button");
    await buildingButtons.first().click();

    const toggle = page.getByTestId("admin-building-status-toggle");
    await expect(toggle).toBeVisible();
    const originalLabel = (await toggle.innerText()).trim();

    await toggle.click();
    await expect(toggle).not.toHaveText(originalLabel);

    // Revert immediately -- leaves the local test database exactly as found.
    await toggle.click();
    await expect(toggle).toHaveText(originalLabel);
  });

  test("Supervisor is denied setBuildingStatus even when the request is invoked directly", async ({ browser }) => {
    const supervisorCookie = await getSessionCookie(browser, "supervisor");

    const context = await browser.newContext();
    const page = await context.newPage();
    try {
      await installActionRecorder(page);
      await loginAs(page, ROLE_EMAILS.admin);
      await page.goto("/administration");

      await captureActionResult(page, () => page.getByTestId("admin-building-button").first().click());
      const toggle = page.getByTestId("admin-building-status-toggle");
      await expect(toggle).toBeVisible();

      // Swapped to Supervisor's real session -- requireInventoryEditor()
      // must reject this before any database write, so no revert is
      // needed: a denied request never reaches the update statement.
      await switchSession(context, supervisorCookie);
      const result = await captureActionResult(page, () => toggle.click());
      expect(result.body).toContain("cannot edit inventory records");
    } finally {
      await context.close();
    }
  });
});
