import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { width: 320, height: 740 },
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];

test.describe("Phase 04.5 Recent Transactions", () => {
  test("displays latest 5 transactions, syncs shared privacy toggle without leaking amounts, and opens/closes details sheet via Back", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    const card = page.getByTestId("recent-transactions-card");
    const rows = card.locator("button");
    await expect(rows).toHaveCount(5);

    await expect(rows.nth(0)).toContainText("Retail Sale");
    await expect(rows.nth(0)).toContainText("Paid");
    await expect(rows.nth(1)).toContainText("ABC Distributors");
    await expect(rows.nth(1)).toContainText("Partial");
    await expect(rows.nth(2)).toContainText("Royal Appliances");
    await expect(rows.nth(3)).toContainText("Metro Home Appliances");
    await expect(rows.nth(3)).toContainText("Unpaid");
    await expect(rows.nth(4)).toContainText("Star Agencies");

    // Standalone payments should NOT show status badges
    await expect(rows.nth(2).locator("[data-status]")).toHaveCount(0);
    await expect(rows.nth(4).locator("[data-status]")).toHaveCount(0);

    // Open details sheet -> verify relevant fields -> close via browser Back
    await rows.nth(1).click();
    const sheet = page.getByTestId("transaction-details-sheet");
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText("ABC Distributors");
    await expect(page.getByTestId("detail-total-amount")).toHaveText("₹8,500");
    await expect(page.getByTestId("detail-paid-amount")).toHaveText("₹5,000");
    await expect(page.getByTestId("detail-outstanding-amount")).toHaveText(
      "₹3,500",
    );

    await page.goBack();
    await expect(sheet).toBeHidden();
    await expect(page).toHaveURL(/\/$/);

    // Enable shared privacy toggle from Today's Summary -> masks Recent Transactions too
    await page.getByTestId("summary-privacy-toggle").click();
    await expect(page.getByTestId("transaction-amount-TX-1024")).toHaveText(
      "₹••••",
    );
    const aria = await page
      .getByTestId("transaction-row-TX-1024")
      .getAttribute("aria-label");
    expect(aria).toContain("amount hidden");
    expect(aria).not.toContain("1,250");

    // Open details sheet while masked -> still masked
    await page.getByTestId("transaction-row-TX-1024").click();
    await expect(page.getByTestId("detail-total-amount")).toHaveText("₹••••");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("transaction-details-sheet")).toBeHidden();

    // View all -> /transactions (6 completed records, distinct from /sales)
    await page.getByTestId("recent-transactions-view-all").click();
    await expect(page).toHaveURL(/\/transactions$/);
    await expect(page).toHaveTitle("Transaction History | APARTS Marketing");
    await expect(
      page.getByTestId("all-transactions-list").locator("button"),
    ).toHaveCount(6);
  });

  test("stays overflow-free across all 6 viewports without overlapping elements", async ({
    page,
  }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.goto("/");

      const audit = await page.evaluate(() => {
        const overflow =
          document.documentElement.scrollWidth - window.innerWidth;
        const rows = Array.from(
          document.querySelectorAll(
            "[data-testid='recent-transactions-card'] button",
          ),
        ).map((row) => {
          const textBox = row.children[1]?.getBoundingClientRect();
          const rightBox = row.children[2]?.getBoundingClientRect();
          return {
            overlaps:
              textBox && rightBox ? textBox.right > rightBox.left + 1 : false,
          };
        });
        return { overflow, rows };
      });

      expect(audit.overflow, `overflow at ${vp.width}px`).toBeLessThanOrEqual(
        0,
      );
      for (const r of audit.rows) {
        expect(r.overlaps, `row overlap at ${vp.width}px`).toBe(false);
      }
    }
  });
});
