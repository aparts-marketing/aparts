import { expect, test } from "@playwright/test";

const EXPECTED_SECTIONS = [
  "Quick Actions",
  "Today's Summary",
  "Low Stock Alerts",
  "Recent Transactions",
];

const VIEWPORTS = [
  { width: 320, height: 740 },
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];

test.describe("Phase 04.1 Home screen layout", () => {
  test("renders greeting, date, and four placeholder sections without duplicate Home heading", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(err.message));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    await expect(page).toHaveTitle("Home | APARTS Marketing");

    const greeting = page.getByTestId("home-greeting");
    await expect(greeting).toHaveText(
      /^Good (Morning|Afternoon|Evening), Owner$/,
    );

    const date = page.getByTestId("home-date");
    await expect(date).toHaveText(/^[A-Z][a-z]+, \d{1,2} [A-Z][a-z]+ \d{4}$/);

    const main = page.locator("#main-content");
    await expect(
      main.getByRole("heading", { name: "Home", exact: true }),
    ).toHaveCount(0);

    const headings = await main.locator("section h2").allTextContents();
    expect(headings).toEqual(EXPECTED_SECTIONS);

    expect(errors).toEqual([]);
  });

  test("stays overflow-free across all required viewports with nav clearance", async ({
    page,
  }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.goto("/");
      await expect(page.getByTestId("home-greeting")).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(
        overflow,
        `horizontal overflow at ${vp.width}px`,
      ).toBeLessThanOrEqual(0);

      if (vp.width < 1024) {
        const navClear = await page.evaluate(() => {
          const nav = document.querySelector(
            "nav[aria-label='Primary navigation']",
          );
          const sections = Array.from(
            document.querySelectorAll("#main-content section"),
          );
          const last = sections[sections.length - 1];
          if (!nav || !last)
            return { ok: false, reason: "missing nav or section" };
          const navRect = nav.getBoundingClientRect();
          const lastBottom = last.getBoundingClientRect().bottom;
          // Either fits above nav already, or clears nav when scrolled to bottom.
          window.scrollTo(0, document.documentElement.scrollHeight);
          const scrolledLastBottom = last.getBoundingClientRect().bottom;
          return {
            ok: scrolledLastBottom <= navRect.top + 1,
            lastBottom,
            scrolledLastBottom,
            navTop: navRect.top,
          };
        });
        expect(
          navClear.ok,
          `nav clearance at ${vp.width}px: ${JSON.stringify(navClear)}`,
        ).toBe(true);
      }
    }
  });
});
