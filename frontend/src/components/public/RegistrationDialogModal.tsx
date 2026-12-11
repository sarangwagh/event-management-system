import { Calendar, Check, Clock, Loader2, Lock, MapPin, Ticket, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import { createPortal } from "react-dom";
import { DynamicFormFields } from "@/components/public/DynamicFormFields";
import { AlertBanner } from "@/components/ui/alert-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { FormValuesMap } from "@/lib/formValidation";
import type { EventSummary } from "@/types/events";
import type { FormFieldConfig } from "@/types/formFields";
import type { TicketCategory } from "@/types/tickets";

interface RegistrationDialogModalProps {
  open: boolean;
  onClose: () => void;
  event: EventSummary;
  organizationName?: string;
  primaryColor?: string;
  accentColor?: string;
  isDark?: boolean;
  ticketCategories: TicketCategory[];
  selectedTicketId: number | null;
  onSelectTicket: (ticketId: number) => void;
  formFields: FormFieldConfig[];
  values: FormValuesMap;
  fieldErrors?: Record<string, string>;
  onChange: (key: string, value: string | string[]) => void;
  onBlur?: (key: string) => void;
  isOpen?: boolean;
  availabilityMessage?: string;
  eventRemainingSeats?: number;
  submitError?: string | null;
  onClearSubmitError?: () => void;
  submitting?: boolean;
  onSubmit?: (e: FormEvent) => void;
  previewMode?: boolean;
  zIndexClass?: string;
}

export function RegistrationDialogModal({
  open,
  onClose,
  event,
  organizationName,
  primaryColor = "#2563eb",
  accentColor = "#0f172a",
  isDark = false,
  ticketCategories,
  selectedTicketId,
  onSelectTicket,
  formFields,
  values,
  fieldErrors = {},
  onChange,
  onBlur,
  isOpen = true,
  availabilityMessage = "",
  eventRemainingSeats,
  submitError,
  onClearSubmitError,
  submitting = false,
  onSubmit,
  previewMode = false,
  zIndexClass = "z-50",
}: RegistrationDialogModalProps) {
  const [uploadingAttachment, setUploadingAttachment] = useState(false);

  if (!open) return null;

  const surfaceClass = isDark
    ? "border-slate-800 bg-slate-900 text-slate-100"
    : "border-slate-200 bg-white text-slate-900";
  const mutedText = isDark ? "text-slate-300" : "text-slate-600";

  return createPortal(
    <div
      className={`fixed inset-0 ${zIndexClass} no-scrollbar overflow-y-auto bg-slate-950/70 backdrop-blur-sm`}
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div className="flex min-h-full items-center justify-center p-4 sm:py-8">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="registration-dialog-title"
          onClick={(e) => e.stopPropagation()}
          className={`w-full max-w-xl overflow-hidden rounded-3xl border shadow-2xl transition-all ${surfaceClass}`}
        >
          {/* Themed Event Modal Header */}
          <div
            className="relative px-6 py-5 text-white sm:px-7"
            style={{
              background: `linear-gradient(135deg, ${primaryColor} 0%, ${accentColor} 100%)`,
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3 py-0.5 text-xs font-semibold backdrop-blur-sm">
                  <Ticket className="h-3.5 w-3.5" />
                  Free Registration
                </span>
                {previewMode ? (
                  <span className="rounded-full border border-white/25 bg-white/15 px-2.5 py-0.5 text-xs font-medium backdrop-blur-sm">
                    Preview Mode
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-2.5 py-0.5 text-xs font-medium backdrop-blur-sm">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isOpen ? "bg-emerald-300" : "bg-amber-300"
                      }`}
                    />
                    {isOpen && eventRemainingSeats !== undefined
                      ? `${eventRemainingSeats} seats left`
                      : "Unavailable"}
                  </span>
                )}
              </div>

              <button
                type="button"
                aria-label="Close registration dialog"
                disabled={submitting}
                onClick={onClose}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/15 text-white transition-colors hover:bg-white/25 disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h3 id="registration-dialog-title" className="mt-3 text-xl font-bold tracking-tight sm:text-2xl">
              {event.name}
            </h3>
            {organizationName && (
              <p className="mt-0.5 text-xs text-white/85">Hosted by {organizationName}</p>
            )}

            <div className="mt-3.5 flex flex-wrap gap-3 text-xs text-white/90">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {event.event_date}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {event.start_time.slice(0, 5)} – {event.end_time.slice(0, 5)}
              </span>
              <span className="inline-flex items-center gap-1 truncate max-w-[240px]">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{event.venue}</span>
              </span>
            </div>
          </div>

          {/* Modal Body */}
          <div className="p-6 sm:p-7">
            {!previewMode && !isOpen ? (
              <div className="space-y-5 py-2 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-300 bg-amber-50 text-amber-700">
                  <Lock className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-base font-bold">Registrations Closed</h4>
                  <p className={`text-sm ${mutedText}`}>{availabilityMessage}</p>
                </div>
                <Button type="button" variant="outline" className="w-full" onClick={onClose}>
                  Close
                </Button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  if (previewMode) {
                    e.preventDefault();
                    return;
                  }
                  onSubmit?.(e);
                }}
                className="space-y-6"
                noValidate
              >
                {/* Pass Selection */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      1. Choose Your Pass *
                    </p>
                    <span className="text-xs font-medium text-emerald-600">100% Free</span>
                  </div>

                  {ticketCategories.length === 0 ? (
                    <p className="rounded-xl border border-dashed p-3.5 text-xs text-muted-foreground">
                      Ticket categories configured in Step 2 will appear here.
                    </p>
                  ) : (
                    <div
                      className={`grid gap-2.5 ${
                        ticketCategories.length > 1 ? "sm:grid-cols-2" : "grid-cols-1"
                      }`}
                    >
                      {ticketCategories.map((cat, idx) => {
                        const catId = cat.id ?? idx;
                        const soldOut = !previewMode && cat.remaining_seats <= 0;
                        const selected = selectedTicketId === catId;
                        return (
                          <label
                            key={catId}
                            style={selected ? { borderColor: primaryColor } : undefined}
                            className={`relative flex cursor-pointer flex-col justify-between rounded-2xl border-2 p-3.5 transition-all ${
                              soldOut
                                ? "cursor-not-allowed opacity-55"
                                : selected
                                ? isDark
                                  ? "bg-slate-800/70 shadow-sm"
                                  : "bg-slate-50/90 shadow-sm"
                                : isDark
                                ? "border-slate-800 hover:border-slate-600"
                                : "border-slate-200 hover:border-slate-300"
                            }`}
                          >
                            <input
                              type="radio"
                              name="registration_ticket_category"
                              disabled={soldOut}
                              checked={selected}
                              onChange={() => onSelectTicket(catId)}
                              className="sr-only"
                            />
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-sm font-bold leading-snug">{cat.name}</p>
                                {cat.description && (
                                  <p className={`mt-1 text-xs leading-relaxed ${mutedText}`}>
                                    {cat.description}
                                  </p>
                                )}
                              </div>
                              <span
                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                                  selected
                                    ? "border-transparent text-white"
                                    : isDark
                                    ? "border-slate-600"
                                    : "border-slate-300"
                                }`}
                                style={selected ? { backgroundColor: primaryColor } : undefined}
                              >
                                {selected && <Check className="h-3 w-3" />}
                              </span>
                            </div>

                            <div className="mt-3 flex items-center justify-between gap-2 border-t border-dashed pt-2">
                              <span className="text-[11px] font-semibold uppercase tracking-wide text-emerald-600">
                                Free Pass
                              </span>
                              <Badge
                                variant={soldOut ? "destructive" : "outline"}
                                className="text-[11px]"
                              >
                                {soldOut ? "Sold Out" : `${cat.remaining_seats} left`}
                              </Badge>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Attendee Form Fields */}
                <div className="space-y-3 border-t pt-5">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    2. Attendee Information
                  </p>
                  {formFields.length === 0 ? (
                    <p className="rounded-xl border border-dashed p-3.5 text-xs text-muted-foreground">
                      No registration fields configured yet.
                    </p>
                  ) : (
                    <DynamicFormFields
                      fields={formFields}
                      values={values}
                      errors={fieldErrors}
                      onChange={onChange}
                      onBlur={onBlur}
                      eventSlug={event.slug}
                      previewMode={previewMode}
                      onUploadBusyChange={setUploadingAttachment}
                    />
                  )}
                </div>

                <AlertBanner
                  variant="error"
                  message={submitError}
                  onDismiss={onClearSubmitError}
                  className="px-3.5 py-2.5 text-xs"
                />

                <div className="space-y-2 pt-1">
                  <Button
                    type="submit"
                    className="h-11 w-full rounded-xl text-sm font-bold text-white shadow-lg transition-opacity hover:opacity-95"
                    style={{ backgroundColor: primaryColor }}
                    disabled={previewMode || submitting || uploadingAttachment}
                  >
                    {previewMode ? (
                      "Submission Disabled in Preview"
                    ) : submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Completing Registration...
                      </>
                    ) : (
                      "Complete Free Registration"
                    )}
                  </Button>
                  <p className={`text-center text-[11px] ${mutedText}`}>
                    Instant confirmation pass ID generated immediately after submission.
                  </p>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
