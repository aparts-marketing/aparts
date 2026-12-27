import { ApartsLogo, type BrandLogoVariant } from "./ApartsLogo";

export type BrandLogoTone = "light" | "dark" | "teal" | "white" | "mono";

export interface BrandLogoProps {
  /** Color variant matching the target surface background. */
  variant?: BrandLogoTone;
  /** Custom width (number in px or CSS length). */
  width?: number | string;
  /** Custom height (number in px or CSS length). */
  height?: number | string;
  /** Allows the logo to shrink cleanly inside narrow mobile containers. */
  responsive?: boolean;
  /** Accessible label read by screen readers. */
  label?: string;
  /** Mark as decorative when accompanied by visible brand text. */
  decorative?: boolean;
  className?: string;
}

const toneMap: Record<BrandLogoTone, BrandLogoVariant> = {
  light: "light",
  dark: "dark",
  teal: "teal",
  white: "mono-light",
  mono: "mono-dark",
};

/**
 * Reusable official APARTS Marketing wordmark logo (refined Option 03).
 */
export function BrandLogo({
  variant = "light",
  width = 200,
  height,
  responsive = true,
  label = "APARTS Marketing",
  decorative = false,
  className,
}: BrandLogoProps) {
  const computedWidth =
    width === undefined && typeof height === "number"
      ? Math.round((height * 166) / 58)
      : width;
  const computedHeight =
    height ??
    (typeof computedWidth === "number"
      ? Math.round((computedWidth * 58) / 166)
      : undefined);

  const classes = [
    responsive ? "block max-w-full" : "block shrink-0",
    responsive && !height ? "h-auto" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <span
      className={classes}
      style={{
        width: computedWidth,
        height: responsive && !height ? undefined : computedHeight,
      }}
      aria-hidden={decorative || undefined}
    >
      <ApartsLogo
        variant={toneMap[variant]}
        width="100%"
        height="100%"
        className="block h-auto w-full"
        title={label}
      />
    </span>
  );
}
