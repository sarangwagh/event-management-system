import { AlertCircle, Loader2, Lock, Ticket, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useParams } from "react-router-dom";
import { ApiError } from "@/api/client";
import { fetchPublicEvent, submitPublicRegistration } from "@/api/public";
import { DynamicFormFields } from "@/components/public/DynamicFormFields";
import { LandingPageRenderer } from "@/components/public/LandingPageRenderer";
import { AlertBanner } from "@/components/ui/alert-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  validateDynamicForm,
  validateSingleField,
  type FormValuesMap,
} from "@/lib/formValidation";
import type { PublicEventDetail } from "@/types/public";

export function PublicEventPage() {
  const { slug } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState<PublicEventDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState<string | null>(null);

  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [responses, setResponses] = useState<FormValuesMap>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [registerModalOpen, setRegisterModalOpen] = useState(false);

  const loadEvent = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setNotFoundError(null);
    try {
      const detail = await fetchPublicEvent(slug);
      setData(detail);
      const firstAvailable = detail.ticket_categories.find((c) => c.remaining_seats > 0);
      setSelectedTicketId(firstAvailable?.id ?? detail.ticket_categories[0]?.id ?? null);
    } catch (err) {
      setNotFoundError(
        err instanceof Error ? err.message : "This event could not be loaded."
      );
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void loadEvent();
  }, [loadEvent]);

  useEffect(() => {
    if (!registerModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) {
        setRegisterModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [registerModalOpen, submitting]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!data || !slug) return;
    setSubmitError(null);

    if (!selectedTicketId) {
      setSubmitError("Please select a ticket category.");
      return;
    }

    const chosenCat = data.ticket_categories.find((c) => c.id === selectedTicketId);
    if (!chosenCat || chosenCat.remaining_seats <= 0) {
      setSubmitError("Selected ticket category is sold out. Please choose another pass.");
      return;
    }

    const validationErrors = validateDynamicForm(data.form_fields, responses);
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setSubmitError("Please fix the highlighted fields below.");
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const confirmation = await submitPublicRegistration(slug, {
        ticket_category_id: selectedTicketId,
        responses,
      });
      navigate(`/event/${slug}/confirmation/${confirmation.registration_code}`, {
        state: { confirmation },
      });
    } catch (err) {
      if (err instanceof ApiError) {
        const detailObj = err.detail as { message?: string; fields?: Record<string, string> } | null;
        if (detailObj && typeof detailObj === "object" && detailObj.fields) {
          setFieldErrors(detailObj.fields);
          setSubmitError(detailObj.message || "Please check your inputs.");
        } else {
          setSubmitError(err.message);
        }
        // Refresh seat counts/availability if sold out, closed, unpublished, or deleted concurrently.
        if (err.status === 409 || err.status === 404) {
          void loadEvent();
        }
      } else {
        setSubmitError("Unable to complete registration right now.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2 bg-slate-50 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span>Loading event page...</span>
      </div>
    );
  }

  if (notFoundError || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 px-4 text-center">
        <AlertCircle className="h-10 w-10 text-muted-foreground" />
        <h1 className="text-2xl font-bold text-slate-900">Event Unavailable</h1>
        <p className="max-w-md text-sm text-muted-foreground">
          {notFoundError || "This event is not published or the link may be incorrect."}
        </p>
      </div>
    );
  }

  const primaryColor = data.landing_page.theme_config.primary_color || "#2563eb";
  const accentColor = data.landing_page.theme_config.accent_color || "#0f172a";
  const isDark = data.landing_page.theme_config.appearance === "dark";
  const isOpen = data.availability.is_open;

  const registrationDialog = registerModalOpen
    ? createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          onClick={() => {
            if (!submitting) setRegisterModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="register-dialog-title"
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
                <Badge variant={isOpen ? "success" : "secondary"}>
                  {isOpen ? `${data.event_remaining_seats} seats left` : "Unavailable"}
                </Badge>
              </div>
              <button
                type="button"
                aria-label="Close registration dialog"
                disabled={submitting}
                onClick={() => setRegisterModalOpen(false)}
                className={`rounded-lg p-1.5 transition-colors ${
                  isDark
                    ? "text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h3 id="register-dialog-title" className="mt-3 text-xl font-bold">
              Register Now
            </h3>
            <p className={`mt-1 text-xs ${isDark ? "text-slate-300" : "text-muted-foreground"}`}>
              Hosted by {data.organization_name}
            </p>

            {!isOpen ? (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                <Lock className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{data.availability.message}</span>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-5 space-y-5" noValidate>
                <div className="space-y-2">
                  <p className="text-sm font-medium">Select Ticket Category *</p>
                  <div className="space-y-2">
                    {data.ticket_categories.map((cat) => {
                      const soldOut = cat.remaining_seats <= 0;
                      const selected = selectedTicketId === cat.id;
                      return (
                        <label
                          key={cat.id}
                          className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-3 transition-colors ${
                            soldOut
                              ? "cursor-not-allowed opacity-55"
                              : selected
                              ? "border-primary bg-primary/5"
                              : isDark
                              ? "border-slate-700 hover:border-slate-500"
                              : "hover:border-slate-400"
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <input
                              type="radio"
                              name="ticket_category"
                              disabled={soldOut}
                              checked={selected}
                              onChange={() => setSelectedTicketId(cat.id ?? null)}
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
                          <Badge variant={soldOut ? "destructive" : "outline"} className="shrink-0">
                            {soldOut ? "Sold Out" : `${cat.remaining_seats} left`}
                          </Badge>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <DynamicFormFields
                  fields={data.form_fields}
                  values={responses}
                  errors={fieldErrors}
                  onChange={(key, val) => {
                    const nextValues = { ...responses, [key]: val };
                    setResponses(nextValues);
                    if (fieldErrors[key]) {
                      const field = data.form_fields.find((f) => f.field_key === key);
                      const msg = field ? validateSingleField(field, val) : null;
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        if (msg) next[key] = msg;
                        else delete next[key];
                        return next;
                      });
                    }
                  }}
                  onBlur={(key) => {
                    const field = data.form_fields.find((f) => f.field_key === key);
                    if (!field) return;
                    const msg = validateSingleField(field, responses[key]);
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      if (msg) next[key] = msg;
                      else delete next[key];
                      return next;
                    });
                  }}
                />

                <AlertBanner
                  variant="error"
                  message={submitError}
                  onDismiss={() => setSubmitError(null)}
                  className="px-3 py-2 text-xs"
                />

                <Button
                  type="submit"
                  className="w-full text-white"
                  style={{ backgroundColor: primaryColor }}
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Completing Registration...
                    </>
                  ) : (
                    "Complete Free Registration"
                  )}
                </Button>
              </form>
            )}
          </div>
        </div>,
        document.body
      )
    : null;

  return (
    <>
      <LandingPageRenderer
        event={data.event}
        config={data.landing_page}
        organizationName={data.organization_name}
        organizationLogoUrl={data.organization_logo_url}
        ticketCategories={data.ticket_categories}
        isRegistrationOpen={isOpen}
        onRegisterClick={() => {
          setSubmitError(null);
          setRegisterModalOpen(true);
        }}
        registerLabel={isOpen ? "Register Free" : "Registration Closed"}
        registerStatusText={
          isOpen ? `${data.event_remaining_seats} seats left` : data.availability.message
        }
      />
      {registrationDialog}
    </>
  );
}
