import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import LiveAuth from "../auth/LiveAuth";
import { useAuth } from "../auth/AuthContext";
import { OfflineCenter, OfflineProvider, useOffline } from "../offline/Offline";
import { PriceVisibilityProvider } from "../inventory/PriceVisibilityProvider";
import { AuthGate } from "./AuthGate";
import { AppShell } from "./AppShell";
import { MoreRoutePage } from "./MoreRoutePage";
import { NotFoundPage } from "./NotFoundPage";
import { customerPaths } from "./routes";

const Inventory = lazy(() =>
  import("../inventory/LiveInventory").then((m) => ({
    default: m.LiveInventory,
  })),
);
const Reports = lazy(() => import("../cloud-reports/CloudReports"));
const Stock = lazy(() =>
  import("../stock-management/CloudStock").then((m) => ({
    default: m.CloudStock,
  })),
);
const Sales = lazy(() =>
  import("../cloud-sales/CloudSales").then((m) => ({ default: m.CloudSales })),
);
const Purchasing = lazy(() =>
  import("../suppliers/CloudPurchasing").then((m) => ({
    default: m.CloudPurchasing,
  })),
);
const Customers = lazy(() =>
  import("../cloud-customers/CloudCustomers").then((m) => ({
    default: m.CloudCustomers,
  })),
);
const Backup = lazy(() =>
  import("../backup/LiveBackup").then((m) => ({ default: m.LiveBackup })),
);
const Shop = lazy(() => import("./ShopPages"));

export function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<p role="status">Loading sign-in…</p>}>
        <LiveAuth>
          <AuthGate>
            <OfflineProvider>
              <PriceVisibilityProvider>
                <ShopRoutes />
              </PriceVisibilityProvider>
            </OfflineProvider>
          </AuthGate>
        </LiveAuth>
      </Suspense>
    </BrowserRouter>
  );
}
function ShopRoutes() {
  const { pathname, search } = useLocation();
  const user = useAuth().session!.user;
  const sync = useOffline()!;
  const queue = sync.data?.queue;
  const status = !sync.isOnline
    ? "offline"
    : sync.error || queue?.[0]?.blocked
      ? "failed"
      : queue?.length
        ? "pending"
        : "synced";
  const key = user.id + pathname + search;
  return (
    <Routes>
      <Route
        element={
          <AppShell
            syncState={status}
            queueInfo={{
              pendingCount: queue?.length ?? 0,
              lastSynced: sync.data
                ? new Date(sync.data.synced).toLocaleString("en-IN")
                : "Not prepared",
            }}
            onSyncNow={() => void sync.sync(true)}
          />
        }
      >
        {["/", "/reports", "/transactions", "/activity-history"].map((path) => (
          <Route
            key={path}
            path={path}
            element={<Reports key={key} user={user} />}
          />
        ))}
        {["/inventory", "/inventory/new", "/inventory/:sku"].map((path) => (
          <Route
            key={path}
            path={path}
            element={<Inventory key={key} user={user} />}
          />
        ))}
        {(
          [
            ["/stock-adjustments", "adjustments"],
            ["/stock-reconciliation", "reconciliation"],
            ["/damaged-stock", "damaged"],
            ["/stock-movements", "movements"],
          ] as const
        ).map(([path, tab]) => (
          <Route
            key={path}
            path={path}
            element={<Stock key={key} user={user} tab={tab} />}
          />
        ))}
        {["/billing", "/sales", "/sales-returns"].map((path) => (
          <Route
            key={path}
            path={path}
            element={<Sales key={key} userId={user.id} />}
          />
        ))}
        {["/suppliers", "/purchases", "/purchases/new"].map((path) => (
          <Route
            key={path}
            path={path}
            element={<Purchasing key={key} userId={user.id} />}
          />
        ))}
        {[...Object.values(customerPaths), "/payments"].map((path) => (
          <Route
            key={path}
            path={path}
            element={
              <Customers
                section={
                  path === customerPaths.customers
                    ? "customers"
                    : path === customerPaths.outstanding
                      ? "outstanding"
                      : "collections"
                }
                key={key}
                userId={user.id}
              />
            }
          />
        ))}
        {[
          "/settings",
          "/staff",
          "/categories",
          "/categories/:categoryId",
          "/help",
          "/about",
        ].map((path) => (
          <Route key={path} path={path} element={<Shop key={key} />} />
        ))}
        <Route
          path="/more"
          element={<MoreRoutePage version="" role={user.role} />}
        />
        <Route path="/sync" element={<OfflineCenter />} />
        <Route path="/backup" element={<Backup />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
