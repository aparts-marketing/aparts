import { useState } from "react";
import { getStaffInitials } from "./staffRules";
import type { StaffRole, StaffAccountStatus } from "./types";

export interface StaffAvatarProps {
  name: string;
  photoUrl?: string | null;
  role: StaffRole;
  status: StaffAccountStatus;
  size?: "sm" | "md" | "lg";
}

export function StaffAvatar({
  name,
  photoUrl,
  role,
  status,
  size = "md",
}: StaffAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(photoUrl && !imgFailed);
  const sizeClass =
    size === "sm"
      ? "h-10 w-10 text-[13px]"
      : size === "lg"
        ? "h-14 w-14 text-[18px]"
        : "h-11 w-11 text-[14px]";

  const toneClass =
    status === "inactive"
      ? "bg-surface-subtle text-fg-muted border-edge-default"
      : role === "owner"
        ? "bg-brand-primary-soft text-fg-brand border-brand-primary/25"
        : "bg-info-soft text-info-text border-info-border";

  if (showImage) {
    return (
      <img
        src={photoUrl!}
        alt={`${name} profile`}
        onError={() => setImgFailed(true)}
        className={[
          "shrink-0 rounded-full border border-edge-subtle object-cover",
          sizeClass,
          status === "inactive" ? "opacity-65 grayscale-[40%]" : "",
        ].join(" ")}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={[
        "inline-flex shrink-0 items-center justify-center rounded-full border font-bold tracking-tight",
        sizeClass,
        toneClass,
      ].join(" ")}
    >
      {getStaffInitials(name)}
    </span>
  );
}
