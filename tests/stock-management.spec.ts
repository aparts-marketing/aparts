import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { width: 320, height: 740 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
] as const;

test.describe("Phase 10 Stock Management — integrated routes & preview", () => {
  test("supports deep links, tabs, adjustments, damaged stock, sample movement tags, and reconciliation", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(err.message));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/stock-adjustments");

    await expect(page.getByTestId("stock-management-route-page")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Stock Adjustments" }),
    ).toBeVisible();
    await expect(
      page.getByText("Sample data · This browser only"),
    ).toBeVisible();
    // Role switcher & demo reset must NOT appear in main app
    await expect(page.getByLabel("Preview role")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Reset Demo" })).toHaveCount(
      0,
    );

    // Tabs switch cleanly
    await page.getByRole("tab", { name: /Damaged/i }).click();
    await expect(
      page.getByRole("heading", { name: "Damaged Stock" }),
    ).toBeVisible();

    await page.getByRole("tab", { name: /Movements/i }).click();
    await expect(
      page.getByText("Sample", { exact: true }).first(),
    ).toBeVisible();

    await page.getByRole("tab", { name: /Reconcile/i }).click();
    await expect(
      page.getByText(/Reconciliation|Physical Count/i).first(),
    ).toBeVisible();

    // Direct routes work cleanly
    await page.goto("/damaged-stock");
    await expect(
      page.getByRole("heading", { name: "Damaged Stock" }),
    ).toBeVisible();

    await page.goto("/stock-movements?sku=AP-1002");
    await expect(page.getByRole("tab", { name: /Movements/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );

    await page.goto("/stock-reconciliation");
    await expect(page.getByRole("tab", { name: /Reconcile/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );

    expect(errors).toEqual([]);
  });

  test("opens preselected SKU from Inventory quick actions and Phase 09 Product Details", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    // From Inventory quick actions
    await page.goto("/inventory");
    await page
      .getByTestId("product-card-AP-1001")
      .getByTestId("product-card-actions")
      .click();
    await page.getByTestId("quick-action-adjust_stock").click();
    await expect(page).toHaveURL(
      /\/stock-adjustments\?sku=AP-1001&action=new_adjustment$/,
    );
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("dialog")).toContainText("AP-1001");
    await page.keyboard.press("Escape");

    // From Phase 09 Product Details: Adjust Stock, Mark as Damaged, Stock movements
    await page.goto("/inventory/AP-1001");
    await page.getByTestId("pd-action-adjust_stock").click();
    await expect(page).toHaveURL(
      /\/stock-adjustments\?sku=AP-1001&action=new_adjustment$/,
    );
    await expect(page.getByRole("dialog")).toContainText("AP-1001");

    await page.goto("/inventory/AP-1001");
    await page.getByTestId("pd-action-mark_damaged").click();
    await expect(page).toHaveURL(
      /\/damaged-stock\?sku=AP-1001&action=record_damage$/,
    );
    await expect(page.getByRole("dialog")).toContainText("AP-1001");

    await page.goto("/inventory/AP-1001");
    await page.getByTestId("pd-open-stock-movements").click();
    await expect(page).toHaveURL(
      /\/stock-movements\?sku=AP-1001&action=view_movements$/,
    );
    await expect(page.getByRole("tab", { name: /Movements/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  test("renders with zero horizontal overflow across 320px–1440px", async ({
    page,
  }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      for (const route of [
        "/stock-adjustments",
        "/damaged-stock",
        "/stock-movements",
        "/stock-reconciliation",
      ]) {
        await page.goto(route);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(
          overflow,
          `${route} overflow at ${vp.width}x${vp.height}`,
        ).toBeLessThanOrEqual(0);
      }
    }
  });

  test("standalone preview enforces viewer read-only mode and exposes Reset Demo", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/stock-management-preview.html");

    await expect(page.getByLabel("Preview role")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Reset Demo" }),
    ).toBeVisible();

    await page.getByLabel("Preview role").selectOption("viewer");
    await expect(page.getByText("Read-only role")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "New Adjustment" }),
    ).toHaveCount(0);
  });
});
