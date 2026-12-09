import { CalendarPlus } from "lucide-react";
import { Link } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";

export function DashboardPage() {
  const { organization } = useAuth();

  return (
    <AppShell>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {organization?.name} Dashboard
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {organization?.description || "Manage your events, landing pages, and registrations."}
          </p>
        </div>
        <Link to="/events/new">
          <Button>
            <CalendarPlus className="h-4 w-4" />
            Create New Event
          </Button>
        </Link>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Organization Workspace Ready</CardTitle>
          <CardDescription>
            Authentication and multi-tenant isolation are active for {organization?.email}.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Event metrics, upcoming and past events, and recent participant registrations will appear
          here once events are added.
        </CardContent>
      </Card>
    </AppShell>
  );
}
