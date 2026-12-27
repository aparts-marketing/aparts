import type { ReactNode } from "react";

export type PageContainerWidth = "md" | "lg" | "xl" | "full";

export interface PageContainerProps {
  children: ReactNode;
  /** Maximum readable width on tablet and desktop screens. */
  maxWidth?: PageContainerWidth;
  className?: string;
}

const maxWidthClasses: Record<PageContainerWidth, string> = {
  md: "max-w-3xl",
  lg: "max-w-5xl",
  xl: "max-w-6xl",
  full: "max-w-none",
};

/**
 * Consistent responsive horizontal padding and max-width wrapper.
 * - Mobile (< 768px): 16px horizontal padding
 * - Tablet (768px–1023px): 24px horizontal padding
 * - Desktop (>= 1024px): 32px horizontal padding, capped width
 */
export function PageContainer({
  children,
  maxWidth = "xl",
  className,
}: PageContainerProps) {
  return (
    <div
      className={[
        "mx-auto w-full min-w-0 px-4 py-4 md:px-6 md:py-6 lg:px-8 lg:py-8",
        maxWidthClasses[maxWidth],
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </div>
  );
}
