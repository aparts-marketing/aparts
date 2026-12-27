import type { ReactNode } from "react";
import { getQueryTokens, normalizeSKU } from "./productSearch";

export interface TextHighlightSegment {
  text: string;
  matched: boolean;
}

const MEASUREMENT_HIGHLIGHT_MAP: Readonly<Record<string, string>> = {
  l: "(?:litres?|liters?|ltrs?|l)",
  kg: "(?:kilograms?|kilos?|kgs?)",
  g: "(?:grams?|gms?|g)",
  ml: "(?:millilitres?|milliliters?|ml)",
  mm: "(?:millimetres?|millimeters?|mm)",
  in: '(?:inches?|inch|in|")',
};

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildTokenRegexPart(token: string): string {
  const measurementMatch = /^(\d+(?:\.\d+)?)(l|kg|g|ml|mm|in)$/.exec(token);
  if (measurementMatch) {
    const [, num, unit] = measurementMatch;
    const unitPattern = MEASUREMENT_HIGHLIGHT_MAP[unit!]!;
    return `(?<!\\d)${escapeRegExp(num!)}\\s*${unitPattern}(?!\\p{L})`;
  }
  if (/^\d+(?:\.\d+)?$/.test(token)) {
    return `(?<!\\d)${escapeRegExp(token)}(?!\\d)`;
  }
  return escapeRegExp(token);
}

/**
 * Computes safe non-overlapping highlight segments for product names.
 * Never returns HTML strings — rendered safely as React nodes.
 */
export function getNameHighlightSegments(
  text: string,
  rawQuery: string,
): TextHighlightSegment[] {
  const tokens = getQueryTokens(rawQuery);
  if (!text || tokens.length === 0) {
    return [{ text, matched: false }];
  }

  // Sort longer tokens first so overlapping terms prefer fullest match.
  const unique = Array.from(new Set(tokens)).sort(
    (a, b) => b.length - a.length,
  );
  const pattern = new RegExp(unique.map(buildTokenRegexPart).join("|"), "giu");

  const segments: TextHighlightSegment[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(pattern)) {
    const start = match.index ?? -1;
    if (start < 0 || match[0].length === 0) continue;
    if (start > lastIndex) {
      segments.push({ text: text.slice(lastIndex, start), matched: false });
    }
    segments.push({ text: match[0], matched: true });
    lastIndex = start + match[0].length;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex), matched: false });
  }

  return segments.length > 0 ? segments : [{ text, matched: false }];
}

/**
 * Highlights SKU matches ignoring hyphens/spaces/case (e.g. "AP1002" highlights "AP-1002").
 */
export function getSkuHighlightSegments(
  sku: string,
  rawQuery: string,
): TextHighlightSegment[] {
  const needle = normalizeSKU(rawQuery);
  if (!sku || needle.length < 2) {
    return [{ text: sku, matched: false }];
  }

  // Map normalized characters back to original SKU character indices.
  const charIndices: number[] = [];
  let normalized = "";
  for (let i = 0; i < sku.length; i++) {
    const ch = sku[i]!.normalize("NFKC").toLowerCase();
    if (/[\s\-_./]/.test(ch)) continue;
    normalized += ch;
    charIndices.push(i);
  }

  const startNorm = normalized.indexOf(needle);
  if (startNorm < 0) {
    return [{ text: sku, matched: false }];
  }

  const startIdx = charIndices[startNorm]!;
  const endIdx = charIndices[startNorm + needle.length - 1]! + 1;

  const segments: TextHighlightSegment[] = [];
  if (startIdx > 0) {
    segments.push({ text: sku.slice(0, startIdx), matched: false });
  }
  segments.push({ text: sku.slice(startIdx, endIdx), matched: true });
  if (endIdx < sku.length) {
    segments.push({ text: sku.slice(endIdx), matched: false });
  }
  return segments;
}

/**
 * Renders highlighted text segments safely using React elements with subtle
 * brand-teal styling (never uses dangerouslySetInnerHTML).
 */
export function renderHighlightedText(
  segments: readonly TextHighlightSegment[],
): ReactNode {
  if (segments.length === 1 && !segments[0]!.matched) {
    return segments[0]!.text;
  }
  return segments.map((seg, i) =>
    seg.matched ? (
      <mark
        key={i}
        className="rounded-[2px] bg-brand-primary-soft px-0.5 text-fg-brand"
      >
        {seg.text}
      </mark>
    ) : (
      seg.text
    ),
  );
}
