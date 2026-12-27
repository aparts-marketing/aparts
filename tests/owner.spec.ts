import { test, expect, type Page } from "@playwright/test";
const click = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).click();
test.beforeEach(async ({ page }) => {
  await page.goto("/prototype.html");
  await expect(page.getByText("AP-1001")).toBeVisible();
});
test("new product, required photo, duplicates, opening stock and reload", async ({
  page: p,
}) => {
  await click(p, "Add product");
  const name = p.getByRole("textbox", { name: "Product name" });
  await name.fill("Brass Burner – Small");
  await expect(p.getByText("Similar products")).toBeVisible();
  await click(p, "Save product");
  await expect(p.getByRole("alert")).toContainText("photo");
  await name.fill("BRASS   burner large");
  await expect(p.getByText(/already exists/)).toBeVisible();
  await expect(p.getByRole("button", { name: "Save product" })).toBeDisabled();
  await name.fill("Brass Burner – Small");
  await click(p, "Use sample");
  await click(p, "Sample 1");
  await click(p, "Save product");
  await click(p, "Set opening stock");
  await p.getByLabel("Current pieces").fill("10");
  await click(p, "Save stock");
  await expect(p.getByText(/Last adjustment/)).toBeVisible();
  await p.reload();
  const row = p.getByRole("button", { name: /Brass Burner – Small/ });
  await expect(row).toContainText("10 pcs");
  await row.click();
  await click(p, "Edit");
  await p.locator("input[type=file]").setInputFiles("public/parts.png");
  await expect(p.locator("dialog img")).toBeVisible();
  await click(p, "Save product");
  await expect(p.locator(".detail img")).toBeVisible();
});
test("draft, below-cost warning and receipt survive reload", async ({
  page: p,
}) => {
  await p.getByText("Cooker Gasket – 5L").click();
  await click(p, "Add to bill");
  await p.getByLabel("Bill discount").fill("30");
  await click(p, "Inventory");
  await p.reload();
  await p.locator("nav button").nth(1).click();
  await expect(p.getByLabel("Bill discount")).toHaveValue("30");
  await click(p, "Save bill");
  await click(p, "Edit Price");
  await p.getByLabel("Price ₹").fill("125");
  await click(p, "Save bill");
  await click(p, "Continue Sale");
  await expect(p.getByText("Below-cost sale confirmed")).toBeVisible();
  await click(p, "Done");
  await p.reload();
  await expect(p.getByRole("button", { name: /Cooker Gasket/ })).toContainText(
    "3 pcs",
  );
  await click(p, "Sales history");
  await expect(p.getByText("₹95")).toBeVisible();
});
test("wholesale credit and manual levels", async ({ page: p }) => {
  await click(p, "Billing");
  await click(p, "Wholesale");
  await click(p, "Add item");
  await p.getByText("Pressure Regulator").click();
  await p.getByLabel("Stock after sale").selectOption("Very Low");
  await p.getByLabel("Amount received").fill("50");
  await click(p, "UPI");
  await click(p, "Save bill");
  await expect(p.getByRole("alert")).toContainText("shop");
  await p.getByLabel("Shop name").fill("Demo Store");
  await p.getByLabel("Phone").fill("0000000000");
  await p.getByLabel("Location").fill("Sample Town");
  await click(p, "Save bill");
  await expect(p.getByText(/Partial · UPI/)).toBeVisible();
  await click(p, "Done");
  await click(p, "Inventory");
  await expect(p.getByText("Very Low")).toBeVisible();
});
test("responsive inventory, filters, pages and grid", async ({ page: p }) => {
  for (const width of [320, 390, 600, 800, 1024, 1280]) {
    await p.setViewportSize({ width, height: 800 });
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
      width,
    );
  }
  await click(p, "Next page");
  await expect(p.getByText("Gas Lighter")).toBeVisible();
  await click(p, "Grid view");
  await click(p, "Filters");
  await p.getByLabel("Tracking").selectOption("Manual");
  await click(p, "Show 4 products");
  await expect(p.locator(".cards .item")).toHaveCount(4);
});
test("manual price, reset confirmation and browser-local data", async ({
  page: p,
}) => {
  await p.getByRole("searchbox").fill("Fridge Bulb");
  await p.getByText("Fridge Bulb – 15W").click();
  await click(p, "Add to bill");
  await click(p, "Save bill");
  await expect(p.getByRole("alert")).toContainText("price");
  await p.getByLabel("Price ₹").fill("50");
  await click(p, "Save bill");
  await click(p, "Done");
  await click(p, "Sample data");
  await click(p, "Reset sample data");
  await click(p, "Confirm reset");
  await click(p, "Sales history");
  await expect(p.getByText("No sales yet")).toBeVisible();
});
