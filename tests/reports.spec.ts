import { test, expect } from "@playwright/test";
test("Reports opens from More, retains privacy and exports filtered sales", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/more");
  await page
    .locator("#main-content")
    .getByRole("button", { name: "Reports", exact: true })
    .click();
  await expect(page).toHaveURL("/reports");
  await expect(page.getByTestId("reports-page")).toContainText("DEMO");
  await page.getByTestId("reports-privacy-toggle").click();
  await page.reload();
  await expect(page.getByTestId("reports-privacy-toggle")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByTestId("reports-privacy-toggle").click();
  await page.getByTestId("open-report-sales").click();
  await expect(
    page
      .getByTestId("reports-page")
      .getByRole("heading", { name: "Sales Report", exact: true }),
  ).toBeVisible();
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 740 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  const download = page.waitForEvent("download", { timeout: 4000 });
  await page.getByTestId("reports-export-csv").click();
  expect((await download).suggestedFilename()).toMatch(/\.csv$/i);
});
