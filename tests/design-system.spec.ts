import { test, expect } from "@playwright/test";

test("design system renders cleanly across viewports with 44px touch targets", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto("/design-system.html");
  await expect(
    page.getByRole("heading", { name: "APARTS Marketing" }),
  ).toBeVisible();

  // Check zero horizontal overflow across mobile, tablet and desktop widths.
  for (const width of [320, 360, 390, 430, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const scrollWidth = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(scrollWidth, `overflow at ${width}px`).toBeLessThanOrEqual(width);
  }

  // Verify every interactive control meets the 44px minimum touch target height.
  await page.setViewportSize({ width: 390, height: 844 });
  const undersized = await page.evaluate(() => {
    const els = Array.from(
      document.querySelectorAll("button, input, select"),
    ) as HTMLElement[];
    return els
      .map((el) => {
        const rect = el.getBoundingClientRect();
        return {
          tag: el.tagName,
          label:
            el.getAttribute("aria-label") ||
            el.textContent?.trim() ||
            el.getAttribute("placeholder") ||
            "",
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        };
      })
      .filter((r) => r.height < 44);
  });
  expect(undersized).toEqual([]);

  // Verify SearchInput clear button works.
  const search = page.getByRole("searchbox", { name: "Search input" });
  await expect(search).toHaveValue("Brass Burner");
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(search).toHaveValue("");
  await search.fill("Gasket");
  await expect(search).toHaveValue("Gasket");

  // Verify Dropdown interaction.
  const select = page.getByLabel("Appliance category");
  await select.selectOption("pressure-cooker");
  await expect(select).toHaveValue("pressure-cooker");

  expect(errors).toEqual([]);
});
