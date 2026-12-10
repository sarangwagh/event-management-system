import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Calendar,
  CalendarPlus,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  Pencil,
  RefreshCw,
  Search,
  Ticket,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { resolveMediaUrl } from "@/api/client";
import { fetchDashboard } from "@/api/events";
import { RegistrationsChart } from "@/components/dashboard/RegistrationsChart";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import type { DashboardStats, EventStatus, EventSummary } from "@/types/events";

function statusBadge(event: EventSummary) {
  if (event.status === "cancelled") {
    return <Badge variant="destructive">Cancelled</Badge>;
  }
  if (event.status === "published") {
    return event.registrations_open ? (
      <Badge variant="success">Published · Open</Badge>
    ) : (
      <Badge variant="warning">Published · Closed</Badge>
    );
  }
  return <Badge variant="secondary">Draft</Badge>;
}

function formatEventDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatTimestamp(isoTs: string): string {
  const parsed = new Date(isoTs);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function EventCard({ event }: { event: EventSummary }) {
  const banner = resolveMediaUrl(event.banner_url);
  const fillPct =
    event.max_capacity > 0
      ? Math.min(100, Math.round((event.total_registrations / event.max_capacity) * 100))
      : 0;

  return (
    <div className="group flex flex-col justify-between gap-4 rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs transition-all hover:border-slate-300 hover:shadow-md sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-4">
        {banner ? (
          <img
            src={banner}
            alt={event.name}
            className="hidden h-20 w-28 shrink-0 rounded-lg border object-cover sm:block"
          />
        ) : (
          <div className="hidden h-20 w-28 shrink-0 items-center justify-center rounded-lg border bg-gradient-to-br from-slate-100 to-slate-200/70 text-slate-500 sm:flex">
            <Calendar className="h-6 w-6" />
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="line-clamp-2 text-base font-semibold text-slate-900 sm:truncate">
              {event.name}
            </h3>
            {statusBadge(event)}
            <Badge variant="outline" className="text-[11px] font-normal text-slate-600">
              {event.category}
            </Badge>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              {formatEventDate(event.event_date)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              {event.start_time.slice(0, 5)} – {event.end_time.slice(0, 5)}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-slate-400" />
              {event.mode === "online" ? "Online" : event.venue}
            </span>
          </div>

          {/* Seat Utilization Bar */}
          <div className="flex items-center gap-3 pt-0.5">
            <div className="h-1.5 w-full max-w-[200px] overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all ${
                  fillPct >= 90
                    ? "bg-amber-500"
                    : fillPct > 0
                      ? "bg-primary"
                      : "bg-slate-300"
                }`}
                style={{ width: `${fillPct}%` }}
              />
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-medium tabular-nums text-slate-600">
              <Ticket className="h-3.5 w-3.5 text-slate-400" />
              {event.total_registrations} / {event.max_capacity} ({fillPct}%)
            </span>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-slate-100 pt-3 sm:border-t-0 sm:pt-0">
        {event.status === "published" && (
          <Link to={`/event/${event.slug}`} target="_blank" rel="noreferrer">
            <Button variant="outline" size="sm">
              <ExternalLink className="h-3.5 w-3.5" />
              Public Page
            </Button>
          </Link>
        )}
        <Link to={`/events/${event.id}/edit`}>
          <Button variant="outline" size="sm">
            <Pencil className="h-3.5 w-3.5" />
            Builder
          </Button>
        </Link>
        <Link to={`/events/${event.id}/manage`}>
          <Button size="sm">Manage</Button>
        </Link>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { organization } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [activeTab, setActiveTab] = useState<"upcoming" | "past">("upcoming");
  const [statusFilter, setStatusFilter] = useState<"all" | EventStatus>("all");
  const [eventSearch, setEventSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async (silent = false) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const data = await fetchDashboard();
      setStats(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard(false);
  }, [loadDashboard]);

  const orgLogo = resolveMediaUrl(organization?.logo_url);

  const computedStats = useMemo(() => {
    const allEvents = [...(stats?.upcoming_events ?? []), ...(stats?.past_events ?? [])];
    const draftCount = allEvents.filter((e) => e.status === "draft").length;
    const totalCapacity = allEvents.reduce((sum, e) => sum + e.max_capacity, 0);
    const totalRegs = stats?.total_registrations ?? 0;
    const capacityFillPct =
      totalCapacity > 0 ? Math.min(100, Math.round((totalRegs / totalCapacity) * 100)) : 0;
    const last7DaysRegs = (stats?.registration_trend ?? [])
      .slice(-7)
      .reduce((sum, pt) => sum + pt.count, 0);

    return {
      draftCount,
      totalCapacity,
      capacityFillPct,
      last7DaysRegs,
    };
  }, [stats]);

  const visibleEvents = useMemo(() => {
    const base =
      activeTab === "upcoming" ? stats?.upcoming_events ?? [] : stats?.past_events ?? [];
    const query = eventSearch.trim().toLowerCase();
    return base.filter((ev) => {
      if (statusFilter !== "all" && ev.status !== statusFilter) return false;
      if (!query) return true;
      return (
        ev.name.toLowerCase().includes(query) ||
        ev.category.toLowerCase().includes(query) ||
        ev.venue.toLowerCase().includes(query)
      );
    });
  }, [stats, activeTab, statusFilter, eventSearch]);

  return (
    <AppShell>
      {/* Hero Organization Header */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-4">
            {orgLogo ? (
              <img
                src={orgLogo}
                alt={organization?.name ?? "Organization"}
                className="h-12 w-12 shrink-0 rounded-xl border object-cover shadow-xs sm:h-14 sm:w-14"
              />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-lg font-bold text-primary sm:h-14 sm:w-14">
                {getInitials(organization?.name || "EC")}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                  {organization?.name} Dashboard
                </h1>
                <Badge variant="outline" className="bg-slate-50 text-xs font-medium text-slate-600">
                  Organizer Workspace
                </Badge>
              </div>
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                {organization?.description ||
                  "Track registrations over time, publish event landing pages, and manage participants."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadDashboard(true)}
              disabled={loading || refreshing}
              title="Refresh metrics"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            <Link to="/events/new" className="flex-1 sm:flex-initial">
              <Button className="w-full sm:w-auto">
                <CalendarPlus className="h-4 w-4" />
                Create New Event
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="mt-16 flex items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Loading dashboard metrics...</span>
        </div>
      ) : error ? (
        <Card className="mt-6 border-destructive/40">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center">
            <p className="text-sm font-medium text-destructive">{error}</p>
            <Button variant="outline" size="sm" onClick={() => void loadDashboard(false)}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="mt-6 space-y-6">
          {/* 4 KPI Summary Cards */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Card className="border-slate-200/90 shadow-xs">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription className="text-xs font-medium uppercase tracking-wider">
                  Total Events
                </CardDescription>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                  <Calendar className="h-4 w-4" />
                </span>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums text-slate-900 sm:text-3xl">
                  {stats?.total_events ?? 0}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {stats?.upcoming_events.length ?? 0} upcoming · {computedStats.draftCount} drafts
                </p>
              </CardContent>
            </Card>

            <Card className="border-slate-200/90 shadow-xs">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription className="text-xs font-medium uppercase tracking-wider">
                  Active Published
                </CardDescription>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                  <Activity className="h-4 w-4" />
                </span>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums text-slate-900 sm:text-3xl">
                  {stats?.active_events ?? 0}
                </div>
                <p className="mt-1 text-xs text-emerald-700">Live &amp; visible to attendees</p>
              </CardContent>
            </Card>

            <Card className="border-slate-200/90 shadow-xs">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription className="text-xs font-medium uppercase tracking-wider">
                  Registrations
                </CardDescription>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Users className="h-4 w-4" />
                </span>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums text-slate-900 sm:text-3xl">
                  {stats?.total_registrations ?? 0}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  +{computedStats.last7DaysRegs} in the last 7 days
                </p>
              </CardContent>
            </Card>

            <Card className="border-slate-200/90 shadow-xs">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription className="text-xs font-medium uppercase tracking-wider">
                  Seat Fill Rate
                </CardDescription>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <BarChart3 className="h-4 w-4" />
                </span>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums text-slate-900 sm:text-3xl">
                  {computedStats.capacityFillPct}%
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all"
                      style={{ width: `${computedStats.capacityFillPct}%` }}
                    />
                  </div>
                  <span className="text-[11px] tabular-nums text-muted-foreground">
                    {computedStats.totalCapacity} cap
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Registrations Over Time Chart */}
          <RegistrationsChart data={stats?.registration_trend ?? []} />

          {/* Events List + Recent Registrations Feed */}
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <div className="flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                <div className="flex w-full rounded-lg border bg-slate-50 p-0.5 sm:inline-flex sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setActiveTab("upcoming")}
                    className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors sm:flex-initial sm:text-sm ${
                      activeTab === "upcoming"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Upcoming ({stats?.upcoming_events.length ?? 0})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("past")}
                    className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors sm:flex-initial sm:text-sm ${
                      activeTab === "past"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Past &amp; Cancelled ({stats?.past_events.length ?? 0})
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 sm:w-48 sm:flex-initial">
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      value={eventSearch}
                      onChange={(e) => setEventSearch(e.target.value)}
                      placeholder="Filter events..."
                      className="h-8 pl-8 text-xs"
                    />
                  </div>
                  <select
                    aria-label="Filter by event status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as "all" | EventStatus)}
                    className="h-8 rounded-md border border-input bg-background px-2.5 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="all">All statuses</option>
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

              {visibleEvents.length === 0 ? (
                <Card className="border-slate-200/90 shadow-xs">
                  <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                    <Calendar className="h-9 w-9 text-muted-foreground/60" />
                    <div>
                      <p className="font-medium text-slate-900">
                        {eventSearch || statusFilter !== "all"
                          ? "No matching events"
                          : activeTab === "upcoming"
                            ? "No upcoming events yet"
                            : "No past events"}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {eventSearch || statusFilter !== "all"
                          ? "Try clearing your search or status filter."
                          : activeTab === "upcoming"
                            ? "Create your first event to build a landing page and collect registrations."
                            : "Completed or cancelled events will appear here."}
                      </p>
                    </div>
                    {activeTab === "upcoming" && !eventSearch && statusFilter === "all" && (
                      <Link to="/events/new">
                        <Button size="sm">Create Your First Event</Button>
                      </Link>
                    )}
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  {visibleEvents.map((ev) => (
                    <EventCard key={ev.id} event={ev} />
                  ))}
                </div>
              )}
            </div>

            <div>
              <Card className="border-slate-200/90 shadow-xs">
                <CardHeader className="border-b border-slate-100 pb-4">
                  <CardTitle className="text-base font-semibold text-slate-900 sm:text-lg">
                    Recent Registrations
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Latest sign-ups across your events
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-4">
                  {!stats?.recent_registrations.length ? (
                    <div className="flex flex-col items-center gap-2 py-8 text-center">
                      <Users className="h-8 w-8 text-muted-foreground/50" />
                      <p className="text-sm text-muted-foreground">
                        No participant registrations yet.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3.5">
                      {stats.recent_registrations.map((reg) => (
                        <div
                          key={reg.id}
                          className="flex items-start justify-between gap-2.5 border-b border-slate-100 pb-3.5 last:border-b-0 last:pb-0"
                        >
                          <div className="flex min-w-0 items-start gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                              {getInitials(reg.participant_name)}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-slate-900">
                                {reg.participant_name}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">
                                {reg.participant_email}
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
                                <span className="truncate font-medium">{reg.event_name}</span>
                                <span>·</span>
                                <span>{reg.ticket_category_name}</span>
                                {reg.created_at && (
                                  <>
                                    <span>·</span>
                                    <span className="text-muted-foreground">
                                      {formatTimestamp(reg.created_at)}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 flex-col items-end gap-1.5">
                            <Badge variant="outline" className="font-mono text-[10px]">
                              {reg.registration_code}
                            </Badge>
                            <Link
                              to={`/events/${reg.event_id}/manage`}
                              className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary hover:underline"
                            >
                              View
                              <ArrowUpRight className="h-3 w-3" />
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
