import { expect, test } from "@playwright/test";

test.describe("Phase 11.1 — Supplier Management Preview (/suppliers-preview.html)", () => {
  test("creates, edits, searches, sorts, filters, archives, restores, and persists suppliers across reload", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("http://127.0.0.1:5194/suppliers-preview.html");

    await expect(page.getByTestId("suppliers-page")).toBeVisible();
    await expect(page.getByTestId("summary-total-suppliers")).toHaveText("15");
    await expect(page.getByTestId("summary-active-suppliers")).toHaveText("13");
    await expect(page.getByTestId("summary-dues-count")).toHaveText("7");

    // 1. Validate empty & invalid fields on Add Supplier form
    await page.getByTestId("add-supplier-button").click();
    await expect(page.getByTestId("supplier-form-modal")).toBeVisible();
    await page.getByTestId("supplier-form-submit").click();
    await expect(
      page.getByText("Supplier / business name is required."),
    ).toBeVisible();
    await expect(
      page.getByText("Primary phone number is required."),
    ).toBeVisible();
    await expect(page.getByText("Location is required.")).toBeVisible();

    // 2. Test exact duplicate detection
    await page
      .getByTestId("supplier-input-name")
      .fill("Malabar Electrical Spares");
    await page.getByTestId("supplier-input-phone").fill("9000010101");
    await page.getByTestId("supplier-input-location").fill("Kozhikode");
    await expect(page.getByTestId("supplier-exact-duplicate")).toBeVisible();
    await expect(page.getByTestId("supplier-form-submit")).toBeDisabled();

    // 3. Create valid supplier using minimum required fields
    await page.getByTestId("supplier-input-name").fill("Tirur Appliance Links");
    await page.getByTestId("supplier-input-phone").fill("9000077777");
    await page.getByTestId("supplier-input-location").fill("Tirur");
    await page.getByTestId("supplier-form-submit").click();

    await expect(page.getByTestId("supplier-form-modal")).toHaveCount(0);
    const mobileList = page.getByTestId("supplier-mobile-list");
    await expect(mobileList).toContainText("Tirur Appliance Links");
    await expect(page.getByTestId("summary-total-suppliers")).toHaveText("16");

    // 4. Hard reload -> verify contact persistence in localStorage (`aparts.preview.suppliers.v1`)
    await page.reload();
    await expect(mobileList).toContainText("Tirur Appliance Links");
    const storedRaw = await page.evaluate(() =>
      window.localStorage.getItem("aparts.preview.suppliers.v1"),
    );
    expect(storedRaw).toBeTruthy();
    expect(storedRaw).not.toContain("outstandingPaise");
    expect(storedRaw).not.toContain("totalPurchasedPaise");

    // 5. Search by normalized phone digits
    await page.getByTestId("supplier-search-input").fill("90000777");
    await expect(mobileList).toContainText("Tirur Appliance Links");
    await expect(mobileList).not.toContainText("Malabar Electrical Spares");

    // 6. Edit Supplier & verify update persists
    await mobileList
      .locator('[data-testid^="supplier-actions-"]')
      .first()
      .click();
    await page.getByTestId("action-edit-supplier").click();
    await page.getByTestId("supplier-input-name").fill("Tirur Appliance Hub");
    await page.getByTestId("supplier-form-submit").click();
    await expect(mobileList).toContainText("Tirur Appliance Hub");

    await page.getByTestId("supplier-clear-filters").click();

    // 6. Sort by Highest Outstanding Due (Owner only)
    await page.getByTestId("supplier-sort-button").click();
    await page.getByTestId("sort-option-highest_due").click();
    const firstCard = page
      .getByTestId("supplier-mobile-list")
      .locator("article")
      .first();
    await expect(firstCard).toContainText("South India Refrigeration");

    // 7. Archive supplier with outstanding due -> warning shown, moved to Archived, then restore
    await mobileList.getByTestId("supplier-actions-sup-001").click();
    await page.getByTestId("action-archive-supplier").click();
    await expect(page.getByTestId("archive-outstanding-warning")).toContainText(
      "₹12,500",
    );
    await page.getByTestId("supplier-archive-confirm").click();

    await expect(page.getByTestId("supplier-mobile-list")).not.toContainText(
      "Malabar Electrical Spares",
    );
    await page.getByTestId("supplier-tab-archived").click();
    await expect(page.getByTestId("supplier-mobile-list")).toContainText(
      "Malabar Electrical Spares",
    );
    await mobileList.getByTestId("supplier-actions-sup-001").click();
    await page.getByTestId("action-restore-supplier").click();
    await page.getByTestId("supplier-archive-confirm").click();
    await page.getByTestId("supplier-tab-active").click();
    await expect(page.getByTestId("supplier-mobile-list")).toContainText(
      "Malabar Electrical Spares",
    );
  });

  test("enforces Employee permission restrictions and Owner privacy masking", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("http://127.0.0.1:5194/suppliers-preview.html");

    // Desktop table visible at 1440px
    await expect(page.getByTestId("supplier-desktop-table")).toBeVisible();

    // Toggle Owner privacy masking -> amounts masked
    await page.getByTestId("supplier-privacy-toggle").click();
    await expect(page.getByTestId("summary-dues-total")).toContainText("₹••••");

    // Switch to Employee role -> NO financial columns, NO With Dues, NO Add Supplier, NO Highest Due sort
    await page.getByTestId("preview-role-employee").click();
    await expect(page.getByTestId("summary-dues-count")).toHaveCount(0);
    await expect(page.getByTestId("add-supplier-button")).toHaveCount(0);
    await expect(page.getByTestId("supplier-desktop-table")).not.toContainText(
      "Outstanding Due",
    );
    await expect(page.getByTestId("supplier-desktop-table")).not.toContainText(
      "₹",
    );

    await page.getByTestId("supplier-sort-button").click();
    await expect(page.getByTestId("sort-option-highest_due")).toHaveCount(0);
    await expect(
      page.getByTestId("sort-option-recently_purchased"),
    ).toHaveCount(0);
  });

  test("renders cleanly with zero horizontal overflow across all 6 required viewports", async ({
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

    await page.goto("http://127.0.0.1:5194/suppliers-preview.html");
    for (const vp of viewports) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
      expect(overflow, `Overflow detected at ${vp.width}px`).toBe(false);
    }
  });
});
