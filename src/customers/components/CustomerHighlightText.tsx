import { getHighlightSegments } from "../services/customerSearchService";

export interface CustomerHighlightTextProps {
  text: string;
  query: string;
}

/**
 * Safely highlights matching search tokens using React <mark> elements.
 * Never uses dangerouslySetInnerHTML.
 */
export function CustomerHighlightText({
  text,
  query,
}: CustomerHighlightTextProps) {
  if (!text) return null;
  if (!query.trim()) return <>{text}</>;

  const segments = getHighlightSegments(text, query);
  return (
    <>
      {segments.map((seg, idx) =>
        seg.highlighted ? (
          <mark
            key={idx}
            className="rounded-xs bg-brand-primary-soft px-0.5 text-fg-brand"
          >
            {seg.text}
          </mark>
        ) : (
          <span key={idx}>{seg.text}</span>
        ),
      )}
    </>
  );
}
