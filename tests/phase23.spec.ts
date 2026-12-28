import { test, expect } from "@playwright/test";
test.use({ viewport: { width: 320, height: 740 } });
test("inventory actions preserve draft, open pricing and archive", async ({
  page,
}) => {
  const card = page.getByTestId("product-card-AP-1001");
  const action = async (id: string) => {
    await page.goto("/inventory");
    await card.getByTestId("product-card-actions").click();
    await page.getByTestId("quick-action-" + id).click();
  };
  for (const qty of [1, 2]) {
    await action("add_to_bill");
    await expect(page).toHaveURL(/\/billing$/);
    await page.reload();
    await expect(page.getByTestId("billing-route-page")).toBeVisible();
    expect(
      await page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("aparts.billing.draft.v1")!).items[0]
            .quantity,
      ),
    ).toBe(qty);
  }
  await action("update_price");
  const price = page.getByTestId("edit-retail-price-input");
  await expect(price).toBeInViewport();
  await price.fill("299");
  await page.getByTestId("edit-save-button").click();
  await expect(price).toBeHidden();
  await action("edit_product");
  await expect(price).toHaveValue(/^299(\.00)?$/);
  await action("archive_product");
  await page.getByTestId("archive-dialog-confirm").click();
  await expect(card).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("Archived products")).toBeVisible();
  await expect(card).toHaveCount(0);
});
test("history filters, empty state and reset", async ({ page }) => {
  await page.goto("/transactions");
  await page.getByLabel("Transaction type").selectOption("purchase");
  const rows = page.getByTestId("all-transactions-list").locator("button");
  await expect(rows).toHaveCount(1);
  await page.getByLabel("Search transactions").fill("zzzxx");
  await expect(page.getByText("No matching transactions.")).toBeVisible();
  await page.getByText("Clear filters").click();
  await expect(rows).toHaveCount(6);
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 320);
});
test("local product edit, archive and restore survive reload", async ({
  page,
}) => {
  test.setTimeout(40000);
  await page.goto("/inventory/new");
  const png = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 500;
    return c.toDataURL().split(",")[1];
  });
  await page.getByTestId("photo-gallery-button-input").setInputFiles({
    name: "valve.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  });
  await expect(page.getByTestId("photo-main-meta")).toBeVisible();
  await page.getByTestId("product-name-input").fill("Demo Valve");
  await page.getByTestId("product-form-save").click();
  const sku = (await page.getByTestId("success-product-sku").innerText())
    .replace("SKU:", "")
    .trim();
  await page.getByTestId("success-skip-for-now").click();
  const card = page.getByTestId("product-card-" + sku);
  await card.getByTestId("product-card-actions").click();
  await page.getByTestId("quick-action-edit_product").click();
  await page.getByLabel("Product name").fill("Demo Valve Plus");
  await page.locator('[name="retail"]').fill("251.50");
  await page.getByText("Save Changes").click();
  await expect(page.getByTestId("product-detail-specs")).toBeVisible();
  await page.goto("/inventory");
  await expect(card).toContainText("Demo Valve Plus");
  await card.getByTestId("product-card-actions").click();
  await page.getByTestId("quick-action-archive_product").click();
  await page.getByTestId("archive-dialog-confirm").click();
  await expect(card).toHaveCount(0);
  await page.goto("/inventory/" + sku);
  await page.getByRole("button", { name: "Restore Product" }).click();
  await expect(page.getByTestId("detail-set-opening-stock")).toBeVisible();
  await page.goto("/inventory");
  await expect(card).toBeVisible();
});
test("product details launch the selected purchase and bill", async ({
  page,
}) => {
  await page.goto("/inventory/AP-1001");
  await page.getByTestId("pd-action-new_purchase").click();
  await expect(page.getByText(/Brass Gas Stove Burner/).first()).toBeVisible();
  await page.goto("/inventory/AP-1001");
  await page.getByTestId("pd-action-add_to_bill").click();
  await expect(page.getByTestId("mobile-view-cart-button")).toBeVisible();
});
test("posted browser sales appear in history and can be filtered by IST date", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem(
      "aparts.billing.postingStore.v1",
      JSON.stringify({
        version: 1,
        invoices: [
          {
            id: "demo23",
            priceMode: "retail",
            invoiceNumber: "INV-DEMO-1234",
            customer: { name: "Test buyer" },
            createdAt: "2025-05-01T21:00:00Z",
            grandTotalPaise: 10200,
            payment: { appliedToBillPaise: 10200, method: "cash" },
          },
        ],
      }),
    ),
  );
  await page.goto("/transactions");
  await page.getByLabel("Search transactions").fill("INV-DEMO-1234");
  await page.getByLabel("Transaction date").fill("2025-05-02");
  await page.getByTestId("transaction-row-invoice-demo23").click();
  await expect(page.getByTestId("transaction-details-sheet")).toContainText(
    "INV-DEMO-1234",
  );
});
