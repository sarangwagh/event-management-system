import { AlertCircle, Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ApiError } from "@/api/client";
import { fetchPublicEvent, submitPublicRegistration } from "@/api/public";
import { LandingPageRenderer } from "@/components/public/LandingPageRenderer";
import { RegistrationDialogModal } from "@/components/public/RegistrationDialogModal";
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
        state: {
          confirmation,
          theme: data.landing_page.theme_config,
          organizationName: data.organization_name,
        },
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
        // Refresh availability if sold out, closed, unpublished, or deleted (keep open for field errors).
        if (err.status === 404 || (err.status === 409 && !(detailObj && detailObj.fields))) {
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
      <RegistrationDialogModal
        open={registerModalOpen}
        onClose={() => {
          if (!submitting) setRegisterModalOpen(false);
        }}
        event={data.event}
        organizationName={data.organization_name}
        primaryColor={primaryColor}
        accentColor={accentColor}
        isDark={isDark}
        ticketCategories={data.ticket_categories}
        selectedTicketId={selectedTicketId}
        onSelectTicket={setSelectedTicketId}
        formFields={data.form_fields}
        values={responses}
        fieldErrors={fieldErrors}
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
        isOpen={isOpen}
        availabilityMessage={data.availability.message}
        eventRemainingSeats={data.event_remaining_seats}
        submitError={submitError}
        onClearSubmitError={() => setSubmitError(null)}
        submitting={submitting}
        onSubmit={handleSubmit}
      />
    </>
  );
}
