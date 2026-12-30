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
  let sent = 0;
  await p.route("**/api/product-voice**", (r) => {
    const req = r.request();
    expect(req.headers().authorization).toBe("Bearer fake");
    expect(req.headers()["content-type"]).toMatch(/^audio\//);
    sent++;
    return r.fulfill({
      json: {
        text: "ഫാൻ മോട്ടോർ, category Fans, റീട്ടെയിൽ അഞ്ഞൂറ്, wholesale 400, purchase 300, stock 10 or 12, low stock 3",
      },
    });
  });
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const fit = async () =>
    expect(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  await p.goto(fixtureURL + "/inventory/new");
  await click("Voice assistant");
  await p
    .getByLabel("Product photo", { exact: true })
    .setInputFiles("public/sample-photos/ap-1001-1-full.jpg");
  await p.getByText("1 selected").waitFor();
  await fit();
  await click("Record");
  await p.getByText("Stop recording").waitFor();
  await p.waitForTimeout(600);
  await click("Stop recording");
  await p.getByText("Transcribe", { exact: true }).waitFor();
  expect(sent).toBe(0);
  await click("Transcribe");
  await click("Read details");
  await p.getByText(/How many pieces/).waitFor();
  await fit();
  await p.getByLabel("Product message").fill("പത്ത്");
  await click("Answer");
  await click("Review & edit");
  await expect(p.getByLabel("Product name")).toHaveValue("ഫാൻ മോട്ടോർ");
  await expect(p.locator("[name=category]")).toHaveValue("cat");
  await expect(p.getByLabel(/Opening stock/)).toHaveValue("10");
  await expect(p.getByLabel(/Low stock threshold/)).toHaveValue("3");
  await expect(p.locator("[name=retail]")).toHaveValue("500");
  await p.locator("[name=retail]").fill("525");
  await fit();
  p.once("dialog", (d) => d.dismiss());
  await click("Confirm product");
  expect(posts).toHaveLength(0);
  p.once("dialog", (d) => d.accept());
  await click("Confirm product");
  await p.waitForURL("**/inventory?q=AP-123");
  expect(sent).toBe(1);
  expect(posts).toHaveLength(2);
  expect(posts[1].p_values).toMatchObject({
    name: "ഫാൻ മോട്ടോർ",
    category: "cat",
    qty: 10,
    threshold: 3,
    retail: 52500,
    wholesale: 40000,
    purchase: 30000,
  });
  expect(errors).toEqual([]);
  console.log(
    "Mobile voice, clarification, photo, edits, cancel and confirmed catalog save passed",
  );
} finally {
  await browser.close();
}
