import { fixtureURL } from "./fixture-url.mjs";
// Run against the local build with the fictional demo project, never a live shop.
import { chromium, expect } from "@playwright/test";
import { existsSync } from "node:fs";
const browser = await chromium.launch({
  executablePath: existsSync("/usr/bin/chromium")
    ? "/usr/bin/chromium"
    : undefined,
});
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
  page.setDefaultTimeout(45000);
  await page.addInitScript(() =>
    localStorage.setItem(
      "sb-demo-auth-token",
      JSON.stringify({
        access_token: "fake",
        refresh_token: "fake",
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: "abc" },
      }),
    ),
  );
  let profile = {
    id: "abc",
    display_name: "Fixture",
    active: true,
    role: "owner",
  };
  const marker = () =>
    page.evaluate(() =>
      JSON.parse(
        localStorage.getItem("aparts.validated.https://demo.supabase.co") ??
          "null",
      ),
    );
  const refresh = () =>
    page.evaluate(() => window.dispatchEvent(new Event("focus")));
  let release;
  const hold = new Promise((resolve) => {
    release = resolve;
  });
  let slow = false;
  const requests = [];
  await page.context().route("https://demo.supabase.co/**", async (r) => {
    const path = new URL(r.request().url()).pathname.split("/").pop();
    requests.push(path);
    const user = { ...profile };
    if (path === "profiles" && slow) await hold;
    await r.fulfill({ json: path === "profiles" ? [user] : [] });
  });
  await page.goto(fixtureURL + "/backup");
  await page.getByText("Create backup").waitFor();
  expect((await marker()).role).toBe("owner");
  slow = true;
  const first = page.waitForRequest((r) => r.url().includes("/profiles?"));
  await refresh();
  await first;
  slow = false;
  profile.role = "admin";
  await refresh();
  await page.getByTestId("access-denied-page").waitFor();
  release();
  expect((await marker()).role).toBe("admin");
  await expect(page.getByText("Create backup")).toHaveCount(0);
  profile.active = false;
  await refresh();
  await page.getByText("Access unavailable").waitFor();
  expect(await marker()).toBeNull();
  profile = { ...profile, active: true, id: "different", role: "owner" };
  await page.reload();
  await page.getByText("Access unavailable").waitFor();
  expect(await marker()).toBeNull();
  expect(requests).not.toContain("owner_archive");
  console.log(
    "Role switch, delayed profile, inactive and mismatched account checks passed",
  );
} finally {
  await browser.close();
}
