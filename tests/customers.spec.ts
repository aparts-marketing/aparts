import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { width: 320, height: 568 },
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];

const PREVIEW_URL = "http://127.0.0.1:5194/customers-preview.html";

test.describe("Customer Management — Isolated Preview", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(PREVIEW_URL);
    await page.evaluate(() => {
      window.localStorage.removeItem("aparts.preview.customers.v1");
      window.localStorage.removeItem("aparts-hide-sales-amounts");
    });
    await page.reload();
  });

  test("creates wholesale & retail customers, prevents exact duplicates, allows shared phone, edits, and persists after refresh", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    await expect(page.getByTestId("customers-page")).toBeVisible();
    await expect(page.getByTestId("summary-total-customers")).toHaveText("17");

    // Verify no development phase numbers appear in the visible UI
    const pageText = await page.getByTestId("customers-page").innerText();
    expect(pageText).not.toMatch(/Phase\s+\d/i);

    // 1. Add Wholesale customer with validation check
    await page.getByTestId("add-customer-button").click();
    await page.getByTestId("customer-form-save").click();
    await expect(
      page.getByText("Shop name is required for wholesale customers."),
    ).toBeVisible();

    await page.getByTestId("input-shop-name").fill("Vaniyambalam Service Hub");
    await page.getByTestId("input-primary-phone").fill("+91 98000 00888");
    await page.getByTestId("input-location").fill("Nilambur");
    await page.getByTestId("customer-form-save").click();

    await expect(page.getByTestId("summary-total-customers")).toHaveText("18");
    await expect(page.getByTestId("customer-card-CUS-0021")).toBeVisible();

    // 2. Persist after reload
    await page.reload();
    await expect(page.getByTestId("customer-card-CUS-0021")).toBeVisible();

    // 3. Exact duplicate blocked
    await page.getByTestId("add-customer-button").click();
    await page.getByTestId("input-shop-name").fill("Vaniyambalam Service Hub");
    await page.getByTestId("input-primary-phone").fill("9800000888");
    await page.getByTestId("input-location").fill("Nilambur");
    await page.getByTestId("customer-form-save").click();
    await expect(page.getByTestId("customer-duplicate-panel")).toBeVisible();
    await expect(page.getByText("Customer already exists")).toBeVisible();
    await expect(page.getByTestId("duplicate-save-separate")).toHaveCount(0);
    await page.getByTestId("duplicate-return-to-form").click();
    await page.getByTestId("customer-form-cancel").click();
    await page.getByTestId("customer-discard-confirm").click();

    // 4. Shared phone with DIFFERENT retail customer name -> allowed with warning
    await page.getByTestId("add-customer-button").click();
    await page.getByTestId("customer-type-toggle-retail").click();
    await page.getByTestId("input-customer-name").fill("Divya Nair (Demo)");
    await page.getByTestId("input-primary-phone").fill("9000000114"); // shared family phone
    await page.getByTestId("customer-form-save").click();
    await expect(page.getByTestId("customer-duplicate-panel")).toBeVisible();
    await expect(page.getByTestId("duplicate-save-separate")).toBeVisible();
    await page.getByTestId("duplicate-save-separate").click();
    await expect(page.getByTestId("summary-total-customers")).toHaveText("19");

    // 5. Edit customer and preserve reference
    await page.getByTestId("customer-actions-trigger-CUS-0021").click();
    await page.getByTestId("action-edit-customer").click();
    await page.getByTestId("input-location").fill("Manjeri");
    await page.getByTestId("customer-form-save").click();
    await expect(page.getByTestId("customer-card-CUS-0021")).toContainText(
      "Manjeri",
    );
  });

  test("supports search, filters, archive/restore with balance preservation, and strict employee privacy", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    // Multi-word + phone last-4 search
    const search = page.getByTestId("customer-search-input");
    await search.fill("Malabar Manjeri");
    await expect(page.getByTestId("customer-card-CUS-0001")).toBeVisible();
    await search.fill("0101");
    await expect(page.getByTestId("customer-card-CUS-0001")).toBeVisible();
    await search.fill("");

    // Archive CUS-0001 (has ₹12,500 due) -> confirm warning shows dues -> restore
    await page.getByTestId("customer-actions-trigger-CUS-0001").click();
    await page.getByTestId("action-archive-customer").click();
    await expect(page.getByTestId("customer-archive-dialog")).toBeVisible();
    await expect(page.getByTestId("archive-dialog-dues")).toContainText(
      "₹12,500",
    );
    await page.getByTestId("archive-confirm-button").click();

    await expect(page.getByTestId("customer-card-CUS-0001")).toHaveCount(0);
    await page.getByTestId("quick-status-archived").click();
    await expect(page.getByTestId("customer-card-CUS-0001")).toContainText(
      "₹12,500",
    );
    await page.getByTestId("customer-actions-trigger-CUS-0001").click();
    await page.getByTestId("action-restore-customer").click();
    await page.getByTestId("quick-status-active").click();
    await expect(page.getByTestId("customer-card-CUS-0001")).toBeVisible();

    // Switch to Employee ("admin") -> ZERO financial balances, dues card, balance filter, or financial sorts
    await page.getByTestId("preview-role-admin").click();
    await expect(page.getByTestId("summary-outstanding-card")).toHaveCount(0);
    await expect(page.getByTestId("customer-balance-due")).toHaveCount(0);
    await expect(page.getByTestId("customers-page")).not.toContainText("₹");

    await page.getByTestId("customers-filter-button").click();
    await expect(page.getByTestId("filter-balance-section")).toHaveCount(0);
    await page.getByTestId("filter-sheet-done").click();

    await page.getByTestId("customers-sort-button").click();
    await expect(
      page.getByTestId("sort-option-highest_outstanding"),
    ).toHaveCount(0);
    await expect(
      page.getByTestId("sort-option-lowest_outstanding"),
    ).toHaveCount(0);
    await expect(
      page.getByTestId("sort-option-recently_purchased"),
    ).toHaveCount(0);
  });

  test("renders responsively across 320px to 1440px with zero horizontal overflow", async ({
    page,
  }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await expect(page.getByTestId("customers-page")).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);

      if (vp.width >= 1024) {
        await expect(page.getByTestId("customers-desktop-table")).toBeVisible();
      } else {
        await expect(page.getByTestId("customers-mobile-list")).toBeVisible();
      }
    }
  });
});
