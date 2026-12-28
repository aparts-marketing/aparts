import { expect, test } from "@playwright/test";

test.describe("Phase 11.2 — Supplier Details & Ledger (/suppliers-preview.html)", () => {
  test("navigates list → details → browser Back preserving search state and verifies 4 tabs", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("http://127.0.0.1:5194/suppliers-preview.html");

    await expect(page.getByTestId("suppliers-page")).toBeVisible();
    await page.getByTestId("supplier-search-input").fill("Malabar");
    const mobileList = page.getByTestId("supplier-mobile-list");
    await mobileList
      .getByTestId("supplier-card-sup-001")
      .locator("button")
      .first()
      .click();

    await expect(page.getByTestId("supplier-details-page")).toBeVisible();
    await expect(page.getByTestId("summary-total-purchases")).toContainText(
      "₹30,450",
    );
    await expect(page.getByTestId("summary-total-paid")).toContainText(
      "₹17,950",
    );
    await expect(page.getByTestId("summary-outstanding-amount")).toContainText(
      "₹12,500",
    );

    // Overview tab
    await expect(page.getByTestId("supplier-overview-tab")).toBeVisible();

    // Outstanding Bill Breakdown
    await page.getByTestId("summary-outstanding-button").click();
    await expect(page.getByTestId("outstanding-bills-sheet")).toBeVisible();
    await expect(page.getByTestId("outstanding-bill-pb-003")).toContainText(
      "MES-118",
    );
    await expect(page.getByTestId("outstanding-bill-pb-003")).toContainText(
      "Overdue",
    );
    await page.getByTestId("outstanding-bill-pb-003").click();
    await expect(page.getByTestId("purchase-bill-details-sheet")).toBeVisible();
    await page
      .getByRole("button", { name: "Close purchase bill details" })
      .click();

    // Purchases tab
    await page.getByTestId("supplier-tab-purchases").click();
    await expect(page.getByTestId("supplier-purchases-tab")).toBeVisible();
    await page.getByTestId("purchases-search-input").fill("MES-109");
    await expect(page.getByTestId("purchase-bill-card-pb-002")).toBeVisible();
    await expect(page.getByTestId("purchase-bill-card-pb-002")).toContainText(
      "External transport",
    );
    await page.getByTestId("purchases-search-input").fill("");

    // Payments tab (verify NO external carrier payment CAR-1112 appears)
    await page.getByTestId("supplier-tab-payments").click();
    await expect(page.getByTestId("supplier-payments-tab")).toBeVisible();
    await expect(page.getByTestId("supplier-payments-tab")).not.toContainText(
      "CAR-1112",
    );
    await page.getByTestId("payment-card-spay-002").click();
    await expect(page.getByTestId("payment-details-sheet")).toBeVisible();
    await expect(page.getByTestId("payment-details-sheet")).toContainText(
      "MES-101",
    );
    await expect(page.getByTestId("payment-details-sheet")).toContainText(
      "MES-109",
    );
    await page.getByRole("button", { name: "Close payment details" }).click();

    // Ledger tab with custom date range -> non-zero opening balance preserved
    await page.getByTestId("supplier-tab-ledger").click();
    await expect(page.getByTestId("supplier-ledger-tab")).toBeVisible();
    await page.getByTestId("ledger-preset-custom").click();
    await page.getByTestId("ledger-custom-start").fill("2026-12-01");
    await page.getByTestId("ledger-custom-end").fill("2026-12-31");
    await expect(page.getByTestId("ledger-opening-balance")).toContainText(
      "₹0",
    );
    // Now filter starting 2026-12-16 -> pb-003 ₹12,500 is before range -> Opening = ₹12,500!
    await page.getByTestId("ledger-custom-start").fill("2026-12-16");
    await expect(page.getByTestId("ledger-opening-balance")).toContainText(
      "₹12,500",
    );
    await expect(page.getByTestId("ledger-closing-balance")).toContainText(
      "₹12,500",
    );

    // Browser Back restores list AND preserves search query
    await page.goBack();
    await expect(page.getByTestId("suppliers-page")).toBeVisible();
    await expect(page.getByTestId("supplier-search-input")).toHaveValue(
      "Malabar",
    );
  });

  test("verifies mandatory ₹650 + ₹50 external driver / 10 pcs bill details and Supplier Credit", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(
      "http://127.0.0.1:5194/suppliers-preview.html#supplier/sup-012?tab=purchases",
    );

    await expect(page.getByTestId("supplier-details-page")).toBeVisible();
    await page.getByTestId("purchase-bill-card-pb-021").click();
    await expect(page.getByTestId("bill-product-amount")).toContainText("₹650");
    await expect(page.getByTestId("bill-supplier-payable")).toContainText(
      "₹650",
    );
    await expect(page.getByTestId("bill-external-transport")).toContainText(
      "₹50",
    );
    await expect(page.getByTestId("bill-acquisition-cost")).toContainText(
      "₹700",
    );
    await expect(page.getByTestId("bill-landed-unit-cost")).toContainText(
      "₹70",
    );
    await expect(page.getByTestId("bill-balance-due")).toContainText("₹650");
    await page
      .getByRole("button", { name: "Close purchase bill details" })
      .click();

    // Verify Supplier Credit (sup-009)
    await page.goto(
      "http://127.0.0.1:5194/suppliers-preview.html#supplier/sup-009?tab=overview",
    );
    await expect(page.getByTestId("supplier-financial-summary")).toContainText(
      "Supplier Credit",
    );
    await expect(page.getByTestId("summary-outstanding-amount")).toContainText(
      "₹1,500",
    );
  });

  test("restricts all financial info for Employee role and renders archived/empty suppliers", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(
      "http://127.0.0.1:5194/suppliers-preview.html#supplier/sup-001?tab=ledger",
    );
    await expect(page.getByTestId("supplier-ledger-tab")).toBeVisible();

    // Switch to Employee -> all financial summary & tabs hidden!
    await page.getByTestId("preview-role-employee").click();
    await expect(
      page.getByTestId("supplier-financial-restricted"),
    ).toBeVisible();
    await expect(page.getByTestId("supplier-financial-summary")).toHaveCount(0);
    await expect(page.getByTestId("supplier-ledger-tab")).toHaveCount(0);
    await expect(page.getByTestId("supplier-details-page")).not.toContainText(
      "₹",
    );

    // Switch back to Owner -> check empty supplier (sup-010)
    await page.getByTestId("preview-role-owner").click();
    await page.goto(
      "http://127.0.0.1:5194/suppliers-preview.html#supplier/sup-010?tab=overview",
    );
    await expect(page.getByTestId("supplier-overview-empty")).toBeVisible();
    await expect(page.getByTestId("supplier-financial-summary")).toContainText(
      "No Transactions",
    );

    // Check archived supplier with pending balance (sup-014)
    await page.goto(
      "http://127.0.0.1:5194/suppliers-preview.html#supplier/sup-014?tab=overview",
    );
    await expect(page.getByTestId("supplier-details-page")).toContainText(
      "Archived",
    );
    await expect(page.getByTestId("summary-outstanding-amount")).toContainText(
      "₹9,600",
    );
  });

  test("renders Supplier Details & Ledger with zero horizontal overflow across all 6 viewports", async ({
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

    for (const tab of ["overview", "purchases", "payments", "ledger"]) {
      await page.goto(
        `http://127.0.0.1:5194/suppliers-preview.html#supplier/sup-001?tab=${tab}`,
      );
      await expect(page.getByTestId("supplier-details-page")).toBeVisible();
      for (const vp of viewports) {
        await page.setViewportSize(vp);
        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth,
        );
        expect(overflow, `Overflow on tab=${tab} at ${vp.width}px`).toBe(false);
      }
    }
  });
});

test("main app supplier navigation fits small phones and retains search", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/suppliers");
  const search = page.getByTestId("supplier-search-input");
  await search.fill("Malabar");
  await page
    .getByTestId("supplier-card-sup-001")
    .locator("button")
    .first()
    .click();
  await expect(page.getByTestId("supplier-details-page")).toBeVisible();
  await page.goBack();
  await expect(search).toHaveValue("Malabar");
  for (const url of ["/suppliers", "/purchases", "/purchases/new"]) {
    await page.goto(url);
    await expect(
      page.getByTestId(
        url === "/suppliers"
          ? "suppliers-page"
          : url === "/purchases"
            ? "purchases-management-page"
            : "new-purchase-page",
      ),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
  }
});
