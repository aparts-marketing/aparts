import { expect, test } from "@playwright/test";

test("More opens Customers and preserves directory state through account history and section links", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/more");
  await page
    .locator("#main-content")
    .getByRole("button", { name: "Customers", exact: true })
    .click();
  await expect(page).toHaveURL("/customers");
  await expect(page.getByTestId("customers-page")).toBeVisible();
  await expect(page.getByTestId("preview-role-admin")).toHaveCount(0);
  const search = page.getByTestId("customer-search-input");
  await search.fill("Malabar Manjeri");
  await page.getByTestId("customer-card-open-CUS-0001").click();
  await expect(page.getByTestId("customer-details-page")).toBeVisible();
  await page.goBack();
  await expect(search).toHaveValue("Malabar Manjeri");
  await page.getByTestId("module-nav-outstanding").click();
  await expect(page).toHaveURL("/customers/outstanding");
  await expect(page.getByTestId("outstanding-page")).toBeVisible();
  await page.getByTestId("module-nav-collections").click();
  await expect(page).toHaveURL("/customers/collections");
  await expect(page.getByTestId("collections-page")).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId("outstanding-page")).toBeVisible();
  await page.goBack();
  await expect(search).toHaveValue("Malabar Manjeri");
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL("/more");
});

test("Home Payment opens Collections with shared privacy and no payment disclosure while masked", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem("aparts-hide-sales-amounts", "true"),
  );
  await page.getByTestId("quick-action-payment").click();
  await expect(page).toHaveURL("/payments");
  await expect(page.getByTestId("collections-today-total")).toContainText(
    "••••",
  );
  await page.getByTestId("collections-receive-payment").click();
  await expect(page.getByTestId("customers-toast")).toContainText(
    "Show amounts",
  );
  await expect(page.getByTestId("receive-payment-sheet")).toHaveCount(0);
  await page.getByRole("button", { name: "Show amounts", exact: true }).click();
  await page.reload();
  await expect(page.getByTestId("collections-page")).toBeVisible();
  await expect(page.getByTestId("collections-today-total")).not.toContainText(
    "••••",
  );
  await page.getByTestId("collections-receive-payment").click();
  await expect(page.getByTestId("receive-payment-sheet")).toBeVisible();
});

test("customer sections survive refresh without horizontal overflow inside the app shell", async ({
  page,
}) => {
  for (const section of ["customers", "outstanding", "collections"]) {
    const path =
      section === "customers" ? "/customers" : "/customers/" + section;
    await page.goto(path);
    await page.reload();
    await expect(page.getByTestId(section + "-page")).toBeVisible();
    await expect(page.getByTestId("module-nav-" + section)).toHaveAttribute(
      "aria-current",
      "page",
    );
    for (const width of [320, 360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      if (section === "customers") {
        for (const id of [
          "add-customer-button",
          "directory-receive-payment",
          "module-nav-collections",
        ]) {
          const box = await page.getByTestId(id).boundingBox();
          expect(box).not.toBeNull();
          expect(box!.x + box!.width).toBeLessThanOrEqual(width - 16);
        }
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
  }
});

test("recording a sample receipt updates both the ledger and the Payments shortcut", async ({
  page,
}) => {
  await page.goto("/payments");
  const dailyTotal = page.getByTestId("collections-today-total");
  const before = Number((await dailyTotal.innerText()).replace(/[₹,]/g, ""));
  await page.goto("/customers");
  await page.getByTestId("customer-card-open-CUS-0001").click();
  await page.getByTestId("details-receive-payment").click();
  await page.getByTestId("payment-amount-input").fill("4000");
  await page.getByTestId("review-payment-button").click();
  await page.getByTestId("confirm-payment-button").click();
  await expect(page.getByTestId("payment-success-remaining")).toHaveText(
    "₹8,500",
  );
  await page.goto("/payments");
  expect(Number((await dailyTotal.innerText()).replace(/[₹,]/g, ""))).toBe(
    before + 4000,
  );
  await page.goto("/customers");
  await page.getByTestId("customer-card-open-CUS-0001").click();
  await expect(page.getByTestId("summary-outstanding-amount")).toHaveText(
    "₹8,500",
  );
});
