import { ArrowLeft, Calendar, CheckCircle2, Clock, Loader2, Mail, MapPin, Ticket } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { fetchRegistrationConfirmation } from "@/api/public";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { RegistrationConfirmation } from "@/types/public";

export function RegistrationConfirmationPage() {
  const { slug, registrationCode } = useParams();
  const location = useLocation();
  const initialState = (location.state as { confirmation?: RegistrationConfirmation } | null)
    ?.confirmation;

  const [confirmation, setConfirmation] = useState<RegistrationConfirmation | null>(
    initialState ?? null
  );
  const [loading, setLoading] = useState<boolean>(!initialState);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialState || !slug || !registrationCode) return;
    setLoading(true);
    fetchRegistrationConfirmation(slug, registrationCode)
      .then((res) => setConfirmation(res))
      .catch((err) => setError(err instanceof Error ? err.message : "Receipt not found"))
      .finally(() => setLoading(false));
  }, [initialState, slug, registrationCode]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2 bg-slate-50 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span>Loading confirmation...</span>
      </div>
    );
  }

  if (error || !confirmation) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 px-4 text-center">
        <h1 className="text-2xl font-bold">Confirmation Not Found</h1>
        <p className="text-sm text-muted-foreground">{error}</p>
        {slug && (
          <Link to={`/event/${slug}`}>
            <Button variant="outline">Return to Event Page</Button>
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto max-w-2xl space-y-6">
        <Card className="border-emerald-200 shadow-md">
          <CardHeader className="items-center text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <CardTitle className="mt-3 text-2xl">You&apos;re Registered!</CardTitle>
            <CardDescription>
              Your spot for <strong className="text-slate-900">{confirmation.event_name}</strong> is
              confirmed.
            </CardDescription>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <Badge variant="outline" className="px-3 py-1 font-mono text-sm">
                ID: {confirmation.registration_code}
              </Badge>
              <Badge variant="success" className="gap-1 px-3 py-1 text-sm">
                <Ticket className="h-3.5 w-3.5" />
                {confirmation.ticket_category_name}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-6">
            <div className="grid gap-3 rounded-xl border bg-slate-50 p-4 text-sm sm:grid-cols-2">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-primary" />
                <span>{confirmation.event_date}</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" />
                <span>
                  {confirmation.start_time} – {confirmation.end_time}
                </span>
              </div>
              <div className="flex items-center gap-2 sm:col-span-2">
                <MapPin className="h-4 w-4 text-primary" />
                <span>
                  {confirmation.mode === "online" ? "Online" : "Venue"}: {confirmation.venue}
                </span>
              </div>
            </div>

            {confirmation.participant_email && (
              <div className="flex items-center gap-2.5 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
                <Mail className="h-4 w-4 shrink-0" />
                <span>
                  A confirmation email has been queued for{" "}
                  <strong>{confirmation.participant_email}</strong>.
                </span>
              </div>
            )}

            <div>
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Submitted Registration Details
              </h3>
              <dl className="divide-y rounded-xl border bg-white">
                {Object.entries(confirmation.form_responses).map(([key, entry]) => {
                  const formatted = Array.isArray(entry.value)
                    ? entry.value.join(", ")
                    : String(entry.value || "—");
                  return (
                    <div
                      key={key}
                      className="flex flex-col justify-between gap-1 px-4 py-2.5 text-sm sm:flex-row sm:gap-4"
                    >
                      <dt className="font-medium text-slate-600">{entry.label}</dt>
                      <dd className="break-words text-slate-900 sm:text-right">{formatted || "—"}</dd>
                    </div>
                  );
                })}
              </dl>
            </div>

            <div className="flex justify-center pt-2">
              <Link to={`/event/${confirmation.event_slug}`}>
                <Button variant="outline">
                  <ArrowLeft className="h-4 w-4" />
                  Back to Event Page
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
