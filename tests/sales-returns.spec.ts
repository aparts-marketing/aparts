import { test, expect } from "@playwright/test";
test("More opens demo returns and eligible invoices on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/more");
  await page
    .locator("#main-content")
    .getByRole("button", { name: "Sales Returns", exact: true })
    .click();
  await expect(page).toHaveURL("/sales-returns");
  const root = page.getByTestId("sales-returns-page");
  await root.getByRole("button", { name: "New Return" }).click();
  await page.getByTestId("select-invoice-INV-2041").click();
  await expect(root).toContainText("INV-2041");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});
