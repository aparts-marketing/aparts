export type BrandLogoVariant =
  "light" | "dark" | "teal" | "mono-dark" | "mono-light";

export interface ApartsLogoProps {
  variant?: BrandLogoVariant;
  width?: number | string;
  height?: number | string;
  className?: string;
  title?: string;
}

export interface ApartsSymbolProps {
  variant?: BrandLogoVariant;
  size?: number;
  className?: string;
  title?: string;
}

export interface ApartsAppIconProps {
  surface?: "teal" | "navy" | "white" | "mono";
  size?: number;
  className?: string;
}

const variantPalette: Record<
  BrandLogoVariant,
  {
    primary: string;
    secondary: string;
    text: string;
    muted: string;
    rule: string;
    accent: string;
  }
> = {
  light: {
    primary: "#087B67",
    secondary: "#1E2F46",
    text: "#142338",
    muted: "#475569",
    rule: "#CBD5E1",
    accent: "#087B67",
  },
  dark: {
    primary: "#FFFFFF",
    secondary: "#81E7BB",
    text: "#FFFFFF",
    muted: "#CBD5E1",
    rule: "rgba(203, 213, 225, 0.35)",
    accent: "#81E7BB",
  },
  teal: {
    primary: "#FFFFFF",
    secondary: "#81E7BB",
    text: "#FFFFFF",
    muted: "#E6F4F0",
    rule: "rgba(255, 255, 255, 0.32)",
    accent: "#81E7BB",
  },
  "mono-dark": {
    primary: "#111827",
    secondary: "#111827",
    text: "#111827",
    muted: "#111827",
    rule: "#111827",
    accent: "#111827",
  },
  "mono-light": {
    primary: "#FFFFFF",
    secondary: "#FFFFFF",
    text: "#FFFFFF",
    muted: "#FFFFFF",
    rule: "rgba(255, 255, 255, 0.55)",
    accent: "#FFFFFF",
  },
};

/**
 * Official APARTS Marketing horizontal wordmark (Refined Option 03).
 *
 * Scalable vector SVG with transparent background. Uses Phase 01 brand
 * tokens (Deep Teal #087B67 & Slate Navy #1E2F46 / #142338) and preserves
 * the customized split-bar "A" glyph.
 */
export function ApartsLogo({
  variant = "light",
  width = 200,
  height,
  className,
  title = "APARTS Marketing",
}: ApartsLogoProps) {
  const c = variantPalette[variant];
  const computedHeight =
    height ??
    (typeof width === "number" ? Math.round((width * 58) / 166) : undefined);

  return (
    <svg
      width={width}
      height={computedHeight}
      viewBox="0 0 166 58"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={title}
      shapeRendering="geometricPrecision"
      className={className}
    >
      {/* Preserved custom leading "A" with crisp cap-height alignment and detached crossbar */}
      <path d="M4 34L15 8H21L32 34H25.2L18 15.6L10.8 34H4Z" fill={c.primary} />
      <rect x="11.4" y="25.2" width="13.2" height="4.2" fill={c.secondary} />

      {/* Bold, dominant uppercase "PARTS" wordmark */}
      <text
        x="34"
        y="34"
        fill={c.text}
        fontFamily="Inter Variable, Inter, system-ui, sans-serif"
        fontSize="36"
        fontWeight="800"
        letterSpacing="1.1"
      >
        PARTS
      </text>

      {/* Balanced divider rule aligned flush left with "A" and right with "S" */}
      <rect x="4" y="40.5" width="28" height="2" fill={c.accent} />
      <rect x="34.5" y="40.9" width="125" height="1.2" fill={c.rule} />

      {/* Refined secondary "MARKETING" subline for improved small-size readability */}
      <text
        x="4.5"
        y="54.2"
        fill={c.muted}
        fontFamily="Inter Variable, Inter, system-ui, sans-serif"
        fontSize="10.4"
        fontWeight="650"
        letterSpacing="4.3"
      >
        MARKETING
      </text>
    </svg>
  );
}

/**
 * Official APARTS Marketing standalone brand symbol (Refined Option 03).
 *
 * Strengthened bracket weight, wider "A" stance, and bolder detached
 * crossbar maintain crisp legibility down to 16px × 16px.
 */
export function ApartsSymbol({
  variant = "light",
  size = 48,
  className,
  title = "APARTS Marketing symbol",
}: ApartsSymbolProps) {
  const c = variantPalette[variant];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={title}
      shapeRendering="geometricPrecision"
      className={className}
    >
      {/* Strengthened side brackets for 16px–32px clarity */}
      <path d="M8.5 11V53H15.5" stroke={c.secondary} strokeWidth="4.6" />
      <path d="M55.5 11V53H48.5" stroke={c.secondary} strokeWidth="4.6" />

      {/* Centered flat-apex "A" matching the wordmark glyph without miter overshoot */}
      <path
        d="M16.5 51.5L28.4 12.5H35.6L47.5 51.5H39.8L32 23.8L24.2 51.5H16.5Z"
        fill={c.primary}
      />

      {/* Bolder detached precision crossbar with clear negative-space gap */}
      <rect x="23.5" y="36" width="17" height="6.2" fill={c.secondary} />
    </svg>
  );
}

/**
 * Mobile app launcher icon container wrapping the refined standalone symbol.
 * Scales border radius and internal padding proportionally at every size
 * (16px, 24px, 32px, 48px, 64px, and beyond).
 */
export function ApartsAppIcon({
  surface = "teal",
  size = 48,
  className,
}: ApartsAppIconProps) {
  const radius = Math.max(3, Math.round(size * 0.24));
  const symbolSize = Math.round(size * (size <= 24 ? 0.78 : 0.7));

  const styles = {
    teal: {
      bg: "#087B67",
      border: "transparent",
      symbolVariant: "teal" as BrandLogoVariant,
    },
    navy: {
      bg: "#142338",
      border: "transparent",
      symbolVariant: "dark" as BrandLogoVariant,
    },
    white: {
      bg: "#FFFFFF",
      border: "#D2DBE4",
      symbolVariant: "light" as BrandLogoVariant,
    },
    mono: {
      bg: "#111827",
      border: "transparent",
      symbolVariant: "mono-light" as BrandLogoVariant,
    },
  }[surface];

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${className ?? ""}`}
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: styles.bg,
        border:
          styles.border === "transparent"
            ? undefined
            : `1px solid ${styles.border}`,
      }}
      aria-label={`APARTS Marketing app icon (${surface}, ${size}px)`}
    >
      <ApartsSymbol size={symbolSize} variant={styles.symbolVariant} />
    </span>
  );
}
