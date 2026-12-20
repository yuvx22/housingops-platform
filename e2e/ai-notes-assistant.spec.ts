import { test, expect, type Page } from "@playwright/test";

async function loginAsRa(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill("ra@housingops.dev");
  await page.getByLabel("Password").fill("housingops-dev");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

test.describe("AI notes assistant", () => {
  test("drafts, reviews, and applies inspection items from text notes", async ({ page }) => {
    await loginAsRa(page);
    await page.goto("/inspections/new");

    // Sprint 24: the AI notes assistant now lives behind a collapsed
    // "Advanced" disclosure (the exception-only walkthrough is the primary
    // path) -- expand it before interacting with any of its controls.
    await page.getByRole("button", { name: /Advanced: dictate a full narration/ }).click();

    // AI notes assistant is disabled until a unit is selected.
    const generateButton = page.getByRole("button", { name: "Generate AI Draft" });
    await expect(generateButton).toBeDisabled();

    await page.getByLabel("Location").selectOption({ index: 1 });
    await page.getByLabel("Building").selectOption({ index: 1 });
    await page.getByLabel("Unit / room").selectOption({ index: 1 });

    const notesField = page.getByLabel("Inspection notes");
    await notesField.fill(
      "Kitchen sink is leaking badly and needs urgent repair. Living room has trash on the floor.",
    );

    // Draft labels required by the work order: AI Draft / human review /
    // preview-only, always visible while the assistant is in use.
    await expect(page.getByText("AI Draft", { exact: true })).toBeVisible();
    await expect(page.getByText("Human review required", { exact: true })).toBeVisible();
    await expect(page.getByText("Preview only until approved", { exact: true })).toBeVisible();

    await generateButton.click();

    const applyButton = page.getByRole("button", { name: /Apply \d+ reviewed item/ });
    await expect(applyButton).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("AI Suggested").first()).toBeVisible();

    const draftItemCount = await page
      .getByText("— AI-suggested finding", { exact: false })
      .count();
    expect(draftItemCount).toBeGreaterThan(0);

    await applyButton.click();

    await expect(page.getByText(/Applied \d+ AI-drafted item/)).toBeVisible();
    // Applied items are marked in the main inspection item list too.
    await expect(page.getByText("AI Suggested").first()).toBeVisible();
  });

  test("falls back to manual entry with a visible error when notes are empty", async ({ page }) => {
    await loginAsRa(page);
    await page.goto("/inspections/new");

    // Sprint 24: expand the "Advanced" disclosure before this control exists.
    await page.getByRole("button", { name: /Advanced: dictate a full narration/ }).click();

    await page.getByLabel("Location").selectOption({ index: 1 });
    await page.getByLabel("Building").selectOption({ index: 1 });
    await page.getByLabel("Unit / room").selectOption({ index: 1 });

    // Nothing to draft — the generate button stays disabled rather than
    // silently sending an empty request.
    await expect(page.getByRole("button", { name: "Generate AI Draft" })).toBeDisabled();
  });
});
