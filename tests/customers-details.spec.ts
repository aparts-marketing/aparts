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

test.describe("Customer Details, Opening Balance & Ledger", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(PREVIEW_URL);
    await page.evaluate(() => {
      window.localStorage.removeItem("aparts.preview.customers.v1");
      window.localStorage.removeItem("aparts.preview.customer-ledger.v1");
      window.localStorage.removeItem("aparts-hide-sales-amounts");
    });
    await page.reload();
  });

  test("opens Customer Details, verifies reconciled summary, all 5 tabs, Bill Details, Receipt Allocations, Debt Breakdown, and preserves directory search on Back", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    // Search first so we can verify Back preserves search filter
    await page.getByTestId("customer-search-input").fill("Malabar Manjeri");
    await page.getByTestId("customer-card-open-CUS-0001").click();

    await expect(page.getByTestId("customer-details-page")).toBeVisible();
    await expect(page.getByTestId("summary-outstanding-amount")).toHaveText(
      "₹12,500",
    );
    await expect(page.getByTestId("summary-opening-dues")).toHaveText("₹5,000");
    await expect(page.getByTestId("summary-total-sales")).toHaveText("₹12,500");
    await expect(page.getByTestId("summary-total-received")).toHaveText(
      "₹5,000",
    );

    // Outstanding Breakdown sheet -> click Bill INV-1001 -> read-only Bill Details
    await page.getByTestId("open-outstanding-breakdown").click();
    await expect(page.getByTestId("outstanding-breakdown-sheet")).toBeVisible();
    await expect(page.getByTestId("debt-item-OB-0001")).toBeVisible();
    await page.getByTestId("debt-item-INV-1001").click();
    await expect(page.getByTestId("bill-details-sheet")).toBeVisible();
    await expect(page.getByTestId("bill-details-sheet")).toContainText(
      "Customer Snapshot",
    );
    await page.getByRole("button", { name: /Close Bill/i }).click();

    // Bills tab
    await page.getByTestId("details-tab-bills").click();
    await expect(page.getByTestId("bill-row-INV-1042")).toBeVisible();

    // Payments tab -> RCP-0088 multi-bill allocation breakdown
    await page.getByTestId("details-tab-payments").click();
    await page.getByTestId("receipt-row-RCP-0088").click();
    await expect(page.getByTestId("receipt-details-sheet")).toContainText(
      "Total Allocated",
    );
    await expect(page.getByTestId("receipt-details-sheet")).toContainText(
      "₹5,000",
    );
    await page.getByRole("button", { name: /Close Receipt/i }).click();

    // Ledger tab
    await page.getByTestId("details-tab-ledger").click();
    await expect(page.getByTestId("ledger-period-closing")).toHaveText(
      "₹12,500",
    );
    await page.getByTestId("ledger-date-preset").selectOption("custom");
    await page.getByTestId("ledger-custom-from").fill("2026-12-01");
    await page.getByTestId("ledger-custom-to").fill("2026-12-31");
    await expect(page.getByTestId("ledger-period-closing")).toHaveText(
      "₹12,500",
    );

    // Products tab
    await page.getByTestId("details-tab-products").click();
    await expect(page.getByTestId("product-history-AP-1002")).toBeVisible();

    // Back preserves search filter
    await page.getByTestId("details-back-button").click();
    await expect(page.getByTestId("customer-search-input")).toHaveValue(
      "Malabar Manjeri",
    );
  });

  test("posts Opening Balance with confirmation, persists across reload, and enforces Employee restrictions", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    // Open CUS-0006 (no transactions yet)
    await page.getByTestId("customer-card-open-CUS-0006").click();
    await expect(page.getByTestId("summary-outstanding-amount")).toHaveText(
      "₹0",
    );
    await page.getByTestId("overview-add-opening-balance").click();
    await page.getByTestId("ob-amount-input").fill("5000");
    await page.getByTestId("ob-date-input").fill("2026-12-01");
    await page.getByTestId("ob-reference-input").fill("OLD-06");
    await page.getByTestId("ob-review-button").click();
    await expect(
      page.getByTestId("opening-balance-confirm-step"),
    ).toBeVisible();
    await page.getByTestId("ob-confirm-save").click();

    await expect(page.getByTestId("summary-outstanding-amount")).toHaveText(
      "₹5,000",
    );
    await expect(page.getByTestId("summary-opening-dues")).toHaveText("₹5,000");
    await expect(page.getByTestId("summary-total-sales")).toHaveText("₹0");

    // Persist after reload
    await page.reload();
    await page.getByTestId("customer-card-open-CUS-0006").click();
    await expect(page.getByTestId("summary-outstanding-amount")).toHaveText(
      "₹5,000",
    );

    // Switch to Employee -> ZERO financial summaries, tabs, or ₹ symbols
    await page.getByTestId("preview-role-admin").click();
    await expect(page.getByTestId("details-financial-summary")).toHaveCount(0);
    await expect(page.getByTestId("details-tab-ledger")).toHaveCount(0);
    await expect(page.getByTestId("employee-restricted-notice")).toBeVisible();
    await expect(page.getByTestId("customer-details-page")).not.toContainText(
      "₹",
    );
  });

  test("renders Customer Details and Ledger table cleanly across 320px to 1440px without horizontal overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByTestId("customer-card-open-CUS-0001").click();
    await page.getByTestId("details-tab-ledger").click();

    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);

      if (vp.width >= 1024) {
        await expect(page.getByTestId("ledger-desktop-table")).toBeVisible();
      } else {
        await expect(page.getByTestId("ledger-mobile-timeline")).toBeVisible();
      }
    }
  });
});
