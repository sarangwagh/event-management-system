import { Check, Copy, ExternalLink, Globe, Loader2, Lock, Unlock } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { updateEventStatus } from "@/api/events";
import { fetchFormFields } from "@/api/formFields";
import { fetchTicketsConfig } from "@/api/tickets";
import { AlertBanner } from "@/components/ui/alert-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { copyToClipboard } from "@/lib/utils";
import type { EventStatus, EventSummary } from "@/types/events";

export function PublishPanel({
  event,
  onEventUpdated,
}: {
  event: EventSummary;
  onEventUpdated: (updated: EventSummary) => void;
}) {
  const [formCount, setFormCount] = useState<number>(0);
  const [ticketCount, setTicketCount] = useState<number>(0);
  const [loadingChecks, setLoadingChecks] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticketWarnDismissed, setTicketWarnDismissed] = useState(false);

  useEffect(() => {
    setLoadingChecks(true);
    Promise.all([fetchFormFields(event.id), fetchTicketsConfig(event.id)])
      .then(([fields, tickets]) => {
        setFormCount(fields.length);
        setTicketCount(tickets.categories.length);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to verify publish readiness");
      })
      .finally(() => setLoadingChecks(false));
  }, [event.id]);

  const publicUrl = `${window.location.origin}/event/${event.slug}`;

  async function handleStatusChange(payload: {
    status?: EventStatus;
    registrations_open?: boolean;
  }) {
    setError(null);
    setUpdating(true);
    try {
      const updated = await updateEventStatus(event.id, payload);
      onEventUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update event status");
    } finally {
      setUpdating(false);
    }
  }

  async function copyPublicLink() {
    const ok = await copyToClipboard(publicUrl);
    if (!ok) {
      setError("Clipboard access was blocked; please copy the URL manually.");
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Preview &amp; Publish Event</h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Make your event landing page live and share the public registration URL.
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {event.status === "published" && (
            <Link
              to={`/event/${event.slug}`}
              target="_blank"
              rel="noreferrer"
              className="flex-1 sm:flex-initial"
            >
              <Button type="button" variant="outline" className="w-full sm:w-auto">
                <ExternalLink className="h-4 w-4" />
                View Live
              </Button>
            </Link>
          )}
          <Link to={`/events/${event.id}/manage`} className="flex-1 sm:flex-initial">
            <Button type="button" variant="outline" className="w-full sm:w-auto">
              Event Stats
            </Button>
          </Link>
          {event.status !== "published" ? (
            <Button
              type="button"
              className="w-full sm:w-auto"
              disabled={updating || ticketCount === 0}
              onClick={() => handleStatusChange({ status: "published", registrations_open: true })}
            >
              {updating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
              Publish Event
            </Button>
          ) : (
            <Button
              type="button"
              className="w-full sm:w-auto"
              variant={event.registrations_open ? "destructive" : "default"}
              disabled={updating}
              onClick={() =>
                handleStatusChange({ registrations_open: !event.registrations_open })
              }
            >
              {event.registrations_open ? (
                <>
                  <Lock className="h-4 w-4" />
                  Close Registrations
                </>
              ) : (
                <>
                  <Unlock className="h-4 w-4" />
                  Reopen Registrations
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Publish Readiness &amp; Status</CardTitle>
              <CardDescription>
                Review setup status, shareable URL, and registration controls.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant={
                  event.status === "published"
                    ? "success"
                    : event.status === "cancelled"
                    ? "destructive"
                    : "secondary"
                }
              >
                {event.status}
              </Badge>
              {event.status === "published" && (
                <Badge variant={event.registrations_open ? "success" : "warning"}>
                  {event.registrations_open ? "Registrations Open" : "Registrations Closed"}
                </Badge>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />

          <div className="rounded-xl border bg-slate-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Public Event URL
            </p>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
              <code className="flex-1 overflow-x-auto break-all rounded-md border bg-white px-3 py-2 text-sm text-slate-800 sm:break-normal">
                {publicUrl}
              </code>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={copyPublicLink}>
                  {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                  {copied ? "Copied" : "Copy Link"}
                </Button>
                {event.status === "published" && (
                  <Link to={`/event/${event.slug}`} target="_blank" rel="noreferrer">
                    <Button type="button" size="sm">
                      <ExternalLink className="h-4 w-4" />
                      View Live
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Event Public Page</p>
              <p className="mt-1 text-sm font-semibold text-emerald-700">Ready</p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Form Fields</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold">
                {loadingChecks ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                    Checking...
                  </>
                ) : (
                  `${formCount} field(s) configured`
                )}
              </p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Ticket Categories</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold">
                {loadingChecks ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                    Checking...
                  </>
                ) : (
                  `${ticketCount} tier(s) configured`
                )}
              </p>
            </div>
          </div>

          {!loadingChecks && ticketCount === 0 && !ticketWarnDismissed && (
            <AlertBanner
              variant="warning"
              autoDismissMs={8000}
              onDismiss={() => setTicketWarnDismissed(true)}
              message="Configure and save at least one ticket category in Step 2 before publishing."
            />
          )}

          <div className="flex flex-wrap gap-3">
            {event.status !== "published" ? (
              <Button
                type="button"
                disabled={updating || ticketCount === 0}
                onClick={() => handleStatusChange({ status: "published", registrations_open: true })}
              >
                {updating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
                Publish Event
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  disabled={updating}
                  onClick={() => handleStatusChange({ status: "draft" })}
                >
                  Unpublish to Draft
                </Button>
                <Button
                  type="button"
                  variant={event.registrations_open ? "destructive" : "default"}
                  disabled={updating}
                  onClick={() =>
                    handleStatusChange({ registrations_open: !event.registrations_open })
                  }
                >
                  {event.registrations_open ? (
                    <>
                      <Lock className="h-4 w-4" />
                      Close Registrations
                    </>
                  ) : (
                    <>
                      <Unlock className="h-4 w-4" />
                      Reopen Registrations
                    </>
                  )}
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
