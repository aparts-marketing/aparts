import type { CustomerViewItem } from "../types/customerTypes.ts";
import {
  extractPhoneDigits,
  normalizeIndianPhone,
} from "../utils/phoneValidation.ts";

/**
 * Fast, privacy-safe customer search & safe React highlight segment generator.
 *
 * Searches ONLY non-sensitive identity/contact fields:
 * - customer name, shop name, contact person
 * - primary phone, alternative phone (normalized, +91 optional, last 4 digits)
 * - location, district, customer reference (CUS-0001)
 *
 * Supports multi-word AND queries (e.g. "Malabar Manjeri") and NEVER searches
 * financial totals or employee-restricted data.
 */

export interface HighlightSegment {
  text: string;
  highlighted: boolean;
}

function normalizeSearchStr(input: string): string {
  return input.normalize("NFKC").toLowerCase().trim();
}

function buildPhoneSearchForms(raw: string, normalized: string): string[] {
  const digits = extractPhoneDigits(raw);
  const forms = new Set<string>();
  if (digits) forms.add(digits);
  if (normalized) {
    forms.add(normalized);
    if (normalized.length === 10) {
      forms.add(`91${normalized}`);
    }
  }
  return Array.from(forms);
}

export function getSearchTokens(query: string): string[] {
  const normalized = normalizeSearchStr(query);
  if (!normalized) return [];
  return normalized.split(/\s+/).filter(Boolean);
}

export function matchesCustomerQuery(
  item: CustomerViewItem,
  query: string,
): boolean {
  const tokens = getSearchTokens(query);
  if (tokens.length === 0) return true;

  const c = item.customer;
  const textHaystack = [
    item.displayName,
    c.shopName,
    c.customerName,
    c.contactPerson,
    c.location,
    c.district,
    c.reference,
  ]
    .filter(Boolean)
    .join(" ")
    .normalize("NFKC")
    .toLowerCase();

  const phoneForms = [
    ...buildPhoneSearchForms(c.primaryPhone, c.primaryPhoneNormalized),
    ...buildPhoneSearchForms(c.alternativePhone, c.alternativePhoneNormalized),
  ];

  // If the entire query looks like a formatted phone number (spaces/hyphens/+91),
  // match normalized digits against any phone form cleanly.
  const wholeTrimmed = query.trim();
  if (/^[+\d\s\-()]{4,}$/.test(wholeTrimmed)) {
    const queryDigits = normalizeIndianPhone(wholeTrimmed);
    const rawDigits = extractPhoneDigits(wholeTrimmed);
    if (
      phoneForms.some(
        (form) =>
          (queryDigits.length >= 3 && form.includes(queryDigits)) ||
          (rawDigits.length >= 3 && form.includes(rawDigits)),
      )
    ) {
      return true;
    }
    // Also allow matching numeric portion of reference (e.g. "0001")
    if (rawDigits && textHaystack.includes(rawDigits)) {
      return true;
    }
    return false;
  }

  return tokens.every((token) => {
    if (textHaystack.includes(token)) return true;
    const tokenDigits = normalizeIndianPhone(token);
    const rawDigits = extractPhoneDigits(token);
    if (rawDigits.length >= 3) {
      return phoneForms.some(
        (form) =>
          (tokenDigits.length >= 3 && form.includes(tokenDigits)) ||
          form.includes(rawDigits),
      );
    }
    return false;
  });
}

/**
 * Generates safe React text segments for highlighting matched tokens without
 * ever using dangerouslySetInnerHTML.
 */
export function getHighlightSegments(
  text: string,
  query: string,
): HighlightSegment[] {
  if (!text) return [];
  const tokens = getSearchTokens(query)
    .filter((t) => t.length >= 2)
    .sort((a, b) => b.length - a.length);
  if (tokens.length === 0) {
    return [{ text, highlighted: false }];
  }

  const lower = text.toLowerCase();
  const matched = new Array<boolean>(text.length).fill(false);

  for (const token of tokens) {
    let start = 0;
    while (start < lower.length) {
      const idx = lower.indexOf(token, start);
      if (idx === -1) break;
      for (let i = idx; i < idx + token.length && i < matched.length; i++) {
        matched[i] = true;
      }
      start = idx + token.length;
    }
  }

  const segments: HighlightSegment[] = [];
  let cursor = 0;
  while (cursor < text.length) {
    const isHit = matched[cursor]!;
    let end = cursor + 1;
    while (end < text.length && matched[end] === isHit) {
      end += 1;
    }
    segments.push({ text: text.slice(cursor, end), highlighted: isHit });
    cursor = end;
  }
  return segments;
}
