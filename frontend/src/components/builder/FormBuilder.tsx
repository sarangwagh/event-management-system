import { ArrowDown, ArrowRight, ArrowUp, Eye, Loader2, Plus, Save, Ticket, Trash2, X } from "lucide-react";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { fetchFormFields, saveFormFields } from "@/api/formFields";
import { fetchLandingPage } from "@/api/landing";
import { fetchTicketsConfig } from "@/api/tickets";
import { DynamicFormFields } from "@/components/public/DynamicFormFields";
import { AlertBanner } from "@/components/ui/alert-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { validateSingleField, type FormValuesMap } from "@/lib/formValidation";
import type { EventSummary } from "@/types/events";
import {
  FIELD_TYPE_OPTIONS,
  type FormFieldConfig,
  type FormFieldType,
} from "@/types/formFields";
import type { LandingPageConfig } from "@/types/landing";
import type { StudioStepHandle } from "@/types/studio";
import type { TicketCategory } from "@/types/tickets";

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
  const { organization } = useAuth();
  const [fields, setFields] = useState<FormFieldConfig[]>([]);
  const [previewValues, setPreviewValues] = useState<FormValuesMap>({});
  const [previewFieldErrors, setPreviewFieldErrors] = useState<Record<string, string>>({});
  const [previewTickets, setPreviewTickets] = useState<TicketCategory[]>([]);
  const [previewSelectedTicketId, setPreviewSelectedTicketId] = useState<number | null>(null);
  const [previewLanding, setPreviewLanding] = useState<LandingPageConfig | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [emailTipDismissed, setEmailTipDismissed] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pendingScrollKey, setPendingScrollKey] = useState<string | null>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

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

  function validatePlaceholder(val: string | null | undefined): string | null {
    if ((val ?? "").trim().length > 250) return "Placeholder cannot exceed 250 characters.";
    return null;
  }

  useEffect(() => {
    setLoading(true);
    fetchFormFields(event.id)
      .then((data) => setFields(data))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load form fields"))
      .finally(() => setLoading(false));
  }, [event.id]);

  useEffect(() => {
    if (!showPreviewModal) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowPreviewModal(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    Promise.all([fetchTicketsConfig(event.id), fetchLandingPage(event.id)])
      .then(([tickets, landing]) => {
        setPreviewTickets(tickets.categories);
        const firstAvailable = tickets.categories.find((c) => c.remaining_seats > 0);
        setPreviewSelectedTicketId(
          firstAvailable?.id ?? tickets.categories[0]?.id ?? null
        );
        setPreviewLanding(landing);
      })
      .catch(() => {});

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [event.id, showPreviewModal]);

  useEffect(() => {
    if (!pendingScrollKey) return;
    const targetEl = cardRefs.current[pendingScrollKey];
    if (!targetEl) return;
    targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
    const labelInput = targetEl.querySelector<HTMLInputElement>("input[data-field-label='true']");
    if (labelInput) {
      labelInput.focus({ preventScroll: true });
      labelInput.select();
    }
    setPendingScrollKey(null);
  }, [fields, pendingScrollKey]);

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
    setPendingScrollKey(key);
  }

  function addPresetField(preset: Omit<FormFieldConfig, "id" | "order_index">) {
    const keys = new Set(fields.map((f) => f.field_key));
    const key = keys.has(preset.field_key)
      ? generateFieldKey(preset.field_key, keys)
      : preset.field_key;
    setFields([...fields, { ...preset, field_key: key }]);
    setPendingScrollKey(key);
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

    const nextErrors: Record<string, string> = {};
    const cleanedFields: FormFieldConfig[] = [];
    let firstError: string | null = null;

    fields.forEach((f, idx) => {
      const trimmedLabel = f.label.trim();
      const labelErr = validateLabel(f.label);
      if (labelErr) {
        nextErrors[`label-${idx}`] = labelErr;
        if (!firstError) firstError = labelErr;
      }

      const phErr = validatePlaceholder(f.placeholder);
      if (phErr) {
        nextErrors[`placeholder-${idx}`] = phErr;
        if (!firstError) firstError = phErr;
      }

      if (["dropdown", "radio", "checkbox"].includes(f.field_type)) {
        const optsErr = validateOptionsList(f.options);
        if (optsErr) {
          nextErrors[`opts-${idx}`] = optsErr;
          if (!firstError) {
            firstError = `Field "${trimmedLabel || `#${idx + 1}`}": ${optsErr}`;
          }
        }
        const uniqueOpts = Array.from(new Set(f.options.map((o) => o.trim()).filter(Boolean)));
        cleanedFields.push({ ...f, label: trimmedLabel, options: uniqueOpts });
      } else {
        cleanedFields.push({ ...f, label: trimmedLabel, options: [] });
      }
    });

    setFieldErrors(nextErrors);
    if (firstError) {
      setError(firstError);
      return false;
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
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setPreviewFieldErrors({});
              setShowPreviewModal(true);
            }}
          >
            <Eye className="h-4 w-4" />
            Preview Form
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

      <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />
      <AlertBanner variant="success" message={notice} onDismiss={() => setNotice(null)} />
      {!fields.some((f) => f.field_type === "email") && !emailTipDismissed && (
        <AlertBanner
          variant="warning"
          autoDismissMs={8000}
          onDismiss={() => setEmailTipDismissed(true)}
          message={
            <>
              Tip: Add an <strong>Email</strong> field so participants receive confirmation emails
              and are searchable by email.
            </>
          }
        />
      )}

      {/* Quick Presets & Custom Field Action */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 pb-3">
          <div>
            <CardTitle className="text-sm font-semibold">Quick-Add Common Fields</CardTitle>
            <CardDescription>Click a preset or add a blank custom field to the form.</CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={fields.length >= 50}
            onClick={addCustomField}
          >
            <Plus className="h-4 w-4" />
            Add Custom Field
          </Button>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {PRESET_FIELDS.map((preset) => (
            <Button
              key={preset.field_key}
              type="button"
              variant="outline"
              size="sm"
              disabled={fields.length >= 50}
              onClick={() => addPresetField(preset)}
            >
              <Plus className="h-3.5 w-3.5" />
              {preset.label}
            </Button>
          ))}
        </CardContent>
      </Card>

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
                <Card
                  key={`${field.field_key}-${idx}`}
                  ref={(el) => {
                    cardRefs.current[field.field_key] = el;
                  }}
                >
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
                          data-field-label="true"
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
                          aria-invalid={Boolean(fieldErrors[`placeholder-${idx}`])}
                          placeholder="Hint text shown inside input"
                          onChange={(e) => {
                            const val = e.target.value;
                            updateField(idx, { placeholder: val });
                            if (fieldErrors[`placeholder-${idx}`]) {
                              setItemError(`placeholder-${idx}`, validatePlaceholder(val));
                            }
                          }}
                          onBlur={() =>
                            setItemError(
                              `placeholder-${idx}`,
                              validatePlaceholder(field.placeholder)
                            )
                          }
                        />
                        {fieldErrors[`placeholder-${idx}`] && (
                          <p className="text-xs text-destructive">
                            {fieldErrors[`placeholder-${idx}`]}
                          </p>
                        )}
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

      {showPreviewModal &&
        createPortal(
          (() => {
            const primaryColor = previewLanding?.theme_config.primary_color || "#2563eb";
            const accentColor = previewLanding?.theme_config.accent_color || "#0f172a";
            const isDark = previewLanding?.theme_config.appearance === "dark";

            return (
              <div
                className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
                onClick={() => setShowPreviewModal(false)}
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="form-preview-dialog-title"
                  onClick={(e) => e.stopPropagation()}
                  style={{ borderTopWidth: "4px", borderTopColor: accentColor }}
                  className={`relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border p-6 shadow-2xl ${
                    isDark ? "border-slate-800 bg-slate-900 text-slate-100" : "bg-white text-slate-900"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold text-white"
                        style={{ backgroundColor: primaryColor }}
                      >
                        <Ticket className="h-3.5 w-3.5" />
                        Free Registration
                      </span>
                      <Badge variant="outline">Preview Mode</Badge>
                    </div>
                    <button
                      type="button"
                      aria-label="Close form preview"
                      onClick={() => setShowPreviewModal(false)}
                      className={`rounded-lg p-1.5 transition-colors ${
                        isDark
                          ? "text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                          : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <h3 id="form-preview-dialog-title" className="mt-3 text-xl font-bold">
                    Register Now
                  </h3>
                  <p className={`mt-1 text-xs ${isDark ? "text-slate-300" : "text-muted-foreground"}`}>
                    Hosted by {organization?.name || event.organizer_details}
                  </p>

                  <div className="mt-5 space-y-5">
                    <div className="space-y-2">
                      <p className="text-sm font-medium">Select Ticket Category *</p>
                      {previewTickets.length === 0 ? (
                        <p className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
                          Ticket categories configured in Step 2 will appear here.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {previewTickets.map((cat, idx) => {
                            const selected = previewSelectedTicketId === (cat.id ?? idx);
                            return (
                              <label
                                key={cat.id ?? idx}
                                className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-3 transition-colors ${
                                  selected
                                    ? "border-primary bg-primary/5"
                                    : isDark
                                    ? "border-slate-700 hover:border-slate-500"
                                    : "hover:border-slate-400"
                                }`}
                              >
                                <div className="flex items-start gap-2.5">
                                  <input
                                    type="radio"
                                    name="preview_ticket_category"
                                    checked={selected}
                                    onChange={() => setPreviewSelectedTicketId(cat.id ?? idx)}
                                    className="mt-1 h-4 w-4 accent-primary"
                                  />
                                  <div>
                                    <p className="text-sm font-semibold">{cat.name}</p>
                                    {cat.description && (
                                      <p
                                        className={`text-xs ${
                                          isDark ? "text-slate-300" : "text-muted-foreground"
                                        }`}
                                      >
                                        {cat.description}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <Badge variant="outline" className="shrink-0">
                                  {cat.remaining_seats} left
                                </Badge>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {fields.length === 0 ? (
                      <p className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
                        No registration fields configured yet.
                      </p>
                    ) : (
                      <DynamicFormFields
                        fields={fields}
                        values={previewValues}
                        errors={previewFieldErrors}
                        onChange={(key, val) => {
                          setPreviewValues((prev) => ({ ...prev, [key]: val }));
                          if (previewFieldErrors[key]) {
                            const field = fields.find((f) => f.field_key === key);
                            const msg = field ? validateSingleField(field, val) : null;
                            setPreviewFieldErrors((prev) => {
                              const next = { ...prev };
                              if (msg) next[key] = msg;
                              else delete next[key];
                              return next;
                            });
                          }
                        }}
                        onBlur={(key) => {
                          const field = fields.find((f) => f.field_key === key);
                          if (!field) return;
                          const msg = validateSingleField(field, previewValues[key]);
                          setPreviewFieldErrors((prev) => {
                            const next = { ...prev };
                            if (msg) next[key] = msg;
                            else delete next[key];
                            return next;
                          });
                        }}
                      />
                    )}

                    <Button
                      type="button"
                      disabled
                      className="w-full text-white opacity-80"
                      style={{ backgroundColor: primaryColor }}
                    >
                      Submission Disabled in Preview
                    </Button>
                  </div>
                </div>
              </div>
            );
          })(),
          document.body
        )}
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
