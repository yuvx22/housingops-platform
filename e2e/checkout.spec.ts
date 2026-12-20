import { test, expect, type Page } from "@playwright/test";

async function loginAs(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("housingops-dev");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

test.describe("Checkout workspace", () => {
  test("shows the checkout queue and summary cards", async ({ page }) => {
    // Batch 17: /checkout now requires a session (proxy.ts) -- this used to
    // be reachable unauthenticated, which was exactly the gap that batch
    // closed. Log in first so this test still exercises real page content
    // instead of asserting on a redirect-to-login.
    await loginAs(page, "ra@housingops.dev");
    await page.goto("/checkout");

    await expect(page.getByRole("heading", { name: "Checkout", exact: true })).toBeVisible();
    await expect(page.getByText("Pending Checkouts")).toBeVisible();
    await expect(page.getByText("Completed Checkouts")).toBeVisible();
    await expect(page.getByText("Improper Checkouts")).toBeVisible();
    await expect(page.getByRole("paragraph").filter({ hasText: "Ready for Inspection" })).toBeVisible();
  });

  test("filters the queue by search text", async ({ page }) => {
    await loginAs(page, "ra@housingops.dev");
    await page.goto("/checkout");

    await page.getByPlaceholder("Search unit, building, or location").fill("zzz-no-match-zzz");
    await expect(page.getByText("No checkouts found")).toBeVisible();

    await page.getByPlaceholder("Search unit, building, or location").fill("");
    await expect(page.getByText("No checkouts found")).toHaveCount(0);
  });
});

test.describe("Record checkout", () => {
  test("records a checkout for a verified unit", async ({ page }) => {
    await loginAs(page, "ra@housingops.dev");
    await page.goto("/checkout/new");

    await page.getByLabel("Location").selectOption({ index: 1 });
    await page.getByLabel("Building").selectOption({ index: 1 });
    await page.getByLabel("Unit / room").selectOption({ index: 1 });
    await page.getByLabel("Key / access returned").selectOption({ index: 1 });

    await page.getByRole("button", { name: "Submit checkout" }).click();

    await expect(page.getByText("Checkout recorded")).toBeVisible();
    await expect(page.getByRole("link", { name: "View checkout", exact: true })).toBeVisible();
  });
});
