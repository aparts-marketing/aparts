import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Eye, EyeOff, RefreshCw } from "lucide-react";
import { QuickActions } from "../home/QuickActions";
import { WelcomeSection } from "../home/WelcomeSection";
import { useFinancialPrivacy } from "../home/useFinancialPrivacy";
import {
  getLocalDateString,
  resolveDatePreset,
  DATE_PRESET_LABELS,
} from "../reports/dateUtils";
import type { DatePreset } from "../reports/types";
import { Dates } from "../cloud-customers/Dates";
import { money, button, input, primary } from "../cloud-sales/model";
import type { AuthSessionUser } from "../auth/authTypes";
import { getSupabaseClient } from "../supabase/client";
import { Summary, type Report } from "./Summary";
import { Events } from "./Events";

const quickPeriods: readonly DatePreset[] = [
  "today",
  "last_7_days",
  "this_month",
];
const displayDate = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});
export default function CloudReports({ user }: { user: AuthSessionUser }) {
  const { pathname } = useLocation();
  const owner = user.role === "owner",
    home = pathname === "/",
    activity = pathname === "/activity-history",
    reports = pathname === "/reports";
  const [hidden, hide] = useFinancialPrivacy();
  const [today, setToday] = useState(() => getLocalDateString());
  const [preset, choose] = useState<DatePreset>(
    home || reports ? "today" : "last_7_days",
  );
  const [start, from] = useState(today),
    [end, to] = useState(today);
  const [revision, refresh] = useState(0);
  useEffect(() => {
    function check() {
      setToday(getLocalDateString());
    }
    const timer = window.setInterval(check, 60000);
    window.addEventListener("focus", check);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, []);
  const range =
    preset === "custom"
      ? { startDate: start, endDate: end }
      : resolveDatePreset(preset, today);
  const valid =
    range.startDate && range.endDate && range.startDate <= range.endDate;
  const key = [range.startDate, range.endDate, revision].join("/");
  const amount = (n: number) => (hidden ? "••••" : money(n));
  if (!home && !owner) return <p>Owner access required.</p>;
  return (
    <section className="mx-auto max-w-3xl space-y-3 pb-10 sm:space-y-4 text-sm text-slate-900">
      {home ? (
        <>
          <div className="[overflow-wrap:anywhere]">
            <WelcomeSection ownerName={user.displayName} />
          </div>
          <QuickActions compact role={user.role} />
        </>
      ) : (
        <nav className="grid grid-cols-3 gap-1">
          {[
            ["/reports", "Reports"],
            ["/transactions", "Transactions"],
            ["/activity-history", "Activity"],
          ].map(([path, label]) => (
            <Link
              key={path}
              className={
                (path === pathname ? primary : button) + " !px-1 !text-xs"
              }
              aria-current={path === pathname ? "page" : undefined}
              to={path}
            >
              {label}
            </Link>
          ))}
        </nav>
      )}
      <header className="flex items-center justify-between gap-1">
        <div>
          <h2 className="font-bold text-base sm:text-lg">
            {home
              ? owner
                ? "Today’s summary"
                : "Stock overview"
              : reports
                ? "Business report"
                : activity
                  ? "Activity history"
                  : "Transactions"}
          </h2>
          {!home && (
            <p className="text-xs text-slate-500">Cloud · India time</p>
          )}
        </div>
        <div className="flex shrink-0 rounded-xl border border-slate-200 bg-white divide-x divide-slate-100">
          {owner && !activity && (
            <button
              aria-label={hidden ? "Show amounts" : "Hide amounts"}
              className="grid size-11 place-items-center text-teal-800"
              onClick={() => hide((v) => !v)}
            >
              {hidden ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          )}
          <button
            className="grid size-11 place-items-center text-teal-800"
            aria-label="Refresh"
            onClick={() => {
              setToday(getLocalDateString());
              refresh((v) => v + 1);
            }}
          >
            <RefreshCw size={18} />
          </button>
        </div>
      </header>
      {!home && (
        <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3">
          <div
            className="grid grid-cols-3 gap-1"
            role="group"
            aria-label="Quick periods"
          >
            {quickPeriods.map((id) => (
              <button
                key={id}
                aria-pressed={preset === id}
                onClick={() => choose(id)}
                className="min-h-11 rounded-lg bg-slate-100 px-1 text-xs font-semibold text-slate-700 aria-pressed:bg-teal-700 aria-pressed:text-white"
              >
                {DATE_PRESET_LABELS[id]}
              </button>
            ))}
          </div>
          <select
            className={input}
            value={preset}
            aria-label="Period"
            onChange={(e) => choose(e.target.value as DatePreset)}
          >
            {Object.entries(DATE_PRESET_LABELS).map(([id, label]) => (
              <option value={id} key={id}>
                {preset === id && quickPeriods.includes(preset)
                  ? displayDate.formatRange(
                      new Date(range.startDate),
                      new Date(range.endDate),
                    )
                  : label}
              </option>
            ))}
          </select>
          {preset === "custom" ? (
            <Dates start={start} end={end} from={from} to={to} />
          ) : quickPeriods.includes(preset) ? null : (
            <p className="text-center text-xs font-medium text-slate-600">
              {displayDate.formatRange(
                new Date(range.startDate),
                new Date(range.endDate),
              )}
            </p>
          )}
        </div>
      )}
      {!valid ? (
        <p role="alert">Choose a valid date range.</p>
      ) : (
        <>
          {(home || reports) && (
            <Totals
              key={key}
              start={range.startDate}
              end={range.endDate}
              home={home}
              owner={owner}
              amount={amount}
              hidden={hidden}
            />
          )}
          {owner && !reports && (
            <Events
              key={"events" + key}
              start={range.startDate}
              end={range.endDate}
              home={home}
              activity={activity}
              amount={amount}
            />
          )}
        </>
      )}
    </section>
  );
}
function Totals({
  start,
  end,
  home,
  owner,
  amount,
  hidden,
}: {
  start: string;
  end: string;
  home: boolean;
  owner: boolean;
  amount: (n: number) => string;
  hidden: boolean;
}) {
  const [data, set] = useState<Report>(),
    [failed, fail] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    async function load() {
      const { data, error } = await getSupabaseClient()!
        .rpc("cloud_report", { p_start: start, p_end: end })
        .abortSignal(c.signal);
      if (error || !data?.stock || (owner && !data.sales)) throw Error();
      if (!c.signal.aborted) set(data);
    }
    load().catch(() => {
      if (!c.signal.aborted) fail(true);
    });
    return () => c.abort();
  }, [start, end, owner]);
  if (failed)
    return (
      <p role="alert">
        Cloud summary unavailable. Check the connection and database setup, then
        refresh.
      </p>
    );
  return data ? (
    <Summary
      report={data}
      owner={owner}
      home={home}
      amount={amount}
      hidden={hidden}
    />
  ) : (
    <p role="status">Loading summary…</p>
  );
}
