import {
  getSupplierAvatarToneClass,
  getSupplierInitials,
} from "../utils/supplierFormatting";

export interface SupplierAvatarProps {
  id: string;
  businessName: string;
  size?: "sm" | "md" | "lg";
}

export function SupplierAvatar({
  id,
  businessName,
  size = "md",
}: SupplierAvatarProps) {
  const sizeClass =
    size === "sm"
      ? "h-9 w-9 text-[12px]"
      : size === "lg"
        ? "h-12 w-12 text-[15px]"
        : "h-10 w-10 text-[13px]";

  return (
    <span
      aria-hidden="true"
      className={[
        "inline-flex shrink-0 items-center justify-center rounded-lg border font-bold tracking-[-0.02em]",
        sizeClass,
        getSupplierAvatarToneClass(id),
      ].join(" ")}
    >
      {getSupplierInitials(businessName)}
    </span>
  );
}
