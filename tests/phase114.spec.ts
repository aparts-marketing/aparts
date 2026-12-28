import { expect, test } from "@playwright/test";

test.describe("Phase 11.4 — Goods Receipt, Payments & Purchase Management", () => {
  test("confirms purchase, receives goods, pays external carrier leaving supplier due unchanged, and persists across reload", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/purchases/new?supplier=sup-010");

    // Create mandatory ₹650 + ₹50 external carrier purchase
    await page.getByTestId("purchase-bill-number-input").fill("E2E-114");
    await page.getByTestId("add-products-button").click();
    await page.getByTestId("product-picker-search").fill("AP-2008");
    await page.getByTestId("picker-product-AP-2008").click();
    await page.getByTestId("product-picker-confirm").click();
    await page.getByTestId("line-qty-AP-2008").fill("10");
    await page.getByTestId("line-rate-AP-2008").fill("65");
    await page.getByTestId("freight-payee-external_carrier").click();
    await page.getByTestId("freight-amount-input").fill("50");
    await page.getByTestId("carrier-name-input").fill("Demo Auto Driver");

    await page.getByTestId("review-purchase-button").click();
    await page.getByTestId("confirm-purchase-button").click();

    // Lands on Purchases Management page
    await expect(page.getByTestId("purchases-management-page")).toBeVisible();
    await page.getByTestId("purchases-list-search").fill("E2E-114");
    await page.locator('[data-testid^="purchase-mgmt-card-"]').first().click();

    await expect(
      page.getByTestId("posted-purchase-details-modal"),
    ).toBeVisible();
    await expect(page.getByTestId("details-supplier-balance")).toContainText(
      "₹650",
    );
    await expect(page.getByTestId("details-carrier-balance")).toContainText(
      "₹50",
    );

    // Receive all 10 pieces
    await page.getByTestId("details-receive-goods").click();
    await page.getByTestId("receive-all-remaining").click();
    await page.getByTestId("review-receipt-button").click();
    await page.getByTestId("confirm-receipt-button").click();
    await expect(page.getByTestId("purchases-feedback-toast")).toContainText(
      "Received goods",
    );

    // Pay external carrier ₹50 -> supplier balance MUST remain ₹650!
    await page.getByTestId("details-pay-carrier").click();
    await page.getByTestId("confirm-carrier-payment").click();
    await expect(page.getByTestId("details-carrier-balance")).toContainText(
      "₹0",
    );
    await expect(page.getByTestId("details-supplier-balance")).toContainText(
      "₹650",
    );

    // Reload -> verify persistence across refresh!
    await page.reload();
    await page.goto("/suppliers?supplier=sup-010&tab=overview");
    await expect(page.getByTestId("summary-outstanding-amount")).toContainText(
      "₹650",
    );

    // Settle supplier directly from Supplier Details -> Record Payment
    await page.getByTestId("supplier-details-record-payment").click();
    await page.getByTestId("pay-full-balance").click();
    await page.getByTestId("review-supplier-payment").click();
    await page.getByTestId("confirm-supplier-payment").click();
    await expect(page.getByTestId("summary-outstanding-amount")).toContainText(
      "₹0",
    );
    await page.goto("/transactions");
    await page.getByLabel("Transaction type").selectOption("payment_made");
    const history = page.getByTestId("all-transactions-list");
    await expect(history.getByRole("button")).toHaveCount(2);
    await page.getByLabel("Search transactions").fill("Demo Auto Driver");
    await expect(history.getByRole("button")).toHaveCount(1);
    await expect(history).toContainText("₹50");
    await page.goto("/inventory");
    await expect(page.getByTestId("product-card-AP-2008")).toContainText(
      "10 pcs",
    );
  });

  test("enforces Employee restriction and zero horizontal overflow across all 6 viewports on Purchases Management", async ({
    page,
  }) => {
    const viewports = [
      { width: 320, height: 740 },
      { width: 360, height: 740 },
      { width: 390, height: 844 },
      { width: 430, height: 932 },
      { width: 768, height: 1024 },
      { width: 1440, height: 900 },
    ];

    await page.goto("http://127.0.0.1:5194/suppliers-preview.html#purchases");
    await expect(page.getByTestId("purchases-management-page")).toBeVisible();
    for (const vp of viewports) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
      expect(overflow, `Overflow on Purchases at ${vp.width}px`).toBe(false);
    }

    await page.getByTestId("preview-role-employee").click();
    await expect(page.getByTestId("purchases-restricted")).toBeVisible();
    await expect(page.getByTestId("purchases-restricted")).not.toContainText(
      "₹",
    );
  });
});
