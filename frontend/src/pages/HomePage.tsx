import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  Github,
  Globe,
  Instagram,
  Layers,
  LayoutTemplate,
  Linkedin,
  LockKeyhole,
  Mail,
  MessageCircle,
  Phone,
  QrCode,
  ShieldCheck,
  Sparkles,
  Ticket,
  UserPlus,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Create & Brand Your Event Page",
    description:
      "Set schedule, venue, gallery images, and promo video, then pick Classic, Spotlight, or Editorial templates with drag-and-drop sections.",
    icon: LayoutTemplate,
  },
  {
    step: "02",
    title: "Configure Dynamic Forms & Tiers",
    description:
      "Add custom questions across 10 field types (including 5 MB PDF/image uploads) and set free ticket categories with capacity limits.",
    icon: Layers,
  },
  {
    step: "03",
    title: "Publish, Track & Export Attendees",
    description:
      "Share a clean public link, deliver Ticket QR emails and A4 PDF passes automatically, monitor trends, and export sanitized CSVs.",
    icon: FileSpreadsheet,
  },
];

const FEATURES = [
  {
    icon: LayoutTemplate,
    tag: "3 Templates",
    title: "No-Code Page Builder",
    description:
      "Switch between Classic, Spotlight, and Editorial layouts, drag-and-drop sections, customize colors/fonts, and preview on mobile or desktop.",
  },
  {
    icon: Ticket,
    tag: "Atomic Locking",
    title: "Free Tiers & Capacity Rules",
    description:
      "Row-level PostgreSQL locking prevents overbooking under concurrent sign-ups, with automatic cutoffs when seats fill or start time passes.",
  },
  {
    icon: QrCode,
    tag: "Email + PDF",
    title: "Scannable QR Passes",
    description:
      "Every confirmed registrant receives a unique REG code, a downloadable branded A4 Ticket PDF, and a confirmation email with inline Ticket QR.",
  },
  {
    icon: BarChart3,
    tag: "Multi-Tenant",
    title: "Live Organizer Analytics",
    description:
      "Inspect registrations over time (7D/14D/30D), filter attendees by category or date, download protected uploads, and export clean CSVs.",
  },
];

const SOCIAL_LINKS = [
  {
    label: "GitHub",
    handle: "sarangwagh",
    href: "https://github.com/sarangwagh",
    icon: Github,
    external: true,
  },
  {
    label: "LinkedIn",
    handle: "sarang-wagh",
    href: "https://www.linkedin.com/in/sarang-wagh",
    icon: Linkedin,
    external: true,
  },
  {
    label: "Email",
    handle: "sarangwagh54321@gmail.com",
    href: "mailto:sarangwagh54321@gmail.com",
    icon: Mail,
    external: false,
  },
  {
    label: "WhatsApp",
    handle: "+91 81808 49725",
    href: "https://wa.me/918180849725",
    icon: MessageCircle,
    external: true,
  },
  {
    label: "Call",
    handle: "+91 81808 49725",
    href: "tel:+918180849725",
    icon: Phone,
    external: false,
  },
  {
    label: "Instagram",
    handle: "@sarangwagh04",
    href: "https://www.instagram.com/sarangwagh04",
    icon: Instagram,
    external: true,
  },
];

const MINI_BAR_HEIGHTS = [24, 38, 30, 56, 48, 78, 92];

export function HomePage() {
  const { organization } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 font-bold tracking-tight text-slate-900">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <CalendarDays className="h-5 w-5" />
            </div>
            <span className="text-lg">EventCraft</span>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <a href="#workflow" className="transition-colors hover:text-slate-900">
              How It Works
            </a>
            <a href="#features" className="transition-colors hover:text-slate-900">
              Features
            </a>
            <Link to="/event/techfest-2027" className="transition-colors hover:text-slate-900">
              Live Demo
            </Link>
            <a href="#developer" className="transition-colors hover:text-slate-900">
              Developer
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {organization ? (
              <Link to="/dashboard">
                <Button size="sm" className="gap-1.5 font-semibold">
                  Go to Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="outline" size="sm" className="font-semibold">
                    Login
                  </Button>
                </Link>
                <Link to="/signup">
                  <Button size="sm" className="gap-1.5 font-semibold">
                    Sign Up
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-4 pt-6 pb-12 sm:px-6 sm:pt-10 sm:pb-16">
          <div className="relative overflow-hidden rounded-3xl border border-slate-800/30 bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-6 text-white shadow-2xl sm:p-10 lg:p-12">
            {/* Subtle background grid and ambient glows */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 1px 1px, rgba(148, 163, 184, 0.35) 1px, transparent 0)",
                backgroundSize: "24px 24px",
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-blue-500/25 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-emerald-400/15 blur-3xl"
            />

            <div className="relative grid items-center gap-10 lg:grid-cols-12">
              {/* Hero Left Column */}
              <div className="space-y-6 lg:col-span-7">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-medium text-indigo-100 backdrop-blur-sm">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                  Multi-Tenant Event &amp; Registration Platform
                </span>

                <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl sm:leading-[1.12]">
                  Build, publish, and manage free events in one{" "}
                  <span className="bg-gradient-to-r from-blue-300 via-indigo-200 to-emerald-300 bg-clip-text text-transparent">
                    cohesive workspace.
                  </span>
                </h1>

                <p className="max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                  <strong className="font-semibold text-white">EventCraft</strong> empowers
                  communities, campuses, and teams to create custom no-code landing pages, collect
                  dynamic registration forms and free ticket tiers, issue Ticket QR passes, and
                  track live attendance.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {organization ? (
                    <Link to="/dashboard">
                      <Button size="lg" className="h-11 gap-2 px-6 font-semibold shadow-lg">
                        Open Organizer Dashboard
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </Link>
                  ) : (
                    <>
                      <Link to="/signup">
                        <Button size="lg" className="h-11 gap-2 px-6 font-semibold shadow-lg">
                          <UserPlus className="h-4 w-4" />
                          Create Organization
                        </Button>
                      </Link>
                      <Link to="/login">
                        <Button
                          size="lg"
                          variant="outline"
                          className="h-11 gap-2 border-white/25 bg-white/10 px-6 font-semibold text-white backdrop-blur-sm hover:bg-white/20 hover:text-white"
                        >
                          <LockKeyhole className="h-4 w-4" />
                          Sign In
                        </Button>
                      </Link>
                    </>
                  )}
                  <Link
                    to="/event/techfest-2027"
                    className="inline-flex items-center gap-1.5 px-2 py-2 text-xs font-semibold text-indigo-200 transition-colors hover:text-white"
                  >
                    Explore Live Event
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-5 text-xs text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    100% Free Events
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-blue-300" />
                    Server-Isolated Tenants
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <QrCode className="h-3.5 w-3.5 text-indigo-300" />
                    Instant PDF &amp; Email QR
                  </span>
                </div>
              </div>

              {/* Hero Right Column: EventCraft Workspace Preview Mockup */}
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-white/15 bg-slate-900/75 p-4 shadow-2xl backdrop-blur-md sm:p-5">
                  {/* Mockup Top Bar */}
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                      <span className="ml-2 text-xs font-medium text-slate-300">
                        /event/techfest-2027
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                      <Globe className="h-3 w-3" />
                      Published
                    </span>
                  </div>

                  {/* Mockup KPIs */}
                  <div className="mt-4 grid grid-cols-3 gap-2.5">
                    <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                      <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                        Registrations
                      </p>
                      <p className="mt-1 text-lg font-bold text-white">164</p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                      <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                        Ticket Tiers
                      </p>
                      <p className="mt-1 text-lg font-bold text-white">3 Free</p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                      <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                        Fill Rate
                      </p>
                      <p className="mt-1 text-lg font-bold text-emerald-300">82%</p>
                    </div>
                  </div>

                  {/* Mini Trend Chart */}
                  <div className="mt-3 rounded-xl border border-white/10 bg-white/5 p-3.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-200">Registrations Over Time</span>
                      <span className="rounded bg-blue-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-blue-200">
                        Last 7D
                      </span>
                    </div>
                    <div className="mt-3 flex h-16 items-end gap-2">
                      {MINI_BAR_HEIGHTS.map((height, index) => (
                        <div
                          key={index}
                          className="flex-1 rounded-t-md bg-gradient-to-t from-blue-600/80 to-indigo-400/90"
                          style={{ height: `${height}%` }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Mini Ticket QR Stub */}
                  <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-indigo-400/25 bg-indigo-500/10 p-3.5">
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-200">
                        Sample Check-In Pass
                      </p>
                      <p className="mt-0.5 truncate font-mono text-sm font-bold text-white">
                        REG-TF270010
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-300">
                        General · Free Pass · PDF + Email QR
                      </p>
                    </div>
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-slate-900 shadow-sm">
                      <QrCode className="h-7 w-7" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works (3-Step Flow) */}
        <section id="workflow" className="mx-auto max-w-6xl px-4 pb-14 sm:px-6">
          <div className="mb-8 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-primary">
                Guided Event Studio
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                From idea to check-in in three steps
              </h2>
            </div>
            <p className="max-w-md text-sm text-slate-600">
              Built cleanly for organizers who want full customization without touching HTML or CSS.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {WORKFLOW_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all hover:border-slate-300 hover:shadow-md"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono text-xs font-bold tracking-wider text-slate-400">
                      STEP {item.step}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Platform Capabilities */}
        <section id="features" className="mx-auto max-w-6xl px-4 pb-14 sm:px-6">
          <div className="mb-8 text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-primary">
              Core &amp; Bonus Capabilities
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Everything required to run modern events
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all hover:border-slate-300 hover:shadow-md"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                      {item.tag}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Live Reviewer / Recruiter Quick Explore Strip */}
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50 via-white to-blue-50 p-6 shadow-sm sm:p-8 lg:flex-row lg:items-center">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-700">
                <Sparkles className="h-3.5 w-3.5" />
                Explore Live Examples
              </span>
              <h3 className="text-xl font-bold text-slate-900">
                Want to preview a public event or organizer dashboard right away?
              </h3>
              <p className="text-sm text-slate-600">
                Inspect seeded public event templates or sign in using the one-click recruiter demo
                shortcut.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link to="/event/techfest-2027">
                <Button variant="outline" className="bg-white font-semibold">
                  Classic: TechFest 2027
                </Button>
              </Link>
              <Link to="/event/design-systems-summit-2027">
                <Button variant="outline" className="bg-white font-semibold">
                  Spotlight: Design Summit
                </Button>
              </Link>
              <Link to="/login">
                <Button className="gap-1.5 font-semibold">
                  Open Demo Login
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Developer Footer */}
      <footer id="developer" className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-lg font-bold text-white shadow-md">
                SW
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-bold uppercase tracking-wider text-primary">
                  Developed By
                </p>
                <p className="text-xl font-bold tracking-tight text-slate-900">Sarang Wagh</p>
                <p className="text-xs text-slate-500">
                  Full-Stack Engineer · React, TypeScript, FastAPI &amp; PostgreSQL
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {SOCIAL_LINKS.map((link) => {
                const Icon = link.icon;
                return (
                  <a
                    key={link.label}
                    href={link.href}
                    target={link.external ? "_blank" : undefined}
                    rel={link.external ? "noopener noreferrer" : undefined}
                    className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 transition-all hover:border-primary/40 hover:bg-primary/5"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-slate-600 shadow-xs transition-colors group-hover:text-primary">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 group-hover:text-primary">
                        {link.label}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">{link.handle}</p>
                    </div>
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
