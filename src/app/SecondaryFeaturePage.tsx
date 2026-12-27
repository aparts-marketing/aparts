import { useLocation, useNavigate } from "react-router-dom";
import { FeaturePlaceholder, type MenuItemConfig } from "../more";
import { hasInternalHistory } from "./routes";

export interface SecondaryFeaturePageProps {
  item: MenuItemConfig;
  fallbackPath?: string;
  placeholderDescription?: string;
}

/**
 * Route-connected placeholder for all secondary pages and sub-routes.
 * - Opened via /more or internal history: pops back cleanly via navigate(-1).
 * - Opened directly via URL without internal history: replaces with fallback.
 */
export function SecondaryFeaturePage({
  item,
  fallbackPath = "/more",
  placeholderDescription,
}: SecondaryFeaturePageProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { fromMore?: boolean } | null;

  function handleBack() {
    if (state?.fromMore || hasInternalHistory()) {
      navigate(-1);
      return;
    }
    navigate(fallbackPath, { replace: true });
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <FeaturePlaceholder
        item={item}
        onBack={handleBack}
        description={placeholderDescription}
      />
    </div>
  );
}
