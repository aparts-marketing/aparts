import type {
  SupplierDuplicateMatch,
  SupplierFormFieldKey,
  SupplierFormValues,
  SupplierRecord,
} from "../types/supplier.ts";

export function createEmptySupplierFormValues(): SupplierFormValues {
  return {
    businessName: "",
    contactPerson: "",
    primaryPhone: "",
    alternativePhone: "",
    location: "",
    district: "",
    state: "Kerala",
    pinCode: "",
    address: "",
    email: "",
    notes: "",
  };
}

export function supplierRecordToFormValues(
  supplier: SupplierRecord,
): SupplierFormValues {
  return {
    businessName: supplier.businessName,
    contactPerson: supplier.contactPerson ?? "",
    primaryPhone: supplier.primaryPhone,
    alternativePhone: supplier.alternativePhone ?? "",
    location: supplier.location,
    district: supplier.district ?? "",
    state: supplier.state ?? "Kerala",
    pinCode: supplier.pinCode ?? "",
    address: supplier.address ?? "",
    email: supplier.email ?? "",
    notes: supplier.notes ?? "",
  };
}

/**
 * Normalizes supplier/business text for exact & similarity comparison
 * without altering the stored display text.
 */
export function normalizeSupplierText(input: string): string {
  return input
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface ParsedIndianPhone {
  valid: boolean;
  kind?: "mobile" | "landline";
  /** Canonical digit key used for duplicate comparison and search. */
  key: string;
  /** Clean display formatting (preserves +91 for mobiles). */
  formatted: string;
  error?: string;
}

/**
 * Validates Indian mobile numbers (optional +91 / 91 / 0 prefix, starting 6–9)
 * and common Indian STD landline formats (10–11 digits starting with 0, or
 * optional +91 STD code).
 */
export function parseIndianPhone(
  raw: string,
  options: { required?: boolean; label?: string } = {},
): ParsedIndianPhone {
  const { required = true, label = "Phone number" } = options;
  const trimmed = raw.trim();
  if (!trimmed) {
    if (!required) {
      return { valid: true, key: "", formatted: "" };
    }
    return {
      valid: false,
      key: "",
      formatted: "",
      error: `${label} is required.`,
    };
  }

  // Reject alphabetic characters or unexpected symbols
  if (!/^[+\d\s\-()]+$/.test(trimmed)) {
    return {
      valid: false,
      key: "",
      formatted: "",
      error: "Enter a valid Indian phone number.",
    };
  }

  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");

  // Reject unsupported non-Indian international codes
  if (hasPlus && !digits.startsWith("91")) {
    return {
      valid: false,
      key: "",
      formatted: "",
      error: "Only Indian (+91) mobile or landline numbers are supported.",
    };
  }

  // Explicit STD landline formatting (e.g. "+91 80 20001080", "+91 484-2000106", "080-20001080")
  // must be classified BEFORE the mobile check because Bengaluru/Mumbai/etc. STD codes start with 8/7/6.
  const explicitLandlineMatch =
    /^(?:\+91[\s\-]?|91[\s\-]|0)([1-9]\d{1,3})[\s\-](\d{6,8})$/.exec(trimmed);
  if (explicitLandlineMatch) {
    const stdPart = `0${explicitLandlineMatch[1]!}`;
    const subPart = explicitLandlineMatch[2]!;
    const total = stdPart + subPart;
    if (total.length === 11) {
      return {
        valid: true,
        kind: "landline",
        key: total,
        formatted: `${stdPart}-${subPart}`,
      };
    }
  }

  // Mobile: 10 digits starting 6-9, or 0 + 10, or 91 + 10
  let mobileCandidate = "";
  if (/^[6-9]\d{9}$/.test(digits)) {
    mobileCandidate = digits;
  } else if (/^0[6-9]\d{9}$/.test(digits)) {
    mobileCandidate = digits.slice(1);
  } else if (/^91[6-9]\d{9}$/.test(digits)) {
    mobileCandidate = digits.slice(2);
  }

  if (mobileCandidate) {
    return {
      valid: true,
      kind: "mobile",
      key: mobileCandidate,
      formatted: `+91 ${mobileCandidate.slice(0, 5)} ${mobileCandidate.slice(5)}`,
    };
  }

  // Landline: 0 + STD (2–4 digits) + subscriber (6–8 digits) = 11 digits total
  // OR +91 / 91 + STD + subscriber = 12 digits total (normalize leading 0)
  let landlineDigits = "";
  if (/^0[1-9]\d{9}$/.test(digits)) {
    landlineDigits = digits;
  } else if (/^91[1-9]\d{9}$/.test(digits)) {
    landlineDigits = `0${digits.slice(2)}`;
  }

  if (landlineDigits) {
    // Keep clean hyphenated format for common Kerala/metro STD lengths
    const stdLen =
      landlineDigits.startsWith("011") ||
      landlineDigits.startsWith("022") ||
      landlineDigits.startsWith("033") ||
      landlineDigits.startsWith("044") ||
      landlineDigits.startsWith("080") ||
      landlineDigits.startsWith("040")
        ? 3
        : 4;
    return {
      valid: true,
      kind: "landline",
      key: landlineDigits,
      formatted: `${landlineDigits.slice(0, stdLen)}-${landlineDigits.slice(stdLen)}`,
    };
  }

  return {
    valid: false,
    key: "",
    formatted: "",
    error: "Enter a valid 10-digit Indian mobile or STD landline number.",
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PIN_CODE_RE = /^\d{6}$/;

export function validateSupplierForm(
  values: SupplierFormValues,
): Partial<Record<SupplierFormFieldKey, string>> {
  const errors: Partial<Record<SupplierFormFieldKey, string>> = {};

  if (!values.businessName.trim()) {
    errors.businessName = "Supplier / business name is required.";
  }

  const primaryCheck = parseIndianPhone(values.primaryPhone, {
    required: true,
    label: "Primary phone number",
  });
  if (!primaryCheck.valid && primaryCheck.error) {
    errors.primaryPhone = primaryCheck.error;
  }

  if (values.alternativePhone.trim()) {
    const altCheck = parseIndianPhone(values.alternativePhone, {
      required: false,
      label: "Alternative phone number",
    });
    if (!altCheck.valid && altCheck.error) {
      errors.alternativePhone = altCheck.error;
    }
  }

  if (!values.location.trim()) {
    errors.location = "Location is required.";
  }

  const email = values.email.trim();
  if (email && !EMAIL_RE.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  const pin = values.pinCode.trim();
  if (pin && !PIN_CODE_RE.test(pin)) {
    errors.pinCode = "Enter a valid 6-digit PIN code.";
  }

  return errors;
}

export function hasSupplierFormChanges(
  current: SupplierFormValues,
  initial: SupplierFormValues,
): boolean {
  return (
    current.businessName.trim() !== initial.businessName.trim() ||
    current.contactPerson.trim() !== initial.contactPerson.trim() ||
    current.primaryPhone.trim() !== initial.primaryPhone.trim() ||
    current.alternativePhone.trim() !== initial.alternativePhone.trim() ||
    current.location.trim() !== initial.location.trim() ||
    current.district.trim() !== initial.district.trim() ||
    current.state.trim() !== initial.state.trim() ||
    current.pinCode.trim() !== initial.pinCode.trim() ||
    current.address.trim() !== initial.address.trim() ||
    current.email.trim() !== initial.email.trim() ||
    current.notes.trim() !== initial.notes.trim()
  );
}

function tokenOverlapScore(a: string, b: string): number {
  const tokensA = new Set(a.split(" ").filter((t) => t.length >= 3));
  const tokensB = new Set(b.split(" ").filter((t) => t.length >= 3));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let shared = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) shared += 1;
  }
  return shared / Math.min(tokensA.size, tokensB.size);
}

/**
 * Detects exact duplicate suppliers (BLOCKED) and potential/similar matches
 * (WARNING only — distinct businesses sharing a phone or similar words remain allowed).
 *
 * Exact duplicate rule:
 * - Exact normalized business name + exact normalized location, OR
 * - Exact normalized business name + exact normalized primary phone.
 */
export function findSupplierDuplicates(
  values: Pick<
    SupplierFormValues,
    "businessName" | "primaryPhone" | "location"
  >,
  existingSuppliers: readonly SupplierRecord[],
  options: { excludeId?: string | null } = {},
): SupplierDuplicateMatch[] {
  const normName = normalizeSupplierText(values.businessName);
  const normLoc = normalizeSupplierText(values.location);
  const phoneCheck = parseIndianPhone(values.primaryPhone, { required: false });
  const phoneKey = phoneCheck.valid ? phoneCheck.key : "";

  if (!normName && !phoneKey) return [];

  const matches: SupplierDuplicateMatch[] = [];

  for (const supplier of existingSuppliers) {
    if (options.excludeId && supplier.id === options.excludeId) continue;

    const existingName = normalizeSupplierText(supplier.businessName);
    const existingLoc = normalizeSupplierText(supplier.location);
    const existingPhone = supplier.primaryPhoneKey;

    const exactName = Boolean(normName) && normName === existingName;
    const exactLoc = Boolean(normLoc) && normLoc === existingLoc;
    const exactPhone = Boolean(phoneKey) && phoneKey === existingPhone;

    const reasons: ("name" | "phone" | "location" | "similar_name")[] = [];

    if (exactName && (exactLoc || exactPhone)) {
      reasons.push("name");
      if (exactPhone) reasons.push("phone");
      if (exactLoc) reasons.push("location");
      matches.push({
        supplier,
        matchType: "exact",
        reasons,
      });
      continue;
    }

    if (exactName) reasons.push("name");
    if (exactPhone) reasons.push("phone");

    const isSimilarName =
      !exactName &&
      normName.length >= 4 &&
      existingName.length >= 4 &&
      (existingName.includes(normName) ||
        normName.includes(existingName) ||
        tokenOverlapScore(normName, existingName) >= 0.75);

    if (
      isSimilarName &&
      (exactLoc ||
        exactPhone ||
        tokenOverlapScore(normName, existingName) >= 0.75)
    ) {
      reasons.push("similar_name");
    }

    if (reasons.length > 0) {
      if (exactLoc) reasons.push("location");
      matches.push({
        supplier,
        matchType: "potential",
        reasons,
      });
    }
  }

  // Exact matches first, then alphabetical by business name.
  return matches.sort((a, b) => {
    if (a.matchType !== b.matchType) {
      return a.matchType === "exact" ? -1 : 1;
    }
    return a.supplier.businessName.localeCompare(b.supplier.businessName, "en");
  });
}
