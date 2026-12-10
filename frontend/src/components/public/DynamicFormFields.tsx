import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { FormValuesMap } from "@/lib/formValidation";
import type { FormFieldConfig } from "@/types/formFields";

interface DynamicFormFieldsProps {
  fields: FormFieldConfig[];
  values: FormValuesMap;
  errors?: Record<string, string>;
  onChange: (fieldKey: string, value: string | string[]) => void;
  onBlur?: (fieldKey: string) => void;
  disabled?: boolean;
}

export function DynamicFormFields({
  fields,
  values,
  errors = {},
  onChange,
  onBlur,
  disabled = false,
}: DynamicFormFieldsProps) {
  return (
    <div className="space-y-4">
      {fields.map((field) => {
        const value = values[field.field_key];
        const errorMsg = errors[field.field_key];
        const stringVal = typeof value === "string" ? value : "";
        const arrayVal = Array.isArray(value) ? value : [];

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
