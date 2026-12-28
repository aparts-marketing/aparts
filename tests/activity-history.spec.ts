import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("mobile activity search, filters and masked CSV", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/more");
  await page
    .locator("#main-content")
    .getByRole("button", { name: "Activity History", exact: true })
    .click();
  const root = page.getByTestId("activity-history-page");
  await expect(root).toBeVisible();
  await page.getByTestId("audit-filter-button").click();
  await page.getByRole("button", { name: "Apply Filters" }).click();
  const input = page.getByLabel("Search activity history");
  await input.fill("INV-2048");
  await expect(root).toContainText("₹105");
  await page.getByLabel("Hide financial details").click();
  await expect(root).not.toContainText("₹105");
  await input.fill("");
  const download = page.waitForEvent("download");
  await page.getByTestId("audit-export-csv").click();
  expect(await readFile(await (await download).path(), "utf8")).not.toContain(
    "₹",
  );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});
test("employee preview blocks audit logs", async ({ page }) => {
  await page.goto("http://127.0.0.1:5194/activity-history-preview.html");
  await page.getByRole("button", { name: "Staff", exact: true }).click();
  await expect(page.getByTestId("activity-access-denied")).toBeVisible();
  await expect(page.getByTestId("audit-export-csv")).toHaveCount(0);
});
test("local staff permission change appears in history", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "aparts.staff.permissionsHistory.v1",
      JSON.stringify([
        {
          id: "PERM-TEST",
          staffId: "STF-0002",
          staffName: "Demo Employee",
          actorName: "Shop Owner",
          timestamp: new Date().toISOString(),
          grantedLabels: ["Create Bill"],
          revokedLabels: [],
          isDemoData: true,
        },
      ]),
    ),
  );
  await page.goto("/activity-history");
  await page.getByLabel("Search activity history").fill("PERM-TEST");
  await expect(page.getByTestId("activity-history-page")).toContainText(
    "Staff permissions updated",
  );
});
