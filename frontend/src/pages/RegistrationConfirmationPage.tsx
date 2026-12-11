import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Globe,
  Loader2,
  Lock,
  Mail,
  MapPin,
  PartyPopper,
  QrCode,
  Sparkles,
  Ticket,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  buildTicketQrValue,
  downloadTicketQrPdf,
  generateTicketQrDataUrl,
} from "@/lib/ticketPdf";
import { copyToClipboard } from "@/lib/utils";
import type { ThemeConfig } from "@/types/landing";
import type { RegistrationConfirmation } from "@/types/public";

function formatConfirmationDate(isoDate: string): {
  month: string;
  day: string;
  full: string;
} {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return { month: "EVENT", day: "--", full: isoDate };
  }
  return {
    month: parsed.toLocaleDateString(undefined, { month: "short" }).toUpperCase(),
    day: String(parsed.getDate()).padStart(2, "0"),
    full: parsed.toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    }),
  };
}

const CONFETTI_PIECES = [
  { left: "6%", top: "14%", color: "bg-amber-300", size: "h-2.5 w-2.5", shape: "rounded-full" },
  { left: "14%", top: "68%", color: "bg-emerald-300", size: "h-2 w-4 rotate-45", shape: "rounded-sm" },
  { left: "24%", top: "22%", color: "bg-pink-300", size: "h-2 w-2", shape: "rounded-full" },
  { left: "34%", top: "78%", color: "bg-sky-300", size: "h-2.5 w-2.5 -rotate-12", shape: "rounded-sm" },
  { left: "66%", top: "20%", color: "bg-yellow-300", size: "h-2.5 w-2.5 rotate-12", shape: "rounded-sm" },
  { left: "76%", top: "72%", color: "bg-emerald-300", size: "h-2 w-2", shape: "rounded-full" },
  { left: "86%", top: "24%", color: "bg-rose-300", size: "h-2 w-4 -rotate-45", shape: "rounded-sm" },
  { left: "92%", top: "62%", color: "bg-amber-200", size: "h-2.5 w-2.5", shape: "rounded-full" },
];

export function RegistrationConfirmationPage() {
  const { slug } = useParams();
  const location = useLocation();
  const routeState = location.state as {
    confirmation?: RegistrationConfirmation;
    theme?: Partial<ThemeConfig>;
    organizationName?: string;
  } | null;

  // One-time confirmation state held only in memory for the current post-registration view.
  const [confirmation] = useState<RegistrationConfirmation | null>(
    () => routeState?.confirmation ?? null
  );
  const [themeState] = useState<Partial<ThemeConfig> | undefined>(() => routeState?.theme);
  const [orgNameState] = useState<string | undefined>(() => routeState?.organizationName);
  const [copiedCode, setCopiedCode] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Immediately scrub history.state so page refresh, Back button, or copied URLs cannot re-expose PII.
  useEffect(() => {
    if (!routeState?.confirmation) return;
    const timer = window.setTimeout(() => {
      window.history.replaceState(null, "", window.location.pathname);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [routeState?.confirmation]);

  useEffect(() => {
    if (!confirmation) return;
    let active = true;
    generateTicketQrDataUrl(buildTicketQrValue(confirmation))
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [confirmation]);

  async function handleCopyCode() {
    if (!confirmation) return;
    const ok = await copyToClipboard(confirmation.registration_code);
    if (ok) {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  }

  async function handleDownloadTicketPdf() {
    if (!confirmation || downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      await downloadTicketQrPdf({
        confirmation,
        organizationName: orgNameState ?? confirmation.organization_name,
        primaryColor: themeState?.primary_color ?? confirmation.primary_color,
        accentColor: themeState?.accent_color ?? confirmation.accent_color,
      });
    } finally {
      setDownloadingPdf(false);
    }
  }

  if (!confirmation) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center">
        <Card className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-600">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Confirmation Page Expired</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            For participant privacy, registration details are only shown once immediately after
            registration. Please check your confirmation email for your Ticket QR and registration
            code.
          </p>
          {slug && (
            <Link to={`/event/${slug}`} className="inline-block pt-1">
              <Button variant="outline">
                <ArrowLeft className="h-4 w-4" />
                Return to Event Page
              </Button>
            </Link>
          )}
        </Card>
      </div>
    );
  }

  const primaryColor = themeState?.primary_color || confirmation.primary_color || "#10b981";
  const accentColor = themeState?.accent_color || confirmation.accent_color || "#0f766e";
  const hostName = orgNameState || confirmation.organization_name;
  const dateParts = formatConfirmationDate(confirmation.event_date);
  const isOnline = confirmation.mode.toLowerCase() === "online";

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50/75 via-slate-50 to-sky-50/75 px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-2xl space-y-6">
        <Card className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-2xl">
          {/* Celebratory Hero Header */}
          <div
            className="relative overflow-hidden px-6 py-8 text-center text-white sm:px-8 sm:py-10"
            style={{
              background: `linear-gradient(135deg, ${primaryColor} 0%, ${accentColor} 100%)`,
            }}
          >
            {/* Festive Confetti Accents */}
            <div className="pointer-events-none absolute inset-0 opacity-85" aria-hidden="true">
              {CONFETTI_PIECES.map((piece, idx) => (
                <span
                  key={idx}
                  className={`absolute ${piece.size} ${piece.color} ${piece.shape}`}
                  style={{ left: piece.left, top: piece.top }}
                />
              ))}
              <Sparkles className="absolute left-[18%] top-[36%] h-4 w-4 text-amber-200/80" />
              <Sparkles className="absolute right-[18%] top-[40%] h-4 w-4 text-emerald-200/80" />
            </div>

            <div className="relative flex flex-col items-center">
              <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-white/30 bg-white/20 shadow-lg backdrop-blur-sm">
                <CheckCircle2 className="h-9 w-9 text-white" />
                <span className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-amber-400 text-slate-900 shadow-md">
                  <PartyPopper className="h-4 w-4" />
                </span>
              </div>

              <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider backdrop-blur-sm">
                <Sparkles className="h-3.5 w-3.5 text-amber-200" />
                Registration Confirmed
              </span>

              <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-4xl">
                You&apos;re Going, {confirmation.participant_name}!
              </h1>
              <p className="mt-2 max-w-md text-sm text-white/90 sm:text-base">
                Your free spot for <strong className="text-white">{confirmation.event_name}</strong>{" "}
                is officially reserved.
                {hostName ? ` Hosted by ${hostName}.` : ""}
              </p>

              {/* Pass Badges Row */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCopyCode}
                  title="Copy registration code"
                  className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white px-4 py-1.5 font-mono text-xs font-bold text-slate-900 shadow-sm transition-transform hover:scale-[1.02] sm:text-sm"
                >
                  <span>ID: {confirmation.registration_code}</span>
                  {copiedCode ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-slate-500" />
                  )}
                </button>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/20 px-4 py-1.5 text-xs font-semibold text-white backdrop-blur-sm sm:text-sm">
                  <Ticket className="h-3.5 w-3.5" />
                  {confirmation.ticket_category_name} · Free Pass
                </span>
              </div>
            </div>
          </div>

          {/* Ticket Tear Divider with Side Notches */}
          <div className="relative flex items-center bg-white py-2">
            <span className="h-6 w-3 rounded-r-full border border-l-0 border-slate-200 bg-slate-50" />
            <div className="mx-3 flex-1 border-t-2 border-dashed border-slate-200" />
            <span className="h-6 w-3 rounded-l-full border border-r-0 border-slate-200 bg-slate-50" />
          </div>

          {/* Event Schedule & Pass Details */}
          <div className="space-y-6 px-6 pb-7 pt-3 sm:px-8 sm:pb-8">
            <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3.5 sm:border-r sm:border-slate-200 sm:pr-5">
                <div className="w-16 shrink-0 overflow-hidden rounded-xl border bg-white text-center shadow-sm">
                  <div
                    className="py-1 text-[10px] font-bold tracking-wider text-white"
                    style={{ backgroundColor: primaryColor }}
                  >
                    {dateParts.month}
                  </div>
                  <div className="py-1.5 text-2xl font-extrabold leading-none text-slate-900">
                    {dateParts.day}
                  </div>
                </div>
                <div className="min-w-0 sm:hidden">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    When
                  </p>
                  <p className="text-sm font-bold text-slate-900">{dateParts.full}</p>
                </div>
              </div>

              <div className="grid flex-1 gap-2.5 text-sm">
                <div className="hidden items-center gap-2 sm:flex">
                  <Calendar className="h-4 w-4 shrink-0" style={{ color: primaryColor }} />
                  <span className="font-semibold text-slate-900">{dateParts.full}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 shrink-0" style={{ color: primaryColor }} />
                  <span className="text-slate-700">
                    {confirmation.start_time} – {confirmation.end_time}
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  {isOnline ? (
                    <Globe className="mt-0.5 h-4 w-4 shrink-0" style={{ color: primaryColor }} />
                  ) : (
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0" style={{ color: primaryColor }} />
                  )}
                  <span className="break-words text-slate-700">
                    <span className="font-medium text-slate-900">
                      {isOnline ? "Online" : "Venue"}:
                    </span>{" "}
                    {confirmation.venue}
                  </span>
                </div>
              </div>
            </div>

            {/* Check-In QR Ticket Card */}
            {qrDataUrl && (
              <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:flex-row">
                <div className="space-y-1 text-center sm:text-left">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <QrCode className="h-3.5 w-3.5" style={{ color: primaryColor }} />
                    Digital Check-In QR
                  </div>
                  <p className="text-sm font-semibold text-slate-900">
                    Show this QR code at the event entrance
                  </p>
                  <p className="font-mono text-xs text-slate-500">
                    Ticket ID: {confirmation.registration_code}
                  </p>
                </div>
                <div className="shrink-0 rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
                  <img
                    src={qrDataUrl}
                    alt={`QR code for ${confirmation.registration_code}`}
                    className="h-24 w-24 object-contain"
                  />
                </div>
              </div>
            )}

            {confirmation.participant_email && (
              <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-3.5 text-sm text-emerald-950">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                  <Mail className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold">Confirmation email with Ticket QR queued!</p>
                  <p className="break-all text-xs text-emerald-800 sm:text-sm">
                    Check <strong>{confirmation.participant_email}</strong> for your Ticket QR and
                    pass details. Save or download your ticket below before leaving this page.
                  </p>
                </div>
              </div>
            )}

            <div>
              <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Your Registration Details
              </h2>
              <dl className="divide-y rounded-2xl border bg-white">
                {Object.entries(confirmation.form_responses).map(([key, entry]) => {
                  const formatted =
                    entry.field_type === "file_upload"
                      ? entry.value
                        ? `${entry.file_name || "Attachment"} (Uploaded)`
                        : "—"
                      : Array.isArray(entry.value)
                        ? entry.value.join(", ")
                        : String(entry.value || "—");
                  return (
                    <div
                      key={key}
                      className="flex flex-col justify-between gap-1 px-4 py-3 text-sm sm:flex-row sm:gap-4"
                    >
                      <dt className="font-medium text-slate-600">{entry.label}</dt>
                      <dd className="break-words font-medium text-slate-900 sm:text-right">
                        {formatted || "—"}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </div>

            {/* Celebration Actions Footer */}
            <div className="flex flex-col gap-2.5 border-t pt-5 print:hidden sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <Link to={`/event/${confirmation.event_slug}`} className="w-full sm:w-auto">
                <Button variant="outline" className="w-full sm:w-auto">
                  <ArrowLeft className="h-4 w-4" />
                  Back to Event Page
                </Button>
              </Link>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  onClick={handleDownloadTicketPdf}
                  disabled={downloadingPdf}
                  className="flex-1 text-white sm:flex-initial"
                  style={{ backgroundColor: primaryColor }}
                >
                  {downloadingPdf ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Generating PDF...
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4" />
                      Download Ticket QR
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
