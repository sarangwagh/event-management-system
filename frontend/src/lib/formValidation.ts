import type { FormFieldConfig } from "@/types/formFields";

export type FormResponseValue = string | string[];
export type FormValuesMap = Record<string, FormResponseValue>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+\d][\d\s\-()]{6,25}$/;

function isValidPhone(value: string): boolean {
  if (!PHONE_RE.test(value)) return false;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

export function validateDynamicForm(
  fields: FormFieldConfig[],
  values: FormValuesMap
): Record<string, string> {
  const errors: Record<string, string> = {};

  for (const field of fields) {
    const raw = values[field.field_key];

    if (field.field_type === "checkbox") {
      const selected = Array.isArray(raw) ? raw : [];
      if (field.is_required && selected.length === 0) {
        errors[field.field_key] = `${field.label} requires at least one selection.`;
      }
      continue;
    }

    const strVal = typeof raw === "string" ? raw.trim() : "";

    if (field.is_required && !strVal) {
      errors[field.field_key] = `${field.label} is required.`;
      continue;
    }

    if (!strVal) continue;

    if (field.field_type === "email" && !EMAIL_RE.test(strVal)) {
      errors[field.field_key] = "Please enter a valid email address.";
    } else if (field.field_type === "phone" && !isValidPhone(strVal)) {
      errors[field.field_key] = "Please enter a valid phone number.";
    } else if (field.field_type === "number" && Number.isNaN(Number(strVal))) {
      errors[field.field_key] = "Please enter a valid number.";
    }
  }

  return errors;
}
