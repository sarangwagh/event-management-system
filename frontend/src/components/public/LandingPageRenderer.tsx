import {
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  HelpCircle,
  Mail,
  MapPin,
  Sparkles,
  Ticket,
} from "lucide-react";
import { resolveMediaUrl } from "@/api/client";
import type { EventSummary } from "@/types/events";
import type {
  FaqItem,
  FontFamilyOption,
  LandingPageConfig,
  LandingSection,
  ScheduleItem,
  SpeakerItem,
  SponsorItem,
} from "@/types/landing";

const FONT_CLASS_MAP: Record<FontFamilyOption, string> = {
  inter: "font-sans",
  poppins: "font-sans tracking-tight",
  serif: "font-serif",
  mono: "font-mono",
};

interface LandingPageRendererProps {
  event: EventSummary;
  config: LandingPageConfig;
  organizationName?: string;
  onRegisterClick?: () => void;
  registerLabel?: string;
  registerStatusText?: string;
}

function getContrastTextColor(hex: string): string {
  const cleaned = hex.replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return "#ffffff";
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  return brightness > 155 ? "#0f172a" : "#ffffff";
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function renderSectionBody(
  section: LandingSection,
  primaryColor: string,
  accentColor: string,
  isDark: boolean
) {
  const accentTextColor = getContrastTextColor(accentColor);
  const cardSurface = isDark
    ? "border-slate-800 bg-slate-900/80 text-slate-100"
    : "border-slate-200/90 bg-white text-slate-900 shadow-sm";
  const mutedText = isDark ? "text-slate-300" : "text-slate-600";

  if (section.type === "about") {
    const body = typeof section.content.body === "string" ? section.content.body : "";
    const imgUrl = resolveMediaUrl(
      typeof section.content.image_url === "string" ? section.content.image_url : null
    );
    return (
      <div
        className={`rounded-2xl border p-6 ${cardSurface}`}
        style={{ borderTopWidth: "3px", borderTopColor: accentColor }}
      >
        <div className={`grid gap-6 ${imgUrl ? "md:grid-cols-2 md:items-center" : ""}`}>
          <p className={`whitespace-pre-line text-sm leading-7 sm:text-base ${mutedText}`}>
            {body || "Details about this event will appear here."}
          </p>
          {imgUrl && (
            <img
              src={imgUrl}
              alt={section.title}
              className="max-h-72 w-full rounded-xl border object-cover shadow-sm"
            />
          )}
        </div>
      </div>
    );
  }

  if (section.type === "schedule") {
    const items = Array.isArray(section.content.items)
      ? (section.content.items as ScheduleItem[])
      : [];
    if (!items.length) {
      return <p className={`text-sm ${mutedText}`}>Schedule will be announced soon.</p>;
    }
    return (
      <div className="relative space-y-3 pl-5 before:absolute before:bottom-3 before:left-1.5 before:top-3 before:w-0.5 before:bg-slate-200">
        {items.map((item, idx) => (
          <div key={idx} className={`relative rounded-xl border p-4 ${cardSurface}`}>
            <span
              className="absolute -left-[22px] top-5 h-3 w-3 rounded-full ring-4 ring-white"
              style={{ backgroundColor: accentColor }}
            />
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-4">
              <span
                className="inline-flex h-fit w-fit shrink-0 items-center rounded-md px-2.5 py-1 text-xs font-semibold text-white"
                style={{ backgroundColor: primaryColor }}
              >
                {item.time || "TBA"}
              </span>
              <div className="min-w-0">
                <h4 className="font-semibold">{item.title || "Session"}</h4>
                {item.description && (
                  <p className={`mt-1 text-sm leading-relaxed ${mutedText}`}>{item.description}</p>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (section.type === "speakers") {
    const items = Array.isArray(section.content.items)
      ? (section.content.items as SpeakerItem[])
      : [];
    if (!items.length) {
      return <p className={`text-sm ${mutedText}`}>Speaker lineup to be announced.</p>;
    }
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        {items.map((speaker, idx) => {
          const avatar = resolveMediaUrl(speaker.image_url);
          const name = speaker.name || "Guest Speaker";
          return (
            <div
              key={idx}
              className={`rounded-2xl border p-5 transition-shadow hover:shadow-md ${cardSurface}`}
            >
              <div className="flex items-center gap-3.5">
                {avatar ? (
                  <img
                    src={avatar}
                    alt={name}
                    className="h-14 w-14 rounded-full border object-cover"
                  />
                ) : (
                  <div
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                    style={{ backgroundColor: primaryColor }}
                  >
                    {getInitials(name)}
                  </div>
                )}
                <div className="min-w-0">
                  <h4 className="truncate font-semibold">{name}</h4>
                  {speaker.role && <p className={`text-xs ${mutedText}`}>{speaker.role}</p>}
                </div>
              </div>
              {speaker.bio && (
                <p className={`mt-3 text-sm leading-relaxed ${mutedText}`}>{speaker.bio}</p>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  if (section.type === "sponsors") {
    const items = Array.isArray(section.content.items)
      ? (section.content.items as SponsorItem[])
      : [];
    if (!items.length) {
      return <p className={`text-sm ${mutedText}`}>Partner &amp; sponsor details coming soon.</p>;
    }
    return (
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
        {items.map((sponsor, idx) => {
          const logo = resolveMediaUrl(sponsor.logo_url);
          return (
            <div
              key={idx}
              className={`flex items-center gap-3.5 rounded-xl border p-4 ${cardSurface}`}
            >
              {logo ? (
                <img
                  src={logo}
                  alt={sponsor.name}
                  className="h-12 w-12 rounded-lg border bg-white object-contain p-1"
                />
              ) : (
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border"
                  style={{ backgroundColor: accentColor, color: accentTextColor }}
                >
                  <Award className="h-5 w-5" />
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate font-semibold">{sponsor.name || "Sponsor"}</p>
                <p className={`text-xs ${mutedText}`}>{sponsor.tier || "Partner"}</p>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  if (section.type === "venue") {
    const venueName = typeof section.content.venue_name === "string" ? section.content.venue_name : "";
    const mode = typeof section.content.mode === "string" ? section.content.mode : "offline";
    const instructions =
      typeof section.content.instructions === "string" ? section.content.instructions : "";
    return (
      <div className={`rounded-2xl border p-5 ${cardSurface}`}>
        <div className="flex items-start gap-3.5">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: accentColor, color: accentTextColor }}
          >
            <MapPin className="h-5 w-5" />
          </div>
          <div>
            <p className="font-semibold">{venueName || "Venue TBA"}</p>
            <p className={`mt-0.5 text-xs font-medium uppercase tracking-wider ${mutedText}`}>
              {mode} event
            </p>
            {instructions && (
              <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>{instructions}</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (section.type === "faqs") {
    const items = Array.isArray(section.content.items) ? (section.content.items as FaqItem[]) : [];
    if (!items.length) {
      return <p className={`text-sm ${mutedText}`}>No FAQs added yet.</p>;
    }
    return (
      <div className="space-y-3">
        {items.map((faq, idx) => (
          <div
            key={idx}
            className={`rounded-xl border p-4 ${cardSurface}`}
            style={{ borderLeftWidth: "3px", borderLeftColor: accentColor }}
          >
            <div className="flex items-start gap-3">
              <HelpCircle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: accentColor }} />
              <div>
                <h4 className="font-semibold">{faq.question || "Question"}</h4>
                <p className={`mt-1 text-sm leading-relaxed ${mutedText}`}>{faq.answer}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (section.type === "contact") {
    const organizer =
      typeof section.content.organizer === "string" ? section.content.organizer : "";
    const contact = typeof section.content.contact === "string" ? section.content.contact : "";
    const note = typeof section.content.note === "string" ? section.content.note : "";
    return (
      <div className={`rounded-2xl border p-5 ${cardSurface}`}>
        <div className="flex items-start gap-3.5">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: accentColor, color: accentTextColor }}
          >
            <Mail className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            {organizer && <p className="font-semibold">{organizer}</p>}
            {contact && <p className={`text-sm ${mutedText}`}>{contact}</p>}
            {note && <p className={`text-sm ${mutedText}`}>{note}</p>}
          </div>
        </div>
      </div>
    );
  }

  return null;
}

export function LandingPageRenderer({
  event,
  config,
  organizationName,
  onRegisterClick,
  registerLabel = "Register Free",
  registerStatusText,
}: LandingPageRendererProps) {
  const theme = config.theme_config;
  const primaryColor = theme.primary_color || "#2563eb";
  const accentColor = theme.accent_color || "#0f172a";
  const accentTextColor = getContrastTextColor(accentColor);
  const appearance = theme.appearance || "light";
  const isDark = appearance === "dark";
  const fontClass = FONT_CLASS_MAP[theme.font_family || "inter"];

  const heroBanner = resolveMediaUrl(theme.hero_banner_url || event.banner_url);
  const eventLogo = resolveMediaUrl(event.logo_url);
  const enabledSections = config.sections.filter((sec) => sec.enabled);

  const pageBg =
    appearance === "dark"
      ? "#0b1120"
      : appearance === "soft"
      ? "#f8fafc"
      : theme.background_color || "#ffffff";

  return (
    <div
      className={`min-h-full ${fontClass} ${isDark ? "text-slate-100" : "text-slate-900"}`}
      style={{ backgroundColor: pageBg, borderTop: `4px solid ${accentColor}` }}
    >
      {/* Top Event Strip */}
      <div
        className={`border-b-2 px-4 py-3 sm:px-6 ${
          isDark ? "bg-slate-950/90" : "bg-white/95"
        }`}
        style={{ borderBottomColor: accentColor }}
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {eventLogo ? (
              <img
                src={eventLogo}
                alt={event.name}
                className="h-8 w-8 shrink-0 rounded-lg border bg-white object-cover"
              />
            ) : (
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white"
                style={{ backgroundColor: primaryColor }}
              >
                <Ticket className="h-4 w-4" />
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{event.name}</p>
              {organizationName && (
                <p className={`truncate text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                  Hosted by {organizationName}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onRegisterClick}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-90 sm:text-sm"
            style={{ backgroundColor: primaryColor }}
          >
            {registerLabel}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Hero Banner */}
      <section
        className="relative overflow-hidden border-b"
        style={{
          background: heroBanner
            ? undefined
            : `linear-gradient(135deg, ${primaryColor} 0%, ${accentColor} 100%)`,
        }}
      >
        {heroBanner && (
          <>
            <img
              src={heroBanner}
              alt={config.headline}
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-br from-slate-950/85 via-slate-950/65 to-slate-950/50" />
          </>
        )}

        <div className="relative mx-auto max-w-5xl px-4 py-12 text-white sm:px-6 sm:py-16">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className="rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white shadow-sm"
              style={{ backgroundColor: primaryColor }}
            >
              {event.category}
            </span>
            <span
              className="rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider shadow-sm"
              style={{ backgroundColor: accentColor, color: accentTextColor }}
            >
              {event.mode}
            </span>
          </div>

          <h1 className="mt-5 max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl">
            {config.headline || event.name}
          </h1>
          {config.subheadline && (
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
              {config.subheadline}
            </p>
          )}

          <div className="mt-7 grid max-w-3xl gap-2.5 text-sm text-slate-100 sm:grid-cols-3">
            <div className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 backdrop-blur-sm">
              <Calendar className="h-4 w-4 shrink-0" />
              <span className="truncate font-medium">{event.event_date}</span>
            </div>
            <div className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 backdrop-blur-sm">
              <Clock className="h-4 w-4 shrink-0" />
              <span className="truncate font-medium">
                {event.start_time.slice(0, 5)} – {event.end_time.slice(0, 5)}
              </span>
            </div>
            <div className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 backdrop-blur-sm">
              <MapPin className="h-4 w-4 shrink-0" />
              <span className="truncate font-medium">{event.venue}</span>
            </div>
          </div>

          {config.highlights.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              {config.highlights.map((highlight, idx) => (
                <div
                  key={idx}
                  className="inline-flex items-center gap-1.5 rounded-full border bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur-sm sm:text-sm"
                  style={{ borderColor: accentColor }}
                >
                  <span
                    className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full"
                    style={{ backgroundColor: accentColor, color: accentTextColor }}
                  >
                    <CheckCircle2 className="h-3 w-3" />
                  </span>
                  <span>{highlight}</span>
                </div>
              ))}
            </div>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onRegisterClick}
              className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white shadow-lg transition-opacity hover:opacity-90 sm:text-base"
              style={{ backgroundColor: primaryColor }}
            >
              <Ticket className="h-4 w-4" />
              {registerLabel}
              <ArrowRight className="h-4 w-4" />
            </button>
            {registerStatusText && (
              <span className="rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-slate-100 backdrop-blur-sm sm:text-sm">
                {registerStatusText}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="space-y-9">
          {enabledSections.length === 0 ? (
            <div className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
              No sections enabled yet. Enable or add sections in the Landing Page Builder.
            </div>
          ) : (
            enabledSections.map((section) => (
              <section key={section.id} className="space-y-3.5">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: accentColor }}
                  />
                  <Sparkles className="h-4 w-4 shrink-0" style={{ color: accentColor }} />
                  <h2 className="text-xl font-bold tracking-tight sm:text-2xl">{section.title}</h2>
                </div>
                {renderSectionBody(section, primaryColor, accentColor, isDark)}
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
