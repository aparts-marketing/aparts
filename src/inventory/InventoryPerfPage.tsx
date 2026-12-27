import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { generateStressTestProducts } from "./devLargeDataset";
import { InventoryPage } from "./InventoryPage";

/**
 * Development-only stress-test harness (/dev/inventory-perf?count=5000&virtual=1).
 * Never bundled in production builds or linked from user navigation.
 */
export function InventoryPerfPage() {
  const [searchParams] = useSearchParams();
  const count = Number(searchParams.get("count") ?? "5000") || 5000;
  const virtualParam = searchParams.get("virtual");
  const forceVirtual =
    virtualParam === "0" ? false : virtualParam === "1" ? true : undefined;

  const products = useMemo(() => generateStressTestProducts(count), [count]);

  return (
    <div className="min-h-[100dvh] bg-canvas">
      <div className="mx-auto max-w-[1200px] p-4 md:p-6">
        <InventoryPage products={products} forceVirtual={forceVirtual} />
      </div>
    </div>
  );
}
