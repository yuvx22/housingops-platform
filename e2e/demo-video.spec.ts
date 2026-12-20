import fs from "node:fs";
import path from "node:path";

import { test, expect, type Page } from "@playwright/test";

/**
 * Demo capture helper — walks the supervisor demo path from
 * docs/DEMO_SCRIPT.md and docs/DEMO_SHOT_LIST.md, saving a screenshot per
 * step plus a Playwright video of the whole run. This is a capture tool,
 * not a correctness test: steps that depend on seeded data (e.g. an
 * inspection with AI suggestions) degrade gracefully instead of failing
 * the run if that data isn't present.
 *
 * Everything visited here is seeded mock data — no resident PII, no API
 * keys, no report exports. See "Keep it safe" in docs/DEMO_SCRIPT.md.
 */

test.use({ video: "on", viewport: { width: 1440, height: 900 } });

const CAPTURE_DIR = path.join(process.cwd(), "test-results", "demo-capture");

async function shoot(page: Page, name: string) {
  fs.mkdirSync(CAPTURE_DIR, { recursive: true });
  await page.screenshot({
    path: path.join(CAPTURE_DIR, `${name}.png`),
    fullPage: true,
  });
}

// Finds a seeded, completed inspection whose AI suggestions panel is
// offered (i.e. it has at least one Failed/Needs Attention finding),
// mirroring e2e/ai-suggestions.spec.ts rather than hardcoding an
// inspection ID that could shift if the seed script changes.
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

test.describe("Demo capture walkthrough", () => {
  test.setTimeout(120_000);

  test("captures the full supervisor demo path", async ({ page }) => {
    // 1. Login
    await page.goto("/login");
    await page.getByLabel("Email").fill("supervisor@housingops.dev");
    await page.getByLabel("Password").fill("housingops-dev");
    await shoot(page, "01-login");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL((url) => !url.pathname.startsWith("/login"));

    // 2. Dashboard
    await expect(page.getByRole("heading", { name: "HousingOps Command Center" })).toBeVisible();
    await shoot(page, "02-dashboard");

    // 3. Readiness Map
    await page.goto("/readiness-map");
    await expect(page.getByRole("heading", { name: "Graphical Readiness Map" })).toBeVisible();
    await shoot(page, "03-readiness-map");

    // 4a. Units — list
    await page.goto("/units");
    const firstBuildingLink = page.locator('a[href^="/units/"]').first();
    const buildingHref = await firstBuildingLink.getAttribute("href");
    await expect(firstBuildingLink).toBeVisible();
    await shoot(page, "04a-units-list");

    // 4b. Units — building
    await firstBuildingLink.click();
    if (buildingHref) {
      await page.waitForURL((url) => url.pathname === buildingHref);
    }
    await shoot(page, "04b-units-building");

    // 4c. Units — unit
    if (buildingHref) {
      const firstUnitLink = page.locator(`a[href^="${buildingHref}/"]`).first();
      if (await firstUnitLink.count()) {
        const unitHref = await firstUnitLink.getAttribute("href");
        await firstUnitLink.click();
        if (unitHref) {
          await page.waitForURL((url) => url.pathname === unitHref);
        }
      }
    }
    await shoot(page, "04c-units-unit");

    // 5. New inspection with AI notes
    await page.goto("/inspections/new");
    await page.getByLabel("Location").selectOption({ index: 1 });
    await page.getByLabel("Building").selectOption({ index: 1 });
    await page.getByLabel("Unit / room").selectOption({ index: 1 });
    await shoot(page, "05a-new-inspection-form");

    // Sprint 24: the AI notes assistant now lives behind a collapsed
    // "Advanced" disclosure (the exception-only walkthrough is the primary
    // path) -- expand it before interacting with any of its controls.
    await page.getByRole("button", { name: /Advanced: dictate a full narration/ }).click();

    await page
      .getByLabel("Inspection notes")
      .fill("Kitchen sink is leaking and needs repair. Living room has trash on the floor.");
    await page.getByRole("button", { name: "Generate AI Draft" }).click();

    const applyButton = page.getByRole("button", { name: /Apply \d+ reviewed item/ });
    await expect(applyButton).toBeVisible({ timeout: 15000 });
    await shoot(page, "05b-new-inspection-ai-draft");

    await applyButton.click();
    await expect(page.getByText(/Applied \d+ AI-drafted item/)).toBeVisible();
    await shoot(page, "05c-new-inspection-applied");

    // 6. Inspection detail — AI issue/task suggestions
    const foundSuggestable = await goToInspectionWithSuggestions(page);
    if (foundSuggestable) {
      await page.getByRole("button", { name: "Generate AI Suggestions" }).click();
      await expect(
        page.getByText("Existing issue found").or(page.getByText("AI Suggested").first()),
      ).toBeVisible({ timeout: 15000 });
    }
    await shoot(page, "06-inspection-ai-suggestions");

    // 7. Issues
    await page.goto("/issues");
    await expect(page.getByRole("heading", { name: "Issues", exact: true })).toBeVisible();
    await shoot(page, "07-issues");

    // 8. Tasks
    await page.goto("/tasks");
    await expect(page.getByRole("heading", { name: "Tasks", exact: true })).toBeVisible();
    await shoot(page, "08-tasks");

    // 9. Supervisor AI Assistant
    await page.goto("/assistant");
    await expect(page.getByText("Grounded in real data", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Which buildings are most at risk?" }).click();
    await expect(page.getByText(/risk/i).last()).toBeVisible({ timeout: 15000 });
    await shoot(page, "09-supervisor-ai-assistant");

    // 10. Audit Log
    await page.goto("/administration/audit-log");
    await expect(page.getByRole("heading", { name: "Audit Log" })).toBeVisible();
    await shoot(page, "10-audit-log");

    // 11. Pilot Guide
    await page.goto("/pilot");
    await expect(page.getByRole("heading", { name: "Pilot Guide" })).toBeVisible();
    await shoot(page, "11-pilot-guide");
  });
});
