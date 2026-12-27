import {
  ApartsAppIcon,
  ApartsSymbol,
  type BrandLogoVariant,
} from "./ApartsLogo";
import type { BrandLogoTone } from "./BrandLogo";

export type BrandIconSurface = "none" | "teal" | "navy" | "white" | "mono";

export interface BrandIconProps {
  /** Icon stroke/fill color variant (used when surface="none"). */
  variant?: BrandLogoTone;
  /** Optional rounded app-icon container surface. */
  surface?: BrandIconSurface;
  /** Square icon dimension in pixels. */
  size?: number;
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
 * Reusable official APARTS Marketing standalone icon (refined Option 03).
 * Renders either as a transparent vector symbol (surface="none") or inside
 * a proportionally rounded mobile app-icon tile.
 */
export function BrandIcon({
  variant = "light",
  surface = "none",
  size = 48,
  label = "APARTS Marketing icon",
  decorative = false,
  className,
}: BrandIconProps) {
  if (surface !== "none") {
    return (
      <span
        className={`inline-flex shrink-0 ${className ?? ""}`}
        aria-hidden={decorative || undefined}
      >
        <ApartsAppIcon surface={surface} size={size} />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${className ?? ""}`}
      style={{ width: size, height: size }}
      aria-hidden={decorative || undefined}
    >
      <ApartsSymbol
        variant={toneMap[variant]}
        size={size}
        className="block h-full w-full"
        title={label}
      />
    </span>
  );
}
