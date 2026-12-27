import { expect, test } from "@playwright/test";

const EXPECTED_ACTIONS = [
  {
    id: "new-bill",
    label: "New Bill",
    path: "/billing",
    title: "Billing | APARTS Marketing",
  },
  {
    id: "add-product",
    label: "Add Product",
    path: "/inventory/new",
    title: "Add Product | APARTS Marketing",
  },
  {
    id: "new-purchase",
    label: "New Purchase",
    path: "/purchases/new",
    title: "New Purchase | APARTS Marketing",
  },
  {
    id: "payment",
    label: "Payment",
    path: "/payments",
    title: "Payments | APARTS Marketing",
  },
];

const VIEWPORTS = [
  { width: 320, height: 740, expectedCols: 2 },
  { width: 360, height: 800, expectedCols: 2 },
  { width: 390, height: 844, expectedCols: 2 },
  { width: 430, height: 932, expectedCols: 2 },
  { width: 768, height: 1024, expectedCols: 4 },
  { width: 1440, height: 900, expectedCols: 4 },
];

test.describe("Phase 04.2 Home Quick Actions", () => {
  test("renders four ordered buttons with New Bill emphasized in primary teal", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    const grid = page.getByTestId("quick-actions-grid");
    const buttons = grid.locator("button");
    await expect(buttons).toHaveCount(4);

    const labels = await buttons.allTextContents();
    expect(labels.map((l) => l.trim())).toEqual(
      EXPECTED_ACTIONS.map((a) => a.label),
    );

    const newBill = page.getByTestId("quick-action-new-bill");
    await expect(newBill).toHaveAttribute("data-variant", "primary");

    const colors = await newBill.evaluate((el) => {
      const style = getComputedStyle(el);
      return { bg: style.backgroundColor, color: style.color };
    });
    expect(colors.bg).toBe("rgb(8, 123, 103)"); // #087b67 primary teal
    expect(colors.color).toBe("rgb(255, 255, 255)");
  });

  test("navigates all four actions cleanly and supports direct URL fallbacks", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    for (const action of EXPECTED_ACTIONS) {
      await page.goto("/");
      await page.getByTestId(`quick-action-${action.id}`).click();
      await expect(page).toHaveURL(new RegExp(`${action.path}$`));
      await expect(page).toHaveTitle(action.title);
    }

    // Direct entry Back fallback for new placeholder routes
    await page.goto("/inventory/new");
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page).toHaveURL(/\/inventory$/);

    await page.goto("/purchases/new");
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page).toHaveURL(/\/purchases$/);
  });

  test("uses 2x2 grid on mobile and 4-column row on tablet/desktop without overflow or label wrapping", async ({
    page,
  }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/");

      const metrics = await page.evaluate(() => {
        const grid = document.querySelector(
          "[data-testid='quick-actions-grid']",
        );
        if (!grid) return null;
        const cols = getComputedStyle(grid)
          .gridTemplateColumns.split(" ")
          .filter(Boolean).length;
        const buttons = Array.from(grid.querySelectorAll("button")).map((b) => {
          const rect = b.getBoundingClientRect();
          const label = b.querySelector("span:last-child");
          return {
            width: Math.round(rect.width * 10) / 10,
            height: Math.round(rect.height * 10) / 10,
            truncated: label
              ? label.scrollWidth > label.clientWidth + 1
              : false,
          };
        });
        const overflow =
          document.documentElement.scrollWidth - window.innerWidth;
        return { cols, buttons, overflow };
      });

      expect(metrics, `grid missing at ${vp.width}px`).not.toBeNull();
      expect(metrics!.cols).toBe(vp.expectedCols);
      expect(metrics!.overflow).toBeLessThanOrEqual(0);
      for (const b of metrics!.buttons) {
        expect(b.height).toBeGreaterThanOrEqual(88);
        expect(b.height).toBeLessThanOrEqual(108);
        expect(b.truncated, `label truncated at ${vp.width}px`).toBe(false);
      }
    }
  });
});
