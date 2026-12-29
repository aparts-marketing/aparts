import { Check, RotateCcw, Square, Maximize2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  clampCropRect,
  createDefaultCropRect,
  MIN_CROP_FRACTION,
} from "./photoLogic";
import type {
  CropAspectPreset,
  NormalizedCropRect,
  ProductPhotoRecord,
} from "./photoTypes";

export interface PhotoCropEditorProps {
  open: boolean;
  photo: Pick<
    ProductPhotoRecord,
    "id" | "processedUrl" | "processedWidth" | "processedHeight"
  > | null;
  container?: HTMLElement | null;
  onCancel: () => void;
  onApply: (photoId: string, rect: NormalizedCropRect) => Promise<void> | void;
}

type DragMode =
  | {
      kind: "move";
      startX: number;
      startY: number;
      startRect: NormalizedCropRect;
    }
  | {
      kind: "resize";
      corner: "nw" | "ne" | "sw" | "se";
      startX: number;
      startY: number;
      startRect: NormalizedCropRect;
    };

/**
 * Simple local mobile-friendly photo crop editor (Phase 07.2).
 *
 * - Free aspect ratio & optional Square crop (never auto-crops).
 * - Drag to reposition crop box; drag corner handles to resize.
 * - Supports Reset Crop, Cancel, Apply Crop, Escape, and Android Back.
 * - Processes strictly locally and never modifies the source gallery file.
 */
export function PhotoCropEditor({
  open,
  photo,
  onCancel,
  onApply,
  container,
}: PhotoCropEditorProps) {
  const imageAspect =
    photo && photo.processedWidth > 0 && photo.processedHeight > 0
      ? photo.processedWidth / photo.processedHeight
      : 1;

  const [preset, setPreset] = useState<CropAspectPreset>("free");
  const [rect, setRect] = useState<NormalizedCropRect>({
    x: 0,
    y: 0,
    width: 1,
    height: 1,
  });
  const [applying, setApplying] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragMode | null>(null);
  const pushedHistoryRef = useRef(false);
  const closedByPopStateRef = useRef(false);
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;

  useEffect(() => {
    if (!open || !photo) return;
    setPreset("free");
    setRect({ x: 0, y: 0, width: 1, height: 1 });
    setApplying(false);
  }, [open, photo]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancelRef.current();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open]);

  // History-backed so Android / Browser Back closes the crop editor first.
  useEffect(() => {
    if (!open) return;
    closedByPopStateRef.current = false;
    window.history.pushState(
      { ...(window.history.state ?? {}), __apartsCropEditor: true },
      "",
    );
    pushedHistoryRef.current = true;

    const handlePop = () => {
      if (!pushedHistoryRef.current) return;
      pushedHistoryRef.current = false;
      closedByPopStateRef.current = true;
      onCancelRef.current();
    };
    window.addEventListener("popstate", handlePop);
    return () => {
      window.removeEventListener("popstate", handlePop);
      if (pushedHistoryRef.current && !closedByPopStateRef.current) {
        pushedHistoryRef.current = false;
        window.history.back();
      }
    };
  }, [open]);

  const handleSelectPreset = useCallback(
    (nextPreset: CropAspectPreset) => {
      setPreset(nextPreset);
      setRect(createDefaultCropRect(nextPreset, imageAspect));
    },
    [imageAspect],
  );

  const handleReset = useCallback(() => {
    setPreset("free");
    setRect({ x: 0, y: 0, width: 1, height: 1 });
  }, []);

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      const stage = stageRef.current;
      if (!drag || !stage) return;

      const bounds = stage.getBoundingClientRect();
      if (bounds.width <= 0 || bounds.height <= 0) return;

      const dx = (event.clientX - drag.startX) / bounds.width;
      const dy = (event.clientY - drag.startY) / bounds.height;

      if (drag.kind === "move") {
        setRect(
          clampCropRect(
            {
              x: drag.startRect.x + dx,
              y: drag.startRect.y + dy,
              width: drag.startRect.width,
              height: drag.startRect.height,
            },
            preset,
            imageAspect,
          ),
        );
        return;
      }

      // Corner resize
      let { x, y, width, height } = drag.startRect;
      const right = x + width;
      const bottom = y + height;

      if (drag.corner === "nw") {
        x = Math.min(right - MIN_CROP_FRACTION, Math.max(0, x + dx));
        y = Math.min(bottom - MIN_CROP_FRACTION, Math.max(0, y + dy));
        width = right - x;
        height = bottom - y;
      } else if (drag.corner === "ne") {
        y = Math.min(bottom - MIN_CROP_FRACTION, Math.max(0, y + dy));
        width = Math.min(1 - x, Math.max(MIN_CROP_FRACTION, width + dx));
        height = bottom - y;
      } else if (drag.corner === "sw") {
        x = Math.min(right - MIN_CROP_FRACTION, Math.max(0, x + dx));
        width = right - x;
        height = Math.min(1 - y, Math.max(MIN_CROP_FRACTION, height + dy));
      } else {
        width = Math.min(1 - x, Math.max(MIN_CROP_FRACTION, width + dx));
        height = Math.min(1 - y, Math.max(MIN_CROP_FRACTION, height + dy));
      }

      setRect(clampCropRect({ x, y, width, height }, preset, imageAspect));
    },
    [imageAspect, preset],
  );

  const handlePointerUp = useCallback(() => {
    dragRef.current = null;
  }, []);

  if (
    !open ||
    !photo ||
    !photo.processedUrl ||
    typeof document === "undefined"
  ) {
    return null;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Crop photo"
      data-testid="photo-crop-editor"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="fixed inset-0 z-[65] flex h-[100dvh] w-screen flex-col bg-[#0b0f14] text-white"
    >
      {/* Top toolbar */}
      <div className="flex min-h-[56px] shrink-0 items-center justify-between gap-2 border-b border-white/10 px-3 pt-[env(safe-area-inset-top)]">
        <button
          type="button"
          aria-label="Cancel crop"
          data-testid="crop-cancel"
          onClick={onCancel}
          className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-white hover:bg-white/10"
        >
          <X size={22} strokeWidth={2} aria-hidden="true" />
        </button>

        <h2 className="text-[16px] font-semibold leading-5">Crop Photo</h2>

        <button
          type="button"
          disabled={applying}
          data-testid="crop-apply"
          onClick={async () => {
            setApplying(true);
            try {
              await onApply(photo.id, rect);
              onCancel();
            } finally {
              setApplying(false);
            }
          }}
          className="ds-focus-ring inline-flex min-h-touch items-center gap-1.5 rounded-md bg-brand-primary px-3.5 text-[14px] font-semibold text-white hover:bg-brand-primary-hover disabled:opacity-60"
        >
          <Check size={17} strokeWidth={2.4} aria-hidden="true" />
          <span>{applying ? "Applying…" : "Apply"}</span>
        </button>
      </div>

      {/* Crop canvas stage */}
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4 select-none">
        <div
          ref={stageRef}
          className="relative max-h-full max-w-full touch-none"
          style={{ aspectRatio: String(imageAspect) }}
        >
          <img
            src={photo.processedUrl}
            alt="Crop preview"
            draggable={false}
            className="block max-h-[62dvh] max-w-[calc(100vw-2rem)] object-contain"
          />

          {/* Dimmed mask outside crop box */}
          <div
            role="application"
            aria-label="Crop selection area. Drag to reposition."
            data-testid="crop-box"
            onPointerDown={(e) => {
              e.stopPropagation();
              dragRef.current = {
                kind: "move",
                startX: e.clientX,
                startY: e.clientY,
                startRect: rect,
              };
            }}
            className="absolute cursor-move border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.58)]"
            style={{
              left: `${rect.x * 100}%`,
              top: `${rect.y * 100}%`,
              width: `${rect.width * 100}%`,
              height: `${rect.height * 100}%`,
            }}
          >
            {/* Subtle rule-of-thirds guides */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3"
            >
              {Array.from({ length: 9 }).map((_, idx) => (
                <div key={idx} className="border border-white/25" />
              ))}
            </div>

            {/* Corner drag handles */}
            {(
              [
                ["nw", "-top-3 -left-3 cursor-nwse-resize"],
                ["ne", "-top-3 -right-3 cursor-nesw-resize"],
                ["sw", "-bottom-3 -left-3 cursor-nesw-resize"],
                ["se", "-bottom-3 -right-3 cursor-nwse-resize"],
              ] as const
            ).map(([corner, posClass]) => (
              <button
                key={corner}
                type="button"
                aria-label={`Resize ${corner} corner`}
                data-testid={`crop-handle-${corner}`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  dragRef.current = {
                    kind: "resize",
                    corner,
                    startX: e.clientX,
                    startY: e.clientY,
                    startRect: rect,
                  };
                }}
                className={`absolute flex h-7 w-7 items-center justify-center rounded-full ${posClass}`}
              >
                <span className="h-3.5 w-3.5 rounded-full border-2 border-brand-primary bg-white shadow" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom controls */}
      <div className="shrink-0 border-t border-white/10 bg-[#111822] px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="mx-auto flex w-full max-w-md items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="crop-preset-free"
              aria-pressed={preset === "free"}
              onClick={() => handleSelectPreset("free")}
              className={[
                "ds-focus-ring inline-flex min-h-touch items-center gap-1.5 rounded-md border px-3 text-[13px] font-semibold",
                preset === "free"
                  ? "border-brand-accent bg-brand-primary text-white"
                  : "border-white/20 bg-white/5 text-white/85 hover:bg-white/10",
              ].join(" ")}
            >
              <Maximize2 size={15} strokeWidth={2} aria-hidden="true" />
              <span>Free</span>
            </button>

            <button
              type="button"
              data-testid="crop-preset-square"
              aria-pressed={preset === "square"}
              onClick={() => handleSelectPreset("square")}
              className={[
                "ds-focus-ring inline-flex min-h-touch items-center gap-1.5 rounded-md border px-3 text-[13px] font-semibold",
                preset === "square"
                  ? "border-brand-accent bg-brand-primary text-white"
                  : "border-white/20 bg-white/5 text-white/85 hover:bg-white/10",
              ].join(" ")}
            >
              <Square size={15} strokeWidth={2} aria-hidden="true" />
              <span>Square</span>
            </button>
          </div>

          <button
            type="button"
            data-testid="crop-reset"
            onClick={handleReset}
            className="ds-focus-ring inline-flex min-h-touch items-center gap-1.5 rounded-md px-3 text-[13px] font-semibold text-white/85 hover:bg-white/10"
          >
            <RotateCcw size={15} strokeWidth={2} aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>
    </div>,
    container ?? document.body,
  );
}
