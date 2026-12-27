import { Card, StatusBadge } from "../design-system/components";
import { BrandIcon } from "./BrandIcon";
import { BrandLogo } from "./BrandLogo";

const checkerboardStyle = {
  backgroundImage:
    "linear-gradient(45deg, #eef2f6 25%, transparent 25%), linear-gradient(-45deg, #eef2f6 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #eef2f6 75%), linear-gradient(-45deg, transparent 75%, #eef2f6 75%)",
  backgroundSize: "16px 16px",
  backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0px",
  backgroundColor: "#ffffff",
} as const;

const logoAssets = [
  {
    title: "Full Color SVG Logo",
    file: "/branding/aparts-logo-color.svg",
    meta: "Vector SVG · 166×58 · Transparent",
    surface: "light" as const,
  },
  {
    title: "White SVG Logo",
    file: "/branding/aparts-logo-white.svg",
    meta: "Vector SVG · 166×58 · Transparent",
    surface: "dark" as const,
  },
  {
    title: "Monochrome SVG Logo",
    file: "/branding/aparts-logo-mono.svg",
    meta: "Vector SVG · 166×58 · Print-safe",
    surface: "light" as const,
  },
  {
    title: "Transparent PNG Logo",
    file: "/branding/aparts-logo-color.png",
    meta: "PNG RGBA · 996×348 · Transparent",
    surface: "checker" as const,
  },
];

const iconAssets = [
  {
    title: "Standalone SVG Brand Icon",
    file: "/branding/aparts-icon.svg",
    meta: "Vector SVG · 64×64 · Transparent",
    previewSize: 64,
    surface: "checker" as const,
  },
  {
    title: "192×192 PNG App Icon",
    file: "/branding/aparts-icon-192.png",
    meta: "PNG RGBA · 192×192",
    previewSize: 72,
    surface: "checker" as const,
  },
  {
    title: "512×512 PNG App Icon",
    file: "/branding/aparts-icon-512.png",
    meta: "PNG RGBA · 512×512",
    previewSize: 88,
    surface: "checker" as const,
  },
];

export function BrandingAssetsPage() {
  return (
    <div className="min-h-screen bg-canvas text-fg-primary">
      <header className="border-b border-edge-subtle bg-surface">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-7">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <BrandLogo variant="light" width={176} />
              <StatusBadge variant="neutral">Phase 02.3</StatusBadge>
            </div>
            <p className="text-[14px] leading-5 text-fg-secondary">
              Final Branding Assets &amp; Reusable React Components
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge variant="success" dot>
              Final Identity
            </StatusBadge>
            <StatusBadge variant="info" dot>
              No PWA Yet
            </StatusBadge>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-8 sm:gap-10 sm:px-6 sm:py-10">
        {/* 01 / Reusable React Components */}
        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-1 border-b border-edge-subtle pb-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-brand">
              01 / React Components
            </span>
            <h1 className="text-[20px] font-semibold leading-[26px] tracking-[-0.02em] text-fg-primary">
              BrandLogo &amp; BrandIcon
            </h1>
            <p className="text-[14px] leading-5 text-fg-secondary">
              Reusable components supporting custom sizing, light/dark/mono
              surfaces, responsive scaling, and accessible labels.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card padding="md" className="flex flex-col gap-3">
              <div className="flex min-h-[120px] items-center justify-center rounded-lg border border-edge-default bg-surface p-5">
                <BrandLogo variant="light" width={200} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <span className="font-semibold text-fg-primary">
                  &lt;BrandLogo variant=&quot;light&quot; /&gt;
                </span>
                <span className="text-fg-muted">Full color · Responsive</span>
              </div>
            </Card>

            <Card padding="md" className="flex flex-col gap-3">
              <div className="flex min-h-[120px] items-center justify-center rounded-lg border border-[#1e2f46] bg-[#142338] p-5">
                <BrandLogo variant="dark" width={200} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <span className="font-semibold text-fg-primary">
                  &lt;BrandLogo variant=&quot;dark&quot; /&gt;
                </span>
                <span className="text-fg-muted">Dark navy surface</span>
              </div>
            </Card>

            <Card padding="md" className="flex flex-col gap-3">
              <div className="flex min-h-[120px] items-center justify-center rounded-lg border border-[#066353] bg-[#087B67] p-5">
                <BrandLogo variant="white" width={180} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <span className="font-semibold text-fg-primary">
                  &lt;BrandLogo variant=&quot;white&quot; /&gt;
                </span>
                <span className="text-fg-muted">Pure white reversed</span>
              </div>
            </Card>

            <Card padding="md" className="flex flex-col gap-3">
              <div className="flex min-h-[120px] items-center justify-center rounded-lg border border-edge-default bg-surface p-5">
                <BrandLogo variant="mono" width={180} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <span className="font-semibold text-fg-primary">
                  &lt;BrandLogo variant=&quot;mono&quot; /&gt;
                </span>
                <span className="text-fg-muted">
                  Invoice / print monochrome
                </span>
              </div>
            </Card>
          </div>

          <Card padding="md" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold text-fg-primary">
                &lt;BrandIcon /&gt; Sizing &amp; Surfaces
              </h2>
              <code className="font-mono text-[11px] text-fg-muted">
                src/brand/BrandIcon.tsx
              </code>
            </div>
            <div className="flex flex-wrap items-end gap-5 rounded-lg border border-edge-subtle bg-surface-subtle px-4 py-4">
              <div className="flex flex-col items-center gap-1.5">
                <BrandIcon variant="light" size={32} />
                <span className="font-mono text-[11px] text-fg-muted">
                  32px
                </span>
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <BrandIcon variant="light" size={48} />
                <span className="font-mono text-[11px] text-fg-muted">
                  48px
                </span>
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <BrandIcon surface="teal" size={48} />
                <span className="font-mono text-[11px] text-fg-muted">
                  teal
                </span>
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <BrandIcon surface="navy" size={48} />
                <span className="font-mono text-[11px] text-fg-muted">
                  navy
                </span>
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <BrandIcon surface="white" size={48} />
                <span className="font-mono text-[11px] text-fg-muted">
                  white
                </span>
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <BrandIcon surface="mono" size={48} />
                <span className="font-mono text-[11px] text-fg-muted">
                  mono
                </span>
              </div>
            </div>
          </Card>
        </section>

        {/* 02 / Exported Logo Files */}
        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-1 border-b border-edge-subtle pb-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-brand">
              02 / Exported Files
            </span>
            <h2 className="text-[20px] font-semibold leading-[26px] tracking-[-0.02em] text-fg-primary">
              SVG &amp; Transparent PNG Logo Assets
            </h2>
            <p className="text-[14px] leading-5 text-fg-secondary">
              Loaded directly from <code>public/branding/</code> to verify each
              exported file renders properly.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {logoAssets.map((asset) => (
              <Card
                key={asset.file}
                padding="md"
                className="flex flex-col gap-3"
              >
                <div
                  className={`flex min-h-[132px] items-center justify-center rounded-lg border p-5 ${
                    asset.surface === "dark"
                      ? "border-[#1e2f46] bg-[#142338]"
                      : "border-edge-default bg-surface"
                  }`}
                  style={
                    asset.surface === "checker" ? checkerboardStyle : undefined
                  }
                >
                  <img
                    src={asset.file}
                    alt={asset.title}
                    className="h-auto w-[210px] max-w-full"
                  />
                </div>
                <div className="flex flex-col gap-0.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-[14px] font-semibold text-fg-primary">
                      {asset.title}
                    </span>
                    <span className="text-[12px] text-fg-muted">
                      {asset.meta}
                    </span>
                  </div>
                  <code className="truncate font-mono text-[11px] text-fg-secondary">
                    public{asset.file}
                  </code>
                </div>
              </Card>
            ))}
          </div>
        </section>

        {/* 03 / App Icons & Browser Favicon */}
        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-1 border-b border-edge-subtle pb-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-brand">
              03 / Icons &amp; Favicon
            </span>
            <h2 className="text-[20px] font-semibold leading-[26px] tracking-[-0.02em] text-fg-primary">
              App Icons &amp; Integrated Browser Tab Favicon
            </h2>
            <p className="text-[14px] leading-5 text-fg-secondary">
              Standalone SVG icon, 192×192 and 512×512 PNG launcher icons, and
              active SVG/PNG favicons linked in <code>index.html</code>.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {iconAssets.map((asset) => (
              <Card
                key={asset.file}
                padding="md"
                className="flex flex-col gap-3"
              >
                <div
                  className="flex min-h-[132px] items-center justify-center rounded-lg border border-edge-default p-4"
                  style={checkerboardStyle}
                >
                  <img
                    src={asset.file}
                    alt={asset.title}
                    width={asset.previewSize}
                    height={asset.previewSize}
                    className="block"
                  />
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[14px] font-semibold text-fg-primary">
                    {asset.title}
                  </span>
                  <span className="text-[12px] text-fg-muted">
                    {asset.meta}
                  </span>
                  <code className="truncate font-mono text-[11px] text-fg-secondary">
                    public{asset.file}
                  </code>
                </div>
              </Card>
            ))}
          </div>

          <Card padding="md" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[15px] font-semibold text-fg-primary">
                Browser Tab &amp; Favicon Preview
              </h3>
              <span className="text-[12px] text-fg-muted">
                Title: <strong>APARTS Marketing</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="inline-flex max-w-full items-center gap-2.5 rounded-t-lg border border-edge-default bg-surface px-3.5 py-2.5 shadow-xs">
                <img
                  src="/branding/favicon.svg"
                  alt="SVG favicon preview"
                  width={16}
                  height={16}
                  className="shrink-0"
                />
                <span className="truncate text-[13px] font-medium text-fg-primary">
                  APARTS Marketing
                </span>
              </div>

              <div className="inline-flex items-center gap-2 rounded-md border border-edge-subtle bg-surface-subtle px-3 py-2 text-[12px] text-fg-secondary">
                <img
                  src="/branding/favicon.svg"
                  alt="SVG favicon 24px"
                  width={24}
                  height={24}
                />
                <code>public/branding/favicon.svg</code>
              </div>

              <div className="inline-flex items-center gap-2 rounded-md border border-edge-subtle bg-surface-subtle px-3 py-2 text-[12px] text-fg-secondary">
                <img
                  src="/branding/favicon-32.png"
                  alt="PNG favicon 32px"
                  width={24}
                  height={24}
                />
                <code>public/branding/favicon-32.png</code>
              </div>
            </div>
          </Card>
        </section>
      </main>

      <footer className="border-t border-edge-subtle bg-surface">
        <div className="mx-auto flex max-w-5xl flex-col gap-1 px-4 py-5 text-[12px] text-fg-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>APARTS Marketing · Phase 02.3 Final Branding Assets</span>
          <span>Reference pages preserved · No PWA manifest yet</span>
        </div>
      </footer>
    </div>
  );
}
