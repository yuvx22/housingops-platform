import { test, expect, type Page } from "@playwright/test";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("housingops-dev");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

test.describe("Supervisor AI chat", () => {
  test("answers a supported question with grounded citations", async ({ page }) => {
    await login(page, "supervisor@housingops.dev");
    await page.goto("/assistant");

    await expect(page.getByText("Grounded in real data", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Which buildings are most at risk?" }).click();

    // The user's question renders first, then the assistant's grounded answer.
    await expect(page.getByText("Which buildings are most at risk?").first()).toBeVisible();
    await expect(page.getByText(/risk/i).last()).toBeVisible({ timeout: 15000 });

    // A well-grounded answer must cite at least one real building/unit/issue/task record.
    const citationLink = page.locator('a[href^="/units/"]').first();
    await expect(citationLink).toBeVisible({ timeout: 15000 });
  });

  test("refuses a question it has no real data to answer", async ({ page }) => {
    await login(page, "supervisor@housingops.dev");
    await page.goto("/assistant");

    await page.getByPlaceholder("Ask about readiness, today's priorities, vendors, or walkthrough-ready units...").fill(
      "What color is the sky?",
    );
    // exact: true avoids Playwright's fuzzy substring name matching colliding
    // with example-question buttons that happen to contain "ask" (e.g.
    // "Which tasks are overdue?").
    await page.getByRole("button", { name: "Ask", exact: true }).click();

    await expect(page.getByText("No matching data — refused rather than guessing")).toBeVisible({
      timeout: 15000,
    });
    await expect(page.getByText(/I don't have a way to answer that/)).toBeVisible();
  });

  test("is restricted to Supervisor and Admin roles", async ({ page }) => {
    await login(page, "ra@housingops.dev");
    await page.goto("/assistant");

    await expect(page.getByText("Restricted to Supervisor and Admin roles")).toBeVisible();
  });
});
