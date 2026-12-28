import type {
  CustomerFormErrors,
  CustomerFormValues,
  CustomerRecord,
} from "../types/customerTypes.ts";
import {
  isValidEmail,
  isValidIndianPhone,
  isValidPinCode,
} from "../utils/phoneValidation.ts";

/**
 * Pure validation & whitespace trimming rules for Wholesale & Retail customers.
 *
 * Wholesale required: Shop Name, Primary Phone Number, Location.
 * Retail required (registered customer): Customer Name (walk-in fully paid
 * retail bills may remain anonymous in future Billing).
 */

export function createEmptyCustomerFormValues(
  customerType: CustomerFormValues["customerType"] = "wholesale",
): CustomerFormValues {
  return {
    customerType,
    shopName: "",
    customerName: "",
    contactPerson: "",
    primaryPhone: "",
    alternativePhone: "",
    location: "",
    address: "",
    district: "",
    state: "Kerala",
    pinCode: "",
    email: "",
    notes: "",
  };
}

export function customerRecordToFormValues(
  customer: CustomerRecord,
): CustomerFormValues {
  return {
    customerType: customer.customerType,
    shopName: customer.shopName,
    customerName: customer.customerName,
    contactPerson: customer.contactPerson,
    primaryPhone: customer.primaryPhone,
    alternativePhone: customer.alternativePhone,
    location: customer.location,
    address: customer.address,
    district: customer.district,
    state: customer.state,
    pinCode: customer.pinCode,
    email: customer.email,
    notes: customer.notes,
  };
}

export function trimCustomerFormValues(
  values: CustomerFormValues,
): CustomerFormValues {
  return {
    customerType: values.customerType,
    shopName: values.shopName.trim(),
    customerName: values.customerName.trim(),
    contactPerson: values.contactPerson.trim(),
    primaryPhone: values.primaryPhone.trim(),
    alternativePhone: values.alternativePhone.trim(),
    location: values.location.trim(),
    address: values.address.trim(),
    district: values.district.trim(),
    state: values.state.trim(),
    pinCode: values.pinCode.trim(),
    email: values.email.trim(),
    notes: values.notes.trim(),
  };
}

export function validateCustomerForm(
  rawValues: CustomerFormValues,
): CustomerFormErrors {
  const values = trimCustomerFormValues(rawValues);
  const errors: CustomerFormErrors = {};

  if (values.customerType === "wholesale") {
    if (!values.shopName) {
      errors.shopName = "Shop name is required for wholesale customers.";
    }
    if (!values.primaryPhone) {
      errors.primaryPhone = "Primary phone number is required.";
    } else if (!isValidIndianPhone(values.primaryPhone)) {
      errors.primaryPhone = "Enter a valid Indian mobile or landline number.";
    }
    if (!values.location) {
      errors.location = "Location is required for wholesale customers.";
    }
  } else {
    if (!values.customerName) {
      errors.customerName = "Customer name is required.";
    }
    if (values.primaryPhone && !isValidIndianPhone(values.primaryPhone)) {
      errors.primaryPhone = "Enter a valid Indian mobile or landline number.";
    }
  }

  if (values.alternativePhone && !isValidIndianPhone(values.alternativePhone)) {
    errors.alternativePhone = "Enter a valid alternative phone number.";
  }

  if (values.email && !isValidEmail(values.email)) {
    errors.email = "Enter a valid email address.";
  }

  if (values.pinCode && !isValidPinCode(values.pinCode)) {
    errors.pinCode = "PIN code must be exactly 6 digits.";
  }

  return errors;
}

export function hasCustomerFormChanges(
  current: CustomerFormValues,
  initial: CustomerFormValues,
): boolean {
  const keys = Object.keys(initial) as Array<keyof CustomerFormValues>;
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]!;
    if (current[key] !== initial[key]) return true;
  }
  return false;
}
