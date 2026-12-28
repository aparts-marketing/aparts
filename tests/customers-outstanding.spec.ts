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

test.describe("Outstanding Management & Customer Collections", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(PREVIEW_URL);
    await page.evaluate(() => {
      window.localStorage.removeItem("aparts.preview.customers.v1");
      window.localStorage.removeItem("aparts.preview.customer-ledger.v1");
      window.localStorage.removeItem("aparts-hide-sales-amounts");
    });
    await page.reload();
  });

  test("navigates across Customers, Outstanding, and Collections; checks per-debt aging drilldown and removes fully settled customer after payment", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    // Switch to Outstanding
    await page.getByTestId("module-nav-outstanding").click();
    await expect(page.getByTestId("outstanding-page")).toBeVisible();
    await expect(page.getByTestId("reconciliation-warning-banner")).toHaveCount(
      0,
    );

    // Aging total equals Total Outstanding
    const totalOutstanding = (
      await page.getByTestId("outstanding-total-amount").textContent()
    )?.trim();
    const agingTotal = (
      await page.getByTestId("aging-total-amount").textContent()
    )?.trim();
    expect(agingTotal).toBe(totalOutstanding);

    // Per-debt aging drilldown: Above 90 Days includes CUS-0016's ₹2,000 INV-1103
    await page.getByTestId("aging-bucket-over_90").click();
    await expect(page.getByTestId("aging-drilldown-sheet")).toBeVisible();
    await expect(page.getByTestId("aging-drilldown-sheet")).toContainText(
      "Meera Krishnan (Demo)",
    );
    await expect(page.getByTestId("aging-drilldown-sheet")).toContainText(
      "INV-1103",
    );
    await expect(page.getByTestId("aging-drilldown-sheet")).toContainText(
      "Total Due: ₹6,000",
    );
    await page.getByRole("button", { name: /Close/i }).first().click();

    // Archived customer CUS-0011 with dues is visible in Outstanding list
    await expect(page.getByTestId("outstanding-card-CUS-0011")).toBeVisible();

    // Pay full balance of CUS-0011 (₹3,200) directly from Outstanding -> removed from list!
    await page.getByTestId("outstanding-pay-CUS-0011").click();
    await expect(page.getByTestId("receive-payment-sheet")).toBeVisible();
    await page.getByTestId("pay-full-balance-button").click();
    await page.getByTestId("review-payment-button").click();
    await page.getByTestId("confirm-payment-button").click();
    await expect(page.getByTestId("all-dues-settled-badge")).toBeVisible();
    await page.getByTestId("success-done-button").click();

    await expect(page.getByTestId("outstanding-card-CUS-0011")).toHaveCount(0);

    // Switch to Collections -> Today's Collections excludes immediate sale receipt RCP-0096!
    await page.getByTestId("module-nav-collections").click();
    await expect(page.getByTestId("collections-page")).toBeVisible();
    await page.getByTestId("collections-date-preset").selectOption("today");
    await expect(page.getByTestId("collection-card-RCP-0096")).toHaveCount(0);
    await expect(page.getByTestId("collection-card-RCP-0094")).toBeVisible();
    await expect(page.getByTestId("collection-card-RCP-0095")).toBeVisible();

    // Click daily UPI chip -> filters to UPI today
    await page.getByTestId("daily-filter-upi").click();
    await expect(page.getByTestId("collection-card-RCP-0095")).toBeVisible();
    await expect(page.getByTestId("collection-card-RCP-0094")).toHaveCount(0);

    // Reload persistence check
    await page.reload();
    await page.getByTestId("module-nav-outstanding").click();
    await expect(page.getByTestId("outstanding-card-CUS-0011")).toHaveCount(0);
  });

  test("masks amounts with financial privacy toggle and hides Outstanding/Collections from Employees", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    // Owner with privacy ON masks amounts
    await page.getByTestId("preview-privacy-toggle").click();
    await page.getByTestId("module-nav-outstanding").click();
    await expect(page.getByTestId("outstanding-total-amount")).toContainText(
      "••••",
    );
    await page.getByTestId("module-nav-collections").click();
    await expect(page.getByTestId("collections-today-total")).toContainText(
      "••••",
    );

    // Employee sees ZERO Outstanding/Collections nav, ZERO ₹ symbols
    await page.getByRole("button", { name: "Employee" }).click();
    await expect(page.getByTestId("customer-module-nav")).toHaveCount(0);
    await expect(page.getByTestId("outstanding-page")).toHaveCount(0);
    await expect(page.getByTestId("collections-page")).toHaveCount(0);
    await expect(page.getByTestId("customers-page")).not.toContainText("₹");
  });

  test("renders Outstanding and Collections cleanly with zero horizontal overflow across 320px to 1440px", async ({
    page,
  }) => {
    await page.getByTestId("module-nav-outstanding").click();
    await expect(page.getByTestId("outstanding-page")).toBeVisible();
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(overflow, `Outstanding overflow at ${vp.width}x${vp.height}`).toBe(
        false,
      );
    }

    await page.getByTestId("module-nav-collections").click();
    await expect(page.getByTestId("collections-page")).toBeVisible();
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(overflow, `Collections overflow at ${vp.width}x${vp.height}`).toBe(
        false,
      );
    }
  });
});
