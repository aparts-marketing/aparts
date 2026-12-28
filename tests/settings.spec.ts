import { test, expect } from "@playwright/test";
test("shop settings persist on mobile and open activity history", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/more");
  await page
    .locator("#main-content")
    .getByRole("button", { name: "Settings", exact: true })
    .click();
  const shop = page.getByTestId("settings-nav-shop_profile");
  await shop.click();
  const name = page.getByLabel(/Business Name/);
  await name.fill("Sample Shop");
  await page.getByTestId("settings-save-button").click();
  await expect(page.getByText("Settings saved on this device.")).toBeVisible();
  await page.reload();
  await shop.click();
  await expect(name).toHaveValue("Sample Shop");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.getByLabel("Back to settings").click();
  await page.getByTestId("settings-nav-activity_history").click();
  await expect(page.getByTestId("activity-history-page")).toBeVisible();
});
test("help and about open directly", async ({ page }) => {
  for (const path of ["help", "about"]) {
    await page.goto("/" + path);
    await expect(page.getByTestId("settings-" + path + "-view")).toBeVisible();
    await page
      .getByRole("button", { name: "Back", exact: false })
      .first()
      .click();
    await expect(page).toHaveURL("/more");
  }
});
test("sample invoice switches paper sizes and opens browser print", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/settings");
  await page.getByTestId("settings-nav-print").click();
  const invoice = page.locator(".aparts-printable-invoice");
  for (const [name, paper] of [
    ["58mm", "thermal_58mm"],
    ["80mm", "thermal_80mm"],
    ["A4", "a4_invoice"],
  ]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(invoice).toHaveAttribute("data-paper", paper);
  }
  await page.evaluate(() => {
    window.print = () => (document.body.dataset.printed = "yes");
  });
  await page.getByTestId("settings-test-print").click();
  await expect(page.locator("body")).toHaveAttribute("data-printed", "yes");
  await page.emulateMedia({ media: "print" });
  await expect(invoice).toBeVisible();
});
