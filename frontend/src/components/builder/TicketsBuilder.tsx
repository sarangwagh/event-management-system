import { ArrowRight, Loader2, Plus, Save, Ticket, Trash2 } from "lucide-react";
import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
import { fetchTicketsConfig, saveTicketsConfig } from "@/api/tickets";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { EventSummary } from "@/types/events";
import type { StudioStepHandle } from "@/types/studio";
import type { TicketCategory, TicketsConfig } from "@/types/tickets";

function toDateTimeLocal(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export const TicketsBuilder = forwardRef<
  StudioStepHandle,
  {
    event: EventSummary;
    onUpdated?: () => void;
    onSaveAndNext?: () => void;
  }
>(function TicketsBuilder({ event, onUpdated, onSaveAndNext }, ref) {
  const [config, setConfig] = useState<TicketsConfig | null>(null);
  const [maxCapacity, setMaxCapacity] = useState<number>(event.max_capacity);
  const [regStartLocal, setRegStartLocal] = useState<string>("");
  const [regEndLocal, setRegEndLocal] = useState<string>("");
  const [categories, setCategories] = useState<TicketCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function setFieldError(key: string, msg: string | null) {
    setFieldErrors((prev) => {
      const next = { ...prev };
      if (msg) next[key] = msg;
      else delete next[key];
      return next;
    });
  }

  function validateCapacityValue(val: number): string | null {
    if (!Number.isInteger(val) || val < 1 || val > 1000000) {
      return "Max capacity must be a whole number between 1 and 1,000,000.";
    }
    const booked = config?.total_registrations ?? 0;
    if (val < booked) {
      return `Cannot be less than booked seats (${booked}).`;
    }
    return null;
  }

  function validateWindowDates(startVal: string, endVal: string): {
    startErr: string | null;
    endErr: string | null;
  } {
    const startErr = !startVal
      ? "Registration start date is required."
      : Number.isNaN(new Date(startVal).getTime())
      ? "Enter a valid start date."
      : null;
    let endErr = !endVal
      ? "Registration end date is required."
      : Number.isNaN(new Date(endVal).getTime())
      ? "Enter a valid end date."
      : null;
    if (!startErr && !endErr && new Date(endVal) <= new Date(startVal)) {
      endErr = "Registration end date must be after the start date.";
    }
    return { startErr, endErr };
  }

  function validateTierName(name: string, idx: number, list: TicketCategory[]): string | null {
    const trimmed = name.trim();
    if (!trimmed) return "Category name is required.";
    if (trimmed.length > 120) return "Name cannot exceed 120 characters.";
    const dup = list.some(
      (item, otherIdx) => otherIdx !== idx && item.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (dup) return "Category names must be unique.";
    return null;
  }

  function validateTierQty(qty: number, booked: number): string | null {
    if (!Number.isInteger(qty) || qty < 1 || qty > 1000000) {
      return "Quantity must be between 1 and 1,000,000.";
    }
    if (qty < booked) {
      return `Cannot be below booked (${booked}).`;
    }
    return null;
  }

  useEffect(() => {
    setLoading(true);
    fetchTicketsConfig(event.id)
      .then((data) => {
        setConfig(data);
        setMaxCapacity(data.max_capacity);
        setRegStartLocal(toDateTimeLocal(data.reg_start_at));
        setRegEndLocal(toDateTimeLocal(data.reg_end_at));
        setCategories(
          data.categories.length > 0
            ? data.categories
            : [
                {
                  name: "General",
                  description: "Standard free admission pass",
                  quantity: data.max_capacity,
                  registered_count: 0,
                  remaining_seats: data.max_capacity,
                },
              ]
        );
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load tickets"))
      .finally(() => setLoading(false));
  }, [event.id]);

  function addPreset(name: string, description: string) {
    if (categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) return;
    setCategories([
      ...categories,
      {
        name,
        description,
        quantity: 50,
        registered_count: 0,
        remaining_seats: 50,
      },
    ]);
  }

  async function handleSave(): Promise<boolean> {
    if (loading) return false;
    setError(null);
    setNotice(null);

    if (!Number.isInteger(maxCapacity) || maxCapacity < 1 || maxCapacity > 1000000) {
      setError("Max event capacity must be a whole number between 1 and 1,000,000.");
      return false;
    }

    const totalBooked = config?.total_registrations ?? 0;
    if (maxCapacity < totalBooked) {
      setError(`Max event capacity cannot be less than already booked seats (${totalBooked}).`);
      return false;
    }

    if (!regStartLocal || !regEndLocal) {
      setError("Please specify both registration start and end dates.");
      return false;
    }

    const startDate = new Date(regStartLocal);
    const endDate = new Date(regEndLocal);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate <= startDate) {
      setError("Registration end date must be after the start date.");
      return false;
    }

    if (categories.length === 0) {
      setError("Add at least one ticket category.");
      return false;
    }

    const seenNames = new Set<string>();
    for (const c of categories) {
      const trimmed = c.name.trim();
      if (!trimmed || trimmed.length > 120) {
        setError("Every ticket category requires a name (1 to 120 characters).");
        return false;
      }
      const lower = trimmed.toLowerCase();
      if (seenNames.has(lower)) {
        setError(`Duplicate ticket category name "${trimmed}" is not allowed.`);
        return false;
      }
      seenNames.add(lower);
      if (!Number.isInteger(c.quantity) || c.quantity < 1 || c.quantity > 1000000) {
        setError(`Quantity for "${trimmed}" must be a whole number between 1 and 1,000,000.`);
        return false;
      }
      if (c.quantity < c.registered_count) {
        setError(`Quantity for "${trimmed}" cannot be below booked seats (${c.registered_count}).`);
        return false;
      }
    }

    setSaving(true);
    try {
      const updated = await saveTicketsConfig(event.id, {
        max_capacity: Number(maxCapacity),
        reg_start_at: startDate.toISOString(),
        reg_end_at: endDate.toISOString(),
        categories: categories.map((c) => ({
          id: c.id,
          name: c.name.trim(),
          description: c.description?.trim() || null,
          quantity: Number(c.quantity),
        })),
      });
      setConfig(updated);
      setMaxCapacity(updated.max_capacity);
      setRegStartLocal(toDateTimeLocal(updated.reg_start_at));
      setRegEndLocal(toDateTimeLocal(updated.reg_end_at));
      setCategories(updated.categories);
      setNotice("Ticket categories and registration limits saved.");
      onUpdated?.();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save ticket configuration");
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
        <span>Loading Ticket Categories &amp; Capacity...</span>
      </div>
    );
  }

  const totalTierSeats = categories.reduce((sum, c) => sum + (Number(c.quantity) || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Ticket Categories &amp; Capacity</h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            All tickets are free. Control seat quotas per category, overall event capacity, and
            registration dates.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={handleSave} disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Save Tickets &amp; Limits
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

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Event Capacity &amp; Registration Window</CardTitle>
          <CardDescription>
            Registrations stop automatically when seats run out or the end date passes.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="ticket-max-capacity">Max Event Capacity *</Label>
            <Input
              id="ticket-max-capacity"
              type="number"
              min={Math.max(1, config?.total_registrations ?? 0)}
              max={1000000}
              value={maxCapacity}
              aria-invalid={Boolean(fieldErrors.maxCapacity)}
              onChange={(e) => {
                const raw = e.target.value;
                if (raw !== "" && (raw.length > 7 || Number(raw) > 1000000)) return;
                const val = Number(raw);
                setMaxCapacity(val);
                if (fieldErrors.maxCapacity) {
                  setFieldError("maxCapacity", validateCapacityValue(val));
                }
              }}
              onBlur={() => setFieldError("maxCapacity", validateCapacityValue(maxCapacity))}
            />
            {fieldErrors.maxCapacity ? (
              <p className="text-xs text-destructive">{fieldErrors.maxCapacity}</p>
            ) : (
              <p className="text-xs text-muted-foreground">
                {config?.total_registrations ?? 0} already registered · Sum of tier seats:{" "}
                {totalTierSeats}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reg-start">Registration Opens *</Label>
            <Input
              id="reg-start"
              type="datetime-local"
              value={regStartLocal}
              aria-invalid={Boolean(fieldErrors.regStart)}
              onChange={(e) => {
                const val = e.target.value;
                setRegStartLocal(val);
                if (fieldErrors.regStart || fieldErrors.regEnd) {
                  const { startErr, endErr } = validateWindowDates(val, regEndLocal);
                  setFieldError("regStart", startErr);
                  setFieldError("regEnd", endErr);
                }
              }}
              onBlur={() => {
                const { startErr, endErr } = validateWindowDates(regStartLocal, regEndLocal);
                setFieldError("regStart", startErr);
                if (regEndLocal) setFieldError("regEnd", endErr);
              }}
            />
            {fieldErrors.regStart && (
              <p className="text-xs text-destructive">{fieldErrors.regStart}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reg-end">Registration Closes *</Label>
            <Input
              id="reg-end"
              type="datetime-local"
              value={regEndLocal}
              aria-invalid={Boolean(fieldErrors.regEnd)}
              onChange={(e) => {
                const val = e.target.value;
                setRegEndLocal(val);
                if (fieldErrors.regEnd) {
                  const { endErr } = validateWindowDates(regStartLocal, val);
                  setFieldError("regEnd", endErr);
                }
              }}
              onBlur={() => {
                const { endErr } = validateWindowDates(regStartLocal, regEndLocal);
                setFieldError("regEnd", endErr);
              }}
            />
            {fieldErrors.regEnd && (
              <p className="text-xs text-destructive">{fieldErrors.regEnd}</p>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <CardTitle className="text-base">Free Ticket Categories</CardTitle>
            <CardDescription>
              Create tiers like General, Student Pass, or VIP with individual seat limits.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={categories.length >= 25}
              onClick={() => addPreset("General", "Standard free admission")}
            >
              + General
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={categories.length >= 25}
              onClick={() => addPreset("Student Pass", "Free pass for students")}
            >
              + Student Pass
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={categories.length >= 25}
              onClick={() => addPreset("VIP", "Priority guest access")}
            >
              + VIP
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={categories.length >= 25}
              onClick={() =>
                setCategories([
                  ...categories,
                  {
                    name: `Tier ${categories.length + 1}`,
                    description: "",
                    quantity: 50,
                    registered_count: 0,
                    remaining_seats: 50,
                  },
                ])
              }
            >
              <Plus className="h-4 w-4" />
              Add Tier
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {categories.map((cat, idx) => (
            <div
              key={cat.id ?? `new-${idx}`}
              className="grid gap-3 rounded-xl border bg-slate-50 p-4 sm:grid-cols-12 sm:items-end"
            >
              <div className="space-y-1 sm:col-span-4">
                <Label>Category Name *</Label>
                <Input
                  value={cat.name}
                  maxLength={120}
                  placeholder="e.g. Student Pass"
                  aria-invalid={Boolean(fieldErrors[`tier-name-${idx}`])}
                  onChange={(e) => {
                    const next = [...categories];
                    next[idx] = { ...cat, name: e.target.value };
                    setCategories(next);
                    if (fieldErrors[`tier-name-${idx}`]) {
                      setFieldError(`tier-name-${idx}`, validateTierName(e.target.value, idx, next));
                    }
                  }}
                  onBlur={() =>
                    setFieldError(`tier-name-${idx}`, validateTierName(cat.name, idx, categories))
                  }
                />
                {fieldErrors[`tier-name-${idx}`] && (
                  <p className="text-xs text-destructive">{fieldErrors[`tier-name-${idx}`]}</p>
                )}
              </div>
              <div className="space-y-1 sm:col-span-4">
                <Label>Description (optional)</Label>
                <Input
                  value={cat.description ?? ""}
                  maxLength={300}
                  placeholder="Who is this pass for?"
                  aria-invalid={Boolean(fieldErrors[`tier-desc-${idx}`])}
                  onChange={(e) => {
                    const next = [...categories];
                    next[idx] = { ...cat, description: e.target.value };
                    setCategories(next);
                    if (fieldErrors[`tier-desc-${idx}`]) {
                      setFieldError(
                        `tier-desc-${idx}`,
                        e.target.value.trim().length > 300
                          ? "Description cannot exceed 300 characters."
                          : null
                      );
                    }
                  }}
                  onBlur={() =>
                    setFieldError(
                      `tier-desc-${idx}`,
                      (cat.description ?? "").trim().length > 300
                        ? "Description cannot exceed 300 characters."
                        : null
                    )
                  }
                />
                {fieldErrors[`tier-desc-${idx}`] && (
                  <p className="text-xs text-destructive">{fieldErrors[`tier-desc-${idx}`]}</p>
                )}
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Quantity *</Label>
                <Input
                  type="number"
                  min={Math.max(1, cat.registered_count)}
                  max={1000000}
                  value={cat.quantity}
                  aria-invalid={Boolean(fieldErrors[`tier-qty-${idx}`])}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (raw !== "" && (raw.length > 7 || Number(raw) > 1000000)) return;
                    const qty = Number(raw);
                    const next = [...categories];
                    next[idx] = { ...cat, quantity: qty };
                    setCategories(next);
                    if (fieldErrors[`tier-qty-${idx}`]) {
                      setFieldError(`tier-qty-${idx}`, validateTierQty(qty, cat.registered_count));
                    }
                  }}
                  onBlur={() =>
                    setFieldError(
                      `tier-qty-${idx}`,
                      validateTierQty(cat.quantity, cat.registered_count)
                    )
                  }
                />
                {fieldErrors[`tier-qty-${idx}`] && (
                  <p className="text-xs text-destructive">{fieldErrors[`tier-qty-${idx}`]}</p>
                )}
              </div>
              <div className="flex items-center justify-between gap-2 sm:col-span-2 sm:justify-end">
                <Badge variant="outline" className="gap-1">
                  <Ticket className="h-3 w-3" />
                  {cat.registered_count} booked
                </Badge>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={categories.length <= 1 || cat.registered_count > 0}
                  title={
                    cat.registered_count > 0
                      ? "Cannot remove a tier with existing registrations"
                      : "Remove tier"
                  }
                  onClick={() => setCategories(categories.filter((_, i) => i !== idx))}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
      {onSaveAndNext && (
        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <Button type="button" variant="outline" onClick={handleSave} disabled={saving}>
            <Save className="h-4 w-4" />
            Save Tickets &amp; Limits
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
