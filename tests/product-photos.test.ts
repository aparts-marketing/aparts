import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clampCropRect,
  classifyImageFormat,
  classifyPhotoError,
  computeCompressionPercent,
  computeFitDimensions,
  createDefaultCropRect,
  detectMagicByteFormat,
  formatFileSize,
  getPhotoProcessingLabel,
  hasValidReadyPhoto,
  isDuplicateFingerprint,
  isPhotoProcessingActive,
  isWithinSafeDimensions,
  MAX_MAIN_LONG_EDGE,
  MAX_THUMBNAIL_LONG_EDGE,
  nextRotationDegrees,
  PHOTO_ERROR_MESSAGES,
  reconcileMainPhoto,
  rotateDimensions,
} from "../src/products/photoLogic.ts";

describe("Phase 07.2 — Image format & magic-byte validation", () => {
  it("accepts JPEG/PNG/WebP, distinguishes HEIC, and rejects SVG/GIF/PDF/unsupported files", () => {
    assert.equal(
      classifyImageFormat({ type: "image/jpeg", name: "a.jpg" }),
      "supported",
    );
    assert.equal(
      classifyImageFormat({ type: "image/png", name: "a.png" }),
      "supported",
    );
    assert.equal(
      classifyImageFormat({ type: "image/webp", name: "a.webp" }),
      "supported",
    );
    assert.equal(
      classifyImageFormat({ type: "", name: "part.JPEG" }),
      "supported",
    );
    assert.equal(
      classifyImageFormat({ type: "image/heic", name: "IMG_01.HEIC" }),
      "heic",
    );
    assert.equal(classifyImageFormat({ type: "", name: "photo.heif" }), "heic");
    assert.equal(
      classifyImageFormat({ type: "image/svg+xml", name: "icon.svg" }),
      "unsupported",
    );
    assert.equal(
      classifyImageFormat({ type: "application/pdf", name: "bill.pdf" }),
      "unsupported",
    );
    assert.equal(
      classifyImageFormat({ type: "image/gif", name: "anim.gif" }),
      "unsupported",
    );
  });

  it("verifies binary magic bytes to catch spoofed file extensions", () => {
    assert.equal(
      detectMagicByteFormat(
        new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]),
      ),
      "jpeg",
    );
    assert.equal(
      detectMagicByteFormat(
        new Uint8Array([
          0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
        ]),
      ),
      "png",
    );
    assert.equal(
      detectMagicByteFormat(
        new Uint8Array([
          0x52, 0x49, 0x46, 0x46, 0x12, 0x34, 0x56, 0x78, 0x57, 0x45, 0x42,
          0x50,
        ]),
      ),
      "webp",
    );
    assert.equal(
      detectMagicByteFormat(
        new Uint8Array([
          0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63,
        ]),
      ),
      "heic",
    );
    // Plain text renamed to .jpg -> unknown!
    assert.equal(
      detectMagicByteFormat(new TextEncoder().encode("not an image file")),
      "unknown",
    );
  });
});

describe("Phase 07.2 — Resize, rotation, crop geometry, and memory guards", () => {
  it("preserves aspect ratio and never upscales small images", () => {
    assert.deepEqual(computeFitDimensions(4000, 3000, MAX_MAIN_LONG_EDGE), {
      width: 1600,
      height: 1200,
    });
    assert.deepEqual(computeFitDimensions(2400, 3200, MAX_MAIN_LONG_EDGE), {
      width: 1200,
      height: 1600,
    });
    assert.deepEqual(
      computeFitDimensions(1600, 1600, MAX_THUMBNAIL_LONG_EDGE),
      {
        width: 320,
        height: 320,
      },
    );
    // Small photo never upscaled
    assert.deepEqual(computeFitDimensions(640, 480, MAX_MAIN_LONG_EDGE), {
      width: 640,
      height: 480,
    });
    assert.deepEqual(computeFitDimensions(180, 120, MAX_THUMBNAIL_LONG_EDGE), {
      width: 180,
      height: 120,
    });
  });

  it("rejects unsafe extreme image dimensions to guard mobile RAM", () => {
    assert.equal(isWithinSafeDimensions(4000, 3000), true);
    assert.equal(isWithinSafeDimensions(15000, 1000), false);
    assert.equal(isWithinSafeDimensions(9000, 9000), false);
    assert.equal(isWithinSafeDimensions(0, 100), false);
  });

  it("rotates dimensions and wraps angles cleanly", () => {
    assert.equal(nextRotationDegrees(0, 90), 90);
    assert.equal(nextRotationDegrees(0, -90), 270);
    assert.equal(nextRotationDegrees(270, 90), 0);
    assert.deepEqual(rotateDimensions(1600, 1200, 90), {
      width: 1200,
      height: 1600,
    });
    assert.deepEqual(rotateDimensions(1600, 1200, 180), {
      width: 1600,
      height: 1200,
    });
  });

  it("clamps free and square crop rectangles within bounds", () => {
    const free = clampCropRect({ x: -0.2, y: 0.9, width: 0.5, height: 0.5 });
    assert.equal(free.x, 0);
    assert.equal(Math.round(free.y * 100) / 100, 0.5);

    const landscapeSquare = createDefaultCropRect("square", 2);
    assert.equal(landscapeSquare.height, 1);
    assert.equal(landscapeSquare.width, 0.5);
    assert.equal(landscapeSquare.x, 0.25);

    const portraitSquare = createDefaultCropRect("square", 0.5);
    assert.equal(portraitSquare.width, 1);
    assert.equal(portraitSquare.height, 0.5);
    assert.equal(portraitSquare.y, 0.25);
  });
});

describe("Phase 07.2 — Main photo reconciliation, duplicates, progress & errors", () => {
  it("keeps strictly one ready main photo and promotes next valid photo after removal", () => {
    const initial = reconcileMainPhoto([
      { id: "p1", order: 0, isMain: false, status: "processing" as const },
      { id: "p2", order: 1, isMain: false, status: "error" as const },
      { id: "p3", order: 2, isMain: false, status: "ready" as const },
      { id: "p4", order: 3, isMain: false, status: "ready" as const },
    ]);
    assert.equal(initial.find((p) => p.id === "p1")?.isMain, false);
    assert.equal(initial.find((p) => p.id === "p2")?.isMain, false);
    assert.equal(initial.find((p) => p.id === "p3")?.isMain, true);
    assert.equal(initial.find((p) => p.id === "p4")?.isMain, false);

    // After removing p3, p4 becomes main automatically
    const afterRemove = reconcileMainPhoto([
      { id: "p4", order: 3, isMain: false, status: "ready" as const },
    ]);
    assert.equal(afterRemove[0]?.isMain, true);
  });

  it("prevents exact duplicate fingerprints while ignoring excluded photo on replace", () => {
    const list = [
      { id: "p1", fingerprint: "abc123", status: "ready" as const },
      { id: "p2", fingerprint: "def456", status: "error" as const },
    ];
    assert.equal(isDuplicateFingerprint("abc123", list), true);
    assert.equal(isDuplicateFingerprint("abc123", list, "p1"), false);
    assert.equal(isDuplicateFingerprint("def456", list), false); // failed items don't block retry
    assert.equal(isDuplicateFingerprint("xyz789", list), false);
  });

  it("reports truthful processing labels, validity, compression %, and friendly errors", () => {
    assert.equal(getPhotoProcessingLabel(0, 1), "Processing photo...");
    assert.equal(getPhotoProcessingLabel(1, 5), "Processing 2 of 5 photos");
    assert.equal(formatFileSize(184 * 1024), "184 KB");
    assert.equal(formatFileSize(2.4 * 1024 * 1024), "2.4 MB");
    assert.equal(computeCompressionPercent(1000, 200), 80);
    assert.equal(computeCompressionPercent(100, 150), 0);

    assert.equal(
      hasValidReadyPhoto([
        { status: "error", processedBlob: null, processedUrl: null },
      ]),
      false,
    );
    assert.equal(isPhotoProcessingActive([{ status: "processing" }]), true);

    const quotaErr = new Error("QuotaExceededError");
    quotaErr.name = "QuotaExceededError";
    assert.equal(
      classifyPhotoError(quotaErr),
      PHOTO_ERROR_MESSAGES.storageFull,
    );
    assert.equal(
      classifyPhotoError(new Error("boom"), "heic"),
      PHOTO_ERROR_MESSAGES.heicUnsupported,
    );
    assert.equal(
      classifyPhotoError(new Error("random internal stack trace")),
      PHOTO_ERROR_MESSAGES.processingFailed,
    );
  });
});
