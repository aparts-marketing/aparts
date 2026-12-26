import { useEffect, useRef, type ReactNode } from "react";
import { X, Search, ChevronDown } from "lucide-react";
import { status, stockText, type Product } from "./model";
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="dialog-head">
        <h2>{title}</h2>
        <button
          type="button"
          aria-label="Close"
          className="icon"
          onClick={close}
        >
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Photo({ product: p }: { product: Product }) {
  return (
    <span className="photo">
      {typeof p.photo === "number" ? (
        <span
          style={{
            backgroundPosition:
              ((p.photo % 4) * 100) / 3 +
              "% " +
              (Math.floor(p.photo / 4) * 100) / 3 +
              "%",
          }}
        />
      ) : (
        <img src={p.photo} alt="" />
      )}
    </span>
  );
}
export function Identity({ product: p }: { product: Product }) {
  return (
    <span className="flex items-center gap-3 min-w-0">
      <Photo product={p} />
      <span className="min-w-0">
        <strong className="block">{p.name}</strong>
        <small>{p.sku}</small>
      </span>
    </span>
  );
}
export const tones = {
  "Total products": "blue",
  "In stock": "green",
  "Low stock": "orange",
  "Out of stock": "red",
  Unset: "gray",
};
export function Badge({ product: p }: { product: Product }) {
  return (
    <span className={"badge " + tones[status(p.stock)]} title={status(p.stock)}>
      {stockText(p.stock)}
    </span>
  );
}
export function SearchBox({
  value,
  onChange,
  placeholder = "Search name or SKU",
}: {
  value: string;
  onChange: (s: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="search">
      <Search />
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
export function Select({
  value,
  options,
  onChange,
  label,
}: {
  value: string;
  options: readonly string[];
  onChange: (s: string) => void;
  label: string;
}) {
  return (
    <span className="select">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
      <ChevronDown />
    </span>
  );
}
export function Field({
  label,
  value,
  onChange,
  placeholder = "",
  type = "text",
  required = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: "text" | "decimal" | "numeric" | "tel";
  required?: boolean;
}) {
  return (
    <label>
      {label}
      {required && " *"}
      <input
        maxLength={type === "text" ? 80 : 16}
        inputMode={type}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}
