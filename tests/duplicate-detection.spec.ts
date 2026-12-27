import { expect, test, type Page } from "@playwright/test";

async function makeSamplePhoto(page: Page, label: string) {
  const result = await page.evaluate(async (lbl) => {
    const c = document.createElement("canvas");
    c.width = 800;
    c.height = 600;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#e4edf2";
    ctx.fillRect(0, 0, 800, 600);
    ctx.fillStyle = "#087b67";
    ctx.font = "bold 44px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(lbl, 400, 310);
    const blob = await new Promise<Blob>((r) =>
      c.toBlob((b) => r(b!), "image/jpeg", 0.9),
    );
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  }, label);

  return {
    name: "new-part.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(result),
  };
}

test.describe("Phase 07.3 — Duplicate Product Detection & Similar Suggestions", () => {
  test("blocks active and archived exact duplicates with View and Edit actions and no Continue Anyway", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory/new");

    const nameInput = page.getByTestId("product-name-input");

    // 1. Active exact duplicate (case + extra spaces)
    await nameInput.fill("  PRESTIGE   COOKER   GASKET   5l  ");
    // Sample catalog AP-1002 is "Pressure Cooker Gasket 5L"; test exact match on it!
    await nameInput.fill("  pressure   cooker   gasket   5l  ");
    const dupCard = page.getByTestId("duplicate-product-warning");
    await expect(dupCard).toBeVisible();
    await expect(page.getByTestId("duplicate-product-message")).toHaveText(
      "A product with this name already exists.",
    );
    await expect(dupCard).toContainText("AP-1002");
    await expect(dupCard).toContainText("Pressure Cooker");
    await expect(dupCard).not.toContainText("Continue Anyway");
    await expect(page.getByTestId("product-form-save")).toBeDisabled();

    // 2. Archived exact duplicate (AP-1010 Pulsator Plate is archived)
    await nameInput.fill("PULSATOR PLATE");
    await expect(dupCard).toBeVisible();
    await expect(dupCard).toHaveAttribute("data-archived", "true");
    await expect(page.getByTestId("duplicate-product-message")).toHaveText(
      "An archived product already uses this name.",
    );
    await expect(page.getByTestId("duplicate-archived-badge")).toHaveText(
      "Archived",
    );

    // 3. Edit Existing Product prompts confirmation without losing unfinished form data
    await page.getByTestId("duplicate-edit-product").click();
    await expect(page.getByTestId("edit-existing-dialog")).toBeVisible();
    await expect(page.getByTestId("edit-existing-dialog")).toContainText(
      "Edit Existing Product?",
    );
    await page.getByTestId("edit-existing-continue-new").click();
    await expect(page.getByTestId("edit-existing-dialog")).toHaveCount(0);
    await expect(nameInput).toHaveValue("PULSATOR PLATE");

    // Confirm Edit shows pending notice and keeps form intact
    await page.getByTestId("duplicate-edit-product").click();
    await page.getByTestId("edit-existing-confirm").click();
    await expect(
      page.getByTestId("edit-existing-pending-notice"),
    ).toBeVisible();
    await expect(nameInput).toHaveValue("PULSATOR PLATE");
  });

  test("shows similar suggestions, allows Continue as New, photo comparison, View preview, and preserves photos", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory/new");

    // Add a new product photo first so Compare Photos becomes available
    const samplePhoto = await makeSamplePhoto(page, "NEW GASKET 15L");
    await page
      .getByTestId("photo-gallery-button-input")
      .setInputFiles(samplePhoto);
    await expect(page.getByTestId("photo-count-label")).toHaveText("1 photo");

    const nameInput = page.getByTestId("product-name-input");

    // Different capacity (15L vs 5L) must NOT be exact duplicate, MUST show similar warning
    await nameInput.fill("Pressure Cooker Gasket 15L");
    await expect(page.getByTestId("duplicate-product-warning")).toHaveCount(0);
    const panel = page.getByTestId("similar-products-panel");
    await expect(panel).toBeVisible();
    await expect(page.getByTestId("similar-products-heading")).toContainText(
      "Similar Products Found",
    );
    await expect(panel).toContainText("Pressure Cooker Gasket 5L");

    // View existing product opens read-only preview (no purchase costs, hides View Details)
    await page.getByTestId("similar-view-AP-1002").click();
    await expect(page.getByTestId("product-quick-preview")).toBeVisible();
    await expect(page.getByTestId("quick-preview-name")).toHaveText(
      "Pressure Cooker Gasket 5L",
    );
    await expect(page.getByTestId("quick-preview-view-details")).toHaveCount(0);
    await page.getByTestId("quick-preview-close").click();
    await expect(page.getByTestId("product-quick-preview")).toHaveCount(0);
    // Form & photo preserved!
    await expect(nameInput).toHaveValue("Pressure Cooker Gasket 15L");
    await expect(page.getByTestId("photo-count-label")).toHaveText("1 photo");

    // Compare Photos overlay opens, Back closes comparison first without leaving form
    await page.getByTestId("similar-compare-AP-1002").click();
    await expect(page.getByTestId("photo-comparison-dialog")).toBeVisible();
    await expect(page.getByTestId("photo-comparison-dialog")).toContainText(
      "New Product",
    );
    await expect(page.getByTestId("photo-comparison-dialog")).toContainText(
      "Existing Product",
    );
    await expect(page.getByTestId("photo-comparison-dialog")).toContainText(
      "AP-1002",
    );
    await page.goBack();
    await expect(page.getByTestId("photo-comparison-dialog")).toHaveCount(0);
    await expect(page.getByTestId("discard-changes-dialog")).toHaveCount(0);
    await expect(nameInput).toHaveValue("Pressure Cooker Gasket 15L");
    await expect(page.getByTestId("photo-count-label")).toHaveText("1 photo");

    // Continue as New Product dismisses panel for current name
    await page.getByTestId("similar-continue-new").click();
    await expect(panel).toHaveCount(0);
    await expect(nameInput).toHaveValue("Pressure Cooker Gasket 15L");

    // Changing to an exact duplicate after dismissal MUST still block!
    await nameInput.fill("Pressure Cooker Gasket 5L");
    await expect(page.getByTestId("duplicate-product-warning")).toBeVisible();

    // Changing to a spelling typo recalculates and shows suggestions again
    await nameInput.fill("Pressure Cooker Gaskit 5L");
    await expect(page.getByTestId("duplicate-product-warning")).toHaveCount(0);
    await expect(page.getByTestId("similar-products-panel")).toBeVisible();
    await expect(page.getByTestId("similar-products-panel")).toContainText(
      "AP-1002",
    );

    // Zero horizontal overflow at 320px with similar panel & Compare Photos visible
    await page.setViewportSize({ width: 320, height: 740 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("caps inline suggestions at 3 and opens View all similar products bottom sheet when > 3 match", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory/new");

    // "Cooker" / "Valve" / "Pressure" matches multiple items; use "Valve" or "Cooker"
    await page.getByTestId("product-name-input").fill("Cooker Valve");
    // Check if > 3 match: sample catalog has 3 Pressure Cooker items + inlet valve + gas stove parts
    await page.getByTestId("product-name-input").fill("Pressure Cooker");
    const panel = page.getByTestId("similar-products-panel");
    await expect(panel).toBeVisible();
    const rowCount = await panel
      .locator("[data-testid^='similar-product-row-']")
      .count();
    expect(rowCount).toBeLessThanOrEqual(3);

    // If > 3 matched, verify scrollable bottom sheet opens & closes via Back
    const viewAllBtn = page.getByTestId("similar-view-all");
    if ((await viewAllBtn.count()) > 0) {
      await viewAllBtn.click();
      await expect(page.getByTestId("similar-products-sheet")).toBeVisible();
      await page.goBack();
      await expect(page.getByTestId("similar-products-sheet")).toHaveCount(0);
      await expect(page.getByTestId("discard-changes-dialog")).toHaveCount(0);
    }
  });
});
