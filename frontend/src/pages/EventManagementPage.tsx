import {
  ArrowLeft,
  Ban,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Globe,
  Loader2,
  Lock,
  Pencil,
  Search,
  Ticket,
  Trash2,
  Unlock,
  Users,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { deleteEvent, updateEventStatus } from "@/api/events";
import {
  downloadParticipantsCsv,
  fetchEventManagement,
  openProtectedRegistrationFile,
} from "@/api/management";
import { AppShell } from "@/components/layout/AppShell";
import { AlertBanner } from "@/components/ui/alert-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { copyToClipboard } from "@/lib/utils";
import type { EventStatus } from "@/types/events";
import type { EventManagementData, ParticipantRecord } from "@/types/management";

export function EventManagementPage() {
  const { eventId } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState<EventManagementData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [exporting, setExporting] = useState(false);
  const [copied, setCopied] = useState(false);

  const [selectedParticipant, setSelectedParticipant] = useState<ParticipantRecord | null>(null);
  const [confirmAction, setConfirmAction] = useState<"cancel" | "delete" | null>(null);

  const loadData = useCallback(async () => {
    if (!eventId) return;
    if (dateFrom && dateTo && dateFrom > dateTo) {
      setError("From Date cannot be later than To Date.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetchEventManagement(eventId, {
        search,
        ticket_category_id: categoryFilter,
        date_from: dateFrom,
        date_to: dateTo,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load management data");
    } finally {
      setLoading(false);
    }
  }, [eventId, search, categoryFilter, dateFrom, dateTo]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadData]);

  useEffect(() => {
    if (!selectedParticipant && !confirmAction) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !actionBusy) {
        setSelectedParticipant(null);
        setConfirmAction(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedParticipant, confirmAction, actionBusy]);

  async function handleStatusAction(payload: {
    status?: EventStatus;
    registrations_open?: boolean;
  }) {
    if (!eventId) return;
    setActionBusy(true);
    setError(null);
    try {
      await updateEventStatus(eventId, payload);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setActionBusy(false);
      setConfirmAction(null);
    }
  }

  async function handleDelete() {
    if (!eventId) return;
    setActionBusy(true);
    setError(null);
    try {
      await deleteEvent(eventId);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete event");
      setActionBusy(false);
      setConfirmAction(null);
    }
  }

  async function handleCsvExport() {
    if (!eventId || !data) return;
    setExporting(true);
    setError(null);
    try {
      await downloadParticipantsCsv(eventId, data.event.slug, {
        search,
        ticket_category_id: categoryFilter,
        date_from: dateFrom,
        date_to: dateTo,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "CSV export failed");
    } finally {
      setExporting(false);
    }
  }

  async function copyPublicUrl() {
    if (!data) return;
    const url = `${window.location.origin}/event/${data.event.slug}`;
    const ok = await copyToClipboard(url);
    if (!ok) {
      setError("Clipboard access was blocked; please copy the link from the Public Page button.");
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const event = data?.event;

  return (
    <AppShell>
      <div className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="flex items-start gap-3">
          <Link to="/dashboard">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
                {event?.name ?? "Event Management"}
              </h1>
              {event && (
                <>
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
                      {event.registrations_open ? "Open" : "Closed"}
                    </Badge>
                  )}
                </>
              )}
            </div>
            {event && (
              <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                {event.event_date} · {event.start_time.slice(0, 5)} – {event.end_time.slice(0, 5)}{" "}
                · {event.venue}
              </p>
            )}
          </div>
        </div>

        {event && (
          <div className="flex flex-wrap gap-2">
            <Link to={`/events/${event.id}/edit?tab=details`}>
              <Button variant="outline" size="sm">
                <Pencil className="h-3.5 w-3.5" />
                Edit Details
              </Button>
            </Link>
            <Link to={`/events/${event.id}/edit?tab=landing`}>
              <Button variant="outline" size="sm">
                Edit Public Page
              </Button>
            </Link>
            <Link to={`/events/${event.id}/edit?tab=tickets`}>
              <Button variant="outline" size="sm">
                Edit Tickets
              </Button>
            </Link>
            {event.status === "published" && (
              <>
                <Button variant="outline" size="sm" onClick={copyPublicUrl}>
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Copy Link"}
                </Button>
                <Link to={`/event/${event.slug}`} target="_blank" rel="noreferrer">
                  <Button variant="outline" size="sm">
                    <ExternalLink className="h-3.5 w-3.5" />
                    Public Page
                  </Button>
                </Link>
              </>
            )}
          </div>
        )}
      </div>

      <AlertBanner
        className="mb-6"
        variant="error"
        message={error}
        onDismiss={() => setError(null)}
      />

      {loading && !data ? (
        <div className="flex items-center justify-center gap-2 py-12 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Loading event management dashboard...</span>
        </div>
      ) : !data && error ? (
        <Card className="border-destructive/40">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <p className="text-base font-semibold text-slate-900">Unable to load event stats</p>
            <p className="max-w-md text-sm text-destructive">{error}</p>
            <div className="flex flex-wrap gap-2">
              <Link to="/dashboard">
                <Button variant="outline" size="sm">
                  <ArrowLeft className="h-4 w-4" />
                  Back to Dashboard
                </Button>
              </Link>
              <Button size="sm" onClick={() => void loadData()}>
                Retry
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : data && event ? (
        <div className="space-y-6">
          {/* Stats & Actions Row */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription>Total Registrations</CardDescription>
                <Users className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{event.total_registrations}</div>
                <p className="mt-1 text-xs text-muted-foreground">
                  of {event.max_capacity} max capacity
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription>Seats Remaining</CardDescription>
                <Ticket className="h-4 w-4 text-emerald-600" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{data.seats_remaining}</div>
                <p className="mt-1 text-xs text-muted-foreground">event-level seats left</p>
              </CardContent>
            </Card>

            <Card className="sm:col-span-2">
              <CardHeader className="pb-2">
                <CardDescription>Event Controls</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {event.status === "draft" && (
                  <Button
                    size="sm"
                    disabled={actionBusy}
                    onClick={() =>
                      handleStatusAction({ status: "published", registrations_open: true })
                    }
                  >
                    <Globe className="h-3.5 w-3.5" />
                    Publish Event
                  </Button>
                )}
                {event.status === "published" && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={actionBusy}
                      onClick={() => handleStatusAction({ status: "draft" })}
                    >
                      Unpublish
                    </Button>
                    <Button
                      size="sm"
                      variant={event.registrations_open ? "outline" : "default"}
                      className={
                        event.registrations_open
                          ? "border-amber-300 bg-amber-50 text-amber-900 hover:border-amber-400 hover:bg-amber-100 hover:text-amber-950"
                          : undefined
                      }
                      disabled={actionBusy}
                      onClick={() =>
                        handleStatusAction({ registrations_open: !event.registrations_open })
                      }
                    >
                      {event.registrations_open ? (
                        <>
                          <Lock className="h-3.5 w-3.5" />
                          Close Registrations
                        </>
                      ) : (
                        <>
                          <Unlock className="h-3.5 w-3.5" />
                          Reopen Registrations
                        </>
                      )}
                    </Button>
                  </>
                )}
                {event.status !== "cancelled" && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={actionBusy}
                    onClick={() => setConfirmAction("cancel")}
                  >
                    <Ban className="h-3.5 w-3.5" />
                    Cancel Event
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={actionBusy}
                  onClick={() => setConfirmAction("delete")}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Event
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Ticket Breakdown */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Registrations by Ticket Category</CardTitle>
            </CardHeader>
            <CardContent>
              {data.ticket_breakdown.length === 0 ? (
                <p className="text-sm text-muted-foreground">No ticket categories configured yet.</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {data.ticket_breakdown.map((tier) => {
                    const pct =
                      tier.quantity > 0
                        ? Math.min(100, Math.round((tier.registered_count / tier.quantity) * 100))
                        : 0;
                    return (
                      <div key={tier.id} className="rounded-xl border bg-slate-50 p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">{tier.name}</span>
                          <Badge variant={tier.remaining_seats === 0 ? "destructive" : "outline"}>
                            {tier.remaining_seats} left
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {tier.registered_count} / {tier.quantity} registered
                        </p>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-primary transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Participant Management Table */}
          <Card>
            <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <CardTitle className="text-base">
                  Registered Participants ({data.total_matching})
                </CardTitle>
                <CardDescription>
                  Search, filter by ticket category or registration date, view full answers, and
                  export CSV.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={exporting || data.participants.length === 0}
                onClick={handleCsvExport}
              >
                {exporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                Export CSV
              </Button>
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Filter Bar */}
              <div className="grid gap-3 rounded-xl border bg-slate-50 p-3 sm:grid-cols-2 lg:grid-cols-5">
                <div className="space-y-1 lg:col-span-2">
                  <Label htmlFor="p-search" className="text-xs">
                    Search Name, Email, Phone, or ID
                  </Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="p-search"
                      className="bg-white pl-9"
                      maxLength={200}
                      placeholder="Search participants..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="p-cat" className="text-xs">
                    Ticket Category
                  </Label>
                  <select
                    id="p-cat"
                    className="flex h-10 w-full rounded-md border border-input bg-white px-3 text-sm"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                  >
                    <option value="">All Categories</option>
                    {data.ticket_breakdown.map((cat) => (
                      <option key={cat.id} value={String(cat.id)}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="p-from" className="text-xs">
                    From Date
                  </Label>
                  <Input
                    id="p-from"
                    type="date"
                    className="bg-white"
                    aria-invalid={Boolean(dateFrom && dateTo && dateFrom > dateTo)}
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="p-to" className="text-xs">
                    To Date
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      id="p-to"
                      type="date"
                      className="bg-white"
                      aria-invalid={Boolean(dateFrom && dateTo && dateFrom > dateTo)}
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                    />
                    {(search || categoryFilter || dateFrom || dateTo) && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        title="Clear filters"
                        onClick={() => {
                          setSearch("");
                          setCategoryFilter("");
                          setDateFrom("");
                          setDateTo("");
                        }}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  {dateFrom && dateTo && dateFrom > dateTo && (
                    <p className="text-xs text-destructive">
                      To Date must be on or after From Date.
                    </p>
                  )}
                </div>
              </div>

              {data.participants.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed py-12 text-center">
                  <Users className="h-8 w-8 text-muted-foreground/50" />
                  <div>
                    <p className="font-medium text-slate-900">
                      {search || categoryFilter || dateFrom || dateTo
                        ? "No participants match your current filters"
                        : "No participants have registered yet"}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {search || categoryFilter || dateFrom || dateTo
                        ? "Try adjusting your search query, ticket category, or date range."
                        : "Share your public event page to start collecting registrations."}
                    </p>
                  </div>
                  {(search || categoryFilter || dateFrom || dateTo) && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSearch("");
                        setCategoryFilter("");
                        setDateFrom("");
                        setDateTo("");
                      }}
                    >
                      Clear Filters
                    </Button>
                  )}
                </div>
              ) : (
                <>
                  {/* Mobile Card List */}
                  <div className="space-y-3 md:hidden">
                    {data.participants.map((p) => (
                      <div key={p.id} className="space-y-2.5 rounded-xl border bg-white p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-900">
                              {p.participant_name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {p.participant_email}
                            </p>
                          </div>
                          <Badge variant="secondary" className="shrink-0">
                            {p.ticket_category_name}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                          <span className="font-mono">{p.registration_code}</span>
                          <span>{p.participant_phone || "No phone"}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2 border-t pt-2.5">
                          <span className="text-[11px] text-muted-foreground">
                            {new Date(p.created_at).toLocaleString()}
                          </span>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedParticipant(p)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Tablet & Desktop Table */}
                  <div className="hidden overflow-x-auto rounded-xl border md:block">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b bg-slate-50 text-xs uppercase text-muted-foreground">
                        <tr>
                          <th className="px-4 py-3">Reg ID</th>
                          <th className="px-4 py-3">Participant</th>
                          <th className="px-4 py-3">Phone</th>
                          <th className="px-4 py-3">Ticket</th>
                          <th className="px-4 py-3">Registered On</th>
                          <th className="px-4 py-3 text-right">Details</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y bg-white">
                        {data.participants.map((p) => (
                          <tr key={p.id} className="hover:bg-slate-50/70">
                            <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">
                              {p.registration_code}
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-medium text-slate-900">{p.participant_name}</p>
                              <p className="text-xs text-muted-foreground">{p.participant_email}</p>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                              {p.participant_phone || "—"}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              <Badge variant="secondary">{p.ticket_category_name}</Badge>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                              {new Date(p.created_at).toLocaleString()}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setSelectedParticipant(p)}
                              >
                                <Eye className="h-3.5 w-3.5" />
                                View
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Full Participant Details Modal */}
      {selectedParticipant && (
        <div
          className="no-scrollbar fixed inset-0 z-50 overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => setSelectedParticipant(null)}
        >
          <div className="flex min-h-full items-center justify-center">
            <Card className="w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <CardHeader className="flex flex-row items-start justify-between gap-3">
              <div>
                <CardTitle>{selectedParticipant.participant_name}</CardTitle>
                <CardDescription>
                  {selectedParticipant.registration_code} ·{" "}
                  {selectedParticipant.ticket_category_name}
                </CardDescription>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSelectedParticipant(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent>
              <dl className="divide-y rounded-xl border">
                {Object.entries(selectedParticipant.form_responses).map(([key, entry]) => {
                  const isFile = entry.field_type === "file_upload" && typeof entry.value === "string" && entry.value;
                  const formatted = isFile
                    ? entry.file_name || String(entry.value)
                    : Array.isArray(entry.value)
                      ? entry.value.join(", ")
                      : String(entry.value || "—");
                  return (
                    <div key={key} className="flex flex-col gap-1 px-4 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                      <dt className="font-medium text-slate-600">{entry.label}</dt>
                      <dd className="text-slate-900 sm:text-right">
                        {isFile ? (
                          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                            <span className="max-w-[200px] truncate text-xs text-slate-600">
                              {formatted}
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                openProtectedRegistrationFile(
                                  event!.id,
                                  String(entry.value),
                                  entry.file_name ?? undefined
                                ).catch((err) => {
                                  const msg =
                                    err instanceof Error
                                      ? err.message
                                      : "Failed to download participant attachment";
                                  setError(msg);
                                  setSelectedParticipant(null);
                                });
                              }}
                            >
                              <Download className="h-3.5 w-3.5" />
                              Download File
                            </Button>
                          </div>
                        ) : (
                          formatted || "—"
                        )}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </CardContent>
          </Card>
          </div>
        </div>
      )}

      {/* Cancel / Delete Confirmation Dialog */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => {
            if (!actionBusy) setConfirmAction(null);
          }}
        >
          <Card className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <CardHeader>
              <CardTitle>
                {confirmAction === "delete" ? "Delete Event Permanently?" : "Cancel This Event?"}
              </CardTitle>
              <CardDescription>
                {confirmAction === "delete"
                  ? "This permanently deletes the event, landing page, form, tickets, and all participant records."
                  : "Cancelling closes registrations immediately and marks the public event page as cancelled while preserving participant records."}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex justify-end gap-2">
              <Button
                variant="outline"
                disabled={actionBusy}
                onClick={() => setConfirmAction(null)}
              >
                Keep Event
              </Button>
              <Button
                variant="destructive"
                disabled={actionBusy}
                onClick={() =>
                  confirmAction === "delete"
                    ? handleDelete()
                    : handleStatusAction({ status: "cancelled", registrations_open: false })
                }
              >
                {actionBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : confirmAction === "delete" ? (
                  "Yes, Delete Event"
                ) : (
                  "Yes, Cancel Event"
                )}
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
