import { test, expect } from "@playwright/test";
test("Staff demo opens an employee and previews permissions on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/more");
  await page
    .locator("#main-content")
    .getByRole("button", { name: "Staff Management", exact: true })
    .click();
  await expect(page).toHaveURL("/staff");
  await page.getByTestId("staff-search-input").fill("Arjun");
  await page.getByTestId("staff-row-STF-0002").click();
  await page.getByRole("button", { name: "Manage Permissions" }).click();
  await expect(page.getByTestId("manage-permissions-view")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.getByTestId("perm-open-preview-btn").click();
  await expect(page.getByTestId("access-preview-view")).toBeVisible();
});
