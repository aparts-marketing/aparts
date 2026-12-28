import { test, expect } from "@playwright/test";
test("sample edit, archive and restore through the main inventory", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/inventory/AP-1001");
  await page.getByTestId("pd-edit-header-button").click();
  await page.getByTestId("edit-name-input").fill("Sample Brass Burner");
  await page.getByTestId("edit-save-button").click();
  await expect(page.getByTestId("pd-product-name")).toHaveText(
    "Sample Brass Burner",
  );
  await page.reload();
  await expect(page.getByTestId("pd-product-name")).toHaveText(
    "Sample Brass Burner",
  );
  await page.getByTestId("pd-action-archive_restore").click();
  await page.getByTestId("pd-archive-confirm-btn").click();
  await expect(page.getByTestId("pd-product-status")).toContainText("Archived");
  await page.goto("/inventory");
  await page.getByText("Archived products", { exact: true }).click();
  await page.getByRole("button", { name: /Sample Brass Burner/ }).click();
  await page.getByTestId("pd-action-archive_restore").click();
  await page.getByTestId("pd-archive-confirm-btn").click();
  await expect(page.getByTestId("pd-product-status")).toContainText("Active");
});
