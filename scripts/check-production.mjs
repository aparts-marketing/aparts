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
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push([r.status(), new URL(r.url()).pathname]);
  });
  page.on("requestfailed", (r) => {
    if (r.failure()?.errorText !== "net::ERR_ABORTED")
      errors.push(new URL(r.url()).pathname);
  });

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
  page.setDefaultTimeout(12000);
  const products = [
    { id: "a", name: "Test fan", sku: "AP-123", category_id: "fans" },
    { id: "b", name: "Cooler", sku: "AP-456" },
  ];
  const writes = [];
  await page.context().route("https://demo.supabase.co/**", async (r) => {
    const req = r.request();
    if (req.method() !== "GET") writes.push(req.method());
    const path = new URL(req.url()).pathname.split("/").pop();
    await r.fulfill({
      json:
        {
          profiles: [{ ...profile, name: profile.display_name }],
          categories: [{ id: "fans", name: "Fans", parent_id: null }],
          products,
        }[path] ?? [],
    });
  });
  const go = (path) => page.goto(fixtureURL + path);
  await go("/categories");
  await page.getByRole("link", { name: /Fans/ }).click();
  await page.getByText(/View products/).click();
  await page.getByText("Test fan").waitFor();
  await expect(page.getByText("Cooler")).toHaveCount(0);
  await expect(page.getByText(/Demo inventory/)).toHaveCount(0);
  await go("/inventory/AP-123");
  await page.getByRole("dialog", { name: "Product details" }).waitFor();
  async function checkLayout(name) {
    for (const width of [320, 360, 430, 768, 1024, 1280, 1440, 390]) {
      await page.setViewportSize({ width, height: 844 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    if (process.env.SAVE_SHOTS)
      await page.screenshot({ path: "/tmp/" + name + "44.png" });
  }
  await page.setViewportSize({ width: 1280, height: 937 });
  await go("/more");
  const search = page.getByLabel("Search menu", { exact: true });
  await search.waitFor();
  await search.fill("Settings");
  await expect(
    page.getByRole("button", { name: "Settings", exact: true }),
  ).toBeVisible();
  await search.fill("");
  await page.waitForFunction(
    () => navigator.serviceWorker.controller?.state === "activated",
  );
  await checkLayout("more");
  await search.fill("zzzz");
  await page.getByRole("button", { name: "Clear search" }).click();
  await search.fill("SETT");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByText(/Invoices use/).waitFor();
  await checkLayout("settings");
  const privacy = page.getByRole("switch", { name: "Hide amounts" });
  await privacy.click();
  const prices = page.getByLabel("Inventory prices");
  await prices.selectOption("hidden");
  await page.reload();
  await expect(privacy).toBeChecked();
  await expect(prices).toHaveValue("hidden");
  await privacy.click();
  await prices.selectOption("both");
  await page.getByText(/Invoices use/).waitFor();
  if (process.env.VITE_SHOP_NAME)
    await page
      .getByText(process.env.VITE_SHOP_NAME, { exact: true })
      .first()
      .waitFor();
  await page.getByRole("button", { name: "Search products or SKU" }).click();
  await page.getByLabel("Search by product or SKU").fill("456");
  await page
    .getByRole("button", { name: "Search inventory", exact: true })
    .click();
  await page.getByText("Cooler").waitFor();
  await expect(page.getByText("Test fan")).toHaveCount(0);
  await go("/staff");
  await page.locator("strong").filter({ hasText: "Fixture" }).waitFor();
  await go("/help");
  await page.getByText("Working offline").waitFor();
  await go("/dev/logo-final");
  await page.getByTestId("not-found-heading").waitFor();
  profile.role = "admin";
  await go("/more");
  await search.fill("Settings");
  await page.getByText(/No matching pages/).waitFor();
  await search.fill("");
  await expect(
    page.getByRole("button", {
      name: /Settings|Reports|Staff Management|Backup/,
    }),
  ).toHaveCount(0);
  for (const path of ["/staff", "/billing", "/settings", "/sales"]) {
    await go(path);
    await page.getByTestId("access-denied-page").waitFor();
  }
  await go("/categories");
  await page.getByRole("link", { name: /Fans/ }).waitFor();
  await expect(page.getByText(/^(Billing|Sales)$/)).toHaveCount(0);
  expect(errors).toEqual([]);
  expect(writes).toEqual([]);
  console.log(
    "Cloud directory, product links, search, settings, access and preview isolation passed",
  );
} finally {
  await browser.close();
}
