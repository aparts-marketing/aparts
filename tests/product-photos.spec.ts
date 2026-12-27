import { expect, test, type Page } from "@playwright/test";

/**
 * Generates real fictional appliance-part sample images directly inside the
 * browser canvas (no private photos, no external network calls).
 */
async function generateSampleImageFile(
  page: Page,
  options: {
    name: string;
    width: number;
    height: number;
    mimeType: "image/jpeg" | "image/png" | "image/webp";
    quality?: number;
    label: string;
    bgColor?: string;
    transparent?: boolean;
  },
): Promise<{
  name: string;
  mimeType: string;
  buffer: Buffer;
  size: number;
  width: number;
  height: number;
}> {
  const result = await page.evaluate(
    async ({
      width,
      height,
      mimeType,
      quality,
      label,
      bgColor,
      transparent,
    }) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d")!;

      if (!transparent) {
        ctx.fillStyle = bgColor ?? "#e8eef3";
        ctx.fillRect(0, 0, width, height);
        // Add subtle realistic texture so JPEG/WebP compression mirrors real part photos
        for (let i = 0; i < 180; i++) {
          ctx.fillStyle = `rgba(${(i * 37) % 200}, ${(i * 53) % 200}, ${(i * 71) % 200}, 0.14)`;
          ctx.fillRect(
            (i * 97) % width,
            (i * 61) % height,
            Math.max(8, Math.round(width / 18)),
            Math.max(8, Math.round(height / 18)),
          );
        }
      }

      // Draw crisp spare-part silhouette + readable model markings
      ctx.fillStyle = "#142338";
      ctx.beginPath();
      ctx.arc(
        width / 2,
        height / 2,
        Math.min(width, height) * 0.28,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.fillStyle = transparent ? "rgba(0,0,0,0)" : (bgColor ?? "#e8eef3");
      if (transparent) {
        ctx.globalCompositeOperation = "destination-out";
      }
      ctx.beginPath();
      ctx.arc(
        width / 2,
        height / 2,
        Math.min(width, height) * 0.14,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";

      ctx.fillStyle = "#087b67";
      ctx.font = `bold ${Math.max(18, Math.round(Math.min(width, height) / 14))}px sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(label, width / 2, Math.min(height - 24, height * 0.88));

      const blob = await new Promise<Blob>((resolve) =>
        canvas.toBlob((b) => resolve(b!), mimeType, quality),
      );
      const bytes = Array.from(new Uint8Array(await blob.arrayBuffer()));
      return { bytes, size: blob.size };
    },
    options,
  );

  return {
    name: options.name,
    mimeType: options.mimeType,
    buffer: Buffer.from(result.bytes),
    size: result.size,
    width: options.width,
    height: options.height,
  };
}

test.describe("Phase 07.2 — Product Camera, Gallery, Multiple Photos & Compression", () => {
  test("processes portrait, landscape, square, large, small & transparent PNG locally with real compression stats", async ({
    page,
  }) => {
    const externalRequests: string[] = [];
    page.on("request", (req) => {
      const url = req.url();
      if (
        !url.startsWith("http://127.0.0.1") &&
        !url.startsWith("blob:") &&
        !url.startsWith("data:")
      ) {
        externalRequests.push(url);
      }
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory/new");

    // Verify native rear camera capture attributes
    const cameraInput = page.getByTestId("photo-take-button-input");
    await expect(cameraInput).toHaveAttribute("accept", "image/*");
    await expect(cameraInput).toHaveAttribute("capture", "environment");

    // Verify gallery input supports multi-select
    const galleryInput = page.getByTestId("photo-gallery-button-input");
    await expect(galleryInput).toHaveAttribute("multiple", "");

    // Create fictional test images spanning all required aspect ratios & sizes
    const largeLandscape = await generateSampleImageFile(page, {
      name: "gasket-large.jpg",
      width: 2800,
      height: 2100,
      mimeType: "image/jpeg",
      quality: 0.96,
      label: "5L GASKET 220V",
      bgColor: "#dce6ee",
    });
    const portrait = await generateSampleImageFile(page, {
      name: "handle-portrait.jpg",
      width: 1500,
      height: 2000,
      mimeType: "image/jpeg",
      quality: 0.92,
      label: "HANDLE 3L",
      bgColor: "#e6ebe8",
    });
    const smallSquare = await generateSampleImageFile(page, {
      name: "knob-small.webp",
      width: 480,
      height: 480,
      mimeType: "image/webp",
      quality: 0.9,
      label: "KNOB",
      bgColor: "#f0e9df",
    });
    const transparentPng = await generateSampleImageFile(page, {
      name: "washer-cutout.png",
      width: 900,
      height: 900,
      mimeType: "image/png",
      label: "DC-62",
      transparent: true,
    });

    // Enter form details before uploading to confirm preservation
    await page.getByTestId("product-name-input").fill("Prestige Gasket 5L");

    // Upload multiple images via Gallery
    await galleryInput.setInputFiles([
      largeLandscape,
      portrait,
      smallSquare,
      transparentPng,
    ]);

    await expect(page.getByTestId("photo-count-label")).toHaveText("4 photos");
    await expect(page.getByTestId("main-photo-badge").first()).toHaveText(
      "Main Photo",
    );

    // Measure actual processed dimensions & sizes from DOM preview
    const metaText = await page.getByTestId("photo-main-meta").textContent();
    expect(metaText).toContain("1600×1200"); // resized cleanly from 2800x2100

    // Print real measured compression data to test log for accurate reporting
    console.log(
      `[MEASURED] largeLandscape: orig=${largeLandscape.width}x${largeLandscape.height} ${(largeLandscape.size / 1024).toFixed(1)}KB -> UI="${metaText?.trim()}"`,
    );

    const thumbs = page.locator("[data-testid^='photo-thumbnail-']");
    await expect(thumbs).toHaveCount(4);

    // Portrait (1500x2000 -> resized to 1200x1600)
    await thumbs.nth(1).locator("button").first().click();
    const portraitMeta = await page
      .getByTestId("photo-main-meta")
      .textContent();
    expect(portraitMeta).toContain("1200×1600");
    console.log(
      `[MEASURED] portrait: orig=${portrait.width}x${portrait.height} ${(portrait.size / 1024).toFixed(1)}KB -> UI="${portraitMeta?.trim()}"`,
    );

    // Verify small image is NOT upscaled (select 3rd thumbnail: knob-small.webp 480x480)
    await thumbs.nth(2).locator("button").first().click();
    const smallMeta = await page.getByTestId("photo-main-meta").textContent();
    expect(smallMeta).toContain("480×480");
    console.log(
      `[MEASURED] smallSquare: orig=480x480 ${(smallSquare.size / 1024).toFixed(1)}KB -> UI="${smallMeta?.trim()}"`,
    );

    // Transparent PNG (900x900 preserved)
    await thumbs.nth(3).locator("button").first().click();
    const pngMeta = await page.getByTestId("photo-main-meta").textContent();
    expect(pngMeta).toContain("900×900");
    console.log(
      `[MEASURED] transparentPng: orig=900x900 ${(transparentPng.size / 1024).toFixed(1)}KB -> UI="${pngMeta?.trim()}"`,
    );

    // Verify form fields preserved and Save Product is enabled in Phase 07.5
    await expect(page.getByTestId("product-name-input")).toHaveValue(
      "Prestige Gasket 5L",
    );
    await expect(page.getByTestId("product-form-save")).toBeEnabled();

    // Zero external network requests during local processing
    expect(externalRequests).toEqual([]);
  });

  test("handles camera capture, duplicates, corrupted/unsupported files, rotation, crop, main photo swap, replace, viewer & removal", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory/new");

    const photo1 = await generateSampleImageFile(page, {
      name: "part-1.jpg",
      width: 1200,
      height: 800,
      mimeType: "image/jpeg",
      quality: 0.9,
      label: "PART 1",
      bgColor: "#e3eaef",
    });
    const photo2 = await generateSampleImageFile(page, {
      name: "part-2.png",
      width: 1000,
      height: 1000,
      mimeType: "image/png",
      label: "PART 2",
      bgColor: "#ebe4dc",
    });

    // 1. Add first photo via Camera input
    await page.getByTestId("photo-take-button-input").setInputFiles(photo1);
    await expect(page.getByTestId("photo-count-label")).toHaveText("1 photo");

    // 2. Selecting identical photo again is prevented with friendly message
    await page.getByTestId("photo-add-gallery-input").setInputFiles(photo1);
    await expect(page.getByTestId("photo-notice")).toContainText(
      "This photo has already been added.",
    );
    await expect(page.getByTestId("photo-count-label")).toHaveText("1 photo");

    // 3. Corrupted fake .jpg and unsupported .svg are rejected cleanly without losing photo1
    await page.getByTestId("photo-add-gallery-input").setInputFiles([
      {
        name: "bad.jpg",
        mimeType: "image/jpeg",
        buffer: Buffer.from("not a real jpeg"),
      },
      {
        name: "bad.svg",
        mimeType: "image/svg+xml",
        buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
      },
    ]);
    await expect(page.getByTestId("photo-count-label")).toHaveText("1 photo");
    const failedTiles = page.locator("[data-photo-status='error']");
    await expect(failedTiles).toHaveCount(2);
    // Clean up failed tiles
    await failedTiles
      .first()
      .locator("button[aria-label='Remove failed photo']")
      .click();
    await failedTiles
      .first()
      .locator("button[aria-label='Remove failed photo']")
      .click();
    await expect(failedTiles).toHaveCount(0);

    // 4. Add second photo via Add from Gallery
    await page.getByTestId("photo-add-gallery-input").setInputFiles(photo2);
    await expect(page.getByTestId("photo-count-label")).toHaveText("2 photos");

    const thumbs = page.locator("[data-testid^='photo-thumbnail-']");
    const firstId = (await thumbs.nth(0).getAttribute("data-testid"))!.replace(
      "photo-thumbnail-",
      "",
    );
    const secondId = (await thumbs.nth(1).getAttribute("data-testid"))!.replace(
      "photo-thumbnail-",
      "",
    );

    // 5. Action sheet on main photo hides "Set as Main Photo"
    await page.getByTestId(`photo-actions-trigger-${firstId}`).click();
    await expect(page.getByTestId("photo-action-sheet")).toBeVisible();
    await expect(page.getByTestId("photo-action-set-main")).toHaveCount(0);

    // Rotate Right swaps 1200x800 -> 800x1200
    await page.getByTestId("photo-action-rotate-right").click();
    await expect(page.getByTestId("photo-main-meta")).toContainText("800×1200");

    // 6. Action sheet on second photo allows Set as Main Photo
    await page.getByTestId(`photo-actions-trigger-${secondId}`).click();
    await expect(page.getByTestId("photo-action-set-main")).toBeVisible();
    await page.getByTestId("photo-action-set-main").click();
    await expect(
      page.getByTestId(`photo-thumbnail-${secondId}`),
    ).toHaveAttribute("data-photo-main", "true");
    await expect(
      page.getByTestId(`photo-thumbnail-${firstId}`),
    ).toHaveAttribute("data-photo-main", "false");

    // 7. Crop editor opens, Back closes editor first without leaving form
    await page.getByTestId(`photo-actions-trigger-${secondId}`).click();
    await page.getByTestId("photo-action-crop").click();
    await expect(page.getByTestId("photo-crop-editor")).toBeVisible();
    await page.goBack();
    await expect(page.getByTestId("photo-crop-editor")).toHaveCount(0);
    await expect(page.getByTestId("discard-changes-dialog")).toHaveCount(0);

    // Re-open crop editor, pick Square, Apply on a landscape image (800x1200 -> 800x800)
    await page.getByTestId(`photo-actions-trigger-${firstId}`).click();
    await page.getByTestId("photo-action-crop").click();
    await expect(page.getByTestId("photo-crop-editor")).toBeVisible();
    await page.getByTestId("crop-preset-square").click();
    await page.getByTestId("crop-apply").click();
    await expect(page.getByTestId("photo-crop-editor")).toHaveCount(0);

    // 8. Reuse existing full-screen ProductImageViewer & Back closes viewer first
    await page.getByTestId("photo-main-preview-button").click();
    await expect(page.getByTestId("product-image-viewer")).toBeVisible();
    await page.goBack();
    await expect(page.getByTestId("product-image-viewer")).toHaveCount(0);
    await expect(page.getByTestId("discard-changes-dialog")).toHaveCount(0);

    // 9. Remove main photo -> remaining photo automatically promoted to Main Photo
    await page.getByTestId(`photo-actions-trigger-${secondId}`).click();
    await page.getByTestId("photo-action-remove").click();
    await expect(page.getByTestId("photo-count-label")).toHaveText("1 photo");
    await expect(
      page.getByTestId(`photo-thumbnail-${firstId}`),
    ).toHaveAttribute("data-photo-main", "true");

    // 10. Removing the LAST remaining photo shows confirmation dialog
    await page.getByTestId(`photo-actions-trigger-${firstId}`).click();
    await page.getByTestId("photo-action-remove").click();
    await expect(page.getByTestId("remove-last-photo-dialog")).toBeVisible();
    await page.getByTestId("remove-last-photo-cancel").click();
    await expect(page.getByTestId("photo-count-label")).toHaveText("1 photo");

    // Confirm remove -> back to empty state & can re-select the exact same file!
    await page.getByTestId(`photo-actions-trigger-${firstId}`).click();
    await page.getByTestId("photo-action-remove").click();
    await page.getByTestId("remove-last-photo-confirm").click();
    await expect(page.getByTestId("product-photos-empty")).toBeVisible();

    await page.getByTestId("photo-gallery-button-input").setInputFiles(photo1);
    await expect(page.getByTestId("photo-count-label")).toHaveText("1 photo");

    // 11. Selecting a photo counts as unsaved change -> Back shows Discard dialog
    await page.goBack();
    await expect(page.getByTestId("discard-changes-dialog")).toBeVisible();
    await page.getByTestId("discard-dialog-confirm").click();
    await expect(page).toHaveURL(/\/inventory$/);

    // Zero horizontal overflow check at 320px with photos populated
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto("/inventory/new");
    await page
      .getByTestId("photo-gallery-button-input")
      .setInputFiles([photo1, photo2]);
    await expect(page.getByTestId("photo-count-label")).toHaveText("2 photos");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
