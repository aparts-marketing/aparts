/**
 * Indian phone, email, and PIN code validation & normalization helpers.
 * Supports:
 * - 10-digit Indian mobile numbers starting with 6–9 (optional +91, 91, or leading 0).
 * - Common Indian landline formats with STD code (e.g. 0483-2765432, 0495 2701234).
 * - Flexible formatting separators (spaces, hyphens, parentheses).
 */

export function extractPhoneDigits(input: string): string {
  return input.replace(/\D+/g, "");
}

/**
 * Normalizes an Indian phone number for consistent searching and comparison.
 * Strips optional +91 / 91 country code prefix (for 12-digit numbers) and
 * preserves standard 10-digit mobile or STD+landline digit strings.
 */
export function normalizeIndianPhone(input: string): string {
  const digits = extractPhoneDigits(input);
  if (!digits) return "";

  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 13 && digits.startsWith("091")) {
    return digits.slice(3);
  }
  // Mobile with leading trunk 0 (e.g. 09847012345 -> 9847012345)
  if (
    digits.length === 11 &&
    digits.startsWith("0") &&
    /^[6-9]/.test(digits[1] ?? "")
  ) {
    return digits.slice(1);
  }
  return digits;
}

/**
 * Validates whether an input string is a valid Indian mobile or landline number.
 */
export function isValidIndianPhone(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed) return false;
  // Reject unexpected alphabetic characters or unsupported symbols.
  if (!/^[+\d\s\-()]+$/.test(trimmed)) return false;

  const digits = extractPhoneDigits(trimmed);
  const normalized = normalizeIndianPhone(trimmed);

  // Standard 10-digit Indian mobile starting with 6, 7, 8, or 9.
  if (/^[6-9]\d{9}$/.test(normalized)) {
    return true;
  }

  // Indian landline with STD code:
  // - Trunk '0' + 2–4 digit STD + 6–8 digit local = 11 digits (e.g. 04832765432, 04952701234)
  // - Or +91 / 91 + 10 digits starting with STD code (e.g. 2, 4, etc. not 0/1)
  if (/^0[2-9]\d{9}$/.test(digits)) {
    return true;
  }
  if (
    digits.length === 12 &&
    digits.startsWith("91") &&
    /^[2-9]\d{9}$/.test(digits.slice(2))
  ) {
    return true;
  }
  // 10-digit STD+landline without trunk 0 (e.g. 4832765432)
  if (/^[2-5]\d{9}$/.test(normalized)) {
    return true;
  }

  return false;
}

/**
 * Formats a normalized Indian phone number cleanly for display.
 */
export function formatIndianPhoneDisplay(phone: string): string {
  const trimmed = phone.trim();
  if (!trimmed) return "";
  const normalized = normalizeIndianPhone(trimmed);
  if (/^[6-9]\d{9}$/.test(normalized)) {
    return `+91 ${normalized.slice(0, 5)} ${normalized.slice(5)}`;
  }
  return trimmed;
}

/**
 * Masks the middle digits of a phone number for duplicate warnings (e.g. 98XXXXXX10).
 */
export function maskPhoneNumber(phone: string): string {
  const normalized = normalizeIndianPhone(phone);
  if (normalized.length < 6) return normalized || "No phone";
  return `${normalized.slice(0, 2)}${"X".repeat(normalized.length - 4)}${normalized.slice(-2)}`;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed) return true;
  return EMAIL_PATTERN.test(trimmed);
}

const PIN_PATTERN = /^\d{6}$/;

export function isValidPinCode(pin: string): boolean {
  const trimmed = pin.trim();
  if (!trimmed) return true;
  return PIN_PATTERN.test(trimmed);
}
