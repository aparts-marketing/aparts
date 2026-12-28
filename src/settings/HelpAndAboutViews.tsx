import {
  ChevronDown,
  ChevronUp,
  Copy,
  Lock,
  Search,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { BrandLogo } from "../brand";
import { Button } from "../design-system";
import type { UserRole } from "../more/menuConfig";
import { HELP_FAQS, HELP_GUIDES } from "./helpContent";

/* ── Personal Profile (reusable current-user view) ────────────────────────── */

export function PersonalProfileView({ role }: { role: UserRole }) {
  const isOwner = role === "owner";
  return (
    <div className="flex flex-col gap-3">
      <section className="flex items-center gap-3 rounded-xl border border-edge-subtle bg-surface p-4">
        <span className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand-primary-soft text-[18px] font-bold text-fg-brand">
          {isOwner ? "OW" : "EM"}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[16px] font-bold text-fg-primary">
            {isOwner ? "Shop Owner (Demo)" : "Staff Employee (Demo)"}
          </h2>
          <p className="ds-numeric text-[12px] text-fg-muted">
            {isOwner ? "STF-0001 · Owner" : "STF-0002 · Employee"}
          </p>
        </div>
      </section>

      <section className="divide-y divide-edge-subtle rounded-xl border border-edge-subtle bg-surface px-3.5 text-[13px]">
        <div className="flex justify-between py-2.5">
          <span className="text-fg-muted">Assigned Role</span>
          <span className="font-semibold text-fg-primary">
            {isOwner ? "Owner" : "Employee"}
          </span>
        </div>
        <div className="flex justify-between py-2.5">
          <span className="text-fg-muted">Contact</span>
          <span className="text-fg-secondary">Not linked (demo)</span>
        </div>
        <div className="flex justify-between py-2.5">
          <span className="text-fg-muted">Permissions</span>
          <span className="font-medium text-fg-primary">
            {isOwner ? "Full Owner Access" : "Assigned by Owner"}
          </span>
        </div>
      </section>

      <div className="flex items-start gap-2 rounded-lg border border-edge-subtle bg-surface-subtle p-3 text-[12px] text-fg-secondary">
        <Lock size={14} className="mt-0.5 shrink-0" />
        <p>
          Role and permission changes require Owner authority. Sign-in, password
          changes, and device sessions are pending backend authentication.
        </p>
      </div>
    </div>
  );
}

/* ── Help & Support (offline-friendly searchable centre) ──────────────────── */

export function HelpSupportView() {
  const [query, setQuery] = useState("");
  const [openFaqId, setOpenFaqId] = useState<string | null>(
    HELP_FAQS[0]?.id ?? null,
  );

  const filteredGuides = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return HELP_GUIDES;
    return HELP_GUIDES.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q) ||
        g.steps.some((s) => s.toLowerCase().includes(q)),
    );
  }, [query]);

  return (
    <div data-testid="settings-help-view" className="flex flex-col gap-3">
      <div className="relative">
        <Search
          size={16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted"
        />
        <input
          type="search"
          aria-label="Search help guides"
          placeholder="Search help guides..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="ds-focus-ring min-h-touch w-full rounded-lg border border-edge-default bg-surface pl-9 pr-9 text-[14px] text-fg-primary placeholder:text-fg-muted"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear help search"
            onClick={() => setQuery("")}
            className="absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded text-fg-muted"
          >
            <X size={15} />
          </button>
        )}
      </div>

      {filteredGuides.length === 0 ? (
        <div className="rounded-xl border border-dashed border-edge-default bg-surface p-5 text-center text-[13px] text-fg-muted">
          No matching help guides found.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {filteredGuides.map((guide) => (
            <details
              key={guide.id}
              className="group overflow-hidden rounded-xl border border-edge-subtle bg-surface"
            >
              <summary className="ds-focus-ring flex min-h-[50px] cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2.5 text-[13px] font-semibold text-fg-primary">
                <div>
                  <span>{guide.title}</span>
                  <span className="ml-2 text-[11px] font-medium text-fg-muted">
                    {guide.category}
                  </span>
                </div>
                <ChevronDown
                  size={16}
                  className="shrink-0 text-fg-muted transition-transform group-open:rotate-180"
                />
              </summary>
              <div className="border-t border-edge-subtle px-3.5 py-2.5 text-[12px] text-fg-secondary">
                <ol className="list-decimal space-y-1 pl-4 leading-5">
                  {guide.steps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
                {guide.note && (
                  <p className="mt-2 rounded bg-surface-subtle px-2.5 py-1.5 text-[11px] text-fg-muted">
                    Note: {guide.note}
                  </p>
                )}
              </div>
            </details>
          ))}
        </div>
      )}

      <section className="flex flex-col gap-1.5 pt-1">
        <h2 className="px-1 text-[11px] font-bold uppercase tracking-wider text-fg-muted">
          Frequently Asked Questions
        </h2>
        <div className="divide-y divide-edge-subtle overflow-hidden rounded-xl border border-edge-subtle bg-surface">
          {HELP_FAQS.map((faq) => {
            const open = openFaqId === faq.id;
            return (
              <div key={faq.id}>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenFaqId(open ? null : faq.id)}
                  className="ds-focus-ring flex min-h-[48px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-[13px] font-semibold text-fg-primary"
                >
                  <span>{faq.question}</span>
                  {open ? (
                    <ChevronUp size={16} className="shrink-0 text-fg-muted" />
                  ) : (
                    <ChevronDown size={16} className="shrink-0 text-fg-muted" />
                  )}
                </button>
                {open && (
                  <p className="border-t border-edge-subtle bg-surface-subtle/40 px-3.5 py-2.5 text-[12px] leading-5 text-fg-secondary">
                    {faq.answer}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/* ── About APARTS & Safe Diagnostics ──────────────────────────────────────── */

function formatBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes)) return "Unavailable";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AboutApartsView({
  onCopyNotice,
}: {
  onCopyNotice?: (msg: string) => void;
}) {
  const [online, setOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [usageBytes, setUsageBytes] = useState<number | null>(null);
  const [quotaBytes, setQuotaBytes] = useState<number | null>(null);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    if (navigator.storage?.estimate) {
      navigator.storage
        .estimate()
        .then((est) => {
          setUsageBytes(est.usage ?? null);
          setQuotaBytes(est.quota ?? null);
        })
        .catch(() => undefined);
    }
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const hasLocalStorage = (() => {
    try {
      return typeof window !== "undefined" && Boolean(window.localStorage);
    } catch {
      return false;
    }
  })();
  const hasIndexedDb = typeof window !== "undefined" && "indexedDB" in window;

  const copyDiagnostics = async () => {
    const payload = [
      "APARTS Marketing — Diagnostics (No personal or financial data)",
      `Online: ${online ? "Yes" : "No"}`,
      `localStorage available: ${hasLocalStorage ? "Yes" : "No"}`,
      `IndexedDB available: ${hasIndexedDb ? "Yes" : "No"}`,
      `Storage usage: ${formatBytes(usageBytes)}`,
      `Storage quota: ${formatBytes(quotaBytes)}`,
      "Last cloud sync: Not configured",
      "Build mode: Preview / Development",
    ].join("\n");
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(payload);
      }
      onCopyNotice?.("Diagnostic information copied.");
    } catch {
      onCopyNotice?.("Could not copy diagnostics.");
    }
  };

  return (
    <div data-testid="settings-about-view" className="flex flex-col gap-3">
      <section className="flex flex-col items-center gap-2 rounded-xl border border-edge-subtle bg-surface p-5 text-center">
        <BrandLogo variant="light" width={140} />
        <h2 className="text-[16px] font-bold text-fg-primary">
          APARTS Marketing
        </h2>
        <p className="max-w-sm text-[12px] leading-5 text-fg-secondary">
          Mobile-first inventory, billing, customer, supplier, and accounting
          workspace for home appliance spare parts.
        </p>
      </section>

      <section className="divide-y divide-edge-subtle rounded-xl border border-edge-subtle bg-surface px-3.5 text-[12px]">
        <div className="flex items-center justify-between py-2.5">
          <span className="text-fg-muted">Network Status</span>
          <span className="inline-flex items-center gap-1 font-semibold text-fg-primary">
            {online ? <Wifi size={13} /> : <WifiOff size={13} />}
            {online ? "Online" : "Offline"}
          </span>
        </div>
        <div className="flex justify-between py-2.5">
          <span className="text-fg-muted">localStorage</span>
          <span className="font-semibold text-fg-primary">
            {hasLocalStorage ? "Available" : "Unavailable"}
          </span>
        </div>
        <div className="flex justify-between py-2.5">
          <span className="text-fg-muted">IndexedDB</span>
          <span className="font-semibold text-fg-primary">
            {hasIndexedDb ? "Available" : "Unavailable"}
          </span>
        </div>
        <div className="flex justify-between py-2.5">
          <span className="text-fg-muted">Storage Used / Quota</span>
          <span className="ds-numeric font-semibold text-fg-primary">
            {formatBytes(usageBytes)} / {formatBytes(quotaBytes)}
          </span>
        </div>
        <div className="flex justify-between py-2.5">
          <span className="text-fg-muted">Last Cloud Sync</span>
          <span className="text-fg-secondary">Not configured</span>
        </div>
      </section>

      <Button
        variant="outline"
        fullWidth
        leadingIcon={<Copy />}
        onClick={() => void copyDiagnostics()}
      >
        Copy Diagnostic Information
      </Button>

      <section className="rounded-xl border border-edge-subtle bg-surface p-3.5 text-[12px] leading-5 text-fg-secondary">
        <p className="font-bold text-fg-primary">Privacy &amp; Limitations</p>
        <p className="mt-1">
          Preview data is stored locally in your browser without external
          uploads. Diagnostic copy excludes customer data, financial amounts,
          passwords, tokens, and secrets.
        </p>
        <p className="mt-1.5 text-[11px] text-fg-muted">
          Open-source acknowledgements: React, TypeScript, Tailwind CSS, Vite,
          React Router, Dexie, Lucide Icons, Inter font.
        </p>
      </section>
    </div>
  );
}
