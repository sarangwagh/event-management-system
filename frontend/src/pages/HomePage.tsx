import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  Github,
  Instagram,
  LayoutTemplate,
  Linkedin,
  LockKeyhole,
  Mail,
  MessageCircle,
  Phone,
  QrCode,
  Sparkles,
  Ticket,
  UserPlus,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

const FEATURES = [
  {
    icon: LayoutTemplate,
    title: "No-Code Event Builder",
    description:
      "Design public event pages with three responsive templates, drag-and-drop sections, photo galleries, and custom themes.",
  },
  {
    icon: Ticket,
    title: "Dynamic Forms & Free Tiers",
    description:
      "Configure custom registration fields (including PDF/image uploads), free ticket categories, and automatic capacity cutoffs.",
  },
  {
    icon: QrCode,
    title: "QR Passes & Confirmation Emails",
    description:
      "Every attendee receives a unique registration ID, a downloadable Ticket QR PDF, and a branded email confirmation.",
  },
  {
    icon: BarChart3,
    title: "Real-Time Organizer Dashboard",
    description:
      "Monitor registrations over time, filter and inspect participant answers, and export clean CSV reports.",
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
        <section className="mx-auto max-w-6xl px-4 pt-8 pb-12 sm:px-6 sm:pt-12 sm:pb-16">
          <div className="relative overflow-hidden rounded-3xl border border-slate-800/20 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 px-6 py-12 text-white shadow-xl sm:px-12 sm:py-16">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-blue-500/20 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-20 left-1/3 h-64 w-64 rounded-full bg-emerald-400/15 blur-3xl"
            />

            <div className="relative mx-auto max-w-3xl text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-medium text-indigo-100 backdrop-blur-sm">
                <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                Multi-Tenant Event &amp; Registration Platform
              </span>

              <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-tight">
                Build, publish, and manage free events in one workspace.
              </h1>

              <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
                <strong className="font-semibold text-white">EventCraft</strong> helps
                organizations create custom no-code event landing pages, configure dynamic
                registration forms and free ticket tiers, issue scannable QR passes, and track
                attendee analytics effortlessly.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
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
                        Sign Up Free
                      </Button>
                    </Link>
                    <Link to="/login">
                      <Button
                        size="lg"
                        variant="outline"
                        className="h-11 gap-2 border-white/25 bg-white/10 px-6 font-semibold text-white backdrop-blur-sm hover:bg-white/20 hover:text-white"
                      >
                        <LockKeyhole className="h-4 w-4" />
                        Organization Login
                      </Button>
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Platform Capabilities */}
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="mb-8 text-center">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Everything you need to run an event
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              From custom landing pages to atomic ticket locking and check-in QR codes.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all hover:border-slate-300 hover:shadow-md"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" />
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
      </main>

      {/* Developer Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <div className="flex flex-col items-center justify-between gap-6 text-center md:flex-row md:text-left">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                Developed By
              </p>
              <p className="text-lg font-bold text-slate-900">Sarang Wagh</p>
              <p className="text-xs text-slate-500">
                Full-Stack Event Management &amp; Registration Platform
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 md:justify-end">
              {SOCIAL_LINKS.map((link) => {
                const Icon = link.icon;
                return (
                  <a
                    key={link.label}
                    href={link.href}
                    target={link.external ? "_blank" : undefined}
                    rel={link.external ? "noopener noreferrer" : undefined}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="font-semibold">{link.label}</span>
                    <span className="hidden text-slate-500 sm:inline">· {link.handle}</span>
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
