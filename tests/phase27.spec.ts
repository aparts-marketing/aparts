import { test, expect } from "@playwright/test";

test("failed storage preserves the draft and retry produces a printable invoice once", async ({
  page,
}) => {
  test.setTimeout(45000);
  await page.goto("/billing");
  await page.getByTestId("quick-add-AP-1001").click();
  await page.getByTestId("mobile-view-cart-button").click();
  await page.getByRole("dialog").getByTestId("cart-checkout-button").click();
  await page.getByTestId("checkout-exact-cash").click();
  await page.getByTestId("review-bill-button").click();
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "aparts.billing.postingStore.v1") {
        Storage.prototype.setItem = original;
        throw new DOMException("Test storage full", "QuotaExceededError");
      }
      return original.call(this, key, value);
    };
  });
  const confirm = page.getByTestId("confirm-bill-entry-button");
  await confirm.click();
  await expect(
    page.getByText(/Could not save bill to browser storage/),
  ).toBeVisible();
  expect(
    await page.evaluate(() =>
      localStorage.getItem("aparts.billing.postingStore.v1"),
    ),
  ).toBeNull();
  const items = await page.evaluate(
    () => JSON.parse(localStorage.getItem("aparts.billing.draft.v1")!).items,
  );
  expect(items).toHaveLength(1);
  expect(items[0].sku).toBe("AP-1001");
  await confirm.click();
  await page.getByTestId("success-view-invoice").click();
  for (const format of ["a4", "80mm", "58mm"]) {
    await page.getByTestId("invoice-format-" + format).click();
    await page.emulateMedia({ media: "print" });
    const sheet = page.locator(".invoice-sheet-" + format);
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText("INV-DEMO-0001");
    await expect(sheet).toContainText("₹280");
    await expect(page.getByRole("navigation")).toHaveCount(0);
    await expect(page.locator("header:visible")).toHaveCount(1);
    await expect(page.getByTestId("invoice-format-" + format)).toBeHidden();
    const pdf = await page.pdf({
      width: format === "a4" ? "210mm" : format,
      height: "297mm",
      printBackground: true,
    });
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    await page.emulateMedia({ media: "screen" });
  }
  await page.goto("/inventory");
  await expect(page.getByTestId("product-card-AP-1001")).toContainText(
    "23 pcs",
  );
});

test("a corrupt backup cannot proceed and the user can select another file", async ({
  page,
}) => {
  await page.goto("/backup");
  await page.getByTestId("restore-backup-button").click();
  const picker = page.getByTestId("restore-file-input");
  await picker.setInputFiles({
    name: "demo-corrupt.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"version":'),
  });
  await expect(
    page.getByText(/not valid JSON or appears corrupted/i),
  ).toBeVisible();
  await expect(page.getByText("Continue to Preview")).toHaveCount(0);
  await expect(page.getByTestId("confirm-restore-button")).toHaveCount(0);
  await page.getByLabel("Remove selected file").click();
  await expect(picker).toBeAttached();
});
