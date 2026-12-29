import { input } from "../cloud-sales/model";
export function Dates({
  start,
  end,
  from,
  to,
}: {
  start: string;
  end: string;
  from: (s: string) => void;
  to: (s: string) => void;
}) {
  return (
    <div className="grid gap-2 min-[400px]:grid-cols-2">
      <label>
        From
        <input
          className={input}
          type="date"
          max={end || undefined}
          value={start}
          onChange={(e) => from(e.target.value)}
        />
      </label>
      <label>
        To
        <input
          className={input}
          type="date"
          min={start || undefined}
          value={end}
          onChange={(e) => to(e.target.value)}
        />
      </label>
    </div>
  );
}
