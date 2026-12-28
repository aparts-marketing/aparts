import { Info, Printer } from "lucide-react";
import { Button } from "../design-system";
import {
  SettingsField,
  SettingsSelect,
  SettingsToggleRow,
} from "./SettingsControls";
import "./print.css";
import type {
  BillingInvoiceSettings,
  PrinterSettings,
  ReceiptFormat,
  ShopProfileSettings,
} from "./types";

export interface PrinterSettingsEditorProps {
  value: PrinterSettings;
  shopProfile: ShopProfileSettings;
  billing: BillingInvoiceSettings;
  onChange: (next: PrinterSettings) => void;
}

const SAMPLE_LINES = [
  {
    name: "Industrial Heavy-Duty Brass Gas Stove Burner – Large (Tri-Pin)",
    sku: "AP-1001",
    qty: 2,
    rate: 280,
    discount: 20,
  },
  {
    name: "Pressure Cooker Gasket 5L – Outer Lid Nitrile",
    sku: "AP-1002",
    qty: 3,
    rate: 120,
    discount: 0,
  },
] as const;

export function PrinterSettingsEditor({
  value,
  shopProfile,
  billing,
  onChange,
}: PrinterSettingsEditorProps) {
  const patch = (p: Partial<PrinterSettings>) => onChange({ ...value, ...p });

  const textClass =
    value.textSize === "small"
      ? "text-[10px] leading-3.5"
      : value.textSize === "large"
        ? "text-[13px] leading-5"
        : "text-[11px] leading-4";

  const padClass =
    value.margins === "compact"
      ? "p-2"
      : value.margins === "wide"
        ? "p-5"
        : "p-3.5";

  const subtotal = SAMPLE_LINES.reduce((sum, l) => sum + l.qty * l.rate, 0);
  const totalDiscount = SAMPLE_LINES.reduce((sum, l) => sum + l.discount, 0);
  const netTotal = subtotal - totalDiscount;

  return (
    <div className="flex flex-col gap-3">
      <section className="flex flex-col gap-2.5 rounded-xl border border-edge-subtle bg-surface p-3.5">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <SettingsField label="Default Paper Size">
            <SettingsSelect<ReceiptFormat>
              value={value.paperSize}
              onChange={(v) => patch({ paperSize: v })}
              options={[
                { value: "thermal_58mm", label: "58mm Thermal Receipt" },
                { value: "thermal_80mm", label: "80mm Thermal Receipt" },
                { value: "a4_invoice", label: "A4 Invoice" },
              ]}
            />
          </SettingsField>

          <SettingsField label="Receipt Text Size">
            <SettingsSelect
              value={value.textSize}
              onChange={(v) => patch({ textSize: v })}
              options={[
                { value: "small", label: "Small" },
                { value: "normal", label: "Normal" },
                { value: "large", label: "Large" },
              ]}
            />
          </SettingsField>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <SettingsField label="Print Margins">
            <SettingsSelect
              value={value.margins}
              onChange={(v) => patch({ margins: v })}
              options={[
                { value: "compact", label: "Compact" },
                { value: "normal", label: "Normal" },
                { value: "wide", label: "Wide" },
              ]}
            />
          </SettingsField>

          <SettingsField label="Default Copies">
            <SettingsSelect
              value={String(value.copies)}
              onChange={(v) => patch({ copies: Number(v) || 1 })}
              options={[
                { value: "1", label: "1 Copy" },
                { value: "2", label: "2 Copies" },
                { value: "3", label: "3 Copies" },
              ]}
            />
          </SettingsField>
        </div>
      </section>

      <section className="divide-y divide-edge-subtle overflow-hidden rounded-xl border border-edge-subtle bg-surface">
        <SettingsToggleRow
          label="Auto-open Print Dialog After Billing"
          description="Opens the browser print dialog only (no silent printing)."
          checked={value.autoOpenPrintDialog}
          onChange={(v) => patch({ autoOpenPrintDialog: v })}
        />
        <SettingsToggleRow
          label="Show Shop Logo"
          checked={value.showLogo}
          onChange={(v) => patch({ showLogo: v })}
        />
        <SettingsToggleRow
          label="Show Invoice Footer"
          checked={value.showFooter}
          onChange={(v) => patch({ showFooter: v })}
        />
      </section>

      {/* Honest Hardware Note */}
      <div className="flex items-start gap-2 rounded-lg border border-info-border bg-info-soft p-3 text-[12px] text-info-text">
        <Info size={15} className="mt-0.5 shrink-0" />
        <p>
          Printing uses standard <strong>Browser Print</strong>. Direct
          Bluetooth, USB thermal pairing, and silent printing require future
          hardware integration.
        </p>
      </div>

      {/* Format Switcher + Test Print */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-edge-default bg-surface p-0.5">
          {(
            [
              ["thermal_58mm", "58mm"],
              ["thermal_80mm", "80mm"],
              ["a4_invoice", "A4"],
            ] as Array<[ReceiptFormat, string]>
          ).map(([fmt, label]) => (
            <button
              key={fmt}
              type="button"
              onClick={() => patch({ paperSize: fmt })}
              className={[
                "ds-focus-ring min-h-[38px] rounded-md px-3 text-[12px] font-semibold",
                value.paperSize === fmt
                  ? "bg-brand-primary text-fg-inverse"
                  : "text-fg-secondary",
              ].join(" ")}
            >
              {label}
            </button>
          ))}
        </div>

        <Button
          variant="primary"
          leadingIcon={<Printer />}
          data-testid="settings-test-print"
          onClick={() => window.print()}
        >
          Test Print
        </Button>
      </div>

      {/* Live Printable Sample Invoice Preview (never exposes purchase cost or internal notes) */}
      <div className="flex justify-center overflow-x-auto rounded-xl border border-dashed border-edge-strong bg-surface-subtle/40 p-3">
        <article
          data-paper={value.paperSize}
          className={[
            "aparts-print-preview aparts-printable-invoice w-full rounded-lg border border-edge-subtle bg-white text-black shadow-xs",
            padClass,
            textClass,
          ].join(" ")}
        >
          <div className="border-b border-neutral-300 pb-2 text-center">
            {value.showLogo && billing.showShopLogo && (
              <div className="mb-1 flex justify-center">
                {shopProfile.logoDataUrl ? (
                  <img
                    src={shopProfile.logoDataUrl}
                    alt="Shop logo"
                    className="h-9 max-w-[120px] object-contain"
                  />
                ) : (
                  <span className="rounded border border-neutral-400 px-2 py-0.5 text-[10px] font-bold tracking-wider">
                    {shopProfile.businessName || "APARTS Marketing"}
                  </span>
                )}
              </div>
            )}
            <p className="font-bold">{shopProfile.businessName}</p>
            {(shopProfile.address || shopProfile.district) && (
              <p className="text-neutral-600">
                {[shopProfile.address, shopProfile.district, shopProfile.state]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            )}
            {shopProfile.primaryPhone && (
              <p className="text-neutral-600">Ph: {shopProfile.primaryPhone}</p>
            )}
            <p className="mt-1 inline-block rounded bg-neutral-200 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide">
              Sample Test Invoice — Not a Real Bill
            </p>
          </div>

          <div className="flex justify-between border-b border-neutral-300 py-1.5">
            <span>
              <strong>Bill:</strong> {billing.invoicePrefix || "INV"}-TEST-01
            </span>
            <span>Copies: {value.copies}</span>
          </div>

          {billing.showCustomerDetails && (
            <p className="border-b border-neutral-200 py-1 text-neutral-700">
              Customer: Walk-in Customer (Sample)
            </p>
          )}

          <table className="w-full border-collapse py-1">
            <thead>
              <tr className="border-b border-neutral-300 text-left">
                <th className="py-1 pr-1">Item</th>
                <th className="py-1 text-right">Qty</th>
                <th className="py-1 text-right">Rate</th>
                <th className="py-1 text-right">Amt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {SAMPLE_LINES.map((line) => (
                <tr key={line.sku}>
                  <td className="break-words py-1 pr-1">
                    {line.name}
                    {billing.showProductSku && (
                      <span className="block text-[9px] text-neutral-500">
                        SKU: {line.sku}
                      </span>
                    )}
                  </td>
                  <td className="py-1 text-right align-top">{line.qty}</td>
                  <td className="py-1 text-right align-top">₹{line.rate}</td>
                  <td className="py-1 text-right align-top font-semibold">
                    ₹{line.qty * line.rate}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-1 space-y-0.5 border-t border-neutral-300 pt-1.5">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>₹{subtotal}</span>
            </div>
            {billing.showDiscounts && (
              <div className="flex justify-between text-neutral-700">
                <span>Discount</span>
                <span>−₹{totalDiscount}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-neutral-300 pt-1 font-bold">
              <span>Net Total</span>
              <span>₹{netTotal}</span>
            </div>
            {billing.showPaymentBreakdown && (
              <p className="text-neutral-700">Paid (Cash): ₹{netTotal}</p>
            )}
            {billing.showOutstandingBalance && (
              <p className="text-neutral-700">Balance Due: ₹0</p>
            )}
          </div>

          {value.showFooter && billing.footerMessage && (
            <p className="mt-2 border-t border-neutral-300 pt-1.5 text-center font-medium text-neutral-700">
              {billing.footerMessage}
            </p>
          )}
          {value.showFooter && billing.termsAndConditions && (
            <p className="mt-1 text-[9px] text-neutral-500">
              {billing.termsAndConditions}
            </p>
          )}
        </article>
      </div>
    </div>
  );
}
