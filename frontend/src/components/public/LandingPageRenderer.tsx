import {
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  HelpCircle,
  Mail,
  MapPin,
  Sparkles,
  UserCheck,
} from "lucide-react";
import type { ReactNode } from "react";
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
  registrationSlot?: ReactNode;
}

function renderSectionBody(section: LandingSection, primaryColor: string, isDark: boolean) {
  const cardSurface = isDark
    ? "border-slate-800 bg-slate-900/70 text-slate-100"
    : "border-slate-200 bg-white text-slate-900";
  const mutedText = isDark ? "text-slate-300" : "text-slate-600";

  if (section.type === "about") {
    const body = typeof section.content.body === "string" ? section.content.body : "";
    const imgUrl = resolveMediaUrl(
      typeof section.content.image_url === "string" ? section.content.image_url : null
    );
    return (
      <div className={`grid gap-6 ${imgUrl ? "md:grid-cols-2 md:items-center" : ""}`}>
        <p className={`whitespace-pre-line leading-relaxed ${mutedText}`}>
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
      <div className="space-y-3">
        {items.map((item, idx) => (
          <div key={idx} className={`flex flex-col gap-2 rounded-xl border p-4 sm:flex-row sm:gap-5 ${cardSurface}`}>
            <span
              className="inline-flex h-fit w-fit shrink-0 items-center rounded-md px-2.5 py-1 text-xs font-semibold text-white"
              style={{ backgroundColor: primaryColor }}
            >
              {item.time || "TBA"}
            </span>
            <div>
              <h4 className="font-semibold">{item.title || "Session"}</h4>
              {item.description && <p className={`mt-1 text-sm ${mutedText}`}>{item.description}</p>}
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
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((speaker, idx) => {
          const avatar = resolveMediaUrl(speaker.image_url);
          return (
            <div key={idx} className={`rounded-xl border p-4 shadow-sm ${cardSurface}`}>
              <div className="flex items-center gap-3">
                {avatar ? (
                  <img
                    src={avatar}
                    alt={speaker.name}
                    className="h-12 w-12 rounded-full border object-cover"
                  />
                ) : (
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-full text-white"
                    style={{ backgroundColor: primaryColor }}
                  >
                    <UserCheck className="h-5 w-5" />
                  </div>
                )}
                <div>
                  <h4 className="font-semibold">{speaker.name || "Guest Speaker"}</h4>
                  <p className={`text-xs ${mutedText}`}>{speaker.role}</p>
                </div>
              </div>
              {speaker.bio && <p className={`mt-3 text-sm ${mutedText}`}>{speaker.bio}</p>}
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
              className={`flex items-center gap-3 rounded-xl border p-4 ${cardSurface}`}
            >
              {logo ? (
                <img
                  src={logo}
                  alt={sponsor.name}
                  className="h-12 w-12 rounded-lg border bg-white object-contain p-1"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-lg border bg-slate-100 text-slate-600">
                  <Award className="h-5 w-5" />
                </div>
              )}
              <div>
                <p className="font-semibold">{sponsor.name || "Sponsor"}</p>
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
      <div className={`rounded-xl border p-5 ${cardSurface}`}>
        <div className="flex items-start gap-3">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0" style={{ color: primaryColor }} />
          <div>
            <p className="font-semibold">{venueName || "Venue TBA"}</p>
            <p className={`mt-0.5 text-xs uppercase tracking-wide ${mutedText}`}>{mode} event</p>
            {instructions && <p className={`mt-2 text-sm ${mutedText}`}>{instructions}</p>}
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
          <div key={idx} className={`rounded-xl border p-4 ${cardSurface}`}>
            <div className="flex items-start gap-2.5">
              <HelpCircle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: primaryColor }} />
              <div>
                <h4 className="font-semibold">{faq.question || "Question"}</h4>
                <p className={`mt-1 text-sm ${mutedText}`}>{faq.answer}</p>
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
      <div className={`rounded-xl border p-5 ${cardSurface}`}>
        <div className="flex items-start gap-3">
          <Mail className="mt-0.5 h-5 w-5 shrink-0" style={{ color: primaryColor }} />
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
  registrationSlot,
}: LandingPageRendererProps) {
  const theme = config.theme_config;
  const primaryColor = theme.primary_color || "#2563eb";
  const accentColor = theme.accent_color || "#0f172a";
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
      style={{ backgroundColor: pageBg }}
    >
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
            <div className="absolute inset-0 bg-slate-950/65" />
          </>
        )}

        <div className="relative mx-auto max-w-6xl px-4 py-12 text-white sm:px-6 sm:py-16">
          <div className="flex flex-wrap items-center gap-3">
            {eventLogo && (
              <img
                src={eventLogo}
                alt={event.name}
                className="h-12 w-12 rounded-xl border border-white/30 bg-white object-cover"
              />
            )}
            <span
              className="rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white"
              style={{ backgroundColor: primaryColor }}
            >
              {event.category}
            </span>
            <span className="rounded-full border border-white/30 bg-white/10 px-3 py-1 text-xs font-medium capitalize">
              {event.mode}
            </span>
          </div>

          <h1 className="mt-5 max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl">
            {config.headline || event.name}
          </h1>
          {config.subheadline && (
            <p className="mt-3 max-w-2xl text-base text-slate-200 sm:text-lg">
              {config.subheadline}
            </p>
          )}

          <div className="mt-6 flex flex-wrap gap-4 text-sm text-slate-100">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-4 w-4" />
              {event.event_date}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4" />
              {event.start_time.slice(0, 5)} – {event.end_time.slice(0, 5)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4" />
              {event.venue}
            </span>
          </div>

          {config.highlights.length > 0 && (
            <div className="mt-7 flex flex-wrap gap-2.5">
              {config.highlights.map((highlight, idx) => (
                <div
                  key={idx}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium backdrop-blur-sm sm:text-sm"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>{highlight}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Main Content + Registration Sidebar */}
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          {enabledSections.length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
              No sections enabled yet. Enable or add sections in the Landing Page Builder.
            </div>
          ) : (
            enabledSections.map((section) => (
              <section key={section.id} className="space-y-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4" style={{ color: primaryColor }} />
                  <h2 className="text-xl font-bold tracking-tight sm:text-2xl">{section.title}</h2>
                </div>
                {renderSectionBody(section, primaryColor, isDark)}
              </section>
            ))
          )}
        </div>

        <aside className="lg:col-span-1">
          <div className="sticky top-20">
            {registrationSlot ?? (
              <div
                className={`rounded-xl border p-5 shadow-sm ${
                  isDark ? "border-slate-800 bg-slate-900 text-slate-100" : "bg-white text-slate-900"
                }`}
              >
                <span
                  className="inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold text-white"
                  style={{ backgroundColor: primaryColor }}
                >
                  Free Registration Preview
                </span>
                <h3 className="mt-3 text-lg font-semibold">Reserve Your Spot</h3>
                <p className={`mt-1 text-sm ${isDark ? "text-slate-300" : "text-slate-600"}`}>
                  Visitors will pick an available ticket category and submit your dynamic
                  registration form here when published.
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
