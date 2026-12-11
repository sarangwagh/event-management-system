import type { FormFieldConfig } from "@/types/formFields";

export type FormResponseValue = string | string[];
export type FormValuesMap = Record<string, FormResponseValue>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+\d][\d\s\-()]{6,25}$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const FILE_REF_RE = /^[0-9a-f]{32}\.(pdf|jpg|jpeg|png|webp)$/;

export const MAX_FORM_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_DOCUMENT_MIMES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const ALLOWED_DOCUMENT_EXT_RE = /\.(pdf|jpe?g|png|webp)$/i;

/** Strict client-side check matching backend rules: PDF or image only, strictly <= 5 MB. */
export function validateFormDocumentFile(file: File): string | null {
  if (!ALLOWED_DOCUMENT_MIMES.has(file.type) && !ALLOWED_DOCUMENT_EXT_RE.test(file.name)) {
    return "Only PDF, PNG, JPEG, or WebP files are allowed.";
  }
  if (file.type && !ALLOWED_DOCUMENT_MIMES.has(file.type)) {
    return "Only PDF, PNG, JPEG, or WebP files are allowed.";
  }
  if (file.name && !ALLOWED_DOCUMENT_EXT_RE.test(file.name)) {
    return "Unsupported extension. Allowed extensions: .pdf, .jpg, .jpeg, .png, .webp.";
  }
  if (file.size === 0) {
    return "Selected file is empty.";
  }
  if (file.size > MAX_FORM_UPLOAD_BYTES) {
    return "File exceeds maximum size of 5 MB.";
  }
  return null;
}

export function extractUploadedFileDisplay(
  raw: FormResponseValue | undefined,
  explicitFileName?: string | null
): string {
  if (explicitFileName) return explicitFileName;
  if (typeof raw !== "string" || !raw.trim()) return "";
  const [refPart, namePart] = raw.split("|");
  return (namePart || refPart || "").trim();
}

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
    return field.field_type === "file_upload"
      ? `Please upload a valid PDF or image for ${field.label}.`
      : `${field.label} is required.`;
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
  if (field.field_type === "file_upload") {
    const [storedRef] = strVal.split("|");
    if (!FILE_REF_RE.test(storedRef.trim())) {
      return "Please upload a valid PDF or image file (max 5 MB).";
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
