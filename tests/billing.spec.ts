import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { width: 320, height: 740 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
] as const;

test.describe("Phase 12 Billing & POS — integrated /billing & standalone preview", () => {
  test("completes full POS flow: add item, checkout, review, confirm INV-DEMO invoice, switch print formats, and start new bill", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(err.message));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/billing");

    await expect(page.getByTestId("billing-route-page")).toBeVisible();
    await expect(page.getByTestId("billing-page")).toBeVisible();
    await expect(
      page.getByText("Sample data · This browser only"),
    ).toBeVisible();
    // Role switcher stays strictly inside /billing-preview.html
    await expect(page.getByRole("group", { name: "Preview role" })).toHaveCount(
      0,
    );

    // Sticky mobile cart bar sits cleanly ABOVE MobileBottomNav
    const cartBtnBox = await page
      .getByTestId("mobile-view-cart-button")
      .boundingBox();
    const navBox = await page
      .getByRole("navigation", { name: "Primary navigation" })
      .boundingBox();
    expect(
      cartBtnBox && navBox && cartBtnBox.y + cartBtnBox.height <= navBox.y + 1,
    ).toBe(true);

    // Quick add AP-1001 and open mobile cart sheet
    await page.getByTestId("quick-add-AP-1001").click();
    await expect(page.getByTestId("mobile-sticky-subtotal")).toContainText(
      "₹280",
    );
    await page.getByTestId("mobile-view-cart-button").click();

    // Proceed to Checkout
    await page.getByRole("dialog").getByTestId("cart-checkout-button").click();
    await expect(page.getByTestId("checkout-summary-view")).toBeVisible();

    // Sticky Review Bill button sits above MobileBottomNav
    const reviewBtnBox = await page
      .getByTestId("review-bill-button")
      .boundingBox();
    const navBoxCheckout = await page
      .getByRole("navigation", { name: "Primary navigation" })
      .boundingBox();
    expect(
      reviewBtnBox &&
        navBoxCheckout &&
        reviewBtnBox.y + reviewBtnBox.height <= navBoxCheckout.y + 1,
    ).toBe(true);

    // Select Exact Cash and go to Review Bill & Confirm
    await page.getByTestId("checkout-exact-cash").click();
    await page.getByTestId("review-bill-button").click();
    await expect(page.getByTestId("review-bill-view")).toBeVisible();
    await page.getByTestId("confirm-bill-entry-button").click();

    // Success View -> Invoice Preview (A4 / 80mm / 58mm) -> Back -> New Bill
    await expect(page.getByTestId("bill-success-view")).toBeVisible();
    await expect(page.getByTestId("success-invoice-number")).toContainText(
      "INV-DEMO-0001",
    );
    await page.getByTestId("success-view-invoice").click();
    await expect(page.getByTestId("invoice-preview-view")).toBeVisible();
    await expect(page.getByTestId("invoice-preview-view")).toContainText(
      "DEMO",
    );
    await page.getByTestId("invoice-format-80mm").click();
    await page.getByTestId("invoice-format-58mm").click();
    await page.getByTestId("invoice-format-a4").click();
    await page.getByRole("button", { name: /New Bill/i }).click();
    await expect(page.getByTestId("billing-page")).toBeVisible();
    await expect(page.getByTestId("mobile-sticky-subtotal")).toContainText(
      "₹0",
    );

    expect(errors).toEqual([]);
  });

  test("renders /billing with zero horizontal overflow across 320px–1440px", async ({
    page,
  }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.goto("/billing");
      await expect(page.getByTestId("billing-page")).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(
        overflow,
        `/billing overflow at ${vp.width}x${vp.height}`,
      ).toBeLessThanOrEqual(0);
    }
  });

  test("standalone /billing-preview.html enforces Owner vs Staff role restrictions", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/billing-preview.html");

    const roleGroup = page.getByRole("group", { name: "Preview role" });
    await expect(roleGroup).toBeVisible();
    await roleGroup.getByRole("button", { name: "Staff" }).click();
    await expect(
      roleGroup.getByRole("button", { name: "Staff" }),
    ).toHaveAttribute("aria-pressed", "true");

    // Staff cannot apply bill discounts or credit sales
    await page.getByTestId("quick-add-AP-1001").click();
    await page.getByTestId("mobile-view-cart-button").click();
    await page.getByRole("dialog").getByTestId("cart-checkout-button").click();
    await expect(page.getByTestId("bill-discount-input")).toHaveCount(0);
    await expect(page.getByTestId("checkout-method-credit")).toBeDisabled();
  });
});
