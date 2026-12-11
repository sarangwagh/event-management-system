import { FileText, Loader2, Upload, X } from "lucide-react";
import { useState } from "react";
import { uploadPublicFormDocument } from "@/api/public";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  extractUploadedFileDisplay,
  validateFormDocumentFile,
  type FormValuesMap,
} from "@/lib/formValidation";
import type { FormFieldConfig } from "@/types/formFields";

interface DynamicFormFieldsProps {
  fields: FormFieldConfig[];
  values: FormValuesMap;
  errors?: Record<string, string>;
  onChange: (fieldKey: string, value: string | string[]) => void;
  onBlur?: (fieldKey: string) => void;
  disabled?: boolean;
  eventSlug?: string;
  previewMode?: boolean;
  onUploadBusyChange?: (busy: boolean) => void;
}

export function DynamicFormFields({
  fields,
  values,
  errors = {},
  onChange,
  onBlur,
  disabled = false,
  eventSlug,
  previewMode = false,
  onUploadBusyChange,
}: DynamicFormFieldsProps) {
  const [uploadingKeys, setUploadingKeys] = useState<Record<string, boolean>>({});
  const [uploadErrors, setUploadErrors] = useState<Record<string, string>>({});

  async function handleFileSelect(fieldKey: string, file: File | undefined) {
    if (!file) return;
    const validationError = validateFormDocumentFile(file);
    if (validationError) {
      setUploadErrors((prev) => ({ ...prev, [fieldKey]: validationError }));
      return;
    }

    setUploadErrors((prev) => {
      const next = { ...prev };
      delete next[fieldKey];
      return next;
    });

    if (previewMode || !eventSlug) {
      // Simulate clean selection inside Form Builder preview modal without calling live backend.
      const dummyRef = `${"0".repeat(32)}${file.name.toLowerCase().endsWith(".pdf") ? ".pdf" : ".png"}`;
      onChange(fieldKey, `${dummyRef}|${file.name}`);
      return;
    }

    setUploadingKeys((prev) => {
      const next = { ...prev, [fieldKey]: true };
      onUploadBusyChange?.(true);
      return next;
    });

    try {
      const uploaded = await uploadPublicFormDocument(eventSlug, file);
      onChange(fieldKey, `${uploaded.file_ref}|${uploaded.file_name}`);
    } catch (err) {
      setUploadErrors((prev) => ({
        ...prev,
        [fieldKey]: err instanceof Error ? err.message : "Failed to upload file.",
      }));
    } finally {
      setUploadingKeys((prev) => {
        const next = { ...prev };
        delete next[fieldKey];
        onUploadBusyChange?.(Object.keys(next).length > 0);
        return next;
      });
    }
  }

  return (
    <div className="space-y-4">
      {fields.map((field) => {
        const value = values[field.field_key];
        const errorMsg = uploadErrors[field.field_key] || errors[field.field_key];
        const stringVal = typeof value === "string" ? value : "";
        const arrayVal = Array.isArray(value) ? value : [];
        const isUploadingFile = Boolean(uploadingKeys[field.field_key]);
        const uploadedDisplayName =
          field.field_type === "file_upload" ? extractUploadedFileDisplay(stringVal) : "";

        return (
          <div key={field.field_key} className="space-y-1.5">
            <Label htmlFor={`field-${field.field_key}`}>
              {field.label}
              {field.is_required && <span className="ml-1 text-destructive">*</span>}
            </Label>

            {field.field_type === "short_text" && (
              <Input
                id={`field-${field.field_key}`}
                type="text"
                maxLength={500}
                disabled={disabled}
                aria-invalid={Boolean(errorMsg)}
                placeholder={field.placeholder ?? ""}
                value={stringVal}
                onChange={(e) => onChange(field.field_key, e.target.value)}
                onBlur={() => onBlur?.(field.field_key)}
              />
            )}

            {field.field_type === "long_text" && (
              <Textarea
                id={`field-${field.field_key}`}
                maxLength={5000}
                disabled={disabled}
                aria-invalid={Boolean(errorMsg)}
                placeholder={field.placeholder ?? ""}
                value={stringVal}
                onChange={(e) => onChange(field.field_key, e.target.value)}
                onBlur={() => onBlur?.(field.field_key)}
              />
            )}

            {field.field_type === "email" && (
              <Input
                id={`field-${field.field_key}`}
                type="email"
                maxLength={500}
                disabled={disabled}
                aria-invalid={Boolean(errorMsg)}
                placeholder={field.placeholder ?? "name@example.com"}
                value={stringVal}
                onChange={(e) => onChange(field.field_key, e.target.value)}
                onBlur={() => onBlur?.(field.field_key)}
              />
            )}

            {field.field_type === "phone" && (
              <Input
                id={`field-${field.field_key}`}
                type="tel"
                maxLength={26}
                disabled={disabled}
                aria-invalid={Boolean(errorMsg)}
                placeholder={field.placeholder ?? "+91 98765 43210"}
                value={stringVal}
                onChange={(e) => onChange(field.field_key, e.target.value)}
                onBlur={() => onBlur?.(field.field_key)}
              />
            )}

            {field.field_type === "number" && (
              <Input
                id={`field-${field.field_key}`}
                type="number"
                disabled={disabled}
                aria-invalid={Boolean(errorMsg)}
                placeholder={field.placeholder ?? ""}
                value={stringVal}
                onChange={(e) => {
                  if (e.target.value.length <= 20) {
                    onChange(field.field_key, e.target.value);
                  }
                }}
                onBlur={() => onBlur?.(field.field_key)}
              />
            )}

            {field.field_type === "date" && (
              <Input
                id={`field-${field.field_key}`}
                type="date"
                disabled={disabled}
                aria-invalid={Boolean(errorMsg)}
                value={stringVal}
                onChange={(e) => onChange(field.field_key, e.target.value)}
                onBlur={() => onBlur?.(field.field_key)}
              />
            )}

            {field.field_type === "file_upload" && (
              <div className="space-y-2">
                {uploadedDisplayName ? (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-sm text-emerald-950">
                    <div className="flex min-w-0 items-center gap-2">
                      <FileText className="h-4 w-4 shrink-0 text-emerald-600" />
                      <span className="truncate font-medium">{uploadedDisplayName}</span>
                    </div>
                    <button
                      type="button"
                      disabled={disabled || isUploadingFile}
                      onClick={() => {
                        onChange(field.field_key, "");
                        setUploadErrors((prev) => {
                          const next = { ...prev };
                          delete next[field.field_key];
                          return next;
                        });
                      }}
                      title="Remove file"
                      className="shrink-0 rounded p-1 text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <label
                    htmlFor={`field-${field.field_key}`}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-dashed px-3.5 py-2.5 text-sm transition-colors hover:bg-slate-50/80 ${
                      errorMsg ? "border-destructive bg-destructive/5" : "border-input"
                    } ${disabled || isUploadingFile ? "pointer-events-none opacity-60" : ""}`}
                  >
                    <div className="flex items-center gap-2.5 text-muted-foreground">
                      {isUploadingFile ? (
                        <Loader2 className="h-4 w-4 animate-spin text-primary" />
                      ) : (
                        <Upload className="h-4 w-4 text-primary" />
                      )}
                      <span>
                        {isUploadingFile
                          ? "Uploading file..."
                          : "Choose PDF or Image (PNG, JPEG, WebP · max 5 MB)"}
                      </span>
                    </div>
                    <input
                      id={`field-${field.field_key}`}
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
                      disabled={disabled || isUploadingFile}
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        void handleFileSelect(field.field_key, file);
                        e.target.value = "";
                      }}
                      onBlur={() => onBlur?.(field.field_key)}
                    />
                  </label>
                )}
              </div>
            )}

            {field.field_type === "dropdown" && (
              <select
                id={`field-${field.field_key}`}
                disabled={disabled}
                aria-invalid={Boolean(errorMsg)}
                value={stringVal}
                onChange={(e) => onChange(field.field_key, e.target.value)}
                onBlur={() => onBlur?.(field.field_key)}
                className={`flex h-10 w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 disabled:opacity-50 ${
                  errorMsg
                    ? "border-destructive focus-visible:ring-destructive"
                    : "border-input focus-visible:ring-ring"
                }`}
              >
                <option value="">Select an option...</option>
                {field.options.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            )}

            {field.field_type === "radio" && (
              <div
                className={`space-y-1.5 rounded-md pt-1 ${
                  errorMsg ? "border border-destructive/70 p-2.5" : ""
                }`}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) {
                    onBlur?.(field.field_key);
                  }
                }}
              >
                {field.options.map((opt) => (
                  <label key={opt} className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name={`field-${field.field_key}`}
                      disabled={disabled}
                      checked={stringVal === opt}
                      onChange={() => onChange(field.field_key, opt)}
                      className="h-4 w-4 accent-primary"
                    />
                    <span>{opt}</span>
                  </label>
                ))}
              </div>
            )}

            {field.field_type === "checkbox" && (
              <div
                className={`space-y-1.5 rounded-md pt-1 ${
                  errorMsg ? "border border-destructive/70 p-2.5" : ""
                }`}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) {
                    onBlur?.(field.field_key);
                  }
                }}
              >
                {field.options.map((opt) => {
                  const checked = arrayVal.includes(opt);
                  return (
                    <label key={opt} className="flex cursor-pointer items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        disabled={disabled}
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            onChange(field.field_key, [...arrayVal, opt]);
                          } else {
                            onChange(
                              field.field_key,
                              arrayVal.filter((item) => item !== opt)
                            );
                          }
                        }}
                        className="h-4 w-4 rounded accent-primary"
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
            )}

            {errorMsg && <p className="text-xs text-destructive">{errorMsg}</p>}
          </div>
        );
      })}
    </div>
  );
}
