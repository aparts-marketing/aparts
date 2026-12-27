import { Card, StatusBadge } from "../design-system/components";
import { logoOptions } from "./logos";

function PreviewTile({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div
        className={`flex min-h-[112px] items-center justify-center rounded-lg border px-4 py-5 ${className ?? "border-edge-subtle bg-surface"}`}
      >
        {children}
      </div>
      <span className="text-[12px] font-medium leading-4 text-fg-muted">
        {label}
      </span>
    </div>
  );
}

export function LogoConceptsPage() {
  return (
    <div className="min-h-screen bg-canvas text-fg-primary">
      {/* Minimal Review Header (no app navigation) */}
      <header className="border-b border-edge-subtle bg-surface">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-7">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[22px] font-bold leading-7 tracking-[-0.025em] text-fg-primary sm:text-[26px]">
                Brand Logo Concepts
              </h1>
              <StatusBadge variant="neutral">Phase 02.1</StatusBadge>
            </div>
            <p className="mt-0.5 text-[14px] leading-5 text-fg-secondary">
              APARTS Marketing — Three original vector logo explorations using
              the Phase 01 color palette and typography
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge variant="info" dot>
              Comparison Only
            </StatusBadge>
            <StatusBadge variant="success" dot>
              Original SVG
            </StatusBadge>
          </div>
        </div>
      </header>

      {/* Main Comparison Grid */}
      <main className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-8 sm:gap-10 sm:px-6 sm:py-10">
        {logoOptions.map(
          ({ id, number, name, tagline, rationale, Symbol, Lockup }) => (
            <Card key={id} padding="lg" className="flex flex-col gap-6">
              {/* Option Header */}
              <div className="flex flex-col gap-2 border-b border-edge-subtle pb-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-brand">
                      {number}
                    </span>
                  </div>
                  <h2 className="mt-0.5 text-[20px] font-semibold leading-[26px] tracking-[-0.02em] text-fg-primary">
                    {name}
                  </h2>
                  <p className="mt-0.5 text-[14px] leading-5 text-fg-secondary">
                    {tagline}
                  </p>
                </div>
                <p className="max-w-sm text-[12px] leading-4 text-fg-muted sm:text-right">
                  {rationale}
                </p>
              </div>

              {/* 1. Full Horizontal Logo (Primary Showcase) */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <PreviewTile
                  label="1. Full horizontal logo — White background"
                  className="min-h-[124px] border-edge-default bg-surface"
                >
                  <Lockup theme="light" />
                </PreviewTile>

                <PreviewTile
                  label="5. Dark background version (#142338)"
                  className="min-h-[124px] border-[#1e2f46] bg-[#142338]"
                >
                  <Lockup theme="dark" />
                </PreviewTile>
              </div>

              {/* Secondary Previews Grid */}
              <div className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2 lg:grid-cols-4">
                {/* 2. Standalone Brand Symbol */}
                <PreviewTile
                  label="2. Standalone brand symbol"
                  className="border-edge-subtle bg-surface-subtle"
                >
                  <Symbol size={60} theme="light" />
                </PreviewTile>

                {/* 3. Mobile App Icon Version */}
                <PreviewTile
                  label="3. Mobile app icon (Teal / Navy)"
                  className="border-edge-subtle bg-surface-subtle"
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      className="flex h-14 w-14 items-center justify-center rounded-[14px] bg-[#087B67] shadow-sm"
                      title="Deep Teal app icon"
                    >
                      <Symbol size={34} theme="teal" />
                    </div>
                    <div
                      className="flex h-14 w-14 items-center justify-center rounded-[14px] bg-[#142338] shadow-sm"
                      title="Slate Navy app icon"
                    >
                      <Symbol size={34} theme="dark" />
                    </div>
                  </div>
                </PreviewTile>

                {/* 4. White Background Symbol Version */}
                <PreviewTile
                  label="4. White background version (Symbol)"
                  className="border-edge-default bg-surface"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-14 w-14 items-center justify-center rounded-[14px] border border-edge-default bg-surface">
                      <Symbol size={34} theme="light" />
                    </div>
                    <span className="text-[12px] leading-4 text-fg-secondary">
                      Invoice &amp; card print-safe
                    </span>
                  </div>
                </PreviewTile>

                {/* 6. Small-Size Preview at 32px */}
                <PreviewTile
                  label="6. Small-size preview — 32 × 32 px"
                  className="border-edge-subtle bg-surface-subtle"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-edge-default bg-surface"
                      title="32px on white"
                    >
                      <Symbol size={24} theme="light" />
                    </div>
                    <div
                      className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#087B67]"
                      title="32px teal icon"
                    >
                      <Symbol size={22} theme="teal" />
                    </div>
                    <div
                      className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#142338]"
                      title="32px dark icon"
                    >
                      <Symbol size={22} theme="dark" />
                    </div>
                  </div>
                </PreviewTile>
              </div>
            </Card>
          ),
        )}

        {/* Quick Side-by-Side Comparison Strip */}
        <Card variant="subtle" padding="md">
          <div className="mb-4 flex flex-col gap-0.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-brand">
              Side-by-Side Summary
            </span>
            <h2 className="text-[16px] font-semibold text-fg-primary">
              All three options at 32px app-icon &amp; compact lockup scale
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {logoOptions.map(({ id, number, name, Symbol, Lockup }) => (
              <div
                key={id}
                className="flex flex-col items-start gap-3 rounded-lg border border-edge-subtle bg-surface p-4"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-fg-primary">
                    {number} · {name}
                  </span>
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#087B67]">
                    <Symbol size={20} theme="teal" />
                  </div>
                </div>
                <div className="pt-1">
                  <Lockup theme="light" compact />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </main>

      <footer className="border-t border-edge-subtle bg-surface">
        <div className="mx-auto flex max-w-5xl flex-col gap-1 px-4 py-5 text-[12px] text-fg-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>APARTS Marketing · Phase 02.1 Brand Logo Exploration</span>
          <span>Not yet integrated into the app · Awaiting selection</span>
        </div>
      </footer>
    </div>
  );
}
