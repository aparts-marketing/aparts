import { expect, test } from "@playwright/test";

test.describe("Phase 11.3 — New Purchase Entry (/suppliers-preview.html)", () => {
  test("opens from Supplier Details preselected, enters ₹650 + ₹50 external driver bill, reviews, saves draft, and leaves ledger unchanged", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(
      "http://127.0.0.1:5194/suppliers-preview.html#supplier/sup-012?tab=overview",
    );

    // Open New Purchase directly from Supplier Details -> supplier preselected!
    await page.getByTestId("supplier-details-new-purchase").click();
    await expect(page.getByTestId("new-purchase-page")).toBeVisible();
    await expect(page.getByTestId("open-supplier-selector")).toContainText(
      "Nilambur Appliance Fasteners",
    );

    // Fill unique bill number
    await page.getByTestId("purchase-bill-number-input").fill("NAF-999");

    // Pick product AP-2008 (Mounting Bolt & Washer Kit)
    await page.getByTestId("add-products-button").click();
    await expect(page.getByTestId("product-picker-sheet")).toBeVisible();
    await page.getByTestId("product-picker-search").fill("AP-2008");
    await page.getByTestId("picker-product-AP-2008").click();
    await page.getByTestId("product-picker-confirm").click();

    // Enter mandatory calculation: 10 pcs × ₹65 = ₹650
    await page.getByTestId("line-qty-AP-2008").fill("10");
    await page.getByTestId("line-rate-AP-2008").fill("65");
    await expect(page.getByTestId("line-total-AP-2008")).toContainText("₹650");

    // Add ₹50 external carrier transport
    await page.getByTestId("freight-payee-external_carrier").click();
    await page.getByTestId("freight-amount-input").fill("50");
    await page.getByTestId("carrier-name-input").fill("Demo Auto Driver");

    // Verify separated totals live
    await expect(page.getByTestId("sticky-purchase-total")).toContainText(
      "₹700",
    );

    // Review Purchase
    await page.getByTestId("review-purchase-button").click();
    await expect(page.getByTestId("purchase-review-view")).toBeVisible();
    await expect(
      page
        .getByTestId("purchase-review-view")
        .getByTestId("summary-acquisition-cost"),
    ).toContainText("₹700");
    await expect(
      page
        .getByTestId("purchase-review-view")
        .getByTestId("summary-supplier-payable"),
    ).toContainText("₹650");
    await expect(
      page
        .getByTestId("purchase-review-view")
        .getByTestId("summary-carrier-payable"),
    ).toContainText("₹50");

    // Save for Receipt (saves review-ready draft ONLY — no ledger mutation!)
    await page.getByTestId("save-for-receipt-button").click();
    await expect(page.getByTestId("purchase-feedback-toast")).toContainText(
      "Stock and accounts were not updated",
    );

    // Verify supplier sup-012 outstanding balance is STILL ₹650 (unchanged by draft!)
    await page.goto(
      "http://127.0.0.1:5194/suppliers-preview.html#supplier/sup-012?tab=overview",
    );
    await expect(page.getByTestId("summary-outstanding-amount")).toContainText(
      "₹650",
    );
  });

  test("blocks duplicate bill numbers for same supplier and supports unsaved guard & drafts list", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(
      "http://127.0.0.1:5194/suppliers-preview.html#purchases/new?supplier=sup-001",
    );

    // Existing bill INV-101 on 2026-12-20 for sup-001
    await page.getByTestId("purchase-bill-number-input").fill("inv-101");
    await page.getByTestId("purchase-bill-date-input").fill("2026-12-20");

    await page.getByTestId("add-products-button").click();
    await page.getByTestId("picker-product-AP-1001").click();
    await page.getByTestId("product-picker-confirm").click();
    await page.getByTestId("line-rate-AP-1001").fill("185");

    await page.getByTestId("review-purchase-button").click();
    await expect(page.getByTestId("duplicate-bill-error")).toBeVisible();

    // Save as draft & verify persistence in isolated localStorage without Base64
    await page.getByTestId("save-draft-button").click();
    await expect(page.getByTestId("purchase-feedback-toast")).toContainText(
      "draft saved",
    );
    const stored = await page.evaluate(() =>
      window.localStorage.getItem("aparts.preview.purchaseDrafts.v1"),
    );
    expect(stored).toBeTruthy();
    expect(stored).not.toContain("data:image");

    // Make unsaved change -> Back opens Discard dialog
    await page.getByTestId("purchase-bill-number-input").fill("NEW-UNSAVED");
    await page.getByTestId("purchase-back-button").click();
    await expect(page.getByTestId("purchase-discard-dialog")).toBeVisible();
  });

  test("enforces Employee restriction and zero horizontal overflow across all 6 viewports", async ({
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

    await page.goto(
      "http://127.0.0.1:5194/suppliers-preview.html#purchases/new?supplier=sup-001",
    );
    await expect(page.getByTestId("new-purchase-page")).toBeVisible();
    for (const vp of viewports) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
      expect(overflow, `Overflow on New Purchase at ${vp.width}px`).toBe(false);
    }

    // Switch to Employee -> restricted cleanly with zero ₹ amounts
    await page.getByTestId("preview-role-employee").click();
    await expect(page.getByTestId("purchase-restricted")).toBeVisible();
    await expect(page.getByTestId("new-purchase-page")).toHaveCount(0);
    await expect(page.getByTestId("purchase-restricted")).not.toContainText(
      "₹",
    );
  });
});
