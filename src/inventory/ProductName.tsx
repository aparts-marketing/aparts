import {
  getNameHighlightSegments,
  renderHighlightedText,
} from "./searchHighlight";

export interface ProductNameProps {
  name: string;
  /** Optional search query for safe brand-colored keyword highlighting. */
  highlightQuery?: string;
  className?: string;
}

/**
 * Reusable product name typography preserving exact product casing
 * (no forced capitalization) with graceful two-line truncation and optional
 * safe React search highlighting.
 */
export function ProductName({
  name,
  highlightQuery,
  className,
}: ProductNameProps) {
  const content = highlightQuery?.trim()
    ? renderHighlightedText(getNameHighlightSegments(name, highlightQuery))
    : name;

  return (
    <span
      className={[
        "line-clamp-2 break-words text-[15px] font-semibold leading-5 text-fg-primary sm:text-[16px] sm:leading-[22px]",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {content}
    </span>
  );
}
