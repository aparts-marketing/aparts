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
    if (req.method() === "GET")
      return r.fulfill({ json: { provider: "gemini" } });
    expect(new URL(req.url()).searchParams.has("language")).toBe(false);
    expect(req.headers()["x-voice-provider"]).toBe("gemini");
    expect(req.headers().authorization).toBe("Bearer fake");
    expect(req.headers()["content-type"]).toMatch(/^audio\//);
    expect(req.headers()["content-type"]).toBe("audio/wav");
    const bytes = req.postDataBuffer();
    expect(bytes.toString("ascii", 0, 4)).toBe("RIFF");
    expect(bytes.readUInt32LE(24)).toBe(16000);
    expect(bytes.readUInt32LE(40)).toBe(bytes.length - 44);
    sent++;
    if (sent === 1) return r.fulfill({ status: 503, json: { code: "google" } });
    return r.fulfill({
      json: {
        text: "Fan motor, category Motors, purchase 300, wholesale 400, retail 500, low stock 3",
        fields: {
          name: "Fan motor",
          category: "Motors",
          retail: "500",
          wholesale: "400",
          purchase: "300",
          limit: "3",
        },
        uncertain: ["qty"],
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
  const shot = async (name) => {
    if (process.env.SAVE_SHOTS)
      await p.screenshot({ path: "/tmp/" + name + ".png" });
  };
  await p.goto(fixtureURL + "/inventory");
  const launch = p.getByRole("link", { name: "Open product chat" });
  await launch.waitFor();
  await shot("chat-button");
  await launch.tap();
  await p.getByRole("dialog", { name: "Product chat" }).waitFor();
  await expect(p.getByLabel("Voice language")).toHaveCount(0);
  await expect(p.getByText(/voice note in English/)).toBeVisible();
  await shot("chat-start");
  const chat = p.getByRole("dialog", { name: "Product chat" });
  const chatURL = p.url();
  const cancelPicker = async (name) => {
    // Native file-picker cancel bubbles from the input to the dialog.
    await chat.getByLabel(name, { exact: true }).dispatchEvent("cancel", {
      bubbles: true,
      cancelable: false,
    });
    await expect(chat).toBeVisible();
    expect(p.url()).toBe(chatURL);
  };
  for (const label of ["Take photo", "Choose photos", "Product photos"]) {
    await cancelPicker(label);
  }
  await p.keyboard.press("Escape");
  await expect(chat).toHaveCount(0);
  await launch.tap();
  await expect(chat).toBeVisible();
  const photos = p.getByLabel("Product photos", { exact: true });
  await photos.setInputFiles("public/sample-photos/ap-1001-1-full.jpg");
  await p.getByText("1 photo · One product").waitFor();
  let discardPrompts = 0;
  const dismiss = async (d) => {
    discardPrompts++;
    await d.dismiss();
  };
  p.on("dialog", dismiss);
  for (const label of ["Take photo", "Product photos", "Voice note"]) {
    await cancelPicker(label);
  }
  p.off("dialog", dismiss);
  expect(discardPrompts).toBe(0);
  await expect(chat.getByText("1 photo · One product")).toBeVisible();
  await photos.setInputFiles([
    "public/sample-photos/ap-1001-2-holes.jpg",
    "public/sample-photos/ap-1001-3-base.jpg",
    "public/sample-photos/ap-1001-4-ring.jpg",
  ]);
  await p.getByText("4 photos · One product").waitFor();
  await expect(p.getByRole("img", { name: /Product photo/ })).toHaveCount(4);
  await shot("chat-photos");
  await fit();
  await click("Record");
  await p.getByRole("button", { name: "Stop recording" }).waitFor();
  await p.waitForTimeout(600);
  await click("Stop recording");
  await p.getByRole("button", { name: "Send voice note" }).waitFor();
  expect(sent).toBe(0);
  await click("Send voice note");
  await p.getByText(/Gemini could not read/).waitFor();
  await click("Send voice note");
  await p.getByText(/How many pieces/).waitFor();
  await fit();
  await p.getByLabel("Product message").fill("10");
  await click("Send message");
  await p.getByText("Create “Motors” as a new category?").waitFor();
  await expect(p.getByRole("button", { name: "Confirm product" })).toHaveCount(
    0,
  );
  await fit();
  await shot("category-prompt");
  await click("Yes, create category");
  expect(posts).toHaveLength(0);
  await click("Edit details");
  await expect(p.getByLabel("Product name")).toHaveValue("Fan motor");
  await expect(p.locator("[name=category]")).toHaveValue("new");
  await expect(p.locator("[name=newCategory]")).toHaveValue("Motors");
  await expect(p.getByLabel(/Opening stock/)).toHaveValue("10");
  await expect(p.getByLabel(/Low stock threshold/)).toHaveValue("3");
  await expect(p.locator("[name=retail]")).toHaveValue("500");
  await p.locator("[name=retail]").fill("525");
  await fit();
  await click("Update preview");
  await p.getByText("₹525.00").waitFor();
  await shot("chat-review");
  p.once("dialog", (d) => d.dismiss());
  await click("Close product chat");
  expect(posts).toHaveLength(0);

  await click("Confirm product");
  await p.waitForURL("**/inventory?q=AP-123");
  expect(sent).toBe(2);
  expect(posts).toHaveLength(5);
  expect(posts[4].p_values.photos).toHaveLength(4);
  expect(posts[4].p_values).toMatchObject({
    name: "Fan motor",
    category: null,
    newCategory: "Motors",
    qty: 10,
    threshold: 3,
    retail: 52500,
    wholesale: 40000,
    purchase: 30000,
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await launch.tap();
  await photos.setInputFiles("public/sample-photos/ap-1001-1-full.jpg");
  await p.getByText("1 photo · One product").waitFor();
  await p.getByLabel("Product message").fill("Gas burner, retail 500, stock 0");
  await click("Send message");
  await p.getByText("₹500.00").waitFor();
  await fit();
  expect(posts).toHaveLength(5);
  await click("Confirm product");
  await p.waitForURL("**/inventory?q=AP-123");
  expect(posts).toHaveLength(7);
  expect(posts[6].p_values.photos).toHaveLength(1);
  expect(posts[6].p_values).toMatchObject({
    name: "Gas burner",
    qty: 0,
    retail: 50000,
  });
  for (const [label, category, expected] of [
    [
      "Yes, create category",
      "Burners",
      { category: null, newCategory: "Burners" },
    ],
    [
      "Choose another category",
      "Burners",
      { category: "cat", newCategory: "" },
    ],
    ["Leave uncategorized", "Burners", { category: null, newCategory: "" }],
    ["", "fAnS", { category: "cat", newCategory: "" }],
  ]) {
    const before = posts.length;
    await launch.tap();
    await photos.setInputFiles("public/sample-photos/ap-1001-1-full.jpg");
    await p.getByText("1 photo · One product").waitFor();
    await p
      .getByLabel("Product message")
      .fill("Gas burner, category " + category + ", retail 500, stock 1");
    await click("Send message");
    if (label) await click(label);
    if (label === "Choose another category") {
      await p.locator("[name=category]").selectOption("cat");
      await click("Update preview");
    }
    await p.getByText("₹500.00").waitFor();
    expect(posts).toHaveLength(before);
    await click("Confirm product");
    await p.waitForURL("**/inventory?q=AP-123");
    expect(posts.at(-1).p_values).toMatchObject(expected);
  }
  expect(errors).toEqual([]);
  console.log(
    "Mobile voice, clarification, photo, edits, cancel and confirmed catalog save passed",
  );
} finally {
  await browser.close();
}
