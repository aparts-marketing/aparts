import { expect, test } from "@playwright/test";

const PREVIEW_URL = "http://127.0.0.1:5194/customers-preview.html";
const VIEWPORTS = [
  { width: 320, height: 568 },
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];

test.describe("Customer Payment Collection", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(PREVIEW_URL);
    await page.evaluate(() => {
      window.localStorage.removeItem("aparts.preview.customers.v1");
      window.localStorage.removeItem("aparts.preview.customer-ledger.v1");
      window.localStorage.removeItem("aparts-hide-sales-amounts");
    });
    await page.reload();
  });

  test("records oldest-first payment from Customer Details, verifies Success, Receipt, Ledger, Search/Filter, and reload persistence", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    // Open CUS-0001 (₹12,500 due: OB-0001 + INV-1001 + INV-1012 + INV-1042)
    await page.getByTestId("customer-card-open-CUS-0001").click();
    await expect(page.getByTestId("summary-outstanding-amount")).toHaveText(
      "₹12,500",
    );

    // Open Receive Payment from Summary card
    await page.getByTestId("details-receive-payment").click();
    await expect(page.getByTestId("receive-payment-sheet")).toBeVisible();

    // Choose UPI and enter ₹4,000
    await page.getByTestId("payment-method-upi").click();
    await page.getByTestId("payment-amount-input").fill("4000");
    await page.getByTestId("payment-upi-ref-input").fill("UTR-E2E-4000");
    await expect(page.getByTestId("payment-remaining-preview")).toHaveText(
      "₹8,500",
    );

    // Review -> Confirm
    await page.getByTestId("review-payment-button").click();
    await expect(page.getByTestId("payment-confirm-step")).toBeVisible();
    await expect(page.getByTestId("payment-confirm-step")).toContainText("UPI");
    await page.getByTestId("confirm-payment-button").click();

    // Success Screen
    await expect(page.getByTestId("payment-success-screen")).toBeVisible();
    await expect(page.getByTestId("payment-success-amount")).toHaveText(
      "₹4,000",
    );
    await expect(page.getByTestId("payment-success-remaining")).toHaveText(
      "₹8,500",
    );
    const receiptRef = (
      await page.getByTestId("payment-success-receipt-ref").textContent()
    )?.trim();
    expect(receiptRef).toMatch(/^RCP-\d+$/);

    // View Receipt
    await page.getByTestId("success-view-receipt").click();
    await expect(page.getByTestId("receipt-details-sheet")).toBeVisible();
    await expect(page.getByTestId("receipt-detail-amount")).toHaveText(
      "₹4,000",
    );
    await expect(page.getByTestId("receipt-details-sheet")).toContainText(
      "UTR-E2E-4000",
    );
    await page.getByRole("button", { name: /Close Receipt/i }).click();

    // Verify updated summary & Payments tab search/filter
    await expect(page.getByTestId("summary-outstanding-amount")).toHaveText(
      "₹8,500",
    );
    await page.getByTestId("details-tab-payments").click();
    await page.getByTestId("payments-filter-upi").click();
    await page.getByTestId("payments-search-input").fill("UTR-E2E-4000");
    await expect(page.getByTestId(`receipt-row-${receiptRef}`)).toBeVisible();

    // Verify Ledger shows updated closing balance and payment ref is clickable
    await page.getByTestId("details-tab-ledger").click();
    await expect(page.getByTestId("ledger-period-closing")).toHaveText(
      "₹8,500",
    );
    await page
      .getByTestId(`ledger-entry-${receiptRef}`)
      .getByRole("button")
      .click();
    await expect(page.getByTestId("receipt-details-sheet")).toBeVisible();
    await page.getByRole("button", { name: /Close Receipt/i }).click();

    // Persistence across page reload
    await page.reload();
    await page.getByTestId("customer-card-open-CUS-0001").click();
    await expect(page.getByTestId("summary-outstanding-amount")).toHaveText(
      "₹8,500",
    );
    await page.getByTestId("details-tab-payments").click();
    await expect(page.getByTestId(`receipt-row-${receiptRef}`)).toBeVisible();
  });

  test("supports directory selector, archived customer payment, Bill preselection, and zero-due gating", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    // Customer without dues (CUS-0006) must NOT show Receive Payment
    await page.getByTestId("customer-card-open-CUS-0006").click();
    await expect(page.getByTestId("details-receive-payment")).toHaveCount(0);
    await page.getByTestId("details-back-button").click();

    // Directory Receive Payment -> customer selector -> Archived customer CUS-0011 (₹3,200 due)
    await page.getByTestId("directory-receive-payment").click();
    await expect(page.getByTestId("receive-payment-sheet")).toBeVisible();
    await page.getByTestId("payment-select-customer-CUS-0011").click();
    await page.getByTestId("pay-full-balance-button").click();
    await page.getByTestId("review-payment-button").click();
    await page.getByTestId("confirm-payment-button").click();
    await expect(page.getByTestId("all-dues-settled-badge")).toBeVisible();
    await page.getByTestId("success-done-button").click();

    // Verify CUS-0011 remains Archived and now has ₹0 due
    await page.getByTestId("quick-status-archived").click();
    await page.getByTestId("customer-card-open-CUS-0011").click();
    await expect(page.getByTestId("summary-outstanding-amount")).toHaveText(
      "₹0",
    );
    await page.getByTestId("details-back-button").click();

    // Bill Details preselection on CUS-0001 INV-1042
    await page.getByTestId("quick-status-active").click();
    await page.getByTestId("customer-card-open-CUS-0001").click();
    await page.getByTestId("details-tab-bills").click();
    await page.getByTestId("bill-row-INV-1042").click();
    await page.getByTestId("bill-receive-payment").click();
    await expect(page.getByTestId("receive-payment-sheet")).toBeVisible();
    await expect(page.getByTestId("payment-amount-input")).toHaveValue("6000");
    await page.getByTestId("review-payment-button").click();
    await expect(page.getByTestId("payment-confirm-step")).toContainText(
      "INV-1042",
    );
    await page.getByTestId("confirm-payment-button").click();
    await expect(page.getByTestId("payment-success-remaining")).toHaveText(
      "₹6,500",
    );
  });

  test("enforces Employee privacy and keeps zero horizontal overflow across all viewports", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    // Switch to Employee ("admin") role in preview switcher
    await page.getByRole("button", { name: "Employee" }).click();
    await expect(page.getByTestId("directory-receive-payment")).toHaveCount(0);
    await expect(page.getByTestId("customers-page")).not.toContainText("₹");
    await page.getByTestId("customer-card-open-CUS-0001").click();
    await expect(page.getByTestId("employee-restricted-notice")).toBeVisible();
    await expect(page.getByTestId("details-receive-payment")).toHaveCount(0);

    // Switch back to Owner and check responsive overflow across all 6 viewports
    await page.getByTestId("details-back-button").click();
    await page.getByRole("button", { name: "Owner" }).click();
    await page.getByTestId("customer-card-open-CUS-0001").click();
    await page.getByTestId("details-receive-payment").click();
    await expect(page.getByTestId("receive-payment-sheet")).toBeVisible();

    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(overflow, `Overflow at ${vp.width}x${vp.height}`).toBe(false);
    }
  });
});
