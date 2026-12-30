import { chromium, expect } from "@playwright/test";
import { existsSync } from "node:fs";
import { fixtureURL } from "./fixture-url.mjs";

const browser = await chromium.launch({
  executablePath: existsSync("/usr/bin/chromium")
    ? "/usr/bin/chromium"
    : undefined,
});
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 740 } });
  page.setDefaultTimeout(12000);
  const user = { id: "fixture", email: "owner@example.test" };
  let active = true;
  const paths = [];
  await page.route("https://demo.supabase.co/**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    paths.push(path);
    if (path === "/auth/v1/token") {
      if (req.postDataJSON().password !== "fixture-only")
        return route.fulfill({
          status: 400,
          json: { message: "Invalid login credentials" },
        });
      return route.fulfill({
        json: {
          user,
          access_token: "fixture",
          refresh_token: "fixture",
          token_type: "bearer",
          expires_in: 3600,
        },
      });
    }
    if (path === "/rest/v1/profiles")
      return route.fulfill({
        json: [{ id: user.id, display_name: "Fixture", active, role: "owner" }],
      });
    return route.fulfill({ json: {} });
  });
  await page.goto(fixtureURL + "/backup");
  const login = page.getByRole("button", { name: "Sign in", exact: true });
  await login.waitFor();
  expect(paths).toEqual([]);
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill("invalid");
  await login.click();
  await page.getByText(/Sign-in failed/).waitFor();
  expect(paths).toEqual(["/auth/v1/token"]);
  await page.getByLabel("Password", { exact: true }).fill("fixture-only");
  await login.click();
  const backup = page.getByText("Create backup");
  await backup.waitFor();
  await page.reload();
  await backup.waitFor();
  active = false;
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.getByText("Access unavailable").waitFor();
  await expect(backup).toHaveCount(0);
  await page.getByRole("button", { name: "Sign out" }).click();
  await login.waitFor();
  expect(paths).toContain("/auth/v1/logout");
  await page.goto(fixtureURL + "/backup");
  await login.waitFor();
  await expect(backup).toHaveCount(0);
  expect(
    await page.evaluate(() => localStorage.getItem("sb-demo-auth-token")),
  ).toBeNull();
  console.log(
    "Login, reload, deactivation, logout and protected navigation passed",
  );
} finally {
  await browser.close();
}
