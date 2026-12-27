import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clampPan,
  clampZoom,
  classifySwipeGesture,
  DOUBLE_TAP_ZOOM,
  getNextPhotoIndex,
  IDENTITY_TRANSFORM,
  isBlobObjectUrl,
  MAX_ZOOM,
  MIN_ZOOM,
  stepZoom,
  zoomAroundPoint,
} from "../src/image-viewer/photoViewer.ts";
import { getProductPhotos } from "../src/image-viewer/productPhotoFixtures.ts";

describe("Phase 05.4 photoViewer math & fixtures", () => {
  it("clamps zoom levels cleanly between 1x and 5x and supports stepping", () => {
    assert.equal(clampZoom(0.4), MIN_ZOOM);
    assert.equal(clampZoom(Number.NaN), MIN_ZOOM);
    assert.equal(clampZoom(2.5), 2.5);
    assert.equal(clampZoom(99), MAX_ZOOM);
    assert.equal(stepZoom(1, 0.5), 1.5);
    assert.equal(stepZoom(4.8, 0.5), MAX_ZOOM);
    assert.equal(stepZoom(1.2, -0.5), MIN_ZOOM);
  });

  it("clamps pan offset strictly to viewport bounds and resets at 1x", () => {
    assert.deepEqual(
      clampPan({ x: 120, y: -90 }, 1, { width: 400, height: 800 }),
      { x: 0, y: 0 },
    );
    // At 2x on a 400x800 viewport, maxX=200, maxY=400
    assert.deepEqual(
      clampPan({ x: 350, y: -600 }, 2, { width: 400, height: 800 }),
      { x: 200, y: -400 },
    );
    assert.deepEqual(
      clampPan({ x: 80, y: -120 }, 2, { width: 400, height: 800 }),
      { x: 80, y: -120 },
    );
  });

  it("zooms toward the tapped point / gesture midpoint without losing bounds", () => {
    const zoomed = zoomAroundPoint(
      IDENTITY_TRANSFORM,
      DOUBLE_TAP_ZOOM,
      { x: 300, y: 400 },
      { x: 200, y: 400 },
      { width: 400, height: 800 },
    );
    assert.equal(zoomed.scale, 2.5);
    assert.equal(zoomed.x < 0, true); // Shifts image left to keep right-side tap anchored
    assert.equal(zoomed.y, 0);

    const reset = zoomAroundPoint(
      zoomed,
      1,
      { x: 200, y: 400 },
      { x: 200, y: 400 },
      { width: 400, height: 800 },
    );
    assert.deepEqual(reset, IDENTITY_TRANSFORM);
  });

  it("classifies swipe navigation and dismiss gestures only at 1x zoom", () => {
    // Blocked while zoomed so panning never switches or dismisses
    assert.equal(classifySwipeGesture(-120, 0, 2.0, 5), null);
    assert.equal(classifySwipeGesture(0, 180, 1.5, 1), null);

    // Multi-photo horizontal navigation
    assert.equal(classifySwipeGesture(-90, 10, 1, 3), "next");
    assert.equal(classifySwipeGesture(90, -10, 1, 3), "prev");

    // Disabled for single-photo products
    assert.equal(classifySwipeGesture(-100, 0, 1, 1), null);
    assert.equal(classifySwipeGesture(100, 0, 1, 1), null);

    // Swipe down to dismiss
    assert.equal(classifySwipeGesture(10, 140, 1, 1), "dismiss");
    assert.equal(classifySwipeGesture(10, 60, 1, 3), null);
  });

  it("bounds photo navigation indices and detects temporary blob URLs", () => {
    assert.equal(getNextPhotoIndex(0, 5, -1), 0);
    assert.equal(getNextPhotoIndex(0, 5, 1), 1);
    assert.equal(getNextPhotoIndex(4, 5, 1), 4);
    assert.equal(isBlobObjectUrl("blob:https://example.com/123"), true);
    assert.equal(isBlobObjectUrl("/sample-photos/test.jpg"), false);
  });

  it("provides isolated multi-photo, aspect-ratio, and error-recovery sample fixtures", () => {
    assert.equal(
      getProductPhotos({ sku: "AP-1001", name: "Burner", photo: 0 }).length,
      5,
    );
    assert.equal(
      getProductPhotos({ sku: "AP-1002", name: "Gasket", photo: 1 }).length,
      3,
    );
    assert.equal(
      getProductPhotos({ sku: "AP-1004", name: "Compressor", photo: 3 }).length,
      1,
    );
    assert.equal(
      getProductPhotos({ sku: "AP-1016", name: "Lighter", photo: 15 }).length,
      1,
    );
    assert.equal(
      getProductPhotos({ sku: "AP-1014", name: "Hose", photo: 13 }).length,
      1,
    );
    assert.equal(
      getProductPhotos({ sku: "AP-1007", name: "Thermostat", photo: 6 }).length,
      2,
    );
    assert.equal(
      getProductPhotos({ sku: "AP-1015", name: "Bulb", photo: 14 }).length,
      1,
    );
    assert.equal(
      getProductPhotos({ sku: "AP-9999", name: "Other", photo: 2 }).length,
      1,
    );
  });
});
