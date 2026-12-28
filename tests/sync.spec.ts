import { test, expect } from "@playwright/test";

test("mobile settings opens Sync Center and preserves demo offline state", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/settings");
  await page.getByTestId("settings-nav-offline_sync").click({ timeout: 5000 });
  await expect(page).toHaveURL(/\/sync$/);
  const offline = page.getByTestId("sim-network-offline");
  await offline.click();
  await page.reload();
  await expect(offline).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 320);
  await page.getByTestId("sim-network-online").click();
  await page.getByTestId("open-conflicts-tab").click();
  await expect(
    page
      .getByRole("heading", { name: "Conflict Resolution", exact: true })
      .first(),
  ).toBeVisible();
});

test("offline browser leaves the demo queue unchanged", async ({
  page,
  context,
}) => {
  await page.goto("/sync");
  await page.getByTestId("sim-network-online").click();
  const snapshot = () =>
    page.evaluate(() => localStorage.getItem("aparts.sync.demo.v1"));
  const before = await snapshot();
  expect(before).toBeTruthy();
  await context.setOffline(true);
  await expect(page.getByText(/Device is offline/)).toBeVisible();
  await page.getByTestId("sync-now-button").click();
  await expect(
    page.getByText("Reconnect before running demo sync."),
  ).toBeVisible();
  expect(await snapshot()).toBe(before);
  await context.setOffline(false);
  await expect(page.getByText(/Device is offline/)).toBeHidden();
});
