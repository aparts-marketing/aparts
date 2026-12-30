import type { ReactNode } from "react";
import { Boxes, IndianRupee, Package, type LucideIcon } from "lucide-react";

export const formFields =
  "min-w-0 space-y-3 text-sm text-slate-900 [overflow-wrap:anywhere] [&_label]:font-medium [&_input]:font-normal [&_select]:font-normal [&_input]:scroll-my-32 [&_select]:scroll-my-32 [&_input:focus]:outline-teal-700 [&_select:focus]:outline-teal-700";
export const formInput =
  "mt-1 block w-full min-w-0 min-h-11 rounded-xl border border-edge-default bg-white px-3 py-2 text-base";

export function FormTitle({
  section,
}: {
  section: "Product details" | "Pricing" | "Stock";
}) {
  const icons: Record<typeof section, LucideIcon> = {
    "Product details": Package,
    Pricing: IndianRupee,
    Stock: Boxes,
  };
  const Icon = icons[section];
  return (
    <h3 className="flex items-center gap-2 text-base font-bold tracking-tight">
      <span className="grid size-7 place-items-center rounded-lg bg-teal-50 text-teal-800">
        <Icon size={17} aria-hidden />
      </span>
      {section}
    </h3>
  );
}

export function FormPanel({ children }: { children: ReactNode }) {
  return (
    <section className="min-w-0 space-y-3 rounded-2xl border border-edge-subtle bg-white p-3 sm:p-4 shadow-sm">
      {children}
    </section>
  );
}

export function FormActions({
  aboveNav = false,
  disabled,
  error,
  onCancel,
  children,
}: {
  aboveNav?: boolean;
  disabled?: boolean;
  error: string;
  onCancel: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className={
        "sticky z-10 border-t border-slate-200 bg-white px-3 pt-2 shadow-[0_-4px_14px_rgb(15_23_42/0.05)] " +
        (aboveNav
          ? "bottom-[calc(69px+env(safe-area-inset-bottom))] pb-2 lg:bottom-0"
          : "bottom-0 pb-[calc(0.5rem+env(safe-area-inset-bottom))]")
      }
    >
      {error && (
        <p
          className="mb-2 max-h-[22dvh] overflow-auto text-sm font-medium text-red-700"
          role="alert"
        >
          {error}
        </p>
      )}
      <div className="flex gap-2 font-semibold">
        <button
          type="button"
          className="min-h-12 rounded-xl px-4 border border-edge-default text-slate-700 disabled:opacity-50"
          onClick={onCancel}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={disabled}
          className="flex-1 min-h-12 rounded-xl bg-teal-700 text-white px-2 hover:bg-teal-800 disabled:opacity-50"
        >
          {children}
        </button>
      </div>
    </div>
  );
}
