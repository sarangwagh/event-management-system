import { ArrowRight, Loader2, Plus, Save, Ticket, Trash2 } from "lucide-react";
import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
import { fetchTicketsConfig, saveTicketsConfig } from "@/api/tickets";
import { AlertBanner } from "@/components/ui/alert-banner";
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

function getTodayStartLocalStr(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T00:00`;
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
  const [originalRegStartLocal, setOriginalRegStartLocal] = useState<string>("");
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

  function getTotalTierSeats(list: TicketCategory[]): number {
    return list.reduce((sum, item) => sum + (Number.isInteger(item.quantity) ? item.quantity : Number(item.quantity) || 0), 0);
  }

  function validateCapacityValue(val: number, list: TicketCategory[] = categories): string | null {
    if (!Number.isInteger(val) || val < 1 || val > 1000000) {
      return "Max capacity must be a whole number between 1 and 1,000,000.";
    }
    const booked = config?.total_registrations ?? 0;
    if (val < booked) {
      return `Cannot be less than booked seats (${booked}).`;
    }
    const tierSum = getTotalTierSeats(list);
    if (val < tierSum) {
      return `Max capacity cannot be less than sum of tier seats (${tierSum}).`;
    }
    return null;
  }

  const eventStartLocalStr = `${event.event_date}T${event.start_time.slice(0, 5)}`;
  const todayStartLocalStr = getTodayStartLocalStr();
  const todayDateStr = todayStartLocalStr.slice(0, 10);
  const minRegStartLocalStr =
    originalRegStartLocal && originalRegStartLocal.slice(0, 10) < todayDateStr
      ? `${originalRegStartLocal.slice(0, 10)}T00:00`
      : todayStartLocalStr;

  function validateWindowDates(startVal: string, endVal: string): {
    startErr: string | null;
    endErr: string | null;
  } {
    const eventStartDate = new Date(eventStartLocalStr);
    const startDate = startVal ? new Date(startVal) : null;
    const endDate = endVal ? new Date(endVal) : null;

    let startErr = !startVal
      ? "Registration opens date is required."
      : !startDate || Number.isNaN(startDate.getTime())
      ? "Enter a valid open date."
      : null;
    let endErr = !endVal
      ? "Registration closes date is required."
      : !endDate || Number.isNaN(endDate.getTime())
      ? "Enter a valid close date."
      : null;

    if (
      !startErr &&
      startVal.slice(0, 10) < todayDateStr &&
      (!originalRegStartLocal || startVal.slice(0, 10) !== originalRegStartLocal.slice(0, 10))
    ) {
      startErr = "Registration open date cannot be in the past.";
    }
    if (!startErr && startDate && !Number.isNaN(eventStartDate.getTime()) && startDate >= eventStartDate) {
      startErr = `Must be before event start (${event.event_date} ${event.start_time.slice(0, 5)}).`;
    }
    if (!endErr && endDate && !Number.isNaN(eventStartDate.getTime()) && endDate > eventStartDate) {
      endErr = `Cannot be after event start (${event.event_date} ${event.start_time.slice(0, 5)}).`;
    }
    if (!startErr && !endErr && startDate && endDate && endDate <= startDate) {
      endErr = "Registration closes must be after registration opens.";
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

  function syncSingleCategory(list: TicketCategory[], cap: number): TicketCategory[] {
    if (list.length === 1) {
      return [{ ...list[0], quantity: cap }];
    }
    return list;
  }

  useEffect(() => {
    setLoading(true);
    fetchTicketsConfig(event.id)
      .then((data) => {
        setConfig(data);
        setMaxCapacity(data.max_capacity);
        const startLocal = toDateTimeLocal(data.reg_start_at);
        setRegStartLocal(startLocal);
        setOriginalRegStartLocal(startLocal);
        setRegEndLocal(toDateTimeLocal(data.reg_end_at));
        const loaded =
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
              ];
        setCategories(syncSingleCategory(loaded, data.max_capacity));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load tickets"))
      .finally(() => setLoading(false));
  }, [event.id]);

  function addPreset(name: string, description: string) {
    if (categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) return;
    const nextCategories = [
      ...categories,
      {
        name,
        description,
        quantity: 50,
        registered_count: 0,
        remaining_seats: 50,
      },
    ];
    setCategories(nextCategories);
    setFieldError("maxCapacity", validateCapacityValue(maxCapacity, nextCategories));
  }

  async function handleSave(): Promise<boolean> {
    if (loading) return false;
    setError(null);
    setNotice(null);

    const effectiveCategories = syncSingleCategory(categories, maxCapacity);
    const nextFieldErrors: Record<string, string> = {};
    const capErr = validateCapacityValue(maxCapacity, effectiveCategories);
    if (capErr) nextFieldErrors.maxCapacity = capErr;

    const { startErr, endErr } = validateWindowDates(regStartLocal, regEndLocal);
    if (startErr) nextFieldErrors.regStart = startErr;
    if (endErr) nextFieldErrors.regEnd = endErr;

    effectiveCategories.forEach((c, idx) => {
      const nameErr = validateTierName(c.name, idx, effectiveCategories);
      if (nameErr) nextFieldErrors[`tier-name-${idx}`] = nameErr;
      if ((c.description ?? "").trim().length > 300) {
        nextFieldErrors[`tier-desc-${idx}`] = "Description cannot exceed 300 characters.";
      }
      if (effectiveCategories.length > 1) {
        const qtyErr = validateTierQty(c.quantity, c.registered_count);
        if (qtyErr) nextFieldErrors[`tier-qty-${idx}`] = qtyErr;
      }
    });

    setFieldErrors(nextFieldErrors);

    if (capErr) {
      setError(capErr);
      return false;
    }

    if (startErr || endErr) {
      setError(startErr || endErr || "Check registration open and close dates.");
      return false;
    }

    const startDate = new Date(regStartLocal);
    const endDate = new Date(regEndLocal);

    if (categories.length === 0) {
      setError("Add at least one ticket category.");
      return false;
    }

    const firstTierErr = Object.entries(nextFieldErrors).find(([k]) => k.startsWith("tier-"));
    if (firstTierErr) {
      setError(firstTierErr[1]);
      return false;
    }

    setSaving(true);
    try {
      const updated = await saveTicketsConfig(event.id, {
        max_capacity: Number(maxCapacity),
        reg_start_at: startDate.toISOString(),
        reg_end_at: endDate.toISOString(),
        categories: effectiveCategories.map((c) => ({
          id: c.id,
          name: c.name.trim(),
          description: c.description?.trim() || null,
          quantity: Number(c.quantity),
        })),
      });
      setConfig(updated);
      setMaxCapacity(updated.max_capacity);
      const savedStartLocal = toDateTimeLocal(updated.reg_start_at);
      setRegStartLocal(savedStartLocal);
      setOriginalRegStartLocal(savedStartLocal);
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

  const isSingleCategory = categories.length === 1;
  const totalTierSeats = isSingleCategory
    ? Number(maxCapacity) || 0
    : categories.reduce((sum, c) => sum + (Number(c.quantity) || 0), 0);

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

      <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />
      <AlertBanner variant="success" message={notice} onDismiss={() => setNotice(null)} />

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
                const nextCategories = syncSingleCategory(categories, val);
                if (categories.length === 1) {
                  setCategories(nextCategories);
                  setFieldError("tier-qty-0", null);
                }
                if (fieldErrors.maxCapacity) {
                  setFieldError("maxCapacity", validateCapacityValue(val, nextCategories));
                }
              }}
              onBlur={() => {
                const nextCategories = syncSingleCategory(categories, maxCapacity);
                setFieldError("maxCapacity", validateCapacityValue(maxCapacity, nextCategories));
              }}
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
              min={minRegStartLocalStr}
              max={eventStartLocalStr}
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
              max={eventStartLocalStr}
              value={regEndLocal}
              aria-invalid={Boolean(fieldErrors.regEnd)}
              onChange={(e) => {
                const val = e.target.value;
                setRegEndLocal(val);
                if (fieldErrors.regEnd || fieldErrors.regStart) {
                  const { startErr, endErr } = validateWindowDates(regStartLocal, val);
                  setFieldError("regEnd", endErr);
                  if (fieldErrors.regStart) setFieldError("regStart", startErr);
                }
              }}
              onBlur={() => {
                const { startErr, endErr } = validateWindowDates(regStartLocal, regEndLocal);
                setFieldError("regEnd", endErr);
                if (regStartLocal) setFieldError("regStart", startErr);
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
              onClick={() => {
                const nextCategories = [
                  ...categories,
                  {
                    name: `Tier ${categories.length + 1}`,
                    description: "",
                    quantity: 50,
                    registered_count: 0,
                    remaining_seats: 50,
                  },
                ];
                setCategories(nextCategories);
                setFieldError("maxCapacity", validateCapacityValue(maxCapacity, nextCategories));
              }}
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
              className="grid gap-3 rounded-xl border bg-slate-50 p-4 sm:grid-cols-12 sm:items-start"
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
                {isSingleCategory ? (
                  <>
                    <Input
                      type="number"
                      value={maxCapacity}
                      disabled
                      className="bg-slate-100 text-slate-600"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Same as max capacity
                    </p>
                  </>
                ) : (
                  <>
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
                        if (fieldErrors.maxCapacity) {
                          setFieldError("maxCapacity", validateCapacityValue(maxCapacity, next));
                        }
                      }}
                      onBlur={() => {
                        setFieldError(
                          `tier-qty-${idx}`,
                          validateTierQty(cat.quantity, cat.registered_count)
                        );
                        setFieldError("maxCapacity", validateCapacityValue(maxCapacity, categories));
                      }}
                    />
                    {fieldErrors[`tier-qty-${idx}`] && (
                      <p className="text-xs text-destructive">{fieldErrors[`tier-qty-${idx}`]}</p>
                    )}
                  </>
                )}
              </div>
              <div className="flex h-10 items-center justify-between gap-2 sm:col-span-2 sm:mt-[18px] sm:justify-end">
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
                  onClick={() => {
                    const nextCategories = syncSingleCategory(
                      categories.filter((_, i) => i !== idx),
                      maxCapacity
                    );
                    setCategories(nextCategories);
                    if (nextCategories.length === 1) {
                      setFieldError("tier-qty-0", null);
                    }
                    setFieldError("maxCapacity", validateCapacityValue(maxCapacity, nextCategories));
                  }}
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
