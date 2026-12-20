import { test, expect, type Page } from "@playwright/test";

// Exercises Phase 3B's simulation-capable core operations end to end,
// through the real browser UI and a real signed-in session -- the layer
// npm run simulation:selftest cannot reach on its own, since the real
// server actions (createIssue, createTask, createCheckoutRecord,
// saveInspection, the work-order actions) all call getCurrentUser(), a
// real Next.js request/session dependency. Runs against the isolated
// e2e-only simulation database (playwright.config.ts's
// HOUSINGOPS_TEST_SIMULATION_DB_PATH + e2e/global-setup.ts's reset), never
// the founder's real db/simulation.db, db/local.db, or db/demo.db.
//
// Serial: every test in this file shares the one isolated simulation
// database and the one active-environment cookie a signed-in session
// carries -- running them out of order or in parallel would make one
// test's created records interfere with another's assertions.
test.describe.configure({ mode: "serial" });

async function loginAs(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("housingops-dev");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

async function switchEnvironment(page: Page, displayName: string) {
  await page.goto("/");
  const select = page.getByLabel("Environment");
  await expect(select).toBeVisible();
  await select.selectOption({ label: displayName });
  await page.waitForLoadState("networkidle");
}

test.describe("Simulation runtime selection", () => {
  test("Admin can switch into Simulation, and the environment banner/badge make it unmistakable", async ({ page }) => {
    await loginAs(page, "admin@housingops.dev");
    await switchEnvironment(page, "Simulation State University");

    await expect(page.getByText(/SIMULATION/i).first()).toBeVisible();
    await expect(page.getByText(/Simulation State University/i).first()).toBeVisible();
  });

  test("Simulation dashboard shows the real 36-unit total, never Bayview's 1,496", async ({ page }) => {
    await loginAs(page, "admin@housingops.dev");
    await switchEnvironment(page, "Simulation State University");
    await page.goto("/");

    await expect(page.getByText("36", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("1,496")).toHaveCount(0);
  });
});

test.describe("Inspection save isolation (Blocker #1 fix)", () => {
  test("a new inspection can be created and saved against a real Simulation unit", async ({ page }) => {
    await loginAs(page, "admin@housingops.dev");
    await switchEnvironment(page, "Simulation State University");
    await page.goto("/inspections/new");

    await page.getByLabel("Location").selectOption({ index: 1 });
    await page.getByLabel("Building").selectOption({ index: 1 });
    await page.getByLabel("Unit / room").selectOption({ index: 1 });
    await page.getByLabel("Inspection type").selectOption({ index: 1 });

    await page.getByRole("button", { name: "Save Draft" }).click();
    await expect(page.getByText("Draft saved to the database.")).toBeVisible();
  });
});

test.describe("Issue create/update isolation", () => {
  test("a new issue can be logged against a Simulation unit", async ({ page }) => {
    await loginAs(page, "admin@housingops.dev");
    await switchEnvironment(page, "Simulation State University");
    await page.goto("/issues/new");

    await page.getByLabel("Location").selectOption({ index: 1 });
    await page.getByLabel("Building").selectOption({ index: 1 });
    await page.getByLabel("Unit / room").selectOption({ index: 1 });
    await page.getByLabel("Category").selectOption({ index: 1 });
    await page.getByLabel("Priority").selectOption({ index: 1 });
    await page.getByLabel("Assigned team").selectOption({ index: 1 });
    await page.getByLabel("Issue title").fill("E2E simulation issue");
    await page.getByLabel("Description").fill("Created by e2e/simulation-mode.spec.ts");

    await page.getByRole("button", { name: "Submit issue" }).click();
    await expect(page.getByRole("heading", { name: "Issue submitted" })).toBeVisible();
  });

  test("the newly created issue appears in the Simulation issue queue", async ({ page }) => {
    await loginAs(page, "admin@housingops.dev");
    await switchEnvironment(page, "Simulation State University");
    await page.goto("/issues");

    await expect(page.getByText("E2E simulation issue")).toBeVisible();
  });

  test("switching back to Bayview, the Simulation-only issue is NOT visible (adversarial cross-environment check)", async ({ page }) => {
    await loginAs(page, "admin@housingops.dev");
    await switchEnvironment(page, "Bayview Housing");
    await page.goto("/issues");

    await expect(page.getByText("E2E simulation issue")).toHaveCount(0);
  });
});

test.describe("Task create/update isolation", () => {
  test("a new task can be created for Simulation and assignment cycles through real Simulation staff", async ({ page }) => {
    await loginAs(page, "admin@housingops.dev");
    await switchEnvironment(page, "Simulation State University");
    await page.goto("/tasks/new");

    // NewTaskForm also has a "Link issue" dropdown, whose <option> text
    // (an issue's title/location) can itself contain words like "Building"
    // or "Unit" -- both getByLabel's accessible-name matching and a
    // hasText label filter end up matching that dropdown's hidden option
    // text too. Scoping to the exact <span> label text (exact: true, so a
    // partial substring match inside an unrelated option can't qualify)
    // and walking to its sibling <select> is unambiguous regardless.
    function fieldSelect(labelText: string) {
      return page.getByText(labelText, { exact: true }).locator("xpath=following-sibling::select");
    }

    await page.getByLabel("Task title").fill("E2E simulation task");
    await page.getByLabel("Task type").selectOption({ index: 1 });
    await page.getByLabel("Priority").selectOption({ index: 1 });
    await page.getByLabel("Assigned team").selectOption({ index: 1 });
    await fieldSelect("Location").selectOption({ index: 1 });
    await fieldSelect("Building").selectOption({ index: 1 });
    await fieldSelect("Unit / room").selectOption({ index: 1 });
    await page.getByLabel("Due date").fill("2026-06-08");
    await page.getByLabel("Due window").selectOption({ index: 1 });
    await page.getByLabel("Description / instructions").fill("Created by e2e/simulation-mode.spec.ts");

    await page.getByRole("button", { name: "Submit task" }).click();
    await expect(page.getByRole("heading", { name: "Task submitted" })).toBeVisible();

    await page.getByRole("link", { name: "View task", exact: true }).click();
    await page.waitForURL((url) => url.pathname.startsWith("/tasks/"));

    await page.getByRole("button", { name: "Assign Staff" }).click();
    const assignedText = await page.getByText("Assigned staff").locator("xpath=following-sibling::p").first().textContent();
    expect(assignedText).not.toContain("Alex Morgan");
    expect(assignedText).not.toContain("Jordan Lee");
    expect(assignedText).not.toContain("Priya Shah");
  });
});

test.describe("Checkout create/update isolation", () => {
  test("a new checkout record can be created against a Simulation unit", async ({ page }) => {
    await loginAs(page, "admin@housingops.dev");
    await switchEnvironment(page, "Simulation State University");
    await page.goto("/checkout/new");

    await page.getByLabel("Location").selectOption({ index: 1 });
    await page.getByLabel("Building").selectOption({ index: 1 });
    await page.getByLabel("Unit / room").selectOption({ index: 1 });
    await page.getByLabel("Key / access returned").selectOption({ index: 1 });

    await page.getByRole("button", { name: "Submit checkout" }).click();
    await expect(page.getByRole("heading", { name: "Checkout recorded" })).toBeVisible();
  });
});

test.describe("Work-order lifecycle", () => {
  test("a work order can be created from an issue, assigned a vendor, and advanced through its lifecycle", async ({ page }) => {
    await loginAs(page, "admin@housingops.dev");
    await switchEnvironment(page, "Simulation State University");
    await page.goto("/vendors");

    await expect(page.getByText("Simulation vendor categories")).toBeVisible();

    const issueSelect = page.getByLabel("Issue");
    const issueOptionCount = await issueSelect.locator("option").count();
    test.skip(issueOptionCount <= 1, "no open issue available to create a work order from");

    await issueSelect.selectOption({ index: 1 });
    await page.getByLabel("Vendor").selectOption({ index: 1 });
    await page.getByRole("button", { name: "Create work order" }).click();

    await expect(page.getByText("Requested")).toBeVisible();

    await page.getByRole("button", { name: "Schedule" }).first().click();
    await expect(page.getByText("Scheduled")).toBeVisible();

    await page.getByRole("button", { name: "Accept / Start" }).first().click();
    await expect(page.getByText("In Progress")).toBeVisible();

    await page.getByRole("button", { name: "Mark failed / rework required" }).first().click();
    await expect(page.getByText("Rework Required")).toBeVisible();

    await page.getByRole("button", { name: "Restart" }).first().click();
    await expect(page.getByText("In Progress")).toBeVisible();

    await page.getByRole("button", { name: "Mark complete" }).first().click();
    await expect(page.getByText("Completed")).toBeVisible();
  });
});

test.describe("Readiness isolation", () => {
  test("the Simulation readiness map reflects only Simulation's own buildings", async ({ page }) => {
    await loginAs(page, "admin@housingops.dev");
    await switchEnvironment(page, "Simulation State University");
    await page.goto("/readiness-map");

    await expect(page.getByText("Founders Hall")).toBeVisible();
    await expect(page.getByText("Ridgeline Apartments")).toBeVisible();
    await expect(page.getByText("Harborview")).toHaveCount(0);
  });
});
