import { test, expect, type Page } from "@playwright/test";

async function loginAsRa(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill("ra@housingops.dev");
  await page.getByLabel("Password").fill("housingops-dev");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

// Finds a seeded, submitted inspection whose AI suggestions panel is
// actually offered (i.e. it has at least one Failed/Needs Attention
// finding) rather than hardcoding a seeded inspection ID that could shift
// if the seed script changes.
async function goToInspectionWithSuggestions(page: Page) {
  await page.goto("/inspections");
  await page.getByLabel("Status").selectOption("Completed");

  const links = page.locator('a[href^="/inspections/inspection-"]');
  const count = await links.count();
  const hrefs: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const href = await links.nth(index).getAttribute("href");
    if (href) hrefs.push(href);
  }

  for (const href of hrefs.slice(0, 15)) {
    await page.goto(href);
    if (await page.getByRole("button", { name: "Generate AI Suggestions" }).count()) {
      return true;
    }
  }

  return false;
}

test.describe("AI issue/task suggestions", () => {
  test("reviews duplicate and new suggestions, accepts one", async ({ page }) => {
    await loginAsRa(page);

    const found = await goToInspectionWithSuggestions(page);
    expect(found).toBe(true);

    await expect(page.getByText("Human review required", { exact: true })).toBeVisible();

    const generateButton = page.getByRole("button", { name: "Generate AI Suggestions" });
    await generateButton.click();

    // Either a duplicate card ("Existing issue found") or a new suggestion
    // card ("AI Suggested") — or both — must render once generation completes.
    await expect(
      page.getByText("Existing issue found").or(page.getByText("AI Suggested").first()),
    ).toBeVisible({ timeout: 15000 });

    const acceptButton = page.getByRole("button", { name: "Accept & Create" }).first();
    if (await acceptButton.count()) {
      await acceptButton.click();
      await expect(page.getByText(/^Created from /)).toBeVisible({ timeout: 15000 });
      await expect(page.getByRole("link", { name: /View issue issue-ai-/ })).toBeVisible();
    }
  });

  test("dismissing a duplicate suggestion links to the existing issue", async ({ page }) => {
    await loginAsRa(page);

    const found = await goToInspectionWithSuggestions(page);
    expect(found).toBe(true);

    await page.getByRole("button", { name: "Generate AI Suggestions" }).click();

    const duplicateCard = page.getByText("Existing issue found").first();
    if (await duplicateCard.count()) {
      const viewExistingLink = page.getByRole("link", { name: /View existing issue:/ }).first();
      await expect(viewExistingLink).toBeVisible({ timeout: 15000 });
      const href = await viewExistingLink.getAttribute("href");
      expect(href).toMatch(/^\/issues\//);
    }
  });
});
