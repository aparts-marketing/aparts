import { fixtureURL } from "./fixture-url.mjs";
import { chromium, expect } from "@playwright/test";
import { existsSync } from "node:fs";
const browser = await chromium.launch({
  executablePath: existsSync("/usr/bin/chromium")
    ? "/usr/bin/chromium"
    : undefined,
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const p = await browser.newPage({
    viewport: { width: 360, height: 740 },
    hasTouch: true,
    isMobile: true,
    serviceWorkers: "block",
  });
  p.setDefaultTimeout(14000);
  await p.addInitScript(() =>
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
  const posts = [],
    errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("https://demo.supabase.co/**", (r) => {
    const req = r.request(),
      path = new URL(req.url()).pathname.split("/").pop();
    if (req.method() === "POST")
      posts.push(path === "save_cloud_catalog" ? req.postDataJSON() : "photo");
    return r.fulfill({
      json:
        {
          profiles: [
            { id: "abc", display_name: "Owner", role: "owner", active: true },
          ],
          products: [],
          categories: [{ id: "cat", name: "Fans" }],
          save_cloud_catalog: { sku: "AP-123" },
        }[path] ?? {},
    });
  });
  const button = (name) => p.getByRole("button", { name, exact: true });
  const shot = async (name) => {
    if (process.env.SAVE_SHOTS)
      await p.screenshot({
        path: "/tmp/parts/" + name + ".png",
        fullPage: true,
      });
  };
  await p.goto(fixtureURL + "/inventory");
  await p.getByRole("link", { name: "Spare parts catalog" }).click();
  const q = p.getByLabel("Find a spare part");
  await q.waitFor();
  for (const width of [320, 360, 390, 430, 768, 1280]) {
    await p.setViewportSize({ width, height: 844 });
    expect(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  for (const size of [3, 4, 5]) {
    await q.fill("washer " + size + "L");
    await expect(p.locator("article")).toContainText(size + " L lookup");
  }
  await p.getByText("BuyHawkins · Product photo").waitFor();
  await shot("washer");
  await button("Review & add").click();
  await expect(p.getByLabel("Product name")).toHaveValue(
    "Hawkins Standard Gasket (SG)",
  );
  await expect(p.locator("[name=newCategory]")).toHaveValue("Pressure Cooker");
  await button("Use catalog photo").click();
  await p.getByText("1 selected").waitFor();
  await p.getByLabel(/Opening stock/).fill("7");
  expect(posts).toHaveLength(0);
  await button("Confirm & add product").click();
  await p.getByText(/Product saved/).waitFor();
  expect(posts).toHaveLength(2);
  expect(posts[1].p_values).toMatchObject({
    name: "Hawkins Standard Gasket (SG)",
    newCategory: "Pressure Cooker",
    category: null,
    qty: 7,
    retail: null,
    wholesale: null,
  });
  expect(posts[1].p_values.addFields[0].label).toBe("Part reference");
  await expect(q).toHaveValue("washer 5L");
  await button("Reset").click();
  await p.getByLabel("Appliance").selectOption("2");
  await expect(p.locator("article")).toContainText("T35");
  await shot("high");
  await button("Review & add").click();
  await button("Use AI illustration").click();
  await p.getByText("1 selected").waitFor();
  await button("Cancel").click();
  await expect(p.locator("article")).toContainText("T35");
  await p.getByLabel("Appliance").selectOption("1");
  await button("Skip").click();
  await expect(p.locator("article")).toContainText("175 ports");
  expect(posts).toHaveLength(2);
  expect(errors).toEqual([]);
  console.log(
    "Catalog sizes, filters, photo, confirmation, cancel and stock payload passed",
  );
} finally {
  await browser.close();
}
