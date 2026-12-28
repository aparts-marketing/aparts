import { chromium, test, expect, type Page } from "@playwright/test";
test.setTimeout(40000);
async function prepare(page: Page) {
  await page.goto("/");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, {
    timeout: 15000,
  });
}
test("Chromium accepts the installed shell and standalone manifest", async ({
  baseURL,
  launchOptions,
}) => {
  const context = await chromium.launchPersistentContext("", {
    ...launchOptions,
    baseURL,
    headless: true,
  });
  try {
    const page = await context.newPage();
    await prepare(page);
    const session = await context.newCDPSession(page);
    await session.send("Page.enable");
    const manifest = await session.send("Page.getAppManifest");
    expect(manifest.errors).toEqual([]);
    expect(JSON.parse(manifest.data!)).toMatchObject({
      display: "standalone",
      start_url: "/",
      scope: "/",
    });
    expect(
      (await session.send("Page.getInstallabilityErrors")).installabilityErrors,
    ).toEqual([]);
    const cached = await page.evaluate(async () => {
      const keys = await caches.keys();
      const cache = await caches.open(
        keys.find((key) => key.startsWith("aparts-shell-"))!,
      );
      return (await cache.keys()).map((req) => new URL(req.url).pathname);
    });
    expect(cached).toEqual(
      expect.arrayContaining([
        "/index.html",
        "/branding/aparts-icon-192.png",
        "/branding/aparts-icon-512.png",
      ]),
    );
    expect(
      cached.every((url) =>
        /^\/(assets\/|branding\/|sample-photos\/|index.html$|parts.png$|logo.svg$|manifest.webmanifest$)/.test(
          url,
        ),
      ),
    ).toBe(true);
    const manifestId = new URL("/", page.url()).href;
    await session.send("PWA.install", {
      manifestId,
      installUrlOrBundleUrl: manifestId,
    });
    await session.send("PWA.uninstall", { manifestId });
  } finally {
    await context.close();
  }
});
test("offline deep link, double confirmation and reconnect preserve one local invoice", async ({
  page,
  context,
}) => {
  await prepare(page);
  await context.setOffline(true);
  await expect(
    page.getByRole("button", { name: "Sync status: Offline" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sync status: Offline" }).click();
  await expect(
    page.getByRole("dialog").getByText("Ready", { exact: true }),
  ).toBeVisible();
  await page.goto("/billing");
  await page.reload();
  await page.getByTestId("quick-add-AP-1001").click();
  await page.getByTestId("mobile-view-cart-button").click();
  await page.getByRole("dialog").getByTestId("cart-checkout-button").click();
  await page.getByTestId("checkout-exact-cash").click();
  await page.getByTestId("review-bill-button").click();
  await page
    .getByTestId("confirm-bill-entry-button")
    .evaluate((el: HTMLButtonElement) => {
      el.click();
      el.click();
    });
  await expect(page.getByTestId("success-invoice-number")).toContainText(
    "INV-DEMO-0001",
  );
  await page.goto("/inventory?source=offline");
  const card = page.getByTestId("product-card-AP-1001");
  await expect(card).toContainText("23 pcs");
  await page.reload();
  await expect(card).toContainText("23 pcs");
  await context.setOffline(false);
  await expect(
    page.getByRole("button", { name: "Sync status: Offline" }),
  ).toHaveCount(0);
  await page.goto("/sales");
  await expect(
    page.getByText("INV-DEMO-0001", { exact: true }).first(),
  ).toBeVisible();
  expect(
    await page.evaluate(() => {
      const data = JSON.parse(
        localStorage.getItem("aparts.billing.postingStore.v1")!,
      );
      return [data.invoices.length, data.stockMovements.length];
    }),
  ).toEqual([1, 1]);
});
test.describe("No existing session", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test("cached shell still blocks first offline login", async ({
    page,
    context,
  }) => {
    await prepare(page);
    await context.setOffline(true);
    await page.goto("/inventory");
    await expect(page.getByTestId("offline-login-warning")).toBeVisible();
    await expect(page.getByTestId("product-card-AP-1001")).toHaveCount(0);
  });
});
