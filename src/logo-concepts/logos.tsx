export type LogoTheme = "light" | "dark" | "teal";

export interface SymbolProps {
  size?: number;
  theme?: LogoTheme;
  className?: string;
}

const palette = {
  light: {
    primary: "#087B67",
    secondary: "#1E2F46",
    text: "#142338",
    muted: "#475569",
    rule: "#D2DBE4",
    accent: "#087B67",
  },
  dark: {
    primary: "#FFFFFF",
    secondary: "#81E7BB",
    text: "#FFFFFF",
    muted: "#CBD5E1",
    rule: "#334155",
    accent: "#81E7BB",
  },
  teal: {
    primary: "#FFFFFF",
    secondary: "#81E7BB",
    text: "#FFFFFF",
    muted: "#E6F4F0",
    rule: "rgba(255,255,255,0.28)",
    accent: "#81E7BB",
  },
} as const;

/**
 * Option 1 — Modern Monogram
 * Architectural flat-apex geometric "A" whose crossbar is a machined
 * hexagonal fastener with a transparent circular bore (evenodd cutout).
 */
export function SymbolOption1({
  size = 48,
  theme = "light",
  className,
}: SymbolProps) {
  const c = palette[theme];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="APARTS Modern Monogram symbol"
      className={className}
    >
      {/* Heavy geometric A-frame with chamfered flat apex */}
      <path d="M24 9H40L55 55H42L32 22.5L22 55H9L24 9Z" fill={c.primary} />
      {/* Interlocking hex nut crossbar with transparent circular bore */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M26.5 31.5H37.5L43 41L37.5 50.5H26.5L21 41L26.5 31.5ZM32 36.6A4.4 4.4 0 1 0 32 45.4A4.4 4.4 0 1 0 32 36.6Z"
        fill={c.secondary}
      />
    </svg>
  );
}

/**
 * Option 2 — Abstract Mechanical Symbol
 * Two precision interlocking collar/flange rings arranged symmetrically
 * along a diagonal axis with uniform negative-space weave gaps and
 * subtle center axle pins.
 */
export function SymbolOption2({
  size = 48,
  theme = "light",
  className,
}: SymbolProps) {
  const c = palette[theme];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="APARTS Abstract Mechanical Symbol"
      className={className}
    >
      {/* Upper-left machined collar ring (passes over at top-right crossing) */}
      <path
        d="M 19.37 36.68 A 13.5 13.5 0 1 1 33.37 33.72"
        stroke={c.primary}
        strokeWidth="7.5"
        strokeLinecap="butt"
      />
      {/* Lower-right interlocking collar ring (passes over at bottom-left crossing) */}
      <path
        d="M 44.63 27.32 A 13.5 13.5 0 1 1 30.63 30.28"
        stroke={c.secondary}
        strokeWidth="7.5"
        strokeLinecap="butt"
      />
      {/* Subtle outer flange orientation ticks */}
      <circle cx="24" cy="24" r="3.4" fill={c.secondary} />
      <circle cx="40" cy="40" r="3.4" fill={c.primary} />
    </svg>
  );
}

/**
 * Option 3 — Typography-Based Standalone Symbol
 * Distinctive "A" glyph with a clean apex gap and a detached precision
 * horizontal bar, framed inside crisp vertical side rails. Clearly
 * lighter and typographic compared to Option 1's solid hex monogram.
 */
export function SymbolOption3({
  size = 48,
  theme = "light",
  className,
}: SymbolProps) {
  const c = palette[theme];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="APARTS Typography-Based symbol"
      className={className}
    >
      {/* Minimal vertical side brackets suggesting engineering precision */}
      <path d="M9 12V52H15" stroke={c.secondary} strokeWidth="3.5" />
      <path d="M55 12V52H49" stroke={c.secondary} strokeWidth="3.5" />
      {/* Open geometric typographic "A" strokes */}
      <path
        d="M19.5 47L32 14L44.5 47"
        stroke={c.primary}
        strokeWidth="6.5"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      {/* Signature split precision crossbar */}
      <rect x="24" y="34" width="16" height="5.5" fill={c.secondary} />
    </svg>
  );
}

/* ── Full Horizontal Lockups ──────────────────────────────────────────────── */

export interface LockupProps {
  theme?: LogoTheme;
  compact?: boolean;
}

/**
 * Option 1 Horizontal Lockup: Modern Monogram + APARTS Marketing
 */
export function LockupOption1({
  theme = "light",
  compact = false,
}: LockupProps) {
  const c = palette[theme];
  const iconSize = compact ? 36 : 46;
  return (
    <div className="inline-flex max-w-full items-center gap-3">
      <SymbolOption1 size={iconSize} theme={theme} className="shrink-0" />
      <div className="flex min-w-0 flex-col leading-none">
        <span
          className={
            compact
              ? "text-[21px] font-extrabold tracking-[0.02em]"
              : "text-[26px] font-extrabold tracking-[0.02em] sm:text-[28px]"
          }
          style={{ color: c.text }}
        >
          APARTS
        </span>
        <span
          className="mt-1 text-[10px] font-semibold uppercase tracking-[0.28em]"
          style={{ color: c.muted }}
        >
          Marketing
        </span>
      </div>
    </div>
  );
}

/**
 * Option 2 Horizontal Lockup: Abstract Mechanical Symbol + APARTS Marketing
 */
export function LockupOption2({
  theme = "light",
  compact = false,
}: LockupProps) {
  const c = palette[theme];
  const iconSize = compact ? 36 : 46;
  return (
    <div className="inline-flex max-w-full items-center gap-3">
      <SymbolOption2 size={iconSize} theme={theme} className="shrink-0" />
      <div className="flex min-w-0 flex-col leading-none">
        <span
          className={
            compact
              ? "text-[21px] font-extrabold tracking-[0.03em]"
              : "text-[26px] font-extrabold tracking-[0.03em] sm:text-[28px]"
          }
          style={{ color: c.text }}
        >
          APARTS
        </span>
        <span
          className="mt-1 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.26em]"
          style={{ color: c.muted }}
        >
          <span
            className="inline-block h-[1.5px] w-4"
            style={{ backgroundColor: c.accent }}
            aria-hidden="true"
          />
          Marketing
        </span>
      </div>
    </div>
  );
}

/**
 * Option 3 Horizontal Lockup: Typography-Based Customized Wordmark
 * Pure vector-integrated custom "A" glyph seamlessly matched to APARTS
 * uppercase geometry — wordmark is the hero with no separate bulky icon.
 */
export function LockupOption3({
  theme = "light",
  compact = false,
}: LockupProps) {
  const c = palette[theme];
  const w = compact ? 152 : 194;
  const h = compact ? 52 : 66;
  return (
    <svg
      width={w}
      height={h}
      viewBox="0 0 164 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="APARTS Marketing typography-based logo"
      className="max-w-full"
    >
      {/* Customized leading "A" matching Inter 800 cap-height (y=8..35) with split precision crossbar */}
      <path
        d="M4 35L15.2 8.5H21.2L32.4 35H25.7L18.2 16.4L10.7 35H4Z"
        fill={c.primary}
      />
      <rect x="11.6" y="26.2" width="13.2" height="4.2" fill={c.secondary} />

      {/* Tightly kerned uppercase "PARTS" wordmark */}
      <text
        x="34"
        y="35"
        fill={c.text}
        fontFamily="Inter Variable, Inter, system-ui, sans-serif"
        fontSize="36"
        fontWeight="800"
        letterSpacing="1.2"
      >
        PARTS
      </text>

      {/* Aligned precision baseline rule spanning exact wordmark width (4..159.5) */}
      <rect x="4" y="41.5" width="28.4" height="2" fill={c.accent} />
      <rect x="35" y="42" width="124.5" height="1" fill={c.rule} />

      {/* Secondary tracked "MARKETING" label */}
      <text
        x="4.5"
        y="53.5"
        fill={c.muted}
        fontFamily="Inter Variable, Inter, system-ui, sans-serif"
        fontSize="9.5"
        fontWeight="600"
        letterSpacing="4.6"
      >
        MARKETING
      </text>
    </svg>
  );
}

/* ── Option Metadata ──────────────────────────────────────────────────────── */

export const logoOptions = [
  {
    id: "option-1",
    number: "Option 01",
    name: "Modern Monogram",
    tagline: "Geometric letter “A” with integrated hexagonal fastener",
    rationale:
      "Pairs a bold architectural A-frame with a machined hex nut and open bore directly in the crossbar — strong industrial presence for app icons, shop boards, and printed invoices.",
    Symbol: SymbolOption1,
    Lockup: LockupOption1,
  },
  {
    id: "option-2",
    number: "Option 02",
    name: "Abstract Mechanical Symbol",
    tagline:
      "Interlocking precision collar rings representing fit & durability",
    rationale:
      "Two balanced machined rings mesh with clean weave gaps and center axle pins — evokes spare parts coupling and engineering without relying on cliché gears or shopping carts.",
    Symbol: SymbolOption2,
    Lockup: LockupOption2,
  },
  {
    id: "option-3",
    number: "Option 03",
    name: "Typography-Based Logo",
    tagline: "Custom APARTS wordmark with split-bar precision “A”",
    rationale:
      "Wordmark-first identity anchored by a bespoke leading “A” and tracked “MARKETING” subline over an aligned rule. Compact bracketed “A” serves cleanly as the mobile icon.",
    Symbol: SymbolOption3,
    Lockup: LockupOption3,
  },
] as const;
