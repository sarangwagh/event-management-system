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
  Sparkles,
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
    <div className="group overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs transition-all hover:border-slate-300 hover:shadow-md">
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start">
        {banner ? (
          <div className="flex h-36 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50 p-1.5 sm:h-24 sm:w-36">
            <img
              src={banner}
              alt={event.name}
              className="h-full w-full rounded-lg object-contain"
            />
          </div>
        ) : (
          <div className="flex h-24 w-full shrink-0 items-center justify-center rounded-xl border bg-gradient-to-br from-slate-100 via-slate-50 to-indigo-50 text-slate-400 sm:w-36">
            <Calendar className="h-6 w-6" />
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-2.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 sm:truncate">{event.name}</h3>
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
                  <span className="truncate max-w-[200px]">
                    {event.mode === "online" ? "Online" : event.venue}
                  </span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-slate-100 pt-2.5 sm:flex-row sm:items-center sm:justify-between">
            {/* Seat Fill Bar */}
            <div className="flex items-center gap-3">
              <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-100 sm:w-36">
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
              <span className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-slate-600">
                <Ticket className="h-3.5 w-3.5 text-slate-400" />
                {event.total_registrations} / {event.max_capacity} ({fillPct}%)
              </span>
            </div>

            {/* Responsive Actions */}
            <div className="flex flex-wrap items-center gap-2">
              {event.status === "published" && (
                <Link
                  to={`/event/${event.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 sm:flex-initial"
                >
                  <Button variant="outline" size="sm" className="w-full sm:w-auto">
                    <ExternalLink className="h-3.5 w-3.5" />
                    Public Page
                  </Button>
                </Link>
              )}
              <Link to={`/events/${event.id}/edit`} className="flex-1 sm:flex-initial">
                <Button variant="outline" size="sm" className="w-full sm:w-auto">
                  <Pencil className="h-3.5 w-3.5" />
                  Builder
                </Button>
              </Link>
              <Link to={`/events/${event.id}/manage`} className="flex-1 sm:flex-initial">
                <Button size="sm" className="w-full sm:w-auto">
                  <BarChart3 className="h-3.5 w-3.5" />
                  Stats
                </Button>
              </Link>
            </div>
          </div>
        </div>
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
      {/* Gradient Organization Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-800/20 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-5 text-white shadow-lg sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-16 h-52 w-52 rounded-full bg-blue-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 left-1/3 h-44 w-44 rounded-full bg-emerald-400/10 blur-3xl"
        />

        <div className="relative flex flex-col justify-between gap-5 md:flex-row md:items-center">
          <div className="flex items-start gap-4">
            {orgLogo ? (
              <img
                src={orgLogo}
                alt={organization?.name ?? "Organization"}
                className="h-14 w-14 shrink-0 rounded-2xl border border-white/20 bg-white object-cover shadow-md sm:h-16 sm:w-16"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-xl font-bold text-white backdrop-blur-sm sm:h-16 sm:w-16">
                {getInitials(organization?.name || "EC")}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-blue-100">
                  <Sparkles className="h-3 w-3 text-amber-300" />
                  Organizer Workspace
                </span>
              </div>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {organization?.name} Dashboard
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-slate-300">
                {organization?.description ||
                  "Monitor registration trends, customize landing pages, and manage attendees."}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center md:shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadDashboard(true)}
              disabled={loading || refreshing}
              className="border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Link to="/events/new" className="w-full sm:w-auto">
              <Button className="w-full bg-white text-slate-900 shadow-md hover:bg-slate-100 sm:w-auto">
                <CalendarPlus className="h-4 w-4 text-primary" />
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
          {/* 4 Responsive KPI Cards */}
          <div className="grid grid-cols-1 gap-4 min-[460px]:grid-cols-2 lg:grid-cols-4">
            <Card className="relative overflow-hidden rounded-2xl border-slate-200/90 bg-white shadow-xs transition-shadow hover:shadow-sm">
              <div className="h-1 w-full bg-gradient-to-r from-blue-500 to-sky-400" />
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Total Events
                </CardDescription>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Calendar className="h-4 w-4" />
                </span>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-extrabold tabular-nums text-slate-900">
                  {stats?.total_events ?? 0}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {stats?.upcoming_events.length ?? 0} upcoming · {computedStats.draftCount} drafts
                </p>
              </CardContent>
            </Card>

            <Card className="relative overflow-hidden rounded-2xl border-slate-200/90 bg-white shadow-xs transition-shadow hover:shadow-sm">
              <div className="h-1 w-full bg-gradient-to-r from-emerald-500 to-teal-400" />
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Active Published
                </CardDescription>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <Activity className="h-4 w-4" />
                </span>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-extrabold tabular-nums text-slate-900">
                  {stats?.active_events ?? 0}
                </div>
                <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Live for public sign-ups
                </p>
              </CardContent>
            </Card>

            <Card className="relative overflow-hidden rounded-2xl border-slate-200/90 bg-white shadow-xs transition-shadow hover:shadow-sm">
              <div className="h-1 w-full bg-gradient-to-r from-violet-500 to-indigo-500" />
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Registrations
                </CardDescription>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                  <Users className="h-4 w-4" />
                </span>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-extrabold tabular-nums text-slate-900">
                  {stats?.total_registrations ?? 0}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  <span className="font-semibold text-violet-700">+{computedStats.last7DaysRegs}</span>{" "}
                  in the last 7 days
                </p>
              </CardContent>
            </Card>

            <Card className="relative overflow-hidden rounded-2xl border-slate-200/90 bg-white shadow-xs transition-shadow hover:shadow-sm">
              <div className="h-1 w-full bg-gradient-to-r from-amber-500 to-orange-400" />
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Seat Fill Rate
                </CardDescription>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <BarChart3 className="h-4 w-4" />
                </span>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-extrabold tabular-nums text-slate-900">
                  {computedStats.capacityFillPct}%
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all"
                      style={{ width: `${computedStats.capacityFillPct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
                    {computedStats.totalCapacity} seats
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Registrations Over Time Chart */}
          <RegistrationsChart data={stats?.registration_trend ?? []} />

          {/* Events + Recent Registrations Grid */}
          <div className="grid items-start gap-6 xl:grid-cols-3">
            <div className="space-y-4 xl:col-span-2">
              <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs md:flex-row md:items-center md:justify-between">
                <div className="flex w-full rounded-xl border bg-slate-50 p-1 md:inline-flex md:w-auto">
                  <button
                    type="button"
                    onClick={() => setActiveTab("upcoming")}
                    className={`flex-1 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all md:flex-initial md:text-sm ${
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
                    className={`flex-1 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all md:flex-initial md:text-sm ${
                      activeTab === "past"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Past &amp; Cancelled ({stats?.past_events.length ?? 0})
                  </button>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <div className="relative flex-1 sm:w-52 sm:flex-initial">
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      value={eventSearch}
                      onChange={(e) => setEventSearch(e.target.value)}
                      placeholder="Search events..."
                      className="h-9 pl-8 text-xs"
                    />
                  </div>
                  <select
                    aria-label="Filter by event status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as "all" | EventStatus)}
                    className="h-9 rounded-md border border-input bg-background px-3 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="all">All statuses</option>
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

              {visibleEvents.length === 0 ? (
                <Card className="rounded-2xl border-slate-200/90 shadow-xs">
                  <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                      <Calendar className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">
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
                <div className="space-y-3.5">
                  {visibleEvents.map((ev) => (
                    <EventCard key={ev.id} event={ev} />
                  ))}
                </div>
              )}
            </div>

            <div>
              <Card className="overflow-hidden rounded-2xl border-slate-200/90 shadow-xs">
                <CardHeader className="border-b border-slate-100 bg-slate-50/70 pb-4">
                  <CardTitle className="text-base font-bold text-slate-900 sm:text-lg">
                    Recent Registrations
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Latest sign-ups across your events
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-4">
                  {!stats?.recent_registrations.length ? (
                    <div className="flex flex-col items-center gap-2 py-10 text-center">
                      <Users className="h-8 w-8 text-muted-foreground/50" />
                      <p className="text-sm text-muted-foreground">
                        No participant registrations yet.
                      </p>
                    </div>
                  ) : (
                    <div className="max-h-[460px] space-y-2.5 overflow-y-auto pr-1">
                      {stats.recent_registrations.map((reg) => (
                        <div
                          key={reg.id}
                          className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 transition-colors hover:border-slate-200 hover:bg-white"
                        >
                          <div className="flex items-start gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-xs font-bold text-white shadow-2xs">
                              {getInitials(reg.participant_name)}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <p className="truncate text-sm font-semibold text-slate-900">
                                  {reg.participant_name}
                                </p>
                                <Badge
                                  variant="outline"
                                  className="shrink-0 bg-white font-mono text-[10px]"
                                >
                                  {reg.registration_code}
                                </Badge>
                              </div>
                              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                {reg.participant_email}
                              </p>
                              <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-200/60 pt-1.5 text-[11px] text-slate-600">
                                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                  <span className="truncate max-w-[140px] font-medium text-slate-700">
                                    {reg.event_name}
                                  </span>
                                  <span>·</span>
                                  <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-700 shadow-2xs">
                                    {reg.ticket_category_name}
                                  </span>
                                  {reg.created_at && (
                                    <span className="text-muted-foreground">
                                      · {formatTimestamp(reg.created_at)}
                                    </span>
                                  )}
                                </div>
                                <Link
                                  to={`/events/${reg.event_id}/manage`}
                                  className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-primary hover:underline"
                                >
                                  Manage
                                  <ArrowUpRight className="h-3 w-3" />
                                </Link>
                              </div>
                            </div>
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
