import {
  Activity,
  Calendar,
  CalendarPlus,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  Pencil,
  RefreshCw,
  Ticket,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { resolveMediaUrl } from "@/api/client";
import { fetchDashboard } from "@/api/events";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import type { DashboardStats, EventSummary } from "@/types/events";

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

function EventCard({ event }: { event: EventSummary }) {
  const banner = resolveMediaUrl(event.banner_url);
  return (
    <div className="flex flex-col justify-between gap-4 rounded-xl border bg-white p-4 shadow-sm sm:flex-row sm:items-center">
      <div className="flex items-start gap-4">
        {banner ? (
          <img
            src={banner}
            alt={event.name}
            className="hidden h-16 w-24 shrink-0 rounded-lg border object-cover sm:block"
          />
        ) : (
          <div className="hidden h-16 w-24 shrink-0 items-center justify-center rounded-lg border bg-slate-100 text-muted-foreground sm:flex">
            <Calendar className="h-5 w-5" />
          </div>
        )}
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="line-clamp-2 text-base font-semibold text-slate-900 sm:truncate">
              {event.name}
            </h3>
            {statusBadge(event)}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              {event.event_date}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {event.start_time.slice(0, 5)} – {event.end_time.slice(0, 5)}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {event.mode === "online" ? "Online" : event.venue}
            </span>
            <span className="inline-flex items-center gap-1">
              <Ticket className="h-3.5 w-3.5" />
              {event.total_registrations} / {event.max_capacity} registered
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchDashboard();
      setStats(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const visibleEvents =
    activeTab === "upcoming" ? stats?.upcoming_events ?? [] : stats?.past_events ?? [];

  return (
    <AppShell>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {organization?.name} Dashboard
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {organization?.description ||
              "Overview of your events, landing pages, and participant registrations."}
          </p>
        </div>
        <Link to="/events/new" className="w-full sm:w-auto">
          <Button className="w-full sm:w-auto">
            <CalendarPlus className="h-4 w-4" />
            Create New Event
          </Button>
        </Link>
      </div>

      {loading ? (
        <div className="mt-12 flex items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Loading dashboard metrics...</span>
        </div>
      ) : error ? (
        <Card className="mt-6 border-destructive/40">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center">
            <p className="text-sm font-medium text-destructive">{error}</p>
            <Button variant="outline" size="sm" onClick={loadDashboard}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription>Total Events Created</CardDescription>
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats?.total_events ?? 0}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription>Active Published Events</CardDescription>
                <Activity className="h-4 w-4 text-emerald-600" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats?.active_events ?? 0}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription>Total Registrations</CardDescription>
                <Users className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats?.total_registrations ?? 0}</div>
              </CardContent>
            </Card>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <div className="flex items-center justify-between">
                <div className="flex w-full rounded-lg border bg-white p-1 sm:inline-flex sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setActiveTab("upcoming")}
                    className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors sm:flex-initial sm:text-sm ${
                      activeTab === "upcoming"
                        ? "bg-primary text-primary-foreground"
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
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Past &amp; Cancelled ({stats?.past_events.length ?? 0})
                  </button>
                </div>
              </div>

              {visibleEvents.length === 0 ? (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                    <Calendar className="h-9 w-9 text-muted-foreground/60" />
                    <div>
                      <p className="font-medium text-slate-900">
                        {activeTab === "upcoming" ? "No upcoming events yet" : "No past events"}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {activeTab === "upcoming"
                          ? "Create your first event to build a landing page and collect registrations."
                          : "Completed or cancelled events will appear here."}
                      </p>
                    </div>
                    {activeTab === "upcoming" && (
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
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Recent Registrations</CardTitle>
                  <CardDescription>Latest sign-ups across all your events</CardDescription>
                </CardHeader>
                <CardContent>
                  {!stats?.recent_registrations.length ? (
                    <p className="py-6 text-center text-sm text-muted-foreground">
                      No participant registrations yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {stats.recent_registrations.map((reg) => (
                        <div
                          key={reg.id}
                          className="flex items-start justify-between gap-2 border-b pb-3 last:border-b-0 last:pb-0"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-900">
                              {reg.participant_name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {reg.participant_email}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-slate-600">
                              {reg.event_name} · {reg.ticket_category_name}
                            </p>
                          </div>
                          <Badge variant="outline" className="shrink-0 font-mono text-[11px]">
                            {reg.registration_code}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      )}
    </AppShell>
  );
}
