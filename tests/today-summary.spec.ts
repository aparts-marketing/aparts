import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { width: 320, height: 740 },
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];

test.describe("Phase 04.3 Today's Sales Summary", () => {
  test("displays reconciled sample values (₹18,750 / 12 Bills) and persists privacy toggle across reload", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    await expect(page.getByTestId("summary-total-sales")).toHaveText("₹18,750");
    await expect(page.getByTestId("summary-bill-count")).toContainText(
      "12 Bills",
    );
    await expect(page.getByTestId("summary-cash-amount")).toHaveText("₹8,500");
    await expect(page.getByTestId("summary-upi-amount")).toHaveText("₹7,250");
    await expect(page.getByTestId("summary-credit-amount")).toHaveText(
      "₹3,000",
    );

    const toggle = page.getByTestId("summary-privacy-toggle");
    await expect(toggle).toHaveAttribute(
      "aria-label",
      "Hide financial amounts",
    );
    await expect(toggle).toHaveAttribute("aria-pressed", "false");

    // Hide amounts -> mask all monetary values as ₹•••• while keeping bill count visible
    await toggle.click();
    await expect(toggle).toHaveAttribute(
      "aria-label",
      "Show financial amounts",
    );
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("summary-total-sales")).toHaveText("₹••••");
    await expect(page.getByTestId("summary-cash-amount")).toHaveText("₹••••");
    await expect(page.getByTestId("summary-upi-amount")).toHaveText("₹••••");
    await expect(page.getByTestId("summary-credit-amount")).toHaveText("₹••••");
    await expect(page.getByTestId("summary-bill-count")).toContainText(
      "12 Bills",
    );

    // Persistence across refresh
    await page.reload();
    await expect(page.getByTestId("summary-total-sales")).toHaveText("₹••••");
    await expect(page.getByTestId("summary-bill-count")).toContainText(
      "12 Bills",
    );
    await expect(page.getByTestId("summary-privacy-toggle")).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    // Reveal again
    await page.getByTestId("summary-privacy-toggle").click();
    await expect(page.getByTestId("summary-total-sales")).toHaveText("₹18,750");
  });

  test("keeps Cash, UPI, and Credit aligned on one row without truncation or overflow across viewports", async ({
    page,
  }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.goto("/");

      const audit = await page.evaluate(() => {
        const overflow =
          document.documentElement.scrollWidth - window.innerWidth;
        const row = document.querySelector(
          "[data-testid='summary-payment-breakdown']",
        );
        const items = row
          ? Array.from(row.children).map((el) => {
              const rect = el.getBoundingClientRect();
              const amt = el.querySelector("[data-testid$='-amount']");
              return {
                top: Math.round(rect.top),
                truncated: amt ? amt.scrollWidth > amt.clientWidth + 1 : false,
              };
            })
          : [];
        const singleRow =
          items.length === 3 &&
          items.every((item) => Math.abs(item.top - items[0].top) <= 2);
        return { overflow, items, singleRow };
      });

      expect(audit.overflow, `overflow at ${vp.width}px`).toBeLessThanOrEqual(
        0,
      );
      expect(audit.singleRow, `not single row at ${vp.width}px`).toBe(true);
      for (const item of audit.items) {
        expect(item.truncated, `amount truncated at ${vp.width}px`).toBe(false);
      }
    }
  });
});
