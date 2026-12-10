import type { FormFieldConfig } from "@/types/formFields";

export type FormResponseValue = string | string[];
export type FormValuesMap = Record<string, FormResponseValue>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+\d][\d\s\-()]{6,25}$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidPhone(value: string): boolean {
  if (!PHONE_RE.test(value)) return false;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

export function validateSingleField(
  field: FormFieldConfig,
  raw: FormResponseValue | undefined
): string | null {
  if (field.field_type === "checkbox") {
    const selected = Array.isArray(raw) ? raw : [];
    if (field.is_required && selected.length === 0) {
      return `${field.label} requires at least one selection.`;
    }
    return null;
  }

  const strVal = typeof raw === "string" ? raw.trim() : "";

  if (field.is_required && !strVal) {
    return `${field.label} is required.`;
  }

  if (!strVal) return null;

  const maxLen = field.field_type === "long_text" ? 5000 : 500;
  if (strVal.length > maxLen) {
    return `${field.label} cannot exceed ${maxLen} characters.`;
  }

  if (field.field_type === "email" && !EMAIL_RE.test(strVal)) {
    return "Please enter a valid email address.";
  }
  if (field.field_type === "phone" && !isValidPhone(strVal)) {
    return "Please enter a valid phone number (7 to 15 digits).";
  }
  if (field.field_type === "number" && !Number.isFinite(Number(strVal))) {
    return "Please enter a valid number.";
  }
  if (
    (field.field_type === "dropdown" || field.field_type === "radio") &&
    !field.options.includes(strVal)
  ) {
    return `Please choose a valid option for ${field.label}.`;
  }
  if (field.field_type === "date") {
    if (!ISO_DATE_RE.test(strVal) || Number.isNaN(Date.parse(strVal))) {
      return "Please enter a valid date (YYYY-MM-DD).";
    }
  }

  return null;
}

export function validateDynamicForm(
  fields: FormFieldConfig[],
  values: FormValuesMap
): Record<string, string> {
  const errors: Record<string, string> = {};

  for (const field of fields) {
    const msg = validateSingleField(field, values[field.field_key]);
    if (msg) {
      errors[field.field_key] = msg;
    }
  }

  return errors;
}
