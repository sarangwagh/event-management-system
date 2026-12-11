import { ArrowLeft, BarChart3, CalendarDays, LayoutTemplate, QrCode, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

interface AuthLayoutProps {
  badge: string;
  headline: string;
  subheadline: string;
  maxWidthClass?: string;
  children: ReactNode;
}

const HIGHLIGHTS = [
  {
    icon: LayoutTemplate,
    title: "No-Code Event Pages",
    description: "Three responsive templates with drag-and-drop sections and live preview.",
  },
  {
    icon: QrCode,
    title: "Dynamic Forms & QR Passes",
    description: "Custom fields, free ticket tiers, instant PDF passes, and email QR codes.",
  },
  {
    icon: BarChart3,
    title: "Real-Time Organizer Stats",
    description: "Track registrations over time, filter attendees, and export clean CSVs.",
  },
];

export function AuthLayout({
  badge,
  headline,
  subheadline,
  maxWidthClass = "max-w-md",
  children,
}: AuthLayoutProps) {
  return (
    <div className="min-h-screen bg-slate-50 lg:grid lg:grid-cols-12">
      {/* Mobile / Tablet compact brand header */}
      <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 px-5 py-6 text-white lg:hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-blue-500/20 blur-3xl"
        />
        <div className="relative mx-auto flex max-w-lg items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 transition-opacity hover:opacity-90">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white backdrop-blur-sm">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-bold tracking-tight">EventCraft</p>
              <p className="text-xs text-slate-300">Organizer Workspace</p>
            </div>
          </Link>
          <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-indigo-100">
            <Sparkles className="h-3 w-3 text-emerald-300" />
            {badge}
          </span>
        </div>
      </div>

      {/* Desktop Left Brand Showcase */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-10 text-white lg:col-span-5 lg:flex xl:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-blue-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-emerald-400/15 blur-3xl"
        />

        <div className="relative space-y-8">
          <Link
            to="/"
            className="inline-flex items-center gap-3 transition-opacity hover:opacity-90"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white shadow-md backdrop-blur-sm">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight">EventCraft</span>
              <p className="text-xs text-slate-300">Multi-Tenant Event Platform</p>
            </div>
          </Link>

          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-indigo-100 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
              {badge}
            </span>
            <h1 className="text-3xl font-bold leading-tight tracking-tight xl:text-4xl">
              {headline}
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-slate-300">{subheadline}</p>
          </div>

          <div className="space-y-3 pt-2">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-2xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-sm"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/20 text-blue-200">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{item.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-300">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <p className="relative text-xs text-slate-400">
          Built for communities, campuses, and teams running free events end-to-end.
        </p>
      </aside>

      {/* Right Auth Form Panel */}
      <main className="flex items-center justify-center px-4 py-8 sm:px-6 sm:py-12 lg:col-span-7 lg:px-10">
        <div className={`w-full ${maxWidthClass} space-y-4`}>
          <div className="flex items-center justify-between">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Home
            </Link>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
