import { OfflineCenter, OfflineProvider, useOffline } from "../offline/Offline";

import {
  loadSyncState,
  saveSyncState,
  getQueueCounts,
} from "../sync/SyncQueueRepository";
import { runSimulatedSyncPass } from "../sync/SyncService";
import { lazy, Suspense, useState } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";

import {
  CategoryCatalogProvider,
  CustomFieldCatalogProvider,
  ProductCatalogProvider,
} from "../data";

import { PriceVisibilityProvider } from "../inventory";

import type { SyncState } from "../layout/HeaderActions";
import { AppShell } from "./AppShell";
import { MoreRoutePage } from "./MoreRoutePage";
import { NotFoundPage } from "./NotFoundPage";
import { PrimaryPlaceholderPage } from "./PrimaryPlaceholderPage";
const LiveInventory = lazy(() =>
  import("../inventory/LiveInventory").then((m) => ({
    default: m.LiveInventory,
  })),
);
import { InventoryPage } from "../inventory/InventoryPage";
import { HomePage } from "../home/HomePage";
const CategoriesPage = lazy(() =>
  import("../categories/CategoriesPage").then((m) => ({
    default: m.CategoriesPage,
  })),
);
const CategoryDetailsPage = lazy(() =>
  import("../categories/CategoryDetailsPage").then((m) => ({
    default: m.CategoryDetailsPage,
  })),
);
const AddProductPage = lazy(() =>
  import("../products/AddProductPage").then((m) => ({
    default: m.AddProductPage,
  })),
);
const ProductRoutePage = lazy(() => import("./ProductRoutePage"));
import { customerPaths, secondaryMenuItems } from "./routes";
import { SecondaryFeaturePage } from "./SecondaryFeaturePage";
import { TransactionHistoryPage } from "./TransactionHistoryPage";

const SupplierRoutePage = lazy(() => import("../suppliers/SupplierRoutePage"));
const CustomerRoutePage = lazy(() => import("./CustomerRoutePage"));
const StockManagementRoutePage = lazy(
  () => import("./StockManagementRoutePage"),
);
const BillingRoutePage = lazy(() => import("./BillingRoutePage"));
const SalesReturnsRoutePage = lazy(() => import("./SalesReturnsRoutePage"));
const StaffApp = lazy(() => import("../staff/StaffApp"));
const ActivityHistoryRoutePage = lazy(
  () => import("./ActivityHistoryRoutePage"),
);
const BackupRoutePage = lazy(() => import("./BackupRoutePage"));
const SyncCenterPage = lazy(() =>
  import("../sync/SyncCenterPage").then(({ SyncCenterPage }) => ({
    default: SyncCenterPage,
  })),
);
const SettingsRoutePage = lazy(() => import("./SettingsRoutePage"));
const CloudReports = lazy(() => import("../cloud-reports/CloudReports"));
const ReportsRoutePage = lazy(() => import("./ReportsRoutePage"));
const SalesRoutePage = lazy(() => import("./SalesRoutePage"));

// Development-only preview routes (never included in user navigation or prod builds).
const DevDesignSystem = import.meta.env.DEV
  ? lazy(() =>
      import("../design-system/DesignSystemPage").then((m) => ({
        default: m.DesignSystemPage,
      })),
    )
  : null;
const DevLogoConcepts = import.meta.env.DEV
  ? lazy(() =>
      import("../logo-concepts/LogoConceptsPage").then((m) => ({
        default: m.LogoConceptsPage,
      })),
    )
  : null;
const DevLogoFinal = import.meta.env.DEV
  ? lazy(() =>
      import("../brand/LogoFinalPage").then((m) => ({
        default: m.LogoFinalPage,
      })),
    )
  : null;
const DevBrandingAssets = import.meta.env.DEV
  ? lazy(() =>
      import("../brand/BrandingAssetsPage").then((m) => ({
        default: m.BrandingAssetsPage,
      })),
    )
  : null;
const DevInventoryPerf = import.meta.env.DEV
  ? lazy(() =>
      import("../inventory/InventoryPerfPage").then((m) => ({
        default: m.InventoryPerfPage,
      })),
    )
  : null;

function DevFallback() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-canvas p-6 text-[14px] text-fg-muted">
      Loading preview…
    </div>
  );
}

import { AuthProvider, useAuth } from "../auth/AuthContext";
import { AuthGate } from "./AuthGate";
const LiveAuth = lazy(() => import("../auth/LiveAuth"));
const authMode = import.meta.env.VITE_AUTH_MODE ?? "demo";
export function App() {
  const Provider = authMode === "demo" ? AuthProvider : LiveAuth;
  return (
    <BrowserRouter>
      <Suspense fallback={<p role="status">Loading sign-in…</p>}>
        <Provider>
          <AuthGate>
            <SignedInApp />
          </AuthGate>
        </Provider>
      </Suspense>
    </BrowserRouter>
  );
}
function SignedInApp() {
  const user = useAuth().session!.user;
  return user.isDemo ? (
    <RoutesApp />
  ) : (
    <OfflineProvider>
      <RoutesApp />
    </OfflineProvider>
  );
}
function RoutesApp() {
  const live = useOffline();
  const { pathname } = useLocation();
  const { session, isOnline } = useAuth();
  const role = session!.user.role;
  const liveOverview = session!.user.isDemo ? null : (
    <Suspense fallback={<p role="status">Loading cloud records…</p>}>
      <CloudReports
        key={session!.user.id + pathname + role}
        user={session!.user}
      />
    </Suspense>
  );
  const queue = useState(loadSyncState);
  const [snapshot, setSnapshot] = queue;
  const counts = getQueueCounts(snapshot.operations);
  const syncState: SyncState = live
    ? !isOnline
      ? "offline"
      : live.error || live.data?.queue[0]?.blocked
        ? "failed"
        : live.data?.queue.length
          ? "pending"
          : "synced"
    : snapshot.simulatedNetwork === "offline" || !isOnline
      ? "offline"
      : counts.failed ||
          counts.conflicts ||
          snapshot.simulatedNetwork === "server_unavailable"
        ? "failed"
        : counts.pending
          ? "pending"
          : "synced";

  return (
    <PriceVisibilityProvider>
      <CategoryCatalogProvider>
        <CustomFieldCatalogProvider>
          <ProductCatalogProvider routeKey={pathname}>
            <Routes>
              {/* Development-only preview routes (outside app navigation) */}
              {import.meta.env.DEV &&
                DevDesignSystem &&
                DevLogoConcepts &&
                DevLogoFinal &&
                DevBrandingAssets &&
                DevInventoryPerf && (
                  <>
                    <Route
                      path="/dev/design-system"
                      element={
                        <Suspense fallback={<DevFallback />}>
                          <DevDesignSystem />
                        </Suspense>
                      }
                    />
                    <Route
                      path="/dev/logo-concepts"
                      element={
                        <Suspense fallback={<DevFallback />}>
                          <DevLogoConcepts />
                        </Suspense>
                      }
                    />
                    <Route
                      path="/dev/logo-final"
                      element={
                        <Suspense fallback={<DevFallback />}>
                          <DevLogoFinal />
                        </Suspense>
                      }
                    />
                    <Route
                      path="/dev/branding"
                      element={
                        <Suspense fallback={<DevFallback />}>
                          <DevBrandingAssets />
                        </Suspense>
                      }
                    />
                    <Route
                      path="/dev/inventory-perf"
                      element={
                        <Suspense fallback={<DevFallback />}>
                          <DevInventoryPerf />
                        </Suspense>
                      }
                    />
                  </>
                )}

              {/* Primary application shell (persistent nested layout) */}
              <Route
                element={
                  <AppShell
                    syncState={syncState}
                    queueInfo={{
                      pendingCount: live
                        ? (live.data?.queue.length ?? 0)
                        : counts.pending,
                      lastSynced: live
                        ? live.data
                          ? new Date(live.data.synced).toLocaleString("en-IN")
                          : "Not prepared"
                        : snapshot.lastSuccessfulSyncAt
                          ? new Date(
                              snapshot.lastSuccessfulSyncAt,
                            ).toLocaleString("en-IN")
                          : "Never",
                    }}
                    onSyncNow={() => {
                      if (live) {
                        void live.sync(true);
                        return;
                      }
                      if (!navigator.onLine) return;
                      const result = runSimulatedSyncPass({
                        state: snapshot,
                        retryFailedOnly: false,
                      });
                      saveSyncState(result.state);
                      setSnapshot(result.state);
                    }}
                  />
                }
              >
                <Route
                  path="/"
                  element={
                    liveOverview ?? (
                      <HomePage
                        role={role}
                        ownerName={role === "admin" ? "Staff" : "Owner"}
                      />
                    )
                  }
                />
                <Route
                  path="/inventory"
                  element={
                    session!.user.isDemo ? (
                      <InventoryPage role={role} />
                    ) : (
                      <LiveInventory
                        key={session!.user.id}
                        user={session!.user}
                      />
                    )
                  }
                />
                <Route
                  path="/billing"
                  element={
                    <Suspense fallback={<p role="status">Loading billing…</p>}>
                      <BillingRoutePage />
                    </Suspense>
                  }
                />
                <Route
                  path="/sales"
                  element={
                    <Suspense fallback={<p role="status">Loading sales…</p>}>
                      <SalesRoutePage />
                    </Suspense>
                  }
                />
                <Route path="/more" element={<MoreRoutePage role={role} />} />

                {/* Category Management & Details screens (/categories, /categories/:categoryId) */}
                <Route path="/categories" element={<CategoriesPage />} />
                <Route
                  path="/categories/:categoryId"
                  element={<CategoryDetailsPage />}
                />

                {(
                  [
                    "customers",
                    "outstanding",
                    "collections",
                    "payments",
                  ] as const
                ).map((id) => (
                  <Route
                    key={id}
                    path={id === "payments" ? "/payments" : customerPaths[id]}
                    element={
                      <Suspense
                        fallback={<p role="status">Loading customers…</p>}
                      >
                        <CustomerRoutePage
                          section={id === "payments" ? "collections" : id}
                        />
                      </Suspense>
                    }
                  />
                ))}

                {/* Remaining secondary placeholder routes from centralized menuConfig */}
                <Route
                  path="/reports"
                  element={
                    <Suspense fallback={<p role="status">Loading reports…</p>}>
                      {liveOverview ?? <ReportsRoutePage />}
                    </Suspense>
                  }
                />
                <Route
                  path="/sales-returns"
                  element={
                    <Suspense fallback={<p role="status">Loading returns…</p>}>
                      <SalesReturnsRoutePage />
                    </Suspense>
                  }
                />
                <Route
                  path="/staff"
                  element={
                    <Suspense fallback={<p role="status">Loading staff…</p>}>
                      <div className="max-lg:[--staff-bottom:calc(69px+env(safe-area-inset-bottom))]">
                        <p className="mb-3 text-xs text-fg-secondary">
                          Demo only · Use fictional staff details. Permissions
                          apply to this preview only.
                        </p>
                        <StaffApp role="owner" />
                      </div>
                    </Suspense>
                  }
                />
                <Route
                  path="/activity-history"
                  element={
                    <Suspense fallback={<p role="status">Loading activity…</p>}>
                      {liveOverview ?? <ActivityHistoryRoutePage />}
                    </Suspense>
                  }
                />
                <Route
                  path="/sync"
                  element={
                    <Suspense
                      fallback={<p role="status">Loading sync center…</p>}
                    >
                      {live ? (
                        <OfflineCenter />
                      ) : (
                        <SyncCenterPage queue={queue} role={role} />
                      )}
                    </Suspense>
                  }
                />
                <Route
                  path="/backup"
                  element={
                    <Suspense fallback={<p role="status">Loading backups…</p>}>
                      <BackupRoutePage />
                    </Suspense>
                  }
                />
                {["/settings", "/help", "/about"].map((path) => (
                  <Route
                    key={path}
                    path={path}
                    element={
                      <Suspense fallback={<p role="status">Loading…</p>}>
                        <SettingsRoutePage key={path} />
                      </Suspense>
                    }
                  />
                ))}
                {secondaryMenuItems
                  .filter(
                    (item) =>
                      ![
                        "categories",
                        "customers",
                        "payments",
                        "suppliers",
                        "purchases",
                        "reports",
                        "staff-management",
                        "settings",
                        "sync-center",
                        "backup-restore",
                        "help-support",
                        "about",
                        "activity-history",
                        "sales-returns",
                        "stock-adjustments",
                        "damaged-stock",
                      ].includes(item.id),
                  )
                  .map((item) => (
                    <Route
                      key={item.id}
                      path={item.path}
                      element={
                        <SecondaryFeaturePage
                          item={item}
                          fallbackPath="/more"
                        />
                      }
                    />
                  ))}

                {/* Phase 10 Stock Management screens */}
                {(
                  [
                    ["/stock-adjustments", "adjustments"],
                    ["/damaged-stock", "damaged"],
                    ["/stock-movements", "movements"],
                    ["/stock-reconciliation", "reconciliation"],
                  ] as const
                ).map(([path, defaultTab]) => (
                  <Route
                    key={path}
                    path={path}
                    element={
                      <Suspense
                        fallback={
                          <p role="status">Loading stock management…</p>
                        }
                      >
                        <StockManagementRoutePage defaultTab={defaultTab} />
                      </Suspense>
                    }
                  />
                ))}

                {/* Add Product screen (/inventory/new) */}
                <Route
                  path="/inventory/new"
                  element={
                    session!.user.isDemo ? (
                      <AddProductPage userRole={role} />
                    ) : (
                      <LiveInventory
                        key={session!.user.id}
                        user={session!.user}
                      />
                    )
                  }
                />

                {["/suppliers", "/purchases", "/purchases/new"].map((path) => (
                  <Route
                    key={path}
                    path={path}
                    element={
                      <Suspense fallback={<p role="status">Loading…</p>}>
                        <SupplierRoutePage />
                      </Suspense>
                    }
                  />
                ))}
                {/* Product details placeholder route (/inventory/:sku) */}
                <Route
                  path="/inventory/:sku"
                  element={
                    <Suspense fallback={<p>Loading product…</p>}>
                      <ProductRoutePage />
                    </Suspense>
                  }
                />

                {/* Transaction history route (/transactions) — separate from /sales */}
                <Route
                  path="/transactions"
                  element={liveOverview ?? <TransactionHistoryPage />}
                />

                {/* Branded 404 fallback for unknown routes */}
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </ProductCatalogProvider>
        </CustomFieldCatalogProvider>
      </CategoryCatalogProvider>
    </PriceVisibilityProvider>
  );
}
