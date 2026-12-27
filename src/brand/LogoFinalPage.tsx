import { Search, UserRound } from "lucide-react";
import { Card, StatusBadge } from "../design-system/components";
import { LockupOption3, SymbolOption3 } from "../logo-concepts/logos";
import { ApartsAppIcon, ApartsLogo, ApartsSymbol } from "./ApartsLogo";

const iconSizes = [16, 24, 32, 48, 64] as const;

const refinements = [
  "Preserved the signature custom leading “A” and split-bar geometry.",
  "Preserved Deep Teal (#087B67) and Slate Navy (#1E2F46 / #142338) colors.",
  "Tightened A–P optical spacing and aligned rule flush with wordmark edges.",
  "Increased MARKETING legibility (10.4px, weight 650, balanced spacing).",
  "Increased vertical breathing room between APARTS, rule, and MARKETING.",
  "Strengthened app icon brackets (3.5→4.6), crossbar (5.5→6.2) and flat apex for 16px clarity.",
];

export function LogoFinalPage() {
  return (
    <div className="min-h-screen bg-canvas text-fg-primary">
      {/* Minimal Review Header (no app navigation) */}
      <header className="border-b border-edge-subtle bg-surface">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-7">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[22px] font-bold leading-7 tracking-[-0.025em] text-fg-primary sm:text-[26px]">
                Final Logo Refinement
              </h1>
              <StatusBadge variant="neutral">Phase 02.2</StatusBadge>
            </div>
            <p className="mt-0.5 text-[14px] leading-5 text-fg-secondary">
              Official APARTS Marketing brand identity — Refined Option 03
              Typography-Based Logo
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge variant="success" dot>
              Selected: Option 03
            </StatusBadge>
            <StatusBadge variant="info" dot>
              Transparent SVG
            </StatusBadge>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-8 sm:gap-10 sm:px-6 sm:py-10">
        {/* 1. Original Option 03 vs Refined Version */}
        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-1 border-b border-edge-subtle pb-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-brand">
              01 / Comparison
            </span>
            <h2 className="text-[20px] font-semibold leading-[26px] tracking-[-0.02em] text-fg-primary">
              Original Option 03 vs Refined Version
            </h2>
            <p className="text-[14px] leading-5 text-fg-secondary">
              Subtle typographic and stroke-weight refinements keeping the
              selected identity intact.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card
              variant="outlined"
              padding="md"
              className="flex flex-col gap-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold uppercase tracking-[0.05em] text-fg-muted">
                  Original (Phase 02.1)
                </span>
                <StatusBadge variant="neutral">Before</StatusBadge>
              </div>
              <div className="flex min-h-[124px] items-center justify-center rounded-lg border border-edge-subtle bg-surface px-4 py-5">
                <LockupOption3 theme="light" />
              </div>
              <div className="flex items-center justify-between gap-3 rounded-lg border border-edge-subtle bg-surface-subtle px-4 py-3">
                <span className="text-[12px] text-fg-secondary">
                  Original symbol (32px &amp; 16px)
                </span>
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#087B67]">
                    <SymbolOption3 size={28} theme="teal" />
                  </div>
                  <div className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#087B67]">
                    <SymbolOption3 size={22} theme="teal" />
                  </div>
                  <div className="flex h-4 w-4 items-center justify-center rounded-[4px] bg-[#087B67]">
                    <SymbolOption3 size={12} theme="teal" />
                  </div>
                </div>
              </div>
            </Card>

            <Card
              padding="md"
              className="flex flex-col gap-4 border-brand-primary-border"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold uppercase tracking-[0.05em] text-fg-brand">
                  Refined (Official v1)
                </span>
                <StatusBadge variant="success" dot>
                  After
                </StatusBadge>
              </div>
              <div className="flex min-h-[124px] items-center justify-center rounded-lg border border-edge-subtle bg-surface px-4 py-5">
                <ApartsLogo variant="light" width={200} />
              </div>
              <div className="flex items-center justify-between gap-3 rounded-lg border border-edge-subtle bg-surface-subtle px-4 py-3">
                <span className="text-[12px] text-fg-secondary">
                  Refined symbol (32px &amp; 16px)
                </span>
                <div className="flex items-center gap-3">
                  <ApartsAppIcon surface="teal" size={40} />
                  <ApartsAppIcon surface="teal" size={32} />
                  <ApartsAppIcon surface="teal" size={16} />
                </div>
              </div>
            </Card>
          </div>

          <Card variant="subtle" padding="md">
            <h3 className="mb-2.5 text-[14px] font-semibold text-fg-primary">
              Refinement Summary
            </h3>
            <ul className="grid grid-cols-1 gap-x-6 gap-y-1.5 text-[13px] leading-5 text-fg-secondary sm:grid-cols-2">
              {refinements.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-primary"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </Card>
        </section>

        {/* 2. White, Dark Navy & Monochrome Versions */}
        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-1 border-b border-edge-subtle pb-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-brand">
              02 / Surface Variants
            </span>
            <h2 className="text-[20px] font-semibold leading-[26px] tracking-[-0.02em] text-fg-primary">
              Light, Dark Navy &amp; Monochrome
            </h2>
            <p className="text-[14px] leading-5 text-fg-secondary">
              Transparent SVG backgrounds verified for web headers, dark
              surfaces, invoices, stamps, and thermal receipts.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card padding="md" className="flex flex-col gap-2">
              <div className="flex min-h-[144px] items-center justify-center rounded-lg border border-edge-default bg-surface px-5 py-6">
                <ApartsLogo variant="light" width={220} />
              </div>
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="font-semibold text-fg-primary">
                  White Background (#FFFFFF)
                </span>
                <code className="font-mono text-fg-muted">
                  variant=&quot;light&quot;
                </code>
              </div>
            </Card>

            <Card padding="md" className="flex flex-col gap-2">
              <div className="flex min-h-[144px] items-center justify-center rounded-lg border border-[#1e2f46] bg-[#142338] px-5 py-6">
                <ApartsLogo variant="dark" width={220} />
              </div>
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="font-semibold text-fg-primary">
                  Dark Navy Background (#142338)
                </span>
                <code className="font-mono text-fg-muted">
                  variant=&quot;dark&quot;
                </code>
              </div>
            </Card>

            <Card padding="md" className="flex flex-col gap-2">
              <div className="flex min-h-[144px] items-center justify-center rounded-lg border border-edge-default bg-surface px-5 py-6">
                <ApartsLogo variant="mono-dark" width={220} />
              </div>
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="font-semibold text-fg-primary">
                  Monochrome Black (Print / Invoice)
                </span>
                <code className="font-mono text-fg-muted">
                  variant=&quot;mono-dark&quot;
                </code>
              </div>
            </Card>

            <Card padding="md" className="flex flex-col gap-2">
              <div className="flex min-h-[144px] items-center justify-center rounded-lg border border-[#111827] bg-[#111827] px-5 py-6">
                <ApartsLogo variant="mono-light" width={220} />
              </div>
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="font-semibold text-fg-primary">
                  Monochrome White (Reversed)
                </span>
                <code className="font-mono text-fg-muted">
                  variant=&quot;mono-light&quot;
                </code>
              </div>
            </Card>
          </div>
        </section>

        {/* 3. Standalone App Icon & Size Scale */}
        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-1 border-b border-edge-subtle pb-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-brand">
              03 / App Icon &amp; Scalability
            </span>
            <h2 className="text-[20px] font-semibold leading-[26px] tracking-[-0.02em] text-fg-primary">
              Standalone Mobile App Icon &amp; Size Scale
            </h2>
            <p className="text-[14px] leading-5 text-fg-secondary">
              Rendered at exact 1:1 pixel dimensions across 16px, 24px, 32px,
              48px, and 64px to confirm sharp edges at every scale.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card padding="md" className="flex flex-col gap-4">
              <h3 className="text-[14px] font-semibold text-fg-primary">
                App Icon Variants
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col items-center gap-2 rounded-lg border border-edge-subtle bg-surface-subtle p-4">
                  <ApartsAppIcon surface="teal" size={64} />
                  <span className="text-[12px] font-medium text-fg-secondary">
                    Primary Teal
                  </span>
                </div>
                <div className="flex flex-col items-center gap-2 rounded-lg border border-edge-subtle bg-surface-subtle p-4">
                  <ApartsAppIcon surface="navy" size={64} />
                  <span className="text-[12px] font-medium text-fg-secondary">
                    Dark Navy
                  </span>
                </div>
                <div className="flex flex-col items-center gap-2 rounded-lg border border-edge-subtle bg-surface-subtle p-4">
                  <ApartsAppIcon surface="white" size={64} />
                  <span className="text-[12px] font-medium text-fg-secondary">
                    Light Outline
                  </span>
                </div>
                <div className="flex flex-col items-center gap-2 rounded-lg border border-edge-subtle bg-surface-subtle p-4">
                  <ApartsAppIcon surface="mono" size={64} />
                  <span className="text-[12px] font-medium text-fg-secondary">
                    Monochrome
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-edge-subtle pt-3">
                <span className="text-[12px] text-fg-muted">
                  Raw symbol (no box)
                </span>
                <div className="flex items-center gap-3">
                  <ApartsSymbol variant="light" size={28} />
                  <ApartsSymbol variant="mono-dark" size={28} />
                </div>
              </div>
            </Card>

            <Card padding="md" className="flex flex-col gap-5 lg:col-span-2">
              <div className="flex flex-col gap-0.5">
                <h3 className="text-[14px] font-semibold text-fg-primary">
                  Size Scale — 16px to 64px
                </h3>
                <p className="text-[12px] text-fg-muted">
                  Favicon (16px), toolbar (24px), notification/list (32px),
                  Android shortcut (48px), launcher preview (64px).
                </p>
              </div>

              <div className="flex flex-col gap-4">
                {(["teal", "navy", "white"] as const).map((surface) => (
                  <div
                    key={surface}
                    className="flex flex-col gap-2 rounded-lg border border-edge-subtle bg-surface-subtle px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <span className="w-20 text-[12px] font-semibold capitalize text-fg-secondary">
                      {surface}
                    </span>
                    <div className="flex flex-wrap items-end gap-4 sm:gap-5">
                      {iconSizes.map((px) => (
                        <div
                          key={px}
                          className="flex flex-col items-center gap-1.5"
                        >
                          <ApartsAppIcon surface={surface} size={px} />
                          <span className="ds-numeric font-mono text-[11px] font-medium text-fg-muted">
                            {px}px
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </section>

        {/* 4. Sample Mobile App Header */}
        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-1 border-b border-edge-subtle pb-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-brand">
              04 / In-Context Preview
            </span>
            <h2 className="text-[20px] font-semibold leading-[26px] tracking-[-0.02em] text-fg-primary">
              Sample Mobile App Header
            </h2>
            <p className="text-[14px] leading-5 text-fg-secondary">
              Preview showing how the refined logo reads inside a compact 360px
              Android mobile header bar (light and dark).
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Light Mobile Header Mock */}
            <Card padding="md" className="flex flex-col gap-3">
              <div className="mx-auto w-full max-w-[360px] overflow-hidden rounded-xl border border-edge-default bg-canvas shadow-sm">
                {/* Simulated compact status bar strip */}
                <div className="flex items-center justify-between bg-surface px-4 pt-2 pb-1 text-[11px] font-medium text-fg-muted">
                  <span>9:41</span>
                  <span>Mobile Header · 360px</span>
                </div>
                {/* Header bar */}
                <div className="flex min-h-[56px] items-center justify-between border-b border-edge-subtle bg-surface px-4 py-2">
                  <ApartsLogo variant="light" width={128} />
                  <div className="flex items-center gap-1">
                    <span
                      className="inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-secondary"
                      aria-hidden="true"
                    >
                      <Search size={19} strokeWidth={1.9} />
                    </span>
                    <span
                      className="inline-flex h-touch w-touch items-center justify-center rounded-full border border-edge-subtle bg-surface-subtle text-fg-secondary"
                      aria-hidden="true"
                    >
                      <UserRound size={18} strokeWidth={1.9} />
                    </span>
                  </div>
                </div>
                <div className="px-4 py-6 text-center text-[12px] text-fg-muted">
                  Application screen content area (not built yet)
                </div>
              </div>
              <span className="text-center text-[12px] text-fg-muted">
                Light header — crisp teal/navy wordmark at 128px width
              </span>
            </Card>

            {/* Dark Mobile Header Mock */}
            <Card padding="md" className="flex flex-col gap-3">
              <div className="mx-auto w-full max-w-[360px] overflow-hidden rounded-xl border border-edge-default bg-canvas shadow-sm">
                <div className="flex items-center justify-between bg-[#142338] px-4 pt-2 pb-1 text-[11px] font-medium text-[#94a3b8]">
                  <span>9:41</span>
                  <span>Mobile Header · 360px</span>
                </div>
                <div className="flex min-h-[56px] items-center justify-between bg-[#142338] px-4 py-2">
                  <ApartsLogo variant="dark" width={128} />
                  <div className="flex items-center gap-1">
                    <span
                      className="inline-flex h-touch w-touch items-center justify-center rounded-md text-[#e2e8f0]"
                      aria-hidden="true"
                    >
                      <Search size={19} strokeWidth={1.9} />
                    </span>
                    <span
                      className="inline-flex h-touch w-touch items-center justify-center rounded-full border border-[#2c425e] bg-[#1e2f46] text-[#e2e8f0]"
                      aria-hidden="true"
                    >
                      <UserRound size={18} strokeWidth={1.9} />
                    </span>
                  </div>
                </div>
                <div className="px-4 py-6 text-center text-[12px] text-fg-muted">
                  Application screen content area (not built yet)
                </div>
              </div>
              <span className="text-center text-[12px] text-fg-muted">
                Dark header — white &amp; mint accent wordmark on #142338
              </span>
            </Card>
          </div>
        </section>
      </main>

      <footer className="border-t border-edge-subtle bg-surface">
        <div className="mx-auto flex max-w-5xl flex-col gap-1 px-4 py-5 text-[12px] text-fg-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>APARTS Marketing · Phase 02.2 Final Logo Refinement</span>
          <span>Reusable component ready in src/brand/ApartsLogo.tsx</span>
        </div>
      </footer>
    </div>
  );
}
