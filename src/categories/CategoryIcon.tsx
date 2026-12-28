import {
  Boxes,
  Cog,
  CookingPot,
  Droplets,
  Fan,
  Flame,
  Gauge,
  Layers,
  Package,
  Plug,
  Refrigerator,
  Settings,
  ShieldCheck,
  Tag,
  Thermometer,
  WashingMachine,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { resolveCategoryIconKey, type CategoryIconKey } from "./categoryIcons";

const CATEGORY_ICON_MAP: Readonly<Record<CategoryIconKey, LucideIcon>> = {
  tag: Tag,
  "cooking-pot": CookingPot,
  flame: Flame,
  "washing-machine": WashingMachine,
  refrigerator: Refrigerator,
  cog: Cog,
  zap: Zap,
  droplets: Droplets,
  fan: Fan,
  wrench: Wrench,
  plug: Plug,
  thermometer: Thermometer,
  gauge: Gauge,
  "shield-check": ShieldCheck,
  boxes: Boxes,
  package: Package,
  layers: Layers,
  settings: Settings,
};

export interface CategoryIconProps {
  iconKey?: string | null;
  size?: number;
  className?: string;
}

export function CategoryIcon({
  iconKey,
  size = 20,
  className,
}: CategoryIconProps) {
  const Icon = CATEGORY_ICON_MAP[resolveCategoryIconKey(iconKey)];
  return (
    <Icon
      size={size}
      strokeWidth={1.85}
      aria-hidden="true"
      className={className}
    />
  );
}
