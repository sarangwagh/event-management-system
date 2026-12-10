import { ArrowDown, ArrowRight, ArrowUp, Loader2, Plus, Save, Trash2, X } from "lucide-react";
import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
import { fetchFormFields, saveFormFields } from "@/api/formFields";
import { DynamicFormFields } from "@/components/public/DynamicFormFields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { FormValuesMap } from "@/lib/formValidation";
import type { EventSummary } from "@/types/events";
import {
  FIELD_TYPE_OPTIONS,
  type FormFieldConfig,
  type FormFieldType,
} from "@/types/formFields";
import type { StudioStepHandle } from "@/types/studio";

const PRESET_FIELDS: Omit<FormFieldConfig, "id" | "order_index">[] = [
  {
    field_key: "college_university",
    label: "College / University",
    field_type: "short_text",
    is_required: false,
    placeholder: "Enter institution name",
    options: [],
  },
  {
    field_key: "course_branch",
    label: "Course / Branch",
    field_type: "short_text",
    is_required: false,
    placeholder: "e.g. B.Tech Computer Science",
    options: [],
  },
  {
    field_key: "year_of_study",
    label: "Year of Study",
    field_type: "dropdown",
    is_required: false,
    placeholder: null,
    options: ["1st Year", "2nd Year", "3rd Year", "4th Year", "Graduate / Other"],
  },
  {
    field_key: "company",
    label: "Company",
    field_type: "short_text",
    is_required: false,
    placeholder: "Organization / Employer",
    options: [],
  },
  {
    field_key: "designation",
    label: "Designation",
    field_type: "short_text",
    is_required: false,
    placeholder: "e.g. Software Engineer",
    options: [],
  },
  {
    field_key: "age",
    label: "Age",
    field_type: "number",
    is_required: false,
    placeholder: "e.g. 21",
    options: [],
  },
  {
    field_key: "gender",
    label: "Gender",
    field_type: "radio",
    is_required: false,
    placeholder: null,
    options: ["Female", "Male", "Non-binary", "Prefer not to say"],
  },
  {
    field_key: "address",
    label: "Address",
    field_type: "long_text",
    is_required: false,
    placeholder: "City, State, Postal Code",
    options: [],
  },
];

function generateFieldKey(label: string, existingKeys: Set<string>): string {
  const base =
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 40) || "custom_field";
  const safeBase = /^[a-z]/.test(base) ? base : `field_${base}`;
  let candidate = safeBase;
  let counter = 2;
  while (existingKeys.has(candidate)) {
    candidate = `${safeBase}_${counter}`;
    counter += 1;
  }
  return candidate;
}

export const FormBuilder = forwardRef<
  StudioStepHandle,
  { event: EventSummary; onSaveAndNext?: () => void }
>(function FormBuilder({ event, onSaveAndNext }, ref) {
  const [fields, setFields] = useState<FormFieldConfig[]>([]);
  const [previewValues, setPreviewValues] = useState<FormValuesMap>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function setItemError(key: string, msg: string | null) {
    setFieldErrors((prev) => {
      const next = { ...prev };
      if (msg) next[key] = msg;
      else delete next[key];
      return next;
    });
  }

  function validateLabel(val: string): string | null {
    const trimmed = val.trim();
    if (!trimmed) return "Field label is required.";
    if (trimmed.length > 200) return "Field label cannot exceed 200 characters.";
    return null;
  }

  function validateOptionsList(opts: string[]): string | null {
    const cleaned = opts.map((o) => o.trim());
    if (cleaned.some((o) => !o)) return "Options cannot be blank.";
    if (new Set(cleaned).size !== cleaned.length) return "Options must be unique.";
    return null;
  }

  useEffect(() => {
    setLoading(true);
    fetchFormFields(event.id)
      .then((data) => setFields(data))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load form fields"))
      .finally(() => setLoading(false));
  }, [event.id]);

  function addCustomField() {
    const keys = new Set(fields.map((f) => f.field_key));
    const key = generateFieldKey("custom_question", keys);
    setFields([
      ...fields,
      {
        field_key: key,
        label: "Custom Question",
        field_type: "short_text",
        is_required: false,
        placeholder: "",
        options: [],
      },
    ]);
  }

  function addPresetField(preset: Omit<FormFieldConfig, "id" | "order_index">) {
    const keys = new Set(fields.map((f) => f.field_key));
    const key = keys.has(preset.field_key)
      ? generateFieldKey(preset.field_key, keys)
      : preset.field_key;
    setFields([...fields, { ...preset, field_key: key }]);
  }

  function updateField(index: number, patch: Partial<FormFieldConfig>) {
    const next = [...fields];
    const current = next[index];
    const updated = { ...current, ...patch };
    if (
      patch.field_type &&
      ["dropdown", "radio", "checkbox"].includes(patch.field_type) &&
      updated.options.length === 0
    ) {
      updated.options = ["Option 1", "Option 2"];
    }
    next[index] = updated;
    setFields(next);
  }

  function moveField(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= fields.length) return;
    const next = [...fields];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setFields(next);
  }

  async function handleSave(): Promise<boolean> {
    if (loading) return false;
    setError(null);
    setNotice(null);
    if (fields.length === 0) {
      setError("Add at least one registration form field before saving.");
      return false;
    }

    const cleanedFields: FormFieldConfig[] = [];
    for (const f of fields) {
      const trimmedLabel = f.label.trim();
      if (!trimmedLabel || trimmedLabel.length > 200) {
        setError("Every form field must have a label (1 to 200 characters).");
        return false;
      }
      if (["dropdown", "radio", "checkbox"].includes(f.field_type)) {
        const validOpts = f.options.map((o) => o.trim()).filter(Boolean);
        if (validOpts.length === 0) {
          setError(`Field "${trimmedLabel}" requires at least one non-empty option.`);
          return false;
        }
        const uniqueOpts = Array.from(new Set(validOpts));
        if (uniqueOpts.length !== validOpts.length) {
          setError(`Field "${trimmedLabel}" contains duplicate options.`);
          return false;
        }
        cleanedFields.push({ ...f, label: trimmedLabel, options: uniqueOpts });
      } else {
        cleanedFields.push({ ...f, label: trimmedLabel, options: [] });
      }
    }

    setSaving(true);
    try {
      const saved = await saveFormFields(event.id, cleanedFields);
      setFields(saved);
      setNotice("Registration form schema saved.");
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save form fields");
      return false;
    } finally {
      setSaving(false);
    }
  }

  useImperativeHandle(ref, () => ({ save: handleSave }));

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-12 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span>Loading Registration Form Builder...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Dynamic Registration Form Builder</h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Configure participant fields, mandatory rules, and custom options for the public page.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={addCustomField}>
            <Plus className="h-4 w-4" />
            Add Custom Field
          </Button>
          <Button type="button" variant="outline" onClick={handleSave} disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Save Form
              </>
            )}
          </Button>
          {onSaveAndNext && (
            <Button
              type="button"
              disabled={saving}
              onClick={async () => {
                if (await handleSave()) onSaveAndNext();
              }}
            >
              Save &amp; Next
              <ArrowRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-md border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {notice}
        </div>
      )}
      {!fields.some((f) => f.field_type === "email") && (
        <div className="rounded-md border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
          Tip: Add an <strong>Email</strong> field so participants receive confirmation emails and
          are searchable by email.
        </div>
      )}

      {/* Quick Presets */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">Quick-Add Common Fields</CardTitle>
          <CardDescription>Click a preset to insert it into your registration form.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {PRESET_FIELDS.map((preset) => (
            <Button
              key={preset.field_key}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => addPresetField(preset)}
            >
              <Plus className="h-3.5 w-3.5" />
              {preset.label}
            </Button>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Editor Column */}
        <div className="space-y-4">
          {fields.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                No fields configured yet. Add a preset or custom field above.
              </CardContent>
            </Card>
          ) : (
            fields.map((field, idx) => {
              const needsOptions = ["dropdown", "radio", "checkbox"].includes(field.field_type);
              return (
                <Card key={`${field.field_key}-${idx}`}>
                  <CardContent className="space-y-3 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary">#{idx + 1}</Badge>
                        <span className="font-mono text-xs text-muted-foreground">
                          {field.field_key}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={idx === 0}
                          onClick={() => moveField(idx, -1)}
                        >
                          <ArrowUp className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={idx === fields.length - 1}
                          onClick={() => moveField(idx, 1)}
                        >
                          <ArrowDown className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setFields(fields.filter((_, i) => i !== idx))}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label>Field Label *</Label>
                        <Input
                          value={field.label}
                          maxLength={200}
                          aria-invalid={Boolean(fieldErrors[`label-${idx}`])}
                          onChange={(e) => {
                            const val = e.target.value;
                            updateField(idx, { label: val });
                            if (fieldErrors[`label-${idx}`]) {
                              setItemError(`label-${idx}`, validateLabel(val));
                            }
                          }}
                          onBlur={() =>
                            setItemError(`label-${idx}`, validateLabel(field.label))
                          }
                        />
                        {fieldErrors[`label-${idx}`] && (
                          <p className="text-xs text-destructive">
                            {fieldErrors[`label-${idx}`]}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1">
                        <Label>Field Type</Label>
                        <select
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                          value={field.field_type}
                          onChange={(e) =>
                            updateField(idx, { field_type: e.target.value as FormFieldType })
                          }
                        >
                          {FIELD_TYPE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 sm:items-end">
                      <div className="space-y-1">
                        <Label>Placeholder (optional)</Label>
                        <Input
                          value={field.placeholder ?? ""}
                          maxLength={250}
                          disabled={needsOptions || field.field_type === "date"}
                          placeholder="Hint text shown inside input"
                          onChange={(e) => updateField(idx, { placeholder: e.target.value })}
                        />
                      </div>
                      <label className="flex h-10 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm font-medium">
                        <input
                          type="checkbox"
                          checked={field.is_required}
                          onChange={(e) => updateField(idx, { is_required: e.target.checked })}
                          className="h-4 w-4 rounded accent-primary"
                        />
                        <span>Mandatory field</span>
                      </label>
                    </div>

                    {needsOptions && (
                      <div className="space-y-2 rounded-lg border bg-slate-50 p-3">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs uppercase tracking-wide text-slate-600">
                            Options ({field.options.length})
                          </Label>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={field.options.length >= 50}
                            onClick={() =>
                              updateField(idx, {
                                options: [...field.options, `Option ${field.options.length + 1}`],
                              })
                            }
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add Option
                          </Button>
                        </div>
                        <div className="space-y-2">
                          {field.options.map((opt, optIdx) => (
                            <div key={optIdx} className="flex items-center gap-2">
                              <Input
                                value={opt}
                                maxLength={120}
                                aria-invalid={Boolean(
                                  fieldErrors[`opts-${idx}`] &&
                                    (!opt.trim() ||
                                      field.options.filter((o) => o.trim() === opt.trim()).length >
                                        1)
                                )}
                                onChange={(e) => {
                                  const nextOpts = [...field.options];
                                  nextOpts[optIdx] = e.target.value;
                                  updateField(idx, { options: nextOpts });
                                  if (fieldErrors[`opts-${idx}`]) {
                                    setItemError(`opts-${idx}`, validateOptionsList(nextOpts));
                                  }
                                }}
                                onBlur={() =>
                                  setItemError(`opts-${idx}`, validateOptionsList(field.options))
                                }
                              />
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                disabled={field.options.length <= 1}
                                onClick={() => {
                                  const nextOpts = field.options.filter((_, i) => i !== optIdx);
                                  updateField(idx, { options: nextOpts });
                                  setItemError(`opts-${idx}`, validateOptionsList(nextOpts));
                                }}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          ))}
                          {fieldErrors[`opts-${idx}`] && (
                            <p className="text-xs text-destructive">
                              {fieldErrors[`opts-${idx}`]}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>

        {/* Live Preview Column */}
        <div>
          <Card className="sticky top-20">
            <CardHeader>
              <CardTitle className="text-base">Live Form Preview</CardTitle>
              <CardDescription>
                Exact appearance of your dynamic fields on the public landing page.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {fields.length === 0 ? (
                <p className="text-sm text-muted-foreground">No fields to preview.</p>
              ) : (
                <DynamicFormFields
                  fields={fields}
                  values={previewValues}
                  onChange={(key, val) =>
                    setPreviewValues((prev) => ({ ...prev, [key]: val }))
                  }
                />
              )}
            </CardContent>
          </Card>
        </div>
      </div>
      {onSaveAndNext && (
        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <Button type="button" variant="outline" onClick={handleSave} disabled={saving}>
            <Save className="h-4 w-4" />
            Save Form
          </Button>
          <Button
            type="button"
            disabled={saving}
            onClick={async () => {
              if (await handleSave()) onSaveAndNext();
            }}
          >
            Save &amp; Next
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
});
