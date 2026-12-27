import { ArrowLeft } from "lucide-react";
import { Card, StatusBadge } from "../design-system/components";
import type { MenuIconTone, MenuItemConfig } from "./menuConfig";

const iconToneClasses: Record<MenuIconTone, string> = {
  brand: "bg-brand-primary-soft text-fg-brand",
  neutral: "bg-secondary-soft text-fg-secondary",
  info: "bg-info-soft text-info-text",
  warning: "bg-warning-soft text-warning-text",
};

export interface FeaturePlaceholderProps {
  item: MenuItemConfig;
  onBack: () => void;
  /** Optional custom placeholder copy (preserves existing default). */
  description?: string;
}

/**
 * Temporary placeholder page shown when selecting any item in the More menu
 * or unimplemented Quick Action sub-routes.
 */
export function FeaturePlaceholder({
  item,
  onBack,
  description = "This feature is coming soon. No operational screen is implemented in Phase 03.4.",
}: FeaturePlaceholderProps) {
  const Icon = item.icon;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          className="ds-focus-ring -ml-2 inline-flex min-h-touch items-center gap-1.5 rounded-md px-2 text-[14px] font-semibold text-fg-brand transition-colors duration-100 hover:bg-brand-primary-soft/60 active:bg-brand-primary-soft"
        >
          <ArrowLeft size={20} strokeWidth={1.9} aria-hidden="true" />
          <span>Back</span>
        </button>
      </div>

      <Card
        padding="lg"
        className="flex flex-col items-center gap-3 text-center"
      >
        <span
          aria-hidden="true"
          className={[
            "inline-flex h-12 w-12 items-center justify-center rounded-xl",
            iconToneClasses[item.tone],
          ].join(" ")}
        >
          <Icon size={24} strokeWidth={1.85} />
        </span>

        <h1
          data-testid="placeholder-title"
          className="text-[22px] font-bold leading-7 tracking-[-0.025em] text-fg-primary"
        >
          {item.label}
        </h1>

        <StatusBadge variant="info" dot>
          Coming soon
        </StatusBadge>

        <p className="max-w-sm text-[14px] leading-5 text-fg-secondary">
          {description}
        </p>
      </Card>
    </div>
  );
}
