import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const BASE_URL = process.env.SCREENSHOT_BASE_URL ?? "http://localhost:3101";
const OUT_DIR = fileURLToPath(new URL("../screenshots/", import.meta.url));

const shots = [
  { path: "/", file: "dashboard.png", label: "Dashboard" },
  { path: "/assistant", file: "ai-assistant.png", label: "AI Assistant" },
  { path: "/tasks", file: "tasks-schedule.png", label: "Tasks (scheduling view)" },
  { path: "/inspections", file: "inspections.png", label: "Inspections" },
  { path: "/units", file: "building-management.png", label: "Units / Building management" },
  { path: "/readiness-map", file: "room-readiness.png", label: "Room Readiness Map" },
  { path: "/daily-summary", file: "analytics.png", label: "Daily Summary (Analytics)" },
];

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  const page = await context.newPage();

  await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
  const supervisorButton = page.locator("form button", { hasText: /supervisor/i });
  await supervisorButton.first().click();
  await page.waitForURL(`${BASE_URL}/`, { timeout: 10000 });

  for (const shot of shots) {
    await page.goto(`${BASE_URL}${shot.path}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(600);
    await page.screenshot({ path: join(OUT_DIR, shot.file), fullPage: false });
    console.log(`Captured ${shot.label} -> screenshots/${shot.file}`);
  }

  await browser.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
