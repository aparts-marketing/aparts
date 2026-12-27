import { useState, type ReactNode } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Info,
  Package,
  Plus,
  Printer,
  Search,
  SlidersHorizontal,
  Tag,
  XCircle,
} from "lucide-react";
import {
  Button,
  Card,
  Dropdown,
  SearchInput,
  StatusBadge,
  TextInput,
} from "./components";

/* ── Preview Data ─────────────────────────────────────────────────────────── */

type Swatch = {
  name: string;
  token: string;
  hex: string;
  usage: string;
  lightBorder?: boolean;
};

const brandSwatches: Swatch[] = [
  {
    name: "Primary",
    token: "--ds-brand-primary",
    hex: "#087B67",
    usage: "Primary actions, focus & key highlights",
  },
  {
    name: "Primary Hover",
    token: "--ds-brand-primary-hover",
    hex: "#066353",
    usage: "Pressed/hover primary controls",
  },
  {
    name: "Primary Soft",
    token: "--ds-brand-primary-soft",
    hex: "#E6F4F0",
    usage: "Tinted highlights & active states",
    lightBorder: true,
  },
  {
    name: "Brand Accent",
    token: "--ds-brand-accent",
    hex: "#81E7BB",
    usage: "Logo mark accent only",
    lightBorder: true,
  },
];

const secondarySwatches: Swatch[] = [
  {
    name: "Secondary",
    token: "--ds-secondary",
    hex: "#1E2F46",
    usage: "Secondary buttons & strong accents",
  },
  {
    name: "Secondary Hover",
    token: "--ds-secondary-hover",
    hex: "#142235",
    usage: "Hover state for secondary controls",
  },
  {
    name: "Secondary Soft",
    token: "--ds-secondary-soft",
    hex: "#EEF2F6",
    usage: "Subtle neutral container fill",
    lightBorder: true,
  },
];

const neutralSwatches: Swatch[] = [
  {
    name: "Canvas",
    token: "--ds-bg-canvas",
    hex: "#F5F7F9",
    usage: "Page background",
    lightBorder: true,
  },
  {
    name: "Subtle BG",
    token: "--ds-bg-subtle",
    hex: "#ECF0F4",
    usage: "Inset strips & controls",
    lightBorder: true,
  },
  {
    name: "Surface",
    token: "--ds-surface-default",
    hex: "#FFFFFF",
    usage: "Cards, inputs & sheets",
    lightBorder: true,
  },
  {
    name: "Surface Subtle",
    token: "--ds-surface-subtle",
    hex: "#F8FAFC",
    usage: "Secondary card panels",
    lightBorder: true,
  },
  {
    name: "Text Primary",
    token: "--ds-text-primary",
    hex: "#142338",
    usage: "Headings, prices & body",
  },
  {
    name: "Text Secondary",
    token: "--ds-text-secondary",
    hex: "#475569",
    usage: "Supporting copy & labels",
  },
  {
    name: "Text Muted",
    token: "--ds-text-muted",
    hex: "#64748B",
    usage: "Captions, SKU & helpers",
  },
  {
    name: "Border Subtle",
    token: "--ds-border-subtle",
    hex: "#E7EDF2",
    usage: "Dividers & default cards",
    lightBorder: true,
  },
  {
    name: "Border Default",
    token: "--ds-border-default",
    hex: "#D2DBE4",
    usage: "Inputs & outline buttons",
    lightBorder: true,
  },
  {
    name: "Border Strong",
    token: "--ds-border-strong",
    hex: "#B4C1CE",
    usage: "Hover & emphasized edges",
  },
];

const semanticSwatches = [
  {
    name: "Success",
    role: "In stock, Paid, Confirmed",
    solid: "#0F7B4C",
    soft: "#E6F6EE",
    border: "#A8DFC4",
    text: "#0A5C38",
    token: "--ds-success-*",
  },
  {
    name: "Warning",
    role: "Low stock, Partial, Below cost",
    solid: "#B45309",
    soft: "#FEF4E6",
    border: "#F3CD96",
    text: "#8C3D06",
    token: "--ds-warning-*",
  },
  {
    name: "Error",
    role: "Out of stock, Unpaid, Validation",
    solid: "#C0322E",
    soft: "#FDECEB",
    border: "#F2B7B5",
    text: "#99211E",
    token: "--ds-error-*",
  },
  {
    name: "Information",
    role: "Manual level, Notice, Pending",
    solid: "#1D5BBF",
    soft: "#EAF2FF",
    border: "#B6CEF4",
    text: "#164694",
    token: "--ds-info-*",
  },
];

const spacingScale = [
  { token: "--ds-space-1", px: "4px", rem: "0.25rem", width: 4 },
  { token: "--ds-space-2", px: "8px", rem: "0.5rem", width: 8 },
  { token: "--ds-space-3", px: "12px", rem: "0.75rem", width: 12 },
  { token: "--ds-space-4", px: "16px", rem: "1rem", width: 16 },
  { token: "--ds-space-5", px: "20px", rem: "1.25rem", width: 20 },
  { token: "--ds-space-6", px: "24px", rem: "1.5rem", width: 24 },
  { token: "--ds-space-8", px: "32px", rem: "2rem", width: 32 },
  { token: "--ds-space-10", px: "40px", rem: "2.5rem", width: 40 },
  { token: "--ds-space-12", px: "48px", rem: "3rem", width: 48 },
];

const radiusScale = [
  { name: "xs", token: "--ds-radius-xs", value: "4px", cls: "rounded-xs" },
  { name: "sm", token: "--ds-radius-sm", value: "6px", cls: "rounded-sm" },
  {
    name: "md",
    token: "--ds-radius-md",
    value: "8px",
    cls: "rounded-md",
    note: "Buttons & inputs",
  },
  {
    name: "lg",
    token: "--ds-radius-lg",
    value: "12px",
    cls: "rounded-lg",
    note: "Cards",
  },
  {
    name: "xl",
    token: "--ds-radius-xl",
    value: "16px",
    cls: "rounded-xl",
    note: "Sheets & dialogs",
  },
  {
    name: "full",
    token: "--ds-radius-full",
    value: "9999px",
    cls: "rounded-full",
    note: "Badges",
  },
];

const shadowScale = [
  {
    name: "None",
    token: "--ds-shadow-none",
    usage: "Flat & subtle surfaces",
    cls: "shadow-none",
  },
  {
    name: "XS",
    token: "--ds-shadow-xs",
    usage: "Buttons & form controls",
    cls: "shadow-xs",
  },
  {
    name: "SM",
    token: "--ds-shadow-sm",
    usage: "Default cards",
    cls: "shadow-sm",
  },
  {
    name: "MD",
    token: "--ds-shadow-md",
    usage: "Menus & popovers",
    cls: "shadow-md",
  },
];

const iconSizes = [
  { name: "xs", token: "--ds-icon-xs", px: 14, note: "Badges" },
  { name: "sm", token: "--ds-icon-sm", px: 16, note: "Compact labels" },
  { name: "md", token: "--ds-icon-md", px: 18, note: "Buttons & inputs" },
  { name: "lg", token: "--ds-icon-lg", px: 20, note: "Section headers" },
  { name: "xl", token: "--ds-icon-xl", px: 24, note: "Empty states" },
];

const categoryOptions = [
  { value: "", label: "All appliance categories" },
  { value: "pressure-cooker", label: "Pressure Cookers" },
  { value: "gas-stove", label: "Gas Stoves" },
  { value: "washing-machine", label: "Washing Machines" },
  { value: "refrigerator", label: "Refrigerators" },
  { value: "other", label: "Other Home Appliances" },
];

const samplePrices = [
  { label: "Brass Burner – Large", qty: "24 pcs", rate: "₹280" },
  { label: "Cooker Gasket – 5L", qty: "4 pcs", rate: "₹120" },
  { label: "Drain Pump Motor", qty: "12 pcs", rate: "₹1,450.50" },
  { label: "Fridge Compressor", qty: "2 pcs", rate: "₹24,800" },
];

/* ── Section Helper ───────────────────────────────────────────────────────── */

function Section({
  index,
  title,
  description,
  children,
}: {
  index: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-1 border-b border-edge-subtle pb-3">
        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-brand">
          {index}
        </span>
        <h2 className="text-[20px] font-semibold leading-[26px] tracking-[-0.02em] text-fg-primary">
          {title}
        </h2>
        <p className="text-[14px] leading-5 text-fg-secondary">{description}</p>
      </div>
      {children}
    </section>
  );
}

function SwatchCard({ swatch }: { swatch: Swatch }) {
  return (
    <div className="overflow-hidden rounded-lg border border-edge-subtle bg-surface">
      <div
        className={`h-14 w-full ${swatch.lightBorder ? "border-b border-edge-subtle" : ""}`}
        style={{ backgroundColor: swatch.hex }}
        aria-hidden="true"
      />
      <div className="flex flex-col gap-0.5 p-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[13px] font-semibold text-fg-primary">
            {swatch.name}
          </span>
          <span className="ds-numeric font-mono text-[11px] font-medium text-fg-secondary">
            {swatch.hex}
          </span>
        </div>
        <code className="truncate font-mono text-[11px] text-fg-muted">
          {swatch.token}
        </code>
        <p className="pt-0.5 text-[12px] leading-4 text-fg-secondary">
          {swatch.usage}
        </p>
      </div>
    </div>
  );
}

/* ── Main Preview Page ────────────────────────────────────────────────────── */

export function DesignSystemPage() {
  const [searchValue, setSearchValue] = useState("Brass Burner");
  const [itemName, setItemName] = useState("Cooker Gasket – 5L");
  const [priceValue, setPriceValue] = useState("120.00");
  const [category, setCategory] = useState("gas-stove");

  return (
    <div className="min-h-screen bg-canvas text-fg-primary">
      {/* Minimal Preview Header (no app navigation) */}
      <header className="border-b border-edge-subtle bg-surface">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-7">
          <div className="flex items-center gap-3.5">
            <img
              src="/logo.svg"
              alt="APARTS Marketing"
              className="h-11 w-11 shrink-0 rounded-lg"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[22px] font-bold leading-7 tracking-[-0.025em] text-fg-primary sm:text-[26px]">
                  APARTS Marketing
                </h1>
                <StatusBadge variant="neutral">Phase 01</StatusBadge>
              </div>
              <p className="text-[14px] leading-5 text-fg-secondary">
                Design System — Visual Identity, Tokens &amp; Core Components
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge variant="info" dot>
              Light Theme
            </StatusBadge>
            <StatusBadge variant="success" dot>
              44px Min Target
            </StatusBadge>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex max-w-5xl flex-col gap-10 px-4 py-8 sm:gap-12 sm:px-6 sm:py-10">
        {/* 01 / Color Palette */}
        <Section
          index="01 / Color Palette"
          title="Colors"
          description="Deep teal brand anchor paired with slate navy secondary and crisp neutral surfaces for legibility in bright shop lighting."
        >
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-2.5">
              <h3 className="text-[14px] font-semibold text-fg-primary">
                Primary Brand
              </h3>
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
                {brandSwatches.map((s) => (
                  <SwatchCard key={s.token} swatch={s} />
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <h3 className="text-[14px] font-semibold text-fg-primary">
                Secondary
              </h3>
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3">
                {secondarySwatches.map((s) => (
                  <SwatchCard key={s.token} swatch={s} />
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <h3 className="text-[14px] font-semibold text-fg-primary">
                Backgrounds, Surfaces, Text &amp; Borders
              </h3>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
                {neutralSwatches.map((s) => (
                  <SwatchCard key={s.token} swatch={s} />
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <h3 className="text-[14px] font-semibold text-fg-primary">
                Semantic Status
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {semanticSwatches.map((item) => (
                  <Card key={item.name} variant="outlined" padding="sm">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[14px] font-semibold text-fg-primary">
                          {item.name}
                        </div>
                        <p className="text-[12px] text-fg-secondary">
                          {item.role}
                        </p>
                        <code className="font-mono text-[11px] text-fg-muted">
                          {item.token}
                        </code>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span
                          className="h-8 w-8 rounded-sm border"
                          style={{
                            backgroundColor: item.soft,
                            borderColor: item.border,
                          }}
                          title={`Soft ${item.soft}`}
                        />
                        <span
                          className="h-8 w-8 rounded-sm"
                          style={{ backgroundColor: item.solid }}
                          title={`Solid ${item.solid}`}
                        />
                        <span
                          className="h-8 w-8 rounded-sm"
                          style={{ backgroundColor: item.text }}
                          title={`Text ${item.text}`}
                        />
                      </div>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 border-t border-edge-subtle pt-2 font-mono text-[11px] text-fg-muted">
                      <span>soft {item.soft}</span>
                      <span>solid {item.solid}</span>
                      <span>text {item.text}</span>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          </div>
        </Section>

        {/* 02 / Typography */}
        <Section
          index="02 / Typography"
          title="Typography & Numerals"
          description="Inter Variable (free, open-source, bundled offline) with tabular numerals so rupee prices and stock quantities align cleanly."
        >
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2" padding="md">
              <div className="flex flex-col divide-y divide-edge-subtle">
                <div className="flex flex-col gap-1 pb-3.5 sm:flex-row sm:items-baseline sm:justify-between">
                  <span className="text-[24px] font-bold leading-[30px] tracking-[-0.025em] text-fg-primary sm:text-[28px] sm:leading-[34px]">
                    Display / Page Title
                  </span>
                  <span className="font-mono text-[11px] text-fg-muted">
                    24/30 · 700 · −0.025em
                  </span>
                </div>
                <div className="flex flex-col gap-1 py-3.5 sm:flex-row sm:items-baseline sm:justify-between">
                  <span className="text-[20px] font-semibold leading-[26px] tracking-[-0.02em] text-fg-primary">
                    Section Heading (H2)
                  </span>
                  <span className="font-mono text-[11px] text-fg-muted">
                    20/26 · 600 · −0.02em
                  </span>
                </div>
                <div className="flex flex-col gap-1 py-3.5 sm:flex-row sm:items-baseline sm:justify-between">
                  <span className="text-[16px] font-semibold leading-[22px] tracking-[-0.01em] text-fg-primary">
                    Card Title (H3)
                  </span>
                  <span className="font-mono text-[11px] text-fg-muted">
                    16/22 · 600 · −0.01em
                  </span>
                </div>
                <div className="flex flex-col gap-1 py-3.5 sm:flex-row sm:items-baseline sm:justify-between">
                  <span className="text-[16px] leading-6 text-fg-primary">
                    Body Large — Comfortable mobile reading &amp; input text
                  </span>
                  <span className="font-mono text-[11px] text-fg-muted">
                    16/24 · 400
                  </span>
                </div>
                <div className="flex flex-col gap-1 py-3.5 sm:flex-row sm:items-baseline sm:justify-between">
                  <span className="text-[14px] leading-5 text-fg-secondary">
                    Body Default — Everyday descriptions and metadata
                  </span>
                  <span className="font-mono text-[11px] text-fg-muted">
                    14/20 · 400
                  </span>
                </div>
                <div className="flex flex-col gap-1 py-3.5 sm:flex-row sm:items-baseline sm:justify-between">
                  <span className="text-[13px] font-medium leading-[18px] text-fg-primary">
                    Label — Form field and compact row labels
                  </span>
                  <span className="font-mono text-[11px] text-fg-muted">
                    13/18 · 500
                  </span>
                </div>
                <div className="flex flex-col gap-1 py-3.5 sm:flex-row sm:items-baseline sm:justify-between">
                  <span className="text-[12px] leading-4 text-fg-muted">
                    Caption — Helper hints, SKU codes and timestamps
                  </span>
                  <span className="font-mono text-[11px] text-fg-muted">
                    12/16 · 400
                  </span>
                </div>
                <div className="flex flex-col gap-1 pt-3.5 sm:flex-row sm:items-baseline sm:justify-between">
                  <span className="text-[11px] font-semibold uppercase leading-[14px] tracking-[0.06em] text-fg-brand">
                    Overline / Eyebrow Label
                  </span>
                  <span className="font-mono text-[11px] text-fg-muted">
                    11/14 · 600 · +0.06em
                  </span>
                </div>
              </div>
            </Card>

            <Card padding="md" className="flex flex-col justify-between gap-5">
              <div className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-brand">
                  Tabular Numerals (INR ₹)
                </span>
                <div className="ds-numeric text-[28px] font-bold leading-8 tracking-[-0.02em] text-fg-primary">
                  ₹26,650.50
                </div>
                <span className="text-[12px] text-fg-muted">
                  Hero total · 28/32 · 700 · tabular-nums
                </span>
              </div>

              <div className="flex flex-col divide-y divide-edge-subtle rounded-md border border-edge-subtle bg-surface-subtle">
                {samplePrices.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-3 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium text-fg-primary">
                        {row.label}
                      </div>
                      <div className="ds-numeric text-[12px] font-medium text-fg-muted">
                        {row.qty}
                      </div>
                    </div>
                    <div className="ds-numeric shrink-0 text-[15px] font-semibold text-fg-primary">
                      {row.rate}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </Section>

        {/* 03 / Basic Components */}
        <Section
          index="03 / Core Components"
          title="Basic Components"
          description="Accessible, reusable primitives designed for single-hand Android Chrome operation with a strict 44px minimum touch target."
        >
          <div className="flex flex-col gap-4">
            {/* Buttons */}
            <Card padding="md">
              <div className="mb-4 flex flex-col gap-0.5">
                <h3 className="text-[16px] font-semibold text-fg-primary">
                  Buttons
                </h3>
                <p className="text-[13px] text-fg-secondary">
                  Primary, secondary, outline and disabled states. All enforce
                  44px minimum height and crisp focus rings.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="primary">Primary Action</Button>
                <Button variant="secondary">Secondary Action</Button>
                <Button variant="outline">Outline Action</Button>
                <Button variant="primary" disabled>
                  Disabled
                </Button>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-edge-subtle pt-4">
                <Button variant="primary" leadingIcon={<Plus />}>
                  Add Item
                </Button>
                <Button
                  variant="outline"
                  leadingIcon={<SlidersHorizontal />}
                  trailingIcon={<ChevronRight />}
                >
                  Filter Options
                </Button>
                <Button variant="secondary" leadingIcon={<Printer />}>
                  Save Summary
                </Button>
                <Button variant="outline" disabled>
                  Unavailable
                </Button>
              </div>
              <div className="mt-4 max-w-sm border-t border-edge-subtle pt-4">
                <Button variant="primary" fullWidth leadingIcon={<Plus />}>
                  Full-Width Mobile Action
                </Button>
              </div>
            </Card>

            {/* Form Inputs */}
            <Card padding="md">
              <div className="mb-4 flex flex-col gap-0.5">
                <h3 className="text-[16px] font-semibold text-fg-primary">
                  Inputs &amp; Dropdown
                </h3>
                <p className="text-[13px] text-fg-secondary">
                  16px text on mobile prevents browser auto-zoom. Clear borders
                  and persistent labels keep forms fast to scan.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <TextInput
                  label="Part name"
                  required
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="e.g. Brass Burner – Small"
                  helperText="Enter the standard name used at the counter."
                />
                <TextInput
                  label="Unit price"
                  prefix="₹"
                  suffix="per pc"
                  inputMode="decimal"
                  className="ds-numeric"
                  value={priceValue}
                  onChange={(e) => setPriceValue(e.target.value)}
                  placeholder="0.00"
                  helperText="Supports up to two decimal places."
                />
                <SearchInput
                  label="Search input"
                  value={searchValue}
                  onChange={setSearchValue}
                  placeholder="Search part name or SKU"
                />
                <Dropdown
                  label="Appliance category"
                  options={categoryOptions}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  helperText="Select the primary appliance group."
                />
                <TextInput
                  label="Validation error state"
                  prefix="₹"
                  defaultValue="-40"
                  error="Enter a non-negative price in rupees."
                />
                <TextInput
                  label="Disabled input"
                  defaultValue="AP-1001"
                  disabled
                  helperText="SKU is generated automatically."
                />
              </div>
            </Card>

            {/* Status Badges */}
            <Card padding="md">
              <div className="mb-4 flex flex-col gap-0.5">
                <h3 className="text-[16px] font-semibold text-fg-primary">
                  Status Badges
                </h3>
                <p className="text-[13px] text-fg-secondary">
                  Pair color with concise text and optional dots/icons so status
                  never depends on color alone.
                </p>
              </div>
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge variant="success" dot>
                    In Stock · 24 pcs
                  </StatusBadge>
                  <StatusBadge variant="warning" dot>
                    Low Stock · 4 pcs
                  </StatusBadge>
                  <StatusBadge variant="error" dot>
                    Out of Stock
                  </StatusBadge>
                  <StatusBadge variant="info" dot>
                    Manual Level · High
                  </StatusBadge>
                  <StatusBadge variant="neutral" dot>
                    Unset
                  </StatusBadge>
                </div>
                <div className="flex flex-wrap items-center gap-2 border-t border-edge-subtle pt-3">
                  <StatusBadge variant="success" icon={<CheckCircle2 />}>
                    Paid
                  </StatusBadge>
                  <StatusBadge variant="warning" icon={<AlertTriangle />}>
                    Partial
                  </StatusBadge>
                  <StatusBadge variant="error" icon={<XCircle />}>
                    Unpaid
                  </StatusBadge>
                  <StatusBadge variant="info" icon={<Info />}>
                    Pending Sync
                  </StatusBadge>
                  <StatusBadge variant="neutral" icon={<Tag />}>
                    Wholesale
                  </StatusBadge>
                </div>
              </div>
            </Card>

            {/* Basic Cards */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Card variant="default" padding="md">
                <div className="flex flex-col gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-brand">
                    Default Card
                  </span>
                  <h4 className="text-[16px] font-semibold text-fg-primary">
                    Primary surface
                  </h4>
                  <p className="text-[13px] leading-5 text-fg-secondary">
                    White background, subtle border and light shadow for clean
                    separation on the neutral canvas.
                  </p>
                </div>
              </Card>
              <Card variant="subtle" padding="md">
                <div className="flex flex-col gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-secondary">
                    Subtle Card
                  </span>
                  <h4 className="text-[16px] font-semibold text-fg-primary">
                    Secondary grouping
                  </h4>
                  <p className="text-[13px] leading-5 text-fg-secondary">
                    Soft tinted surface with zero shadow for nested summaries or
                    calm helper blocks.
                  </p>
                </div>
              </Card>
              <Card variant="outlined" padding="md">
                <div className="flex flex-col gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-secondary">
                    Outlined Card
                  </span>
                  <h4 className="text-[16px] font-semibold text-fg-primary">
                    Sample composition
                  </h4>
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="ds-numeric text-[18px] font-bold text-fg-primary">
                      ₹280
                    </span>
                    <StatusBadge variant="success" dot>
                      24 pcs
                    </StatusBadge>
                  </div>
                  <div className="pt-1">
                    <Button variant="outline" fullWidth>
                      Inspect Token Fit
                    </Button>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </Section>

        {/* 04 / Design Tokens */}
        <Section
          index="04 / Design Tokens"
          title="Spacing, Radius, Shadows, Icons & Touch Target"
          description="Shared CSS custom properties mapped to Tailwind CSS theme tokens for predictable spacing and ergonomics."
        >
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Spacing Scale */}
            <Card padding="md">
              <h3 className="mb-3 text-[16px] font-semibold text-fg-primary">
                Spacing Scale (4px base)
              </h3>
              <div className="flex flex-col gap-2.5">
                {spacingScale.map((step) => (
                  <div
                    key={step.token}
                    className="grid grid-cols-[minmax(0,104px)_42px_minmax(0,1fr)] items-center gap-2 text-[12px] sm:grid-cols-[120px_48px_minmax(0,1fr)] sm:gap-3"
                  >
                    <code className="truncate font-mono text-fg-muted">
                      {step.token}
                    </code>
                    <span className="ds-numeric font-medium text-fg-secondary">
                      {step.px}
                    </span>
                    <div className="flex min-w-0 items-center">
                      <span
                        className="h-3 rounded-xs bg-brand-primary"
                        style={{
                          width: `${(step.width / 48) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Border Radius */}
            <Card padding="md">
              <h3 className="mb-3 text-[16px] font-semibold text-fg-primary">
                Border Radius
              </h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {radiusScale.map((r) => (
                  <div
                    key={r.token}
                    className="flex flex-col items-center gap-2 rounded-md border border-edge-subtle bg-surface-subtle p-3 text-center"
                  >
                    <div
                      className={`h-11 w-14 border-2 border-brand-primary bg-brand-primary-soft ${r.cls}`}
                      aria-hidden="true"
                    />
                    <div>
                      <div className="text-[13px] font-semibold text-fg-primary">
                        {r.name} · {r.value}
                      </div>
                      {r.note && (
                        <div className="text-[11px] text-fg-muted">
                          {r.note}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Shadows */}
            <Card padding="md">
              <h3 className="mb-3 text-[16px] font-semibold text-fg-primary">
                Shadows
              </h3>
              <div className="grid grid-cols-2 gap-3">
                {shadowScale.map((s) => (
                  <div
                    key={s.token}
                    className={`flex flex-col gap-1 rounded-lg border border-edge-subtle bg-surface p-3.5 ${s.cls}`}
                  >
                    <span className="text-[13px] font-semibold text-fg-primary">
                      {s.name}
                    </span>
                    <code className="truncate font-mono text-[11px] text-fg-muted">
                      {s.token}
                    </code>
                    <span className="text-[12px] text-fg-secondary">
                      {s.usage}
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            {/* Icon Sizes & Touch Target */}
            <Card padding="md" className="flex flex-col gap-5">
              <div>
                <h3 className="mb-3 text-[16px] font-semibold text-fg-primary">
                  Icon Sizes (Lucide · 1.85–1.9 stroke)
                </h3>
                <div className="flex flex-wrap items-end gap-4">
                  {iconSizes.map((ic) => (
                    <div
                      key={ic.token}
                      className="flex flex-col items-center gap-1.5 text-center"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-md border border-edge-subtle bg-surface-subtle text-fg-primary">
                        <Package size={ic.px} strokeWidth={1.85} />
                      </div>
                      <div className="text-[12px] font-semibold text-fg-primary">
                        {ic.name} · {ic.px}px
                      </div>
                      <div className="text-[11px] text-fg-muted">{ic.note}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t border-edge-subtle pt-4">
                <h3 className="mb-2 text-[16px] font-semibold text-fg-primary">
                  Minimum Touch Target
                </h3>
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex h-touch w-touch shrink-0 items-center justify-center rounded-md border-2 border-dashed border-brand-primary bg-brand-primary-soft text-brand-primary">
                    <Search size={18} strokeWidth={2} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="ds-numeric text-[14px] font-semibold text-fg-primary">
                      44 × 44 px minimum (
                      <code className="font-mono text-[12px] text-fg-muted">
                        --ds-touch-min
                      </code>
                      )
                    </div>
                    <p className="text-[12px] leading-4 text-fg-secondary">
                      Every tappable button, icon trigger, clear button, input,
                      and dropdown preserves at least 44px height for reliable
                      one-hand tapping on Android phones.
                    </p>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </Section>
      </main>

      <footer className="border-t border-edge-subtle bg-surface">
        <div className="mx-auto flex max-w-5xl flex-col gap-1 px-4 py-5 text-[12px] text-fg-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>APARTS Marketing · Phase 01 Design System Preview</span>
          <span>Fictional sample values only · Ready for review</span>
        </div>
      </footer>
    </div>
  );
}
