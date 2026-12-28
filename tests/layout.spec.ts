import { test, expect } from "@playwright/test";

const navLabels = ["Home", "Inventory", "Billing", "Sales", "More"] as const;

test("header actions, overlays, logo tap, and bottom navigation work cleanly across viewports", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto("/layout.html");

  const bottomNav = page.locator('[data-slot="bottom-navigation"]');
  const nav = page.getByRole("navigation", { name: "Primary navigation" });
  const sidebar = page.locator('aside[aria-label="Sidebar"]');
  const heading = page.getByTestId("active-page-heading");

  // Responsive checks across all required viewports
  for (const width of [320, 360, 390, 430, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const scrollWidth = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(scrollWidth, `overflow at ${width}px`).toBeLessThanOrEqual(width);

    // Header actions on one row, >= 44px touch targets, no overlap with logo
    const headerAudit = await page.evaluate(() => {
      const header = document.querySelector("header")!;
      const buttons = [...header.querySelectorAll("button")].filter(
        (b) => b.getBoundingClientRect().width > 0,
      );
      const metrics = buttons.map((b) => {
        const r = b.getBoundingClientRect();
        return {
          label: b.getAttribute("aria-label") || "",
          left: Math.round(r.left),
          right: Math.round(r.right),
          top: Math.round(r.top),
          w: Math.round(r.width),
          h: Math.round(r.height),
        };
      });
      const overlaps = [];
      for (let i = 0; i < metrics.length - 1; i++) {
        if (metrics[i].right > metrics[i + 1].left) {
          overlaps.push([metrics[i].label, metrics[i + 1].label]);
        }
      }
      const headerLogoVisible = [
        ...header.querySelectorAll('svg[aria-label="APARTS Marketing"]'),
      ].some((s) => s.getBoundingClientRect().width > 0);
      return { metrics, overlaps, headerLogoVisible };
    });

    for (const m of headerAudit.metrics) {
      expect(m.w, `width ${m.label} at ${width}px`).toBeGreaterThanOrEqual(44);
      expect(m.h, `height ${m.label} at ${width}px`).toBeGreaterThanOrEqual(44);
    }
    expect(headerAudit.overlaps, `overlap at ${width}px`).toEqual([]);

    if (width < 1024) {
      await expect(bottomNav).toBeVisible();
      await expect(sidebar).toBeHidden();
      expect(headerAudit.headerLogoVisible).toBe(true);
    } else {
      await expect(bottomNav).toBeHidden();
      await expect(sidebar).toBeVisible();
      expect(headerAudit.headerLogoVisible).toBe(false);
    }
  }

  // Mobile interaction tests at 390px
  await page.setViewportSize({ width: 390, height: 740 });
  await expect(heading).toHaveText("Home");

  // Switch to Inventory, then tap logo to return Home
  await nav.getByRole("button", { name: "Inventory" }).click();
  await expect(heading).toHaveText("Inventory");
  await page
    .locator("header")
    .getByRole("button", { name: "APARTS Marketing — Go to Home" })
    .click();
  await expect(heading).toHaveText("Home");

  // Switch to Sales, verify opening/closing all overlays preserves Sales tab
  await nav.getByRole("button", { name: "Sales" }).click();
  await expect(heading).toHaveText("Sales");

  // Search overlay: open & close with Escape
  await page.getByRole("button", { name: "Search products or SKU" }).click();
  await expect(
    page.getByRole("dialog", { name: "Global product search" }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  expect(await page.evaluate(() => document.body.style.overflow)).toBe(
    "hidden",
  );
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(heading).toHaveText("Sales");

  // Sync sheet: open, verify fields, close with backdrop/close button
  await page.getByRole("button", { name: /^Sync status:/ }).click();
  const syncDialog = page.getByRole("dialog", { name: "Sync status" });
  await expect(syncDialog).toBeVisible();
  await expect(syncDialog).toContainText("Last synced");
  await expect(syncDialog).toContainText("Pending changes");
  await expect(
    syncDialog.getByRole("button", { name: "Sync now" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close Sync status" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(heading).toHaveText("Sales");

  // Profile sheet: open, verify owner info, close with Escape
  await page.getByRole("button", { name: "Open owner profile" }).click();
  const profileDialog = page.getByRole("dialog", { name: "Profile" });
  await expect(profileDialog).toBeVisible();
  await expect(profileDialog).toContainText("Shop Owner");
  await expect(profileDialog).toContainText("APARTS Marketing");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(heading).toHaveText("Sales");

  // Bottom nav switching & bottom scroll clearance
  for (const label of navLabels) {
    await nav.getByRole("button", { name: label }).click();
    await expect(nav.getByRole("button", { name: label })).toHaveAttribute(
      "aria-current",
      "page",
    );
  }
  // More has its own menu instead of the ten layout preview sections.
  await nav.getByRole("button", { name: "Home" }).click();
  await expect(page.getByTestId("section-10")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const clearance = await page.evaluate(() => {
    const last = document.querySelector('[data-testid="section-10"]')!;
    const bar = document.querySelector('[data-slot="bottom-navigation"]')!;
    return {
      sectionBottom: Math.round(last.getBoundingClientRect().bottom),
      navTop: Math.round(bar.getBoundingClientRect().top),
    };
  });
  expect(clearance.sectionBottom).toBeLessThan(clearance.navTop);

  expect(errors).toEqual([]);
});
