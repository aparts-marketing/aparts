import { Check, ChevronDown, Eye, EyeOff } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  getPriceDisplayOption,
  PRICE_DISPLAY_OPTIONS,
  type PriceDisplayMode,
} from "./priceVisibility";
import { PriceDisplaySheet } from "./PriceDisplaySheet";
import { usePriceVisibility } from "./PriceVisibilityProvider";

interface PriceSheetHistoryState {
  apartsPriceSheet?: boolean;
  apartsPriceSession?: string;
}

const DESKTOP_MEDIA_QUERY = "(min-width: 768px)";

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
  });

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia(DESKTOP_MEDIA_QUERY);
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return isDesktop;
}

/**
 * Compact Inventory toolbar control displaying the active price visibility mode.
 * - Mobile (< 768px): opens history-backed PriceDisplaySheet (supports Android Back).
 * - Tablet/Desktop (>= 768px): opens a compact keyboard-navigable dropdown popover.
 */
export function PriceDisplaySelector() {
  const { mode, setMode } = usePriceVisibility();
  const isDesktop = useIsDesktop();
  const location = useLocation();
  const navigate = useNavigate();

  const sessionIdRef = useRef<string>(
    Math.random().toString(36).slice(2) + Date.now().toString(36),
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const [dropdownOpen, setDropdownOpen] = useState(false);

  const historyState = (location.state ??
    null) as PriceSheetHistoryState | null;
  const sheetOpen =
    !isDesktop &&
    Boolean(historyState?.apartsPriceSheet) &&
    historyState?.apartsPriceSession === sessionIdRef.current;

  const activeOption = getPriceDisplayOption(mode);
  const isHiddenMode = mode === "hidden";
  const isFilteredMode = mode === "retail" || mode === "wholesale";
  const Icon = isHiddenMode ? EyeOff : Eye;
  const isOpen = isDesktop ? dropdownOpen : sheetOpen;

  const closeSheet = useCallback(() => {
    if (!sheetOpen) return;
    navigate(-1);
    requestAnimationFrame(() =>
      triggerRef.current?.focus({ preventScroll: true }),
    );
  }, [navigate, sheetOpen]);

  const closeDropdown = useCallback((restoreFocus = true) => {
    setDropdownOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() =>
        triggerRef.current?.focus({ preventScroll: true }),
      );
    }
  }, []);

  // Close mobile sheet if resized into desktop breakpoint; close dropdown on mobile.
  useEffect(() => {
    if (isDesktop) {
      setDropdownOpen(false);
    }
  }, [isDesktop]);

  // Outside click & Escape handling for desktop popover.
  useEffect(() => {
    if (!dropdownOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        closeDropdown(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeDropdown(true);
      }
    };

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [dropdownOpen, closeDropdown]);

  // Move focus to selected option when desktop dropdown opens.
  useEffect(() => {
    if (!dropdownOpen) return;
    const selectedIdx = Math.max(
      0,
      PRICE_DISPLAY_OPTIONS.findIndex((o) => o.value === mode),
    );
    requestAnimationFrame(() => optionRefs.current[selectedIdx]?.focus());
  }, [dropdownOpen, mode]);

  function handleTriggerClick() {
    if (isDesktop) {
      setDropdownOpen((prev) => !prev);
      return;
    }

    const nextState: Record<string, unknown> = {
      ...((location.state as Record<string, unknown> | null) ?? {}),
      apartsPriceSheet: true,
      apartsPriceSession: sessionIdRef.current,
    };
    navigate(
      { pathname: location.pathname, search: location.search },
      { state: nextState },
    );
  }

  function handleSelectMode(next: PriceDisplayMode) {
    setMode(next);
    if (isDesktop) {
      closeDropdown(true);
    } else {
      closeSheet();
    }
  }

  function handleDropdownKeyDown(
    e: ReactKeyboardEvent<HTMLDivElement>,
    index: number,
  ) {
    const count = PRICE_DISPLAY_OPTIONS.length;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      optionRefs.current[(index + 1) % count]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      optionRefs.current[(index - 1 + count) % count]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      optionRefs.current[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      optionRefs.current[count - 1]?.focus();
    }
  }

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        data-testid="price-display-selector"
        data-price-mode={mode}
        aria-haspopup={isDesktop ? "true" : "dialog"}
        aria-expanded={isOpen}
        aria-label={`Price display: ${activeOption.label}`}
        onClick={handleTriggerClick}
        className={[
          "ds-focus-ring inline-flex min-h-touch items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 text-[12px] font-semibold shadow-xs transition-colors duration-100 motion-reduce:transition-none sm:px-3 sm:text-[13px]",
          isHiddenMode
            ? "border-neutral-border bg-neutral-soft text-neutral-text hover:bg-bg-muted"
            : isFilteredMode
              ? "border-brand-primary-border bg-brand-primary-soft text-fg-brand hover:bg-brand-primary-soft/80"
              : "border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle active:bg-bg-subtle",
        ].join(" ")}
      >
        <Icon size={16} strokeWidth={1.9} aria-hidden="true" />
        <span>{activeOption.label}</span>
        <ChevronDown
          size={14}
          strokeWidth={2}
          aria-hidden="true"
          className={[
            "transition-transform duration-150 motion-reduce:transition-none",
            isOpen ? "rotate-180" : "",
          ].join(" ")}
        />
      </button>

      {/* Desktop dropdown popover */}
      {isDesktop && dropdownOpen && (
        <div
          role="radiogroup"
          aria-label="Price Display"
          data-testid="price-display-dropdown"
          className="absolute right-0 top-[calc(100%+6px)] z-30 w-64 rounded-xl border border-edge-default bg-surface p-1.5 shadow-md"
        >
          {PRICE_DISPLAY_OPTIONS.map((option, index) => {
            const selected = option.value === mode;
            const OptionIcon = option.value === "hidden" ? EyeOff : Eye;

            return (
              <div
                key={option.value}
                onKeyDown={(e) => handleDropdownKeyDown(e, index)}
              >
                <button
                  ref={(el) => {
                    optionRefs.current[index] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  data-testid={`price-mode-option-${option.value}`}
                  onClick={() => handleSelectMode(option.value)}
                  className={[
                    "ds-focus-ring flex min-h-touch w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors duration-100 motion-reduce:transition-none",
                    selected
                      ? "bg-brand-primary-soft/80 text-fg-primary"
                      : "text-fg-primary hover:bg-surface-subtle",
                  ].join(" ")}
                >
                  <span
                    aria-hidden="true"
                    className={[
                      "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2",
                      selected
                        ? "border-brand-primary bg-brand-primary text-white"
                        : "border-edge-strong bg-surface",
                    ].join(" ")}
                  >
                    {selected && <Check size={10} strokeWidth={3} />}
                  </span>

                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[13px] font-semibold leading-4 text-fg-primary">
                      {option.label}
                    </span>
                    <span className="text-[11px] leading-4 text-fg-secondary">
                      {option.description}
                    </span>
                  </div>

                  <OptionIcon
                    size={15}
                    strokeWidth={1.85}
                    aria-hidden="true"
                    className={
                      selected
                        ? "shrink-0 text-fg-brand"
                        : "shrink-0 text-fg-muted"
                    }
                  />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Mobile bottom sheet */}
      {!isDesktop && (
        <PriceDisplaySheet
          open={sheetOpen}
          mode={mode}
          onSelect={handleSelectMode}
          onClose={closeSheet}
        />
      )}
    </div>
  );
}
