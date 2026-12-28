import { test, expect } from "@playwright/test";

test("mobile backup includes unsynced operations and restores into demo storage", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/settings");
  await page
    .getByTestId("settings-nav-backup_restore")
    .click({ timeout: 5000 });
  await expect(page).toHaveURL(/\/backup$/);
  await expect(page.getByTestId("backup-center-page")).toBeVisible();
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 320);
  const downloading = page.waitForEvent("download", { timeout: 5000 });
  await page.getByTestId("create-backup-button").click();
  const file = await downloading;
  await page.getByTestId("restore-backup-button").click();
  await page.getByTestId("restore-file-input").setInputFiles(await file.path());
  await expect(page.getByText("Continue to Preview")).toBeEnabled();
  await page.getByText("Continue to Preview").click();
  await expect(page.getByText("Pending Sync Operations").first()).toBeVisible();
  await page.getByText("Review & Confirm").click({ timeout: 5000 });
  await page.getByRole("checkbox").check();
  await page.getByTestId("confirm-restore-button").click();
  await expect(
    page.getByRole("heading", { name: "Restore Completed" }),
  ).toBeVisible();
});
