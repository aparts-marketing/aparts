import { test, expect } from "@playwright/test";
test.use({ viewport: { width: 360, height: 760 } });
test("purchase, checkout, stock, sales, returns, dashboard and audit use the same invoice", async ({
  page,
}) => {
  test.setTimeout(45000);
  await page.goto("/inventory");
  const card = page.getByTestId("product-card-AP-1001");
  await expect(card).toContainText("24 pcs");
  await page.goto("/purchases/new?supplier=sup-010&sku=AP-1001");
  await page.getByTestId("purchase-bill-number-input").fill("E2E-24");
  await page.getByTestId("line-qty-AP-1001").fill("5");
  await page.getByTestId("line-rate-AP-1001").fill("65");
  await page.getByTestId("review-purchase-button").click();
  await page.getByTestId("confirm-purchase-button").click();
  await expect(page.getByTestId("purchases-management-page")).toBeVisible();
  await page.goto("/inventory");
  await expect(card).toContainText("24 pcs");
  await page.goto("/purchases");
  await page.getByTestId("purchases-list-search").fill("E2E-24");
  await page.locator('[data-testid^="purchase-mgmt-card-"]').first().click();
  await page.getByTestId("details-receive-goods").click();
  await page.getByTestId("receive-all-remaining").click();
  await page.getByTestId("review-receipt-button").click();
  await page.getByTestId("confirm-receipt-button").click();
  await expect(page.getByTestId("purchases-feedback-toast")).toContainText(
    "Received goods",
  );
  await page.goto("/inventory");
  await expect(card).toContainText("29 pcs");
  await page.goto("/billing");
  await page.getByTestId("quick-add-AP-1001").click();
  await page.getByTestId("mobile-view-cart-button").click();
  await page.getByRole("dialog").getByTestId("cart-checkout-button").click();
  await page.getByTestId("checkout-exact-cash").click();
  await page.getByTestId("review-bill-button").click();
  await page.getByTestId("confirm-bill-entry-button").click();
  const ref = "INV-DEMO-0001";
  await expect(page.getByTestId("success-invoice-number")).toContainText(ref);
  await page
    .getByRole("navigation", { name: "Primary navigation" })
    .getByText("Inventory")
    .click();
  await expect(card).toContainText("28 pcs");
  await page.reload();
  await expect(card).toContainText("28 pcs");
  for (const path of [
    "/sales",
    "/transactions",
    "/activity-history",
    "/stock-movements",
  ]) {
    await page.goto(path);
    await expect(page.locator("body")).toContainText(ref);
  }
  await page.goto("/");
  await expect(page.getByTestId("recent-transactions-card")).toContainText(
    "₹280",
  );
  await page.goto("/reports");
  await expect(page.locator("body")).toContainText("₹280");
  await page.goto("/sales-returns");
  await page.getByRole("button", { name: "New Return" }).click();
  await page.getByTestId("select-invoice-" + ref).click();
  await expect(page.getByTestId("sales-returns-page")).toContainText(
    "Brass Gas Stove Burner",
  );
  await page
    .getByTestId("sales-returns-page")
    .getByRole("checkbox")
    .first()
    .check();
  await page.getByLabel("Pending Inspection", { exact: true }).fill("0");
  await page.getByLabel("Good Condition", { exact: true }).fill("1");
  await page
    .getByTestId("sales-returns-page")
    .locator("select")
    .last()
    .selectOption({ label: "Wrong Product" });
  await page.getByTestId("sales-returns-review-btn").click();
  await page.getByText("Continue to Resolution").click();
  await page.getByTestId("resolution-cash_refund").click();
  await page.getByTestId("confirm-return-button").click();
  await expect(page.getByText("Return Confirmed").first()).toBeVisible();
  await page.goto("/inventory");
  await expect(card).toContainText("29 pcs");
});
test("credit bill and customer collection reconcile on sales", async ({
  page,
}) => {
  test.setTimeout(30000);
  await page.goto("/billing");
  await page.getByTestId("quick-add-AP-1001").click();
  await page.getByTestId("mobile-view-cart-button").click();
  await page.getByRole("dialog").getByTestId("cart-checkout-button").click();
  await page.getByTestId("open-customer-selector").click();
  await page
    .getByTestId("customer-selector-sheet")
    .getByText("Demo Retail Buyer B")
    .click();
  await page.getByTestId("checkout-method-credit").click();
  await page.getByTestId("review-bill-button").click();
  await page.getByTestId("confirm-bill-entry-button").click();
  await expect(page.getByTestId("bill-success-view")).toBeVisible();
  await page.goto("/customers");
  await page
    .getByTestId("customer-card-open-B-cust-004")
    .click({ timeout: 5000 });
  await expect(page.getByTestId("summary-outstanding-amount")).toContainText(
    "₹280",
  );
  await page.getByTestId("details-receive-payment").click();
  await page.getByTestId("payment-amount-input").fill("200");
  await page.getByTestId("review-payment-button").click();
  await page.getByTestId("confirm-payment-button").click();
  await expect(page.getByTestId("payment-success-remaining")).toContainText(
    "₹80",
  );
  await page.goto("/sales");
  await expect(page.getByTestId("sales-route-page")).toContainText("₹80");
  await page.goto("/transactions");
  await page.getByLabel("Transaction type").selectOption("payment_received");
  await page.getByLabel("Search transactions").fill("Demo Retail Buyer B");
  await expect(page.getByTestId("all-transactions-list")).toContainText("₹200");
});

test("new invoices retain the shop name at checkout", async ({ page }) => {
  test.setTimeout(45000);
  for (const business of ["First Store", "Second Store"]) {
    await page.goto("/settings");
    await page.getByTestId("settings-nav-shop_profile").click();
    await page.getByLabel(/Business Name/).fill(business);
    await page.getByTestId("settings-save-button").click();
    await expect(
      page.getByText("Settings saved on this device."),
    ).toBeVisible();
    await page.goto("/billing");
    await page.getByTestId("quick-add-AP-1001").click();
    await page.getByTestId("mobile-view-cart-button").click();
    await page.getByRole("dialog").getByTestId("cart-checkout-button").click();
    await page.getByTestId("checkout-exact-cash").click();
    await page.getByTestId("review-bill-button").click();
    await page.getByTestId("confirm-bill-entry-button").click();

    await page.getByTestId("success-view-invoice").click();
    await expect(page.getByTestId("invoice-preview-view")).toContainText(
      business,
    );
  }
  expect(
    await page.evaluate(() =>
      JSON.parse(
        localStorage.getItem("aparts.billing.postingStore.v1")!,
      ).invoices.map((i: { shopName: string }) => i.shopName),
    ),
  ).toEqual(["Second Store", "First Store"]);
});
test("header runs a pass in the Sync Center queue", async ({ page }) => {
  await page.goto("/sync");
  await page.getByTestId("sim-network-online").click();
  const historySize = () =>
    page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("aparts.sync.demo.v1")!).history.length,
    );
  const before = await historySize();
  await page.getByRole("button", { name: /Sync status:/ }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Sync now", exact: true })
    .click();
  await expect.poll(historySize).toBe(before + 1);
  await page.reload();
  expect(await historySize()).toBe(before + 1);
});
