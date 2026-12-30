import { Eye, EyeOff, RefreshCw, Search, MapPin, Phone } from "lucide-react";

export function DirectoryHeader({
  title,
  hidden,
  toggle,
  refresh,
  busy,
}: {
  title: string;
  hidden: boolean;
  toggle: () => void;
  refresh?: () => void;
  busy: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h1 className="text-xl tracking-tight font-bold [overflow-wrap:anywhere]">
        {title}
      </h1>
      <div className="flex shrink-0 divide-x divide-slate-100 rounded-xl bg-white border border-slate-200 text-teal-800">
        <button
          className="grid size-11 place-items-center"
          type="button"
          onClick={toggle}
        >
          {hidden ? <EyeOff size={19} /> : <Eye size={19} />}
          <span className="sr-only">
            {hidden ? "Show amounts" : "Hide amounts"}
          </span>
        </button>
        {refresh && (
          <button
            type="button"
            className="grid size-11 place-items-center"
            onClick={refresh}
            disabled={busy}
          >
            <RefreshCw size={18} />
            <span className="sr-only">Refresh</span>
          </button>
        )}
      </div>
    </div>
  );
}

export function DirectorySearch({
  term,
  setTerm,
  label,
  placeholder = "Name, phone or location",
}: {
  term: string;
  setTerm: (term: string) => void;
  label: string;
  placeholder?: string;
}) {
  return (
    <label className="relative block min-w-0">
      <Search
        size={18}
        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
        aria-hidden
      />
      <input
        type="search"
        className="w-full min-h-11 pl-10 pr-2 border border-slate-300 rounded-xl bg-white text-base focus:outline-teal-700"
        aria-label={label}
        placeholder={placeholder}
        value={term}
        onChange={(e) => setTerm(e.target.value)}
      />
    </label>
  );
}

export function DirectoryTotal({
  label,
  value,
  count,
}: {
  label: string;
  value: string;
  count: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-gradient-to-br from-teal-700 to-teal-900 bg-teal-800 px-4 py-3 text-white [overflow-wrap:anywhere]">
      <div>
        <p className="text-xs font-medium text-teal-50">{label}</p>
        <strong className="text-xl tabular-nums">{value}</strong>
      </div>
      <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold">
        {count}
      </span>
    </div>
  );
}

export function ContactInfo({
  contact,
}: {
  contact: { name: string; phone: string | null; location: string | null };
}) {
  return (
    <div className="min-w-0 space-y-1">
      <h2 className="text-base font-bold leading-5">{contact.name}</h2>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-slate-600">
        <span className="flex items-center gap-1">
          <Phone size={13} aria-hidden className="shrink-0" />
          {contact.phone || "No phone"}
        </span>
        <span className="flex min-w-0 items-center gap-1">
          <MapPin size={14} aria-hidden className="shrink-0" />
          {contact.location || "No location"}
        </span>
      </div>
    </div>
  );
}

export const addPanel =
  "group min-w-0 rounded-xl bg-white open:p-3 open:border open:border-slate-200 [&_input]:scroll-my-28";
export const addSummary =
  "flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-teal-700 px-2 font-semibold text-white group-open:mb-3 group-open:bg-teal-50 group-open:text-teal-800";

export function matchesContact(
  term: string,
  phone: string | null,
  ...fields: string[]
) {
  const query = term.trim().toLowerCase();
  const digits = query.replace(/[+()\s-]/g, "");
  return (
    [phone, ...fields].join(" ").toLowerCase().includes(query) ||
    (/^\d+$/.test(digits) && (phone ?? "").replace(/\D/g, "").includes(digits))
  );
}
