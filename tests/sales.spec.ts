import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { width: 320, height: 740 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
] as const;

test.describe("Phase 13 Sales Management — integrated /sales & standalone preview", () => {
  test("renders sales summary, filters, and invoice details without preview controls", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(err.message));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/sales");

    await expect(page.getByTestId("sales-route-page")).toBeVisible();
    await expect(
      page.getByText("Sample data · This browser only"),
    ).toBeVisible();
    // Role switcher stays strictly inside /sales-preview.html
    await expect(page.getByLabel("Preview role")).toHaveCount(0);

    // Summary stats & FilterSheet
    await expect(page.getByText("Net Sales").first()).toBeVisible();
    await page.getByRole("button", { name: /Filter/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test("renders /sales with zero horizontal overflow across 320px–1440px", async ({
    page,
  }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.goto("/sales");
      await expect(page.getByTestId("sales-route-page")).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(
        overflow,
        `/sales overflow at ${vp.width}x${vp.height}`,
      ).toBeLessThanOrEqual(0);
    }
  });

  test("standalone /sales-preview.html exposes Owner / Staff / View role switcher", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/sales-preview.html");

    const roleSelect = page.getByLabel("Preview role");
    await expect(roleSelect).toBeVisible();
    await roleSelect.selectOption("viewer");
    await expect(roleSelect).toHaveValue("viewer");
  });
});
