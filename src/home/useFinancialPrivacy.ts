import { useEffect, useState } from "react";

export const FINANCIAL_PRIVACY_STORAGE_KEY = "aparts-hide-sales-amounts";

export function readFinancialPrivacyPreference(): boolean {
  try {
    return (
      window.localStorage.getItem(FINANCIAL_PRIVACY_STORAGE_KEY) === "true"
    );
  } catch {
    return false;
  }
}

export function writeFinancialPrivacyPreference(hidden: boolean): void {
  try {
    window.localStorage.setItem(FINANCIAL_PRIVACY_STORAGE_KEY, String(hidden));
  } catch {
    // Ignore storage write errors in restricted browser contexts.
  }
}

/**
 * Shared visual financial privacy preference persisted in localStorage so
 * Today's Summary, Recent Transactions, and Transaction Details stay in sync.
 */
export function useFinancialPrivacy(): [
  boolean,
  (next: boolean | ((prev: boolean) => boolean)) => void,
] {
  const [hidden, setHidden] = useState<boolean>(readFinancialPrivacyPreference);

  useEffect(() => {
    writeFinancialPrivacyPreference(hidden);
  }, [hidden]);

  return [hidden, setHidden];
}
