import { test, expect, type Page } from "@playwright/test";

async function loginAsRa(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill("ra@housingops.dev");
  await page.getByLabel("Password").fill("housingops-dev");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

// Finds a seeded, submitted inspection with at least one Failed finding
// (rendered under "Items needing correction" with a per-finding "Log issue"
// link carrying sourceInspectionItemId) rather than hardcoding an
// inspection ID that could shift if the seed script changes.
async function goToInspectionWithFailedFinding(page: Page) {
  await page.goto("/inspections");
  await page.getByLabel("Status").selectOption("Completed");

  const links = page.locator('a[href^="/inspections/inspection-"]');
  const count = await links.count();
  const hrefs: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const href = await links.nth(index).getAttribute("href");
    if (href) hrefs.push(href);
  }

  for (const href of hrefs.slice(0, 20)) {
    await page.goto(href);
    if (await page.locator('a[href*="sourceInspectionItemId="]').count()) {
      return true;
    }
  }

  return false;
}

test.describe("Log issue from inspection finding", () => {
  test("preserves finding context through /issues/new into the saved issue", async ({ page }) => {
    await loginAsRa(page);

    const found = await goToInspectionWithFailedFinding(page);
    expect(found).toBe(true);

    const findingLink = page.locator('a[href*="sourceInspectionItemId="]').first();
    const findingCard = findingLink.locator("xpath=..");
    const paragraphs = findingCard.locator("p");
    const spaceLabelText = ((await paragraphs.nth(0).textContent()) ?? "").trim();
    const categoryPriorityText = ((await paragraphs.nth(1).textContent()) ?? "").trim();

    const [expectedSpace, expectedLabel] = spaceLabelText.split(" / ").map((part) => part.trim());
    const [expectedCategory, expectedPriority] = categoryPriorityText
      .split("/")
      .map((part) => part.trim());

    await findingLink.click();
    await page.waitForURL(/\/issues\/new\?.*sourceInspectionItemId=/);

    // Source banner tells the user they are logging from a specific finding,
    // with readable labels rather than raw IDs.
    await expect(page.getByText("Logging issue from inspection finding")).toBeVisible();
    await expect(page.getByText(`${expectedSpace} — ${expectedLabel}`).first()).toBeVisible();

    await expect(page.getByLabel("Space")).toHaveValue(expectedSpace);
    if (expectedCategory !== "Issue category pending") {
      await expect(page.getByLabel("Category")).toHaveValue(expectedCategory);
    }
    await expect(page.getByLabel("Priority")).toHaveValue(expectedPriority);
    await expect(page.getByLabel("Issue title")).toHaveValue(`${expectedSpace} — ${expectedLabel}`);

    const descriptionValue = await page.getByLabel("Description").inputValue();

    // Assigned team isn't part of the finding — still required to submit.
    await page.getByLabel("Assigned team").selectOption({ index: 1 });

    await page.getByRole("button", { name: "Submit issue" }).click();
    await expect(page.getByText("Issue submitted")).toBeVisible({ timeout: 15000 });

    await page.getByRole("link", { name: "View issue", exact: true }).click();
    await page.waitForURL(/\/issues\/issue-/);

    // Issue detail preserves the same source finding + inspection context.
    await expect(page.getByText("Source finding")).toBeVisible();
    await expect(page.getByText(`${expectedSpace} — ${expectedLabel}`).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "View source inspection →" })).toBeVisible();

    if (expectedCategory !== "Issue category pending") {
      await expect(page.getByText(expectedCategory, { exact: true }).first()).toBeVisible();
    }
    if (descriptionValue) {
      await expect(page.getByText(descriptionValue)).toBeVisible();
    }
  });
});
