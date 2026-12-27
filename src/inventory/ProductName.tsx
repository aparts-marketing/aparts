export interface ProductNameProps {
  name: string;
  className?: string;
}

/**
 * Reusable product name typography preserving exact product casing
 * (no forced capitalization) with graceful two-line truncation.
 */
export function ProductName({ name, className }: ProductNameProps) {
  return (
    <span
      className={[
        "line-clamp-2 break-words text-[15px] font-semibold leading-5 text-fg-primary sm:text-[16px] sm:leading-[22px]",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {name}
    </span>
  );
}
