export interface ImageLoadingStateProps {
  className?: string;
}

/**
 * Subtle non-blocking loading indicator shown while a high-resolution
 * product photo loads inside the full-screen viewer.
 */
export function ImageLoadingState({ className }: ImageLoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="image-viewer-loading"
      className={[
        "pointer-events-none flex items-center justify-center rounded-full bg-black/55 px-3 py-2 backdrop-blur-sm",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span
        aria-hidden="true"
        className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white motion-reduce:animate-none"
      />
      <span className="sr-only">Loading photo…</span>
    </div>
  );
}
