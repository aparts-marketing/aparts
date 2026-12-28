import { test, expect } from "@playwright/test";
for (const width of [320, 360, 390, 430]) {
  test("Stock controls at " + width + "px", async ({ page }) => {
    test.setTimeout(40000);
    await page.setViewportSize({ width, height: 710 });
    await page.goto("/stock-adjustments");
    const tabs = page.getByRole("tab");
    await expect(tabs).toHaveCount(4);
    for (const name of ["Adjust", "Damaged", "History", "Verify"]) {
      const tab = page.getByRole("tab", { name, exact: true });
      await expect(tab).toBeInViewport({ ratio: 1 });
      await tab.click();
      await expect(tab).toHaveAttribute("aria-selected", "true");
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      if (name === "Adjust" || name === "Damaged") {
        const action = page.getByRole("button", {
          name: name === "Adjust" ? "New Adjustment" : "Record Damage",
        });
        const nav = page.getByRole("navigation", {
          name: "Primary navigation",
        });
        const box = (await action.boundingBox())!;
        expect(box.y + box.height).toBeLessThanOrEqual(
          (await nav.boundingBox())!.y + 1,
        );
        await action.click();
        const dialog = page.getByRole("dialog");
        const search = dialog.getByPlaceholder("Search by product name or SKU");
        await search.focus();
        await page.setViewportSize({ width, height: 355 });
        await search.fill("AP-1001");
        await expect(search).toBeInViewport({ ratio: 1 });
        const cancel = dialog.getByRole("button", { name: "Cancel" });
        await expect(cancel).toBeInViewport({ ratio: 1 });
        await cancel.click();
        await page.setViewportSize({ width, height: 710 });
      }
      if (name === "Adjust" || name === "History") {
        await page.getByRole("button", { name: "Filters" }).click();
        const dialog = page.getByRole("dialog");
        const start = dialog.getByLabel("Start Date"),
          end = dialog.getByLabel("End Date");
        await start.fill("2026-12-15");
        await end.fill("2026-12-01");
        const apply = dialog.getByRole("button", { name: "Apply Filters" });
        await expect(apply).toBeDisabled();
        expect(
          await dialog.evaluate((el) =>
            [el, ...el.querySelectorAll("div,input")]
              .filter((e) => e.scrollWidth > e.clientWidth + 1)
              .map((e) => e.tagName),
          ),
        ).toEqual([]);
        await end.fill("2026-12-31");
        await apply.click();
        await expect(dialog).toHaveCount(0);
      }
    }
  });
}
test("Stock tables fit desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const path of [
    "/stock-adjustments",
    "/damaged-stock",
    "/stock-movements",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("table")).toBeVisible();
    expect(
      await page
        .getByRole("table")
        .evaluate((el) => el.getBoundingClientRect().right <= innerWidth),
    ).toBe(true);
  }
});
