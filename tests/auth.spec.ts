import { test, expect } from "@playwright/test";
test.use({
  storageState: { cookies: [], origins: [] },
  viewport: { width: 320, height: 740 },
});
test("offline first login, owner session and logout", async ({
  page,
  context,
}) => {
  await page.goto("/inventory");
  await expect(page.getByTestId("login-page")).toBeVisible();
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 320);
  await context.setOffline(true);
  await expect(page.getByTestId("demo-owner-button")).toBeDisabled();
  await context.setOffline(false);
  await page.getByTestId("demo-owner-button").click();
  const profile = page.getByLabel("Open owner profile");
  await expect(profile).toBeVisible();
  expect(
    await page.evaluate(() =>
      localStorage.getItem("aparts.auth.demoSession.v1"),
    ),
  ).toBeNull();
  await page.reload();
  await profile.click();
  await page.getByTestId("logout-button").click();
  await page.getByTestId("confirm-logout-button").click();
  await expect(page.getByTestId("login-page")).toBeVisible();
  await page.goto("/billing");
  await expect(page.getByTestId("login-page")).toBeVisible();
});
test("staff remembered session and blocked financial routes", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByTestId("forgot-password-link").click();
  await expect(page.getByTestId("forgot-password-flow")).toBeVisible();
  await page.goto("/login");
  await page.getByRole("checkbox").check();
  await page.getByTestId("demo-staff-button").click();
  await expect(page.getByLabel("Open staff profile")).toBeVisible();
  expect(
    await page.evaluate(() =>
      localStorage.getItem("aparts.auth.demoSession.v1"),
    ),
  ).toBeTruthy();
  for (const path of [
    "/billing",
    "/reports",
    "/transactions",
    "/customers",
    "/backup",
    "/staff",
  ]) {
    await page.goto(path);
    await expect(page.getByTestId("access-denied-page")).toBeVisible();
  }
  await page.goto("/inventory");
  await expect(page.getByLabel("Open staff profile")).toBeVisible();
});

test("expired demo session cannot restore a protected page", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByTestId("demo-owner-button").click();
  await expect(page.getByLabel("Open owner profile")).toBeVisible();
  await page.evaluate(() => {
    const key = "aparts.auth.demoSession.v1";
    const data = JSON.parse(sessionStorage.getItem(key)!);
    sessionStorage.setItem(key, JSON.stringify({ ...data, expiresAtMs: 1 }));
  });
  await page.goto("/inventory");
  await expect(page.getByTestId("session-expired-page")).toBeVisible();
  await expect(page.getByLabel("Open owner profile")).toHaveCount(0);
});
