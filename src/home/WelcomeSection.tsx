import { useEffect, useState } from "react";
import { formatKolkataDate, getKolkataGreeting } from "./greeting";

export interface WelcomeSectionProps {
  /** Sample owner display name appended to the time-based greeting. */
  ownerName?: string;
}

/**
 * Compact personalized greeting showing time-of-day salutation and the
 * current English date in Asia/Kolkata timezone. Updates cleanly every minute
 * if the page stays open across a greeting/date boundary.
 */
export function WelcomeSection({ ownerName = "Owner" }: WelcomeSectionProps) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <section aria-label="Welcome" className="flex flex-col gap-0.5">
      <h1
        data-testid="home-greeting"
        className="text-[22px] font-bold leading-7 tracking-[-0.025em] text-fg-primary sm:text-[24px] sm:leading-[30px]"
      >
        {getKolkataGreeting(ownerName, now)}
      </h1>
      <p
        data-testid="home-date"
        className="text-[14px] leading-5 text-fg-secondary"
      >
        {formatKolkataDate(now)}
      </p>
    </section>
  );
}
