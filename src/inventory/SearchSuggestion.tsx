import type {
  IntelligentSearchMatchMode,
  SearchSuggestionInfo,
} from "./fuzzyProductSearch";

export interface SearchSuggestionProps {
  query: string;
  matchMode: IntelligentSearchMatchMode;
  suggestion: SearchSuggestionInfo | null;
  onAcceptSuggestion: (suggestedQuery: string) => void;
}

/**
 * Compact Phase 06.2 feedback rendered below the search input when:
 * - No strong direct match exists and a high-confidence typo correction is available
 *   ("Did you mean \"Gasket\"?")
 * - Fuzzy fallback results are displayed ("Showing similar results for 'gaskit'")
 *
 * Original user query is never replaced until the user explicitly taps the suggestion.
 */
export function SearchSuggestion({
  query,
  matchMode,
  suggestion,
  onAcceptSuggestion,
}: SearchSuggestionProps) {
  const showSuggestion = suggestion !== null;
  const showSimilarNotice = matchMode === "fuzzy" && query.trim().length > 0;

  if (!showSuggestion && !showSimilarNotice) return null;

  return (
    <div
      data-testid="search-suggestion-bar"
      className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] leading-[18px]"
    >
      {showSuggestion && (
        <span className="inline-flex min-w-0 flex-wrap items-center gap-1 text-fg-secondary">
          <span>Did you mean</span>
          <span className="inline-flex min-w-0 items-center">
            <button
              type="button"
              data-testid="search-did-you-mean"
              onClick={() => onAcceptSuggestion(suggestion.suggestedQuery)}
              className="ds-focus-ring inline-flex min-h-[32px] max-w-full items-center break-words rounded px-1 font-semibold text-fg-brand underline decoration-brand-primary/50 underline-offset-2 transition-colors duration-100 hover:bg-brand-primary-soft active:bg-brand-primary-soft"
            >
              &ldquo;{suggestion.suggestedQuery}&rdquo;
            </button>
            <span>?</span>
          </span>
        </span>
      )}

      {showSimilarNotice && (
        <span
          data-testid="search-similar-notice"
          className="min-w-0 break-words text-[12px] leading-4 text-fg-muted"
        >
          Showing similar results for &apos;{query.trim()}&apos;
        </span>
      )}
    </div>
  );
}
