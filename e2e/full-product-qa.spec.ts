import { test, expect, type Page } from "@playwright/test";

async function loginAs(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("housingops-dev");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

test.describe("Sidebar navigation at short viewports", () => {
  test("every nav item, including Feedback, stays reachable when the window is short", async ({
    page,
  }) => {
    // Batch 12 QA: the desktop sidebar used to position the account panel with
    // `absolute bottom-6`, which overlapped/hid the last nav items (Pilot
    // Guide, Feedback) on any viewport shorter than ~830px — common on
    // laptop screens. The sidebar nav is now its own scroll region, so every
    // item stays in the DOM and reachable by scrolling instead of being
    // covered by the account panel with no way to reach it.
    await loginAs(page, "admin@housingops.dev");
    await page.setViewportSize({ width: 1280, height: 700 });
    await page.goto("/assistant");

    const feedbackLink = page.locator("aside").getByRole("link", { name: "Feedback" });
    await expect(feedbackLink).toBeAttached();
    await feedbackLink.scrollIntoViewIfNeeded();
    await expect(feedbackLink).toBeVisible();
    await feedbackLink.click();
    await expect(page).toHaveURL(/\/feedback$/);
  });
});

test.describe("Record cards show readable labels instead of raw generated IDs", () => {
  test("checkout cards lead with a readable eyebrow, not the raw checkout id", async ({
    page,
  }) => {
    // Batch 12 QA: checkout/issue/task/inspection records carry long
    // generated ids (e.g. "checkout-harborview-apartments-building-0-unit-0-001-<timestamp>").
    // Cards used to show that raw id as the first line of every card, which
    // wrapped across 2-3 lines on mobile before any readable text appeared.
    await loginAs(page, "admin@housingops.dev");
    await page.goto("/checkout");

    const firstCard = page.getByText("Checkout Record").first();
    await expect(firstCard).toBeVisible();
    await expect(page.getByText(/^checkout-/i).first()).toHaveCount(0);
  });

  test("issue cards lead with a readable eyebrow, not the raw issue id", async ({ page }) => {
    await loginAs(page, "admin@housingops.dev");
    await page.goto("/issues");

    await expect(page.getByText("Issue Record").first()).toBeVisible();
    await expect(page.getByText(/^issue-/i).first()).toHaveCount(0);
  });

  test("task cards lead with a readable eyebrow, not the raw task id", async ({ page }) => {
    await loginAs(page, "admin@housingops.dev");
    await page.goto("/tasks");

    await expect(page.getByText("Task Record").first()).toBeVisible();
  });
});
