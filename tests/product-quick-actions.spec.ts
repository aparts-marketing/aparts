import { expect, test } from "@playwright/test";

test.describe("Phase 05.7 Product Quick Actions", () => {
  test("mobile bottom sheet opens independently from List & Grid, displays product header & safeguards, and supports Back/Cancel/View Details", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory");

    // Three-dot button has >=44px touch target & accessible label with product name
    const burnerCard = page.getByTestId("product-card-AP-1001");
    const burnerTrigger = burnerCard.getByTestId("product-card-actions");
    await expect(burnerTrigger).toBeEnabled();
    await expect(burnerTrigger).toHaveAttribute(
      "aria-label",
      "More actions for Brass Gas Stove Burner – Large",
    );
    const box = await burnerTrigger.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44);
    expect(box?.height).toBeGreaterThanOrEqual(44);

    // Clicking three-dot opens bottom sheet WITHOUT opening details or image viewer
    await burnerTrigger.click();
    await expect(page).toHaveURL(/\/inventory$/);
    await expect(page.getByTestId("product-image-viewer")).toBeHidden();

    const sheet = page.getByTestId("product-action-sheet");
    await expect(sheet).toBeVisible();
    await expect(page.getByTestId("action-sheet-product-name")).toHaveText(
      "Brass Gas Stove Burner – Large",
    );
    await expect(page.getByTestId("action-sheet-product-sku")).toHaveText(
      "AP-1001",
    );
    await expect(sheet).toContainText("24 pcs");
    // Must not expose purchase cost or profit
    expect(await sheet.innerText()).not.toMatch(/cost|profit|margin|purchase/i);

    // Exact action labels in order for Owner + counted stock
    const actionIds = await sheet
      .locator("button[data-testid^='quick-action-']")
      .evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")));
    expect(actionIds).toEqual([
      "quick-action-view_details",
      "quick-action-add_to_bill",
      "quick-action-edit_product",
      "quick-action-adjust_stock",
      "quick-action-update_price",
      "quick-action-archive_product",
    ]);
    await expect(page.getByTestId("quick-action-adjust_stock")).toContainText(
      "Adjust Stock",
    );
    // Unwired actions honestly show Coming soon
    await expect(
      page.getByTestId("quick-action-badge-edit_product"),
    ).toHaveText("Coming soon");

    // Android / browser Back closes ONLY the sheet
    await page.goBack();
    await expect(sheet).toBeHidden();
    await expect(page).toHaveURL(/\/inventory$/);

    // Manual stock product (AP-1008) shows "Update Stock Level"
    const manualCard = page.getByTestId("product-card-AP-1008");
    await manualCard.scrollIntoViewIfNeeded();
    await manualCard.getByTestId("product-card-actions").click();
    await expect(page.getByTestId("quick-action-adjust_stock")).toContainText(
      "Update Stock Level",
    );
    await page.getByTestId("action-sheet-cancel").click();
    await expect(sheet).toBeHidden();

    // Unconfigured stock product (AP-1015) shows "Set Opening Stock" & "Set opening stock first"
    const unsetCard = page.getByTestId("product-card-AP-1015");
    await unsetCard.scrollIntoViewIfNeeded();
    await unsetCard.getByTestId("product-card-actions").click();
    await expect(page.getByTestId("quick-action-adjust_stock")).toContainText(
      "Set Opening Stock",
    );
    await expect(
      page.getByTestId("quick-action-reason-add_to_bill"),
    ).toHaveText("Set opening stock first");
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();

    // Out-of-stock counted product (AP-1011) disables Add to Bill with "Out of Stock"
    const outCard = page.getByTestId("product-card-AP-1011");
    await outCard.scrollIntoViewIfNeeded();
    await outCard.getByTestId("product-card-actions").click();
    await expect(page.getByTestId("quick-action-add_to_bill")).toBeDisabled();
    await expect(
      page.getByTestId("quick-action-reason-add_to_bill"),
    ).toHaveText("Out of Stock");
    await page.getByTestId("action-sheet-close").click();
    await expect(sheet).toBeHidden();

    // Scroll down to AP-1006, open Quick Actions -> Archive preview (never stacks sheets!) -> Cancel
    const drainCard = page.getByTestId("product-card-AP-1006");
    await drainCard.scrollIntoViewIfNeeded();
    await page.waitForTimeout(100);
    const savedScroll = await page.evaluate(() => window.scrollY);
    expect(savedScroll).toBeGreaterThan(200);

    await drainCard.getByTestId("product-card-actions").click();
    await expect(sheet).toBeVisible();
    await page.getByTestId("quick-action-archive_product").click();
    await expect(sheet).toBeHidden();
    const archiveDialog = page.getByTestId("archive-product-dialog");
    await expect(archiveDialog).toBeVisible();
    await expect(page.getByTestId("archive-dialog-product-name")).toHaveText(
      "Washing Machine Drain Pump",
    );
    await expect(page.getByTestId("archive-preview-notice")).toBeVisible();
    await expect(page.getByTestId("archive-dialog-confirm")).toBeDisabled();
    await page.getByTestId("archive-dialog-cancel").click();
    await expect(archiveDialog).toBeHidden();

    // Product still exists in active inventory after cancel
    await expect(drainCard).toBeVisible();

    // Open Quick Actions -> View Details -> Back restores exact scroll position
    await drainCard.getByTestId("product-card-actions").click();
    await page.getByTestId("quick-action-view_details").click();
    await expect(page).toHaveURL(/\/inventory\/AP-1006$/);
    await expect(page.getByTestId("product-detail-title")).toHaveText(
      "Washing Machine Drain Pump",
    );
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page).toHaveURL(/\/inventory$/);
    await expect(sheet).toBeHidden();
    await page.waitForTimeout(150);
    const restoredScroll = await page.evaluate(() => window.scrollY);
    expect(
      Math.abs(restoredScroll - savedScroll),
      `saved=${savedScroll} restored=${restoredScroll}`,
    ).toBeLessThanOrEqual(4);

    // Works identically in Grid View while preserving view mode
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByTestId("view-mode-grid").click();
    await page
      .getByTestId("product-grid-card-AP-1001")
      .getByTestId("product-card-actions")
      .click();
    await expect(sheet).toBeVisible();
    await page.getByTestId("action-sheet-cancel").click();
    await expect(page.getByTestId("inventory-product-content")).toHaveAttribute(
      "data-view-mode",
      "grid",
    );
  });

  test("desktop contextual menu stays within viewport, supports keyboard & Escape, and has zero overflow from 320px to 1440px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/inventory");

    // Open desktop menu in Grid View (tests portal escapes overflow-hidden card!)
    await page.getByTestId("view-mode-grid").click();
    const trigger = page
      .getByTestId("product-grid-card-AP-1001")
      .getByTestId("product-card-actions");
    await trigger.click();

    const menu = page.getByTestId("product-action-menu");
    await expect(menu).toBeVisible();
    const menuBox = await menu.boundingBox();
    expect(menuBox?.x ?? -1).toBeGreaterThanOrEqual(0);
    expect((menuBox?.x ?? 0) + (menuBox?.width ?? 0)).toBeLessThanOrEqual(1440);
    expect((menuBox?.y ?? 0) + (menuBox?.height ?? 0)).toBeLessThanOrEqual(900);

    // First enabled item ("View Details") receives focus; ArrowDown moves to "Adjust Stock", then "Archive Product"
    await expect(page.getByTestId("quick-action-view_details")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByTestId("quick-action-adjust_stock")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(
      page.getByTestId("quick-action-archive_product"),
    ).toBeFocused();

    // Escape closes menu and restores focus to trigger button
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();

    // Check narrow mobile 320px sheet has zero horizontal overflow
    await page.setViewportSize({ width: 320, height: 740 });
    await page
      .getByTestId("product-grid-card-AP-1001")
      .getByTestId("product-card-actions")
      .click();
    await expect(page.getByTestId("product-action-sheet")).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await page.keyboard.press("Escape");
  });
});
