import {
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Globe,
  HelpCircle,
  Mail,
  MapPin,
  Sparkles,
  Ticket,
  Users,
} from "lucide-react";
import { useState } from "react";
import { resolveMediaUrl } from "@/api/client";
import { EventMediaShowcase } from "@/components/public/EventMediaShowcase";
import type { EventSummary } from "@/types/events";
import type {
  FaqItem,
  FontFamilyOption,
  LandingPageConfig,
  LandingSection,
  LandingTemplateId,
  ScheduleItem,
  SpeakerItem,
  SponsorItem,
} from "@/types/landing";
import type { TicketCategory } from "@/types/tickets";

const FONT_CLASS_MAP: Record<FontFamilyOption, string> = {
  inter: "font-sans",
  poppins: "font-sans tracking-tight",
  serif: "font-serif",
  mono: "font-mono",
};

const NAV_LABEL_BY_TYPE: Record<LandingSection["type"], string> = {
  about: "About",
  schedule: "Schedule",
  speakers: "Speakers",
  sponsors: "Sponsors",
  venue: "Venue",
  faqs: "FAQs",
  contact: "Contact",
};

interface LandingPageRendererProps {
  event: EventSummary;
  config: LandingPageConfig;
  organizationName?: string;
  organizationLogoUrl?: string | null;
  ticketCategories?: TicketCategory[];
  onRegisterClick?: () => void;
  registerLabel?: string;
  registerStatusText?: string;
  isRegistrationOpen?: boolean;
}

function normalizeTemplateId(raw: string | undefined): LandingTemplateId {
  if (raw === "spotlight" || raw === "editorial") return raw;
  return "classic";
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

function formatEventDateParts(isoDate: string): {
  month: string;
  day: string;
  weekday: string;
  full: string;
} {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return { month: "EVENT", day: "--", weekday: "", full: isoDate };
  }
  return {
    month: parsed.toLocaleDateString(undefined, { month: "short" }).toUpperCase(),
    day: String(parsed.getDate()).padStart(2, "0"),
    weekday: parsed.toLocaleDateString(undefined, { weekday: "short", year: "numeric" }),
    full: parsed.toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    }),
  };
}

function FaqsAccordion({
  items,
  accentColor,
  isDark,
  templateId,
}: {
  items: FaqItem[];
  accentColor: string;
  isDark: boolean;
  templateId: LandingTemplateId;
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const cardSurface = isDark
    ? "border-slate-800 bg-slate-900/80 text-slate-100"
    : "border-slate-200/90 bg-white text-slate-900 shadow-sm";
  const mutedText = isDark ? "text-slate-300" : "text-slate-600";

  if (!items.length) {
    return <p className={`text-sm ${mutedText}`}>No FAQs added yet.</p>;
  }

  if (templateId === "editorial") {
    return (
      <div className={`divide-y border-y ${isDark ? "divide-slate-800 border-slate-800" : "divide-slate-200 border-slate-200"}`}>
        {items.map((faq, idx) => {
          const isExpanded = openIndex === idx;
          return (
            <div key={idx} className="py-3.5">
              <button
                type="button"
                onClick={() => setOpenIndex(isExpanded ? null : idx)}
                className="flex w-full items-center justify-between gap-4 text-left"
                aria-expanded={isExpanded}
              >
                <span className="text-sm font-semibold sm:text-base">
                  {faq.question || "Question"}
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 transition-transform duration-200 ${mutedText} ${
                    isExpanded ? "rotate-180" : ""
                  }`}
                />
              </button>
              {isExpanded && (
                <p className={`mt-2.5 text-sm leading-relaxed ${mutedText}`}>{faq.answer}</p>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((faq, idx) => {
        const isExpanded = openIndex === idx;
        return (
          <div
            key={idx}
            className={`overflow-hidden rounded-2xl border transition-all ${cardSurface}`}
            style={{
              borderLeftWidth: templateId === "classic" ? "4px" : undefined,
              borderLeftColor: templateId === "classic" && isExpanded ? accentColor : undefined,
            }}
          >
            <button
              type="button"
              onClick={() => setOpenIndex(isExpanded ? null : idx)}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
              aria-expanded={isExpanded}
            >
              <div className="flex items-center gap-3">
                <HelpCircle className="h-4 w-4 shrink-0" style={{ color: accentColor }} />
                <span className="font-semibold">{faq.question || "Question"}</span>
              </div>
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform duration-200 ${mutedText} ${
                  isExpanded ? "rotate-180" : ""
                }`}
              />
            </button>
            {isExpanded && (
              <div
                className={`border-t px-5 py-3.5 text-sm leading-relaxed ${
                  isDark ? "border-slate-800" : "border-slate-100"
                } ${mutedText}`}
              >
                {faq.answer}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function renderSectionBody(
  section: LandingSection,
  primaryColor: string,
  accentColor: string,
  isDark: boolean,
  templateId: LandingTemplateId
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
    const frameClass =
      templateId === "editorial"
        ? `rounded-lg border p-5 sm:p-7 ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-slate-50/50"}`
        : templateId === "spotlight"
          ? `rounded-3xl border p-6 sm:p-9 ${cardSurface}`
          : `rounded-2xl border p-6 sm:p-8 ${cardSurface}`;

    return (
      <div
        className={frameClass}
        style={
          templateId === "classic"
            ? { borderTopWidth: "3px", borderTopColor: accentColor }
            : undefined
        }
      >
        <div className={imgUrl ? "event-about-grid" : ""}>
          <div className={imgUrl ? "event-about-text" : ""}>
            <p className={`whitespace-pre-line text-sm leading-7 sm:text-base ${mutedText}`}>
              {body || "Details about this event will appear here."}
            </p>
          </div>
          {imgUrl && (
            <div className="event-about-media">
              <img
                src={imgUrl}
                alt={section.title}
                className="max-h-72 w-full rounded-xl border object-cover shadow-md"
              />
            </div>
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

    if (templateId === "editorial") {
      return (
        <div className={`divide-y border-y ${isDark ? "divide-slate-800 border-slate-800" : "divide-slate-200 border-slate-200"}`}>
          {items.map((item, idx) => (
            <div key={idx} className="event-schedule-row py-4">
              <div className="flex items-start gap-2 font-mono text-xs font-bold uppercase tracking-wide sm:text-sm" style={{ color: primaryColor }}>
                <span>{item.time || "TBA"}</span>
              </div>
              <div className="min-w-0">
                <h4 className="text-base font-bold">{item.title || "Session"}</h4>
                {item.description && (
                  <p className={`mt-1 text-sm leading-relaxed ${mutedText}`}>{item.description}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (templateId === "spotlight") {
      return (
        <div className="event-grid-2">
          {items.map((item, idx) => (
            <div
              key={idx}
              className={`flex flex-col justify-between rounded-2xl border p-5 transition-all hover:-translate-y-0.5 hover:shadow-md ${cardSurface}`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white"
                    style={{ backgroundColor: primaryColor }}
                  >
                    <Clock className="h-3 w-3" />
                    {item.time || "TBA"}
                  </span>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                    style={{ backgroundColor: accentColor, color: accentTextColor }}
                  >
                    #{String(idx + 1).padStart(2, "0")}
                  </span>
                </div>
                <h4 className="mt-3 text-base font-bold">{item.title || "Session"}</h4>
                {item.description && (
                  <p className={`mt-1.5 text-sm leading-relaxed ${mutedText}`}>{item.description}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      );
    }

    return (
      <div className="relative space-y-3.5 pl-6 before:absolute before:bottom-4 before:left-2 before:top-4 before:w-0.5 before:bg-slate-200/80">
        {items.map((item, idx) => (
          <div
            key={idx}
            className={`relative rounded-2xl border p-4 transition-shadow hover:shadow-md sm:p-5 ${cardSurface}`}
          >
            <span
              className={`absolute -left-[22px] top-6 h-3.5 w-3.5 rounded-full ring-4 ${
                isDark ? "ring-slate-950" : "ring-white"
              }`}
              style={{ backgroundColor: accentColor }}
            />
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-white shadow-sm"
                  style={{ backgroundColor: primaryColor }}
                >
                  <Clock className="h-3 w-3" />
                  {item.time || "TBA"}
                </span>
                <h4 className="text-base font-bold">{item.title || "Session"}</h4>
              </div>
              <span className={`text-xs font-semibold uppercase tracking-wider ${mutedText}`}>
                Session {String(idx + 1).padStart(2, "0")}
              </span>
            </div>
            {item.description && (
              <p className={`mt-2.5 text-sm leading-relaxed ${mutedText}`}>{item.description}</p>
            )}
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

    if (templateId === "spotlight") {
      return (
        <div className="event-grid-3">
          {items.map((speaker, idx) => {
            const avatar = resolveMediaUrl(speaker.image_url);
            const name = speaker.name || "Guest Speaker";
            return (
              <div
                key={idx}
                className={`flex flex-col items-center rounded-3xl border p-6 text-center transition-all hover:-translate-y-0.5 hover:shadow-lg ${cardSurface}`}
              >
                {avatar ? (
                  <img
                    src={avatar}
                    alt={name}
                    className="h-20 w-20 rounded-full border-2 object-cover shadow-md"
                    style={{ borderColor: primaryColor }}
                  />
                ) : (
                  <div
                    className="flex h-20 w-20 items-center justify-center rounded-full text-lg font-extrabold text-white shadow-md"
                    style={{
                      background: `linear-gradient(135deg, ${primaryColor} 0%, ${accentColor} 100%)`,
                    }}
                  >
                    {getInitials(name)}
                  </div>
                )}
                <h4 className="mt-4 text-base font-bold">{name}</h4>
                {speaker.role && (
                  <span
                    className="mt-1.5 inline-block rounded-full px-3 py-0.5 text-xs font-semibold"
                    style={{ backgroundColor: accentColor, color: accentTextColor }}
                  >
                    {speaker.role}
                  </span>
                )}
                {speaker.bio && (
                  <p className={`mt-3 text-sm leading-relaxed ${mutedText}`}>{speaker.bio}</p>
                )}
              </div>
            );
          })}
        </div>
      );
    }

    return (
      <div className={templateId === "editorial" ? "event-grid-2" : "event-grid-3"}>
        {items.map((speaker, idx) => {
          const avatar = resolveMediaUrl(speaker.image_url);
          const name = speaker.name || "Guest Speaker";
          return (
            <div
              key={idx}
              className={`group flex flex-col border p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg ${
                templateId === "editorial" ? "rounded-lg" : "rounded-2xl"
              } ${cardSurface}`}
              style={
                templateId === "classic"
                  ? { borderTopWidth: "3px", borderTopColor: accentColor }
                  : undefined
              }
            >
              <div className="flex items-center gap-4">
                {avatar ? (
                  <img
                    src={avatar}
                    alt={name}
                    className={`h-16 w-16 shrink-0 border object-cover shadow-sm ${
                      templateId === "editorial" ? "rounded-lg" : "rounded-2xl"
                    }`}
                  />
                ) : (
                  <div
                    className={`flex h-16 w-16 shrink-0 items-center justify-center text-base font-bold text-white shadow-sm ${
                      templateId === "editorial" ? "rounded-lg" : "rounded-2xl"
                    }`}
                    style={{
                      background: `linear-gradient(135deg, ${primaryColor} 0%, ${accentColor} 100%)`,
                    }}
                  >
                    {getInitials(name)}
                  </div>
                )}
                <div className="min-w-0">
                  <h4 className="truncate text-base font-bold">{name}</h4>
                  {speaker.role && (
                    <span
                      className="mt-1 inline-block rounded-md px-2 py-0.5 text-xs font-semibold"
                      style={{ backgroundColor: accentColor, color: accentTextColor }}
                    >
                      {speaker.role}
                    </span>
                  )}
                </div>
              </div>
              {speaker.bio && (
                <p className={`mt-3.5 text-sm leading-relaxed ${mutedText}`}>{speaker.bio}</p>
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
      <div className={templateId === "editorial" ? "event-grid-2" : "event-grid-3"}>
        {items.map((sponsor, idx) => {
          const logo = resolveMediaUrl(sponsor.logo_url);
          return (
            <div
              key={idx}
              className={`flex items-center gap-4 border p-4 transition-shadow hover:shadow-md ${
                templateId === "editorial"
                  ? "rounded-lg"
                  : templateId === "spotlight"
                    ? "rounded-3xl"
                    : "rounded-2xl"
              } ${cardSurface}`}
            >
              {logo ? (
                <img
                  src={logo}
                  alt={sponsor.name}
                  className="h-14 w-14 shrink-0 rounded-xl border bg-white object-contain p-1.5"
                />
              ) : (
                <div
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border shadow-sm"
                  style={{ backgroundColor: accentColor, color: accentTextColor }}
                >
                  <Award className="h-6 w-6" />
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-base font-bold">{sponsor.name || "Sponsor"}</p>
                <span
                  className="mt-1 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white"
                  style={{ backgroundColor: primaryColor }}
                >
                  {sponsor.tier || "Partner"}
                </span>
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
    const isOnline = mode.toLowerCase() === "online";
    return (
      <div
        className={`h-full border p-6 ${
          templateId === "editorial" ? "rounded-lg" : "rounded-2xl"
        } ${cardSurface}`}
      >
        <div className="flex items-start gap-4">
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center shadow-sm ${
              templateId === "editorial" ? "rounded-lg" : "rounded-2xl"
            }`}
            style={{ backgroundColor: accentColor, color: accentTextColor }}
          >
            {isOnline ? <Globe className="h-5 w-5" /> : <MapPin className="h-5 w-5" />}
          </div>
          <div className="min-w-0 flex-1">
            <span
              className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white"
              style={{ backgroundColor: primaryColor }}
            >
              {isOnline ? "Online Virtual Event" : "In-Person Venue"}
            </span>
            <p className="mt-2 text-lg font-bold">{venueName || "Venue TBA"}</p>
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
    return (
      <FaqsAccordion
        items={items}
        accentColor={accentColor}
        isDark={isDark}
        templateId={templateId}
      />
    );
  }

  if (section.type === "contact") {
    const organizer =
      typeof section.content.organizer === "string" ? section.content.organizer : "";
    const contact = typeof section.content.contact === "string" ? section.content.contact : "";
    const note = typeof section.content.note === "string" ? section.content.note : "";
    return (
      <div
        className={`h-full border p-6 ${
          templateId === "editorial" ? "rounded-lg" : "rounded-2xl"
        } ${cardSurface}`}
      >
        <div className="flex items-start gap-4">
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center shadow-sm ${
              templateId === "editorial" ? "rounded-lg" : "rounded-2xl"
            }`}
            style={{ backgroundColor: accentColor, color: accentTextColor }}
          >
            <Mail className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <span
              className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider"
              style={{ backgroundColor: accentColor, color: accentTextColor }}
            >
              Event Desk
            </span>
            {organizer && <p className="text-lg font-bold">{organizer}</p>}
            {contact && <p className={`text-sm font-medium ${mutedText}`}>{contact}</p>}
            {note && <p className={`text-sm leading-relaxed ${mutedText}`}>{note}</p>}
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
  organizationLogoUrl,
  ticketCategories = [],
  onRegisterClick,
  registerLabel = "Register Free",
  registerStatusText,
  isRegistrationOpen = true,
}: LandingPageRendererProps) {
  const theme = config.theme_config;
  const templateId = normalizeTemplateId(config.template_id);
  const primaryColor = theme.primary_color || "#2563eb";
  const accentColor = theme.accent_color || "#0f172a";
  const accentTextColor = getContrastTextColor(accentColor);
  const appearance = theme.appearance || "light";
  const isDark = appearance === "dark";
  const fontClass = FONT_CLASS_MAP[theme.font_family || "inter"];

  const heroBanner = resolveMediaUrl(theme.hero_banner_url || event.banner_url);
  const brandLogo = resolveMediaUrl(event.logo_url || organizationLogoUrl || null);
  const hasEventMedia = Boolean(
    event.promo_video_url || (event.gallery_urls && event.gallery_urls.length > 0)
  );
  const enabledSections = config.sections.filter((sec) => sec.enabled);
  const dateParts = formatEventDateParts(event.event_date);

  const pageBg =
    appearance === "dark"
      ? "#0b1120"
      : appearance === "soft"
        ? "#f8fafc"
        : theme.background_color || "#ffffff";

  const cardSurface = isDark
    ? "border-slate-800 bg-slate-900/80 text-slate-100"
    : "border-slate-200/90 bg-white text-slate-900 shadow-sm";
  const mutedText = isDark ? "text-slate-300" : "text-slate-600";

  // Group adjacent Venue + Contact sections into a balanced 2-column row where appropriate.
  const sectionGroups: Array<
    | { kind: "single"; section: LandingSection }
    | { kind: "pair"; left: LandingSection; right: LandingSection }
  > = [];
  for (let i = 0; i < enabledSections.length; i += 1) {
    const curr = enabledSections[i];
    const next = enabledSections[i + 1];
    if (
      templateId !== "editorial" &&
      next &&
      ((curr.type === "venue" && next.type === "contact") ||
        (curr.type === "contact" && next.type === "venue"))
    ) {
      sectionGroups.push({ kind: "pair", left: curr, right: next });
      i += 1;
    } else {
      sectionGroups.push({ kind: "single", section: curr });
    }
  }

  /* ============================================================================
   * TEMPLATE 2: SPOTLIGHT — Festival Stage / Centered Theatrical Hero + Dock
   * ========================================================================== */
  if (templateId === "spotlight") {
    return (
      <div
        className={`event-page-container min-h-full ${fontClass} ${
          isDark ? "text-slate-100" : "text-slate-900"
        }`}
        style={{ backgroundColor: pageBg }}
      >
        {/* Centered Theatrical Hero + Floating Pill Header */}
        <section
          className="relative overflow-hidden pb-20 pt-5 text-white sm:pb-24 sm:pt-7"
          style={{
            background: heroBanner
              ? undefined
              : `radial-gradient(circle at top center, ${primaryColor} 0%, ${accentColor} 80%, #090d16 100%)`,
          }}
        >
          {heroBanner ? (
            <>
              <img
                src={heroBanner}
                alt={config.headline}
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-slate-950/85 via-slate-950/75 to-slate-950/90" />
            </>
          ) : (
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.16),transparent_60%)]" />
          )}

          {/* Floating Capsule Navbar */}
          <div className="relative mx-auto max-w-5xl px-4 sm:px-6">
            <header className="flex items-center justify-between gap-3 rounded-full border border-white/20 bg-slate-950/55 px-4 py-2.5 shadow-xl backdrop-blur-md">
              <div className="flex min-w-0 items-center gap-2.5">
                {brandLogo ? (
                  <img
                    src={brandLogo}
                    alt={event.name}
                    className="h-8 w-8 shrink-0 rounded-full border border-white/30 bg-white object-cover"
                  />
                ) : (
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white"
                    style={{ backgroundColor: primaryColor }}
                  >
                    <Sparkles className="h-4 w-4" />
                  </div>
                )}
                <span className="truncate text-sm font-bold text-white">{event.name}</span>
              </div>

              {(enabledSections.length > 0 || hasEventMedia) && (
                <nav className="event-nav-links shrink-0">
                  {enabledSections.slice(0, 5).map((sec) => (
                    <a
                      key={sec.id}
                      href={`#section-${sec.id}`}
                      className="whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-white/15 hover:text-white"
                    >
                      {NAV_LABEL_BY_TYPE[sec.type]}
                    </a>
                  ))}
                  {hasEventMedia && (
                    <a
                      href="#event-media"
                      className="whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-white/15 hover:text-white"
                    >
                      Media
                    </a>
                  )}
                  {ticketCategories.length > 0 && (
                    <a
                      href="#event-passes"
                      className="whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-white/15 hover:text-white"
                    >
                      Passes
                    </a>
                  )}
                </nav>
              )}

              <button
                type="button"
                onClick={onRegisterClick}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold text-white shadow-md transition-transform hover:scale-[1.02] sm:text-sm"
                style={{ backgroundColor: primaryColor }}
              >
                {registerLabel}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </header>
          </div>

          {/* Centered Spotlight Headline */}
          <div className="relative mx-auto max-w-4xl px-4 pt-12 text-center sm:px-6 sm:pt-16">
            <div className="inline-flex flex-wrap items-center justify-center gap-2">
              <span
                className="rounded-full px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-white"
                style={{ backgroundColor: primaryColor }}
              >
                {event.category}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3.5 py-1 text-xs font-semibold backdrop-blur-sm">
                <span
                  className={`h-2 w-2 rounded-full ${
                    isRegistrationOpen ? "bg-emerald-400" : "bg-amber-400"
                  }`}
                />
                {organizationName || event.organizer_details}
              </span>
            </div>

            <h1 className="mt-6 text-3xl font-black leading-[1.1] tracking-tight sm:text-5xl">
              {config.headline || event.name}
            </h1>
            {config.subheadline && (
              <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
                {config.subheadline}
              </p>
            )}

            {config.highlights.length > 0 && (
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {config.highlights.map((highlight, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-medium backdrop-blur-sm sm:text-sm"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                    {highlight}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onRegisterClick}
                className="inline-flex items-center gap-2 rounded-full px-8 py-4 text-sm font-bold text-white shadow-2xl transition-transform hover:-translate-y-0.5 sm:text-base"
                style={{ backgroundColor: primaryColor }}
              >
                <Ticket className="h-4 w-4" />
                {registerLabel}
                <ArrowRight className="h-4 w-4" />
              </button>
              {registerStatusText && (
                <span className="rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-medium text-white/95 backdrop-blur-sm sm:text-sm">
                  {registerStatusText}
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Overlapping 4-Tile Event Metrics Dock */}
        <div className="relative z-10 mx-auto -mt-10 max-w-5xl px-4 sm:px-6">
          <div className="event-dock-grid">
            {[
              { icon: Calendar, label: "Date", value: dateParts.full },
              {
                icon: Clock,
                label: "Time",
                value: `${event.start_time.slice(0, 5)} – ${event.end_time.slice(0, 5)}`,
              },
              {
                icon: event.mode === "online" ? Globe : MapPin,
                label: event.mode === "online" ? "Online Event" : "Venue",
                value: event.venue,
              },
              {
                icon: Users,
                label: "Hosted By",
                value: organizationName || event.organizer_details,
              },
            ].map((item, idx) => {
              const IconComp = item.icon;
              return (
                <div
                  key={idx}
                  className={`flex items-center gap-3 rounded-2xl border p-4 shadow-lg ${cardSurface}`}
                >
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                    style={{ backgroundColor: idx % 2 === 0 ? primaryColor : accentColor }}
                  >
                    <IconComp className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className={`text-[11px] font-semibold uppercase tracking-wider ${mutedText}`}>
                      {item.label}
                    </p>
                    <p className="truncate text-sm font-bold">{item.value}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Centered Editorial Sections */}
        <div className="mx-auto max-w-5xl space-y-14 px-4 py-14 sm:px-6">
          {enabledSections.length === 0 ? (
            <div className="rounded-3xl border border-dashed p-10 text-center text-sm text-muted-foreground">
              No sections enabled yet. Enable or add sections in the Event Public Page Builder.
            </div>
          ) : (
            sectionGroups.map((group) =>
              group.kind === "pair" ? (
                <div key={`${group.left.id}-${group.right.id}`} className="event-grid-2">
                  {[group.left, group.right].map((section) => (
                    <section
                      key={section.id}
                      id={`section-${section.id}`}
                      className="flex scroll-mt-20 flex-col space-y-5"
                    >
                      <div className="text-center">
                        <span
                          className="inline-block rounded-full px-3 py-0.5 text-[10px] font-bold uppercase tracking-widest"
                          style={{ backgroundColor: accentColor, color: accentTextColor }}
                        >
                          {NAV_LABEL_BY_TYPE[section.type]}
                        </span>
                        <h2 className="mt-2 text-2xl font-extrabold tracking-tight">
                          {section.title}
                        </h2>
                      </div>
                      <div className="flex-1">
                        {renderSectionBody(section, primaryColor, accentColor, isDark, "spotlight")}
                      </div>
                    </section>
                  ))}
                </div>
              ) : (
                <section
                  key={group.section.id}
                  id={`section-${group.section.id}`}
                  className="scroll-mt-20 space-y-6"
                >
                  <div className="text-center">
                    <span
                      className="inline-block rounded-full px-3 py-0.5 text-[10px] font-bold uppercase tracking-widest"
                      style={{ backgroundColor: accentColor, color: accentTextColor }}
                    >
                      {NAV_LABEL_BY_TYPE[group.section.type]}
                    </span>
                    <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
                      {group.section.title}
                    </h2>
                    <div
                      className="mx-auto mt-3 h-1 w-14 rounded-full"
                      style={{ backgroundColor: primaryColor }}
                    />
                  </div>
                  {renderSectionBody(group.section, primaryColor, accentColor, isDark, "spotlight")}
                </section>
              )
            )
          )}

          <EventMediaShowcase
            eventName={event.name}
            galleryUrls={event.gallery_urls}
            promoVideoUrl={event.promo_video_url}
            primaryColor={primaryColor}
            accentColor={accentColor}
            isDark={isDark}
            templateId="spotlight"
          />

          {/* Spotlight Passes Comparison Showcase */}
          {ticketCategories.length > 0 && (
            <section id="event-passes" className="scroll-mt-20 space-y-6">
              <div className="text-center">
                <span
                  className="inline-block rounded-full px-3 py-0.5 text-[10px] font-bold uppercase tracking-widest"
                  style={{ backgroundColor: accentColor, color: accentTextColor }}
                >
                  Admission
                </span>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  Choose Your Free Pass
                </h2>
                <div
                  className="mx-auto mt-3 h-1 w-14 rounded-full"
                  style={{ backgroundColor: primaryColor }}
                />
              </div>

              <div className="event-grid-3">
                {ticketCategories.map((cat, idx) => {
                  const soldOut = cat.remaining_seats <= 0;
                  const fillPct =
                    cat.quantity > 0
                      ? Math.min(100, Math.round((cat.registered_count / cat.quantity) * 100))
                      : 0;
                  return (
                    <div
                      key={cat.id ?? idx}
                      className={`flex flex-col justify-between rounded-3xl border p-6 transition-all hover:shadow-xl ${cardSurface}`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-lg font-extrabold">{cat.name}</h3>
                          <span
                            className="rounded-full px-2.5 py-0.5 text-xs font-bold text-white"
                            style={{ backgroundColor: soldOut ? "#64748b" : primaryColor }}
                          >
                            FREE
                          </span>
                        </div>
                        {cat.description && (
                          <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>
                            {cat.description}
                          </p>
                        )}
                        <div className="mt-5 space-y-1.5">
                          <div className="flex justify-between text-xs font-semibold">
                            <span className={mutedText}>Availability</span>
                            <span>{soldOut ? "Sold Out" : `${cat.remaining_seats} left`}</span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${fillPct}%`,
                                backgroundColor: soldOut ? "#94a3b8" : primaryColor,
                              }}
                            />
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onRegisterClick}
                        className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-bold text-white shadow-sm transition-opacity hover:opacity-90"
                        style={{ backgroundColor: soldOut ? "#64748b" : primaryColor }}
                      >
                        {isRegistrationOpen ? (soldOut ? "View Passes" : "Claim Free Pass") : registerLabel}
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Centered Finale Invite Card */}
          <section
            className="rounded-3xl p-8 text-center text-white shadow-xl sm:p-12"
            style={{
              background: `linear-gradient(135deg, ${primaryColor} 0%, ${accentColor} 100%)`,
            }}
          >
            <p className="text-xs font-bold uppercase tracking-widest text-white/85">
              {dateParts.full} · {event.venue}
            </p>
            <h2 className="mt-3 text-2xl font-black tracking-tight sm:text-4xl">
              Be Part of {event.name}
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-white/90 sm:text-base">
              Instant registration confirmation with your personal digital Ticket QR.
            </p>
            <button
              type="button"
              onClick={onRegisterClick}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-bold text-slate-900 shadow-lg transition-transform hover:-translate-y-0.5 sm:text-base"
            >
              <Ticket className="h-4 w-4" style={{ color: primaryColor }} />
              {registerLabel}
              <ArrowRight className="h-4 w-4" />
            </button>
          </section>
        </div>

        <footer
          className={`border-t px-4 py-6 text-center text-xs ${
            isDark ? "border-slate-800 text-slate-400" : "border-slate-200 text-slate-500"
          }`}
        >
          {event.name} · Hosted by {organizationName || event.organizer_details}
        </footer>
      </div>
    );
  }

  /* ============================================================================
   * TEMPLATE 3: EDITORIAL — Architectural Poster Hero + Sticky Dossier Sidebar
   * ========================================================================== */
  if (templateId === "editorial") {
    return (
      <div
        className={`event-page-container min-h-full ${fontClass} ${
          isDark ? "text-slate-100" : "text-slate-900"
        }`}
        style={{ backgroundColor: pageBg }}
      >
        {/* Minimalist Masthead Bar */}
        <header
          className={`sticky top-0 z-30 border-b px-4 py-3 backdrop-blur-md sm:px-6 ${
            isDark ? "border-slate-800 bg-slate-950/90" : "border-slate-200 bg-white/95"
          }`}
        >
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              {brandLogo ? (
                <img
                  src={brandLogo}
                  alt={event.name}
                  className="h-8 w-8 shrink-0 rounded-lg border bg-white object-cover"
                />
              ) : (
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold text-white"
                  style={{ backgroundColor: primaryColor }}
                >
                  {dateParts.day}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-bold tracking-tight">{event.name}</p>
                <p className={`truncate text-[11px] ${mutedText}`}>
                  {dateParts.month} {dateParts.day} · {organizationName || event.organizer_details}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              {registerStatusText && (
                <span className={`hidden text-xs font-medium sm:inline ${mutedText}`}>
                  {registerStatusText}
                </span>
              )}
              <button
                type="button"
                onClick={onRegisterClick}
                className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90 sm:text-sm"
                style={{ backgroundColor: primaryColor }}
              >
                {registerLabel}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </header>

        {/* Architectural Poster Split Hero */}
        <section
          className={`border-b ${
            isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-200 bg-slate-50/70"
          }`}
        >
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
            <div className="event-hero-grid">
              <div className="event-hero-left space-y-5">
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider">
                  <span
                    className="rounded-md px-2.5 py-1 text-white"
                    style={{ backgroundColor: primaryColor }}
                  >
                    {event.category}
                  </span>
                  <span
                    className="rounded-md px-2.5 py-1"
                    style={{ backgroundColor: accentColor, color: accentTextColor }}
                  >
                    {event.mode}
                  </span>
                  <span className={mutedText}>
                    {isRegistrationOpen ? "● Open Registration" : "● Closed"}
                  </span>
                </div>

                <h1 className="text-3xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
                  {config.headline || event.name}
                </h1>
                {config.subheadline && (
                  <p className={`max-w-xl text-base leading-relaxed sm:text-lg ${mutedText}`}>
                    {config.subheadline}
                  </p>
                )}

                {config.highlights.length > 0 && (
                  <ul className="space-y-2 pt-1">
                    {config.highlights.map((highlight, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-sm">
                        <span className="font-mono text-xs font-bold" style={{ color: primaryColor }}>
                          {String(idx + 1).padStart(2, "0")}.
                        </span>
                        <span>{highlight}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={onRegisterClick}
                    className="inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm font-bold text-white shadow-sm transition-opacity hover:opacity-95"
                    style={{ backgroundColor: primaryColor }}
                  >
                    <Ticket className="h-4 w-4" />
                    {registerLabel}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  {registerStatusText && (
                    <span className={`rounded-lg border px-3.5 py-2 text-xs font-medium ${cardSurface}`}>
                      {registerStatusText}
                    </span>
                  )}
                </div>
              </div>

              {/* Right Framed Editorial Poster Card */}
              <div className="event-hero-right">
                {heroBanner ? (
                  <div className={`overflow-hidden rounded-2xl border p-2 shadow-lg ${cardSurface}`}>
                    <img
                      src={heroBanner}
                      alt={config.headline}
                      className="aspect-[4/3] w-full rounded-xl object-cover"
                    />
                  </div>
                ) : (
                  <div
                    className="flex aspect-[4/3] flex-col justify-between rounded-2xl p-6 text-white shadow-lg sm:p-8"
                    style={{
                      background: `linear-gradient(145deg, ${primaryColor} 0%, ${accentColor} 100%)`,
                    }}
                  >
                    <div className="flex items-center justify-between text-xs font-mono uppercase tracking-widest text-white/80">
                      <span>{event.category}</span>
                      <span>{event.mode}</span>
                    </div>
                    <div>
                      <p className="font-mono text-xs uppercase tracking-widest text-white/80">
                        {dateParts.weekday}
                      </p>
                      <div className="mt-1 flex items-baseline gap-2.5">
                        <span className="text-5xl font-black leading-none">{dateParts.day}</span>
                        <span className="text-xl font-bold uppercase tracking-wide text-white/90">
                          {dateParts.month}
                        </span>
                      </div>
                    </div>
                    <div className="border-t border-white/25 pt-3 text-xs text-white/90">
                      <p className="truncate font-semibold">{event.venue}</p>
                      <p className="mt-0.5 text-white/75">
                        {event.start_time.slice(0, 5)} – {event.end_time.slice(0, 5)}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Asymmetric Sticky Sidebar + Numbered Editorial Catalog Feed */}
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
          <div className="event-editorial-layout">
            {/* Sticky Event Dossier Sidebar */}
            <aside className="event-editorial-sidebar space-y-5">
              <div className={`rounded-xl border p-5 ${cardSurface}`}>
                <p
                  className="font-mono text-[11px] font-bold uppercase tracking-widest"
                  style={{ color: primaryColor }}
                >
                  Event Dossier
                </p>
                <div className="mt-4 space-y-3 text-sm">
                  <div>
                    <p className={`text-xs ${mutedText}`}>Schedule</p>
                    <p className="font-semibold">{dateParts.full}</p>
                    <p className={`text-xs ${mutedText}`}>
                      {event.start_time.slice(0, 5)} – {event.end_time.slice(0, 5)}
                    </p>
                  </div>
                  <div className={`border-t pt-3 ${isDark ? "border-slate-800" : "border-slate-100"}`}>
                    <p className={`text-xs ${mutedText}`}>
                      {event.mode === "online" ? "Platform" : "Location"}
                    </p>
                    <p className="font-semibold">{event.venue}</p>
                  </div>
                  <div className={`border-t pt-3 ${isDark ? "border-slate-800" : "border-slate-100"}`}>
                    <p className={`text-xs ${mutedText}`}>Organizer</p>
                    <p className="font-semibold">{organizationName || event.organizer_details}</p>
                  </div>
                </div>

                {ticketCategories.length > 0 && (
                  <div
                    id="event-passes"
                    className={`mt-5 border-t pt-4 ${
                      isDark ? "border-slate-800" : "border-slate-100"
                    }`}
                  >
                    <p className="font-mono text-[11px] font-bold uppercase tracking-widest">
                      Free Passes
                    </p>
                    <div className="mt-2.5 space-y-2">
                      {ticketCategories.map((cat, idx) => {
                        const soldOut = cat.remaining_seats <= 0;
                        return (
                          <button
                            key={cat.id ?? idx}
                            type="button"
                            onClick={onRegisterClick}
                            className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                              isDark
                                ? "border-slate-700 hover:bg-slate-800"
                                : "border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            <span className="truncate font-semibold">{cat.name}</span>
                            <span className={mutedText}>
                              {soldOut ? "Sold Out" : `${cat.remaining_seats} left`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={onRegisterClick}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: primaryColor }}
                >
                  {registerLabel}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {(enabledSections.length > 0 || hasEventMedia) && (
                <nav
                  aria-label="Section index"
                  className={`hidden rounded-xl border p-4 md:block ${cardSurface}`}
                >
                  <p className={`mb-2 font-mono text-[10px] font-bold uppercase tracking-widest ${mutedText}`}>
                    Contents
                  </p>
                  <div className="space-y-1">
                    {enabledSections.map((sec, idx) => (
                      <a
                        key={sec.id}
                        href={`#section-${sec.id}`}
                        className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                          isDark ? "hover:bg-slate-800" : "hover:bg-slate-100"
                        }`}
                      >
                        <span className="font-mono text-[11px]" style={{ color: primaryColor }}>
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span className="truncate">{sec.title}</span>
                      </a>
                    ))}
                    {hasEventMedia && (
                      <a
                        href="#event-media"
                        className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                          isDark ? "hover:bg-slate-800" : "hover:bg-slate-100"
                        }`}
                      >
                        <span className="font-mono text-[11px]" style={{ color: primaryColor }}>
                          {String(enabledSections.length + 1).padStart(2, "0")}
                        </span>
                        <span className="truncate">Media &amp; Video</span>
                      </a>
                    )}
                  </div>
                </nav>
              )}
            </aside>

            {/* Right Main Editorial Content Column */}
            <div className="event-editorial-main space-y-10">
              {enabledSections.length === 0 && !hasEventMedia ? (
                <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
                  No sections enabled yet. Enable or add sections in the Event Public Page Builder.
                </div>
              ) : (
                enabledSections.map((section, idx) => (
                  <section
                    key={section.id}
                    id={`section-${section.id}`}
                    className="scroll-mt-20 space-y-4"
                  >
                    <div
                      className={`flex items-baseline gap-3 border-b pb-2.5 ${
                        isDark ? "border-slate-800" : "border-slate-200"
                      }`}
                    >
                      <span
                        className="font-mono text-sm font-bold"
                        style={{ color: primaryColor }}
                      >
                        {String(idx + 1).padStart(2, "0")} /
                      </span>
                      <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                        {section.title}
                      </h2>
                    </div>
                    {renderSectionBody(section, primaryColor, accentColor, isDark, "editorial")}
                  </section>
                ))
              )}

              <EventMediaShowcase
                eventName={event.name}
                galleryUrls={event.gallery_urls}
                promoVideoUrl={event.promo_video_url}
                primaryColor={primaryColor}
                accentColor={accentColor}
                isDark={isDark}
                templateId="editorial"
                editorialStartIndex={enabledSections.length + 1}
              />
            </div>
          </div>
        </div>

        <footer
          className={`border-t px-4 py-6 text-xs ${
            isDark ? "border-slate-800 text-slate-400" : "border-slate-200 text-slate-500"
          }`}
        >
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 sm:flex-row">
            <span className="font-medium">
              {event.name} · {organizationName || event.organizer_details}
            </span>
            <span>Free Event Admission</span>
          </div>
        </footer>
      </div>
    );
  }

  /* ============================================================================
   * TEMPLATE 1: CLASSIC — Conference Showcase (Split Hero + Timeline + Passes)
   * ========================================================================== */
  return (
    <div
      className={`event-page-container min-h-full ${fontClass} ${
        isDark ? "text-slate-100" : "text-slate-900"
      }`}
      style={{ backgroundColor: pageBg }}
    >
      {/* Sticky Event Navigation Bar */}
      <header
        className={`sticky top-0 z-30 border-b-2 px-4 py-3 backdrop-blur-md sm:px-6 ${
          isDark ? "bg-slate-950/85" : "bg-white/95"
        }`}
        style={{ borderBottomColor: accentColor }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            {brandLogo ? (
              <img
                src={brandLogo}
                alt={event.name}
                className="h-9 w-9 shrink-0 rounded-xl border bg-white object-cover shadow-sm"
              />
            ) : (
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                style={{ backgroundColor: primaryColor }}
              >
                <Ticket className="h-4 w-4" />
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{event.name}</p>
              {organizationName && (
                <p className={`truncate text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                  Hosted by {organizationName}
                </p>
              )}
            </div>
          </div>

          {(enabledSections.length > 0 || hasEventMedia) && (
            <nav className="event-nav-links shrink-0">
              {enabledSections.slice(0, 6).map((sec) => (
                <a
                  key={sec.id}
                  href={`#section-${sec.id}`}
                  className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                    isDark
                      ? "text-slate-300 hover:bg-slate-800 hover:text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  {NAV_LABEL_BY_TYPE[sec.type]}
                </a>
              ))}
              {hasEventMedia && (
                <a
                  href="#event-media"
                  className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                    isDark
                      ? "text-slate-300 hover:bg-slate-800 hover:text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  Media
                </a>
              )}
              {ticketCategories.length > 0 && (
                <a
                  href="#event-passes"
                  className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                    isDark
                      ? "text-slate-300 hover:bg-slate-800 hover:text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  Passes
                </a>
              )}
            </nav>
          )}

          <button
            type="button"
            onClick={onRegisterClick}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-all hover:opacity-95 sm:px-4 sm:py-2 sm:text-sm"
            style={{ backgroundColor: primaryColor }}
          >
            {registerLabel}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Split Event Hero Showcase */}
      <section
        className="relative overflow-hidden border-b"
        style={{
          background: heroBanner
            ? undefined
            : `linear-gradient(135deg, ${primaryColor} 0%, ${accentColor} 100%)`,
        }}
      >
        {heroBanner ? (
          <>
            <img
              src={heroBanner}
              alt={config.headline}
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-br from-slate-950/90 via-slate-950/75 to-slate-950/60" />
          </>
        ) : (
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.18),transparent_55%)]" />
        )}

        <div className="relative mx-auto max-w-6xl px-4 py-12 text-white sm:px-6 sm:py-16">
          <div className="event-hero-grid">
            <div className="event-hero-left">
              <div className="flex flex-wrap items-center gap-2">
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
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-medium backdrop-blur-sm">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isRegistrationOpen ? "bg-emerald-400" : "bg-amber-400"
                    }`}
                  />
                  {isRegistrationOpen ? "Free Admission" : "Registration Closed"}
                </span>
              </div>

              <h1 className="mt-5 text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
                {config.headline || event.name}
              </h1>
              {config.subheadline && (
                <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
                  {config.subheadline}
                </p>
              )}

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

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onRegisterClick}
                  className="inline-flex items-center gap-2 rounded-xl px-7 py-3.5 text-sm font-bold text-white shadow-xl transition-transform hover:-translate-y-0.5 hover:opacity-95 sm:text-base"
                  style={{ backgroundColor: primaryColor }}
                >
                  <Ticket className="h-4 w-4" />
                  {registerLabel}
                  <ArrowRight className="h-4 w-4" />
                </button>
                {registerStatusText && (
                  <span className="rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-medium text-slate-100 backdrop-blur-sm sm:text-sm">
                    {registerStatusText}
                  </span>
                )}
              </div>
            </div>

            <div className="event-hero-right">
              <div className="rounded-2xl border border-white/20 bg-slate-950/60 p-5 text-white shadow-2xl backdrop-blur-md">
                <div className="flex items-center gap-4 border-b border-white/15 pb-4">
                  <div className="w-16 shrink-0 overflow-hidden rounded-xl border border-white/20 bg-white text-center text-slate-900 shadow-sm">
                    <div
                      className="py-1 text-[10px] font-bold tracking-wider text-white"
                      style={{ backgroundColor: primaryColor }}
                    >
                      {dateParts.month}
                    </div>
                    <div className="py-1.5 text-2xl font-extrabold leading-none">
                      {dateParts.day}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Event Schedule
                    </p>
                    <p className="mt-0.5 truncate text-base font-bold">{dateParts.full}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-200">
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      {event.start_time.slice(0, 5)} – {event.end_time.slice(0, 5)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-3 text-sm">
                  <div className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
                    <div className="min-w-0">
                      <p className="text-xs text-slate-400">Location / Platform</p>
                      <p className="truncate font-medium text-white">{event.venue}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Users className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
                    <div className="min-w-0">
                      <p className="text-xs text-slate-400">Organizer</p>
                      <p className="truncate font-medium text-white">
                        {organizationName || event.organizer_details}
                      </p>
                    </div>
                  </div>
                </div>

                {ticketCategories.length > 0 && (
                  <div className="mt-4 border-t border-white/15 pt-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Available Passes
                    </p>
                    <div className="mt-2 space-y-1.5">
                      {ticketCategories.slice(0, 3).map((cat, idx) => (
                        <button
                          key={cat.id ?? idx}
                          type="button"
                          onClick={onRegisterClick}
                          className="flex w-full items-center justify-between rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-left text-xs transition-colors hover:bg-white/20"
                        >
                          <span className="truncate font-semibold text-white">{cat.name}</span>
                          <span className="shrink-0 font-medium text-slate-200">
                            {cat.remaining_seats > 0
                              ? `Free · ${cat.remaining_seats} left`
                              : "Sold Out"}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Structured Event Sections */}
      <div className="mx-auto max-w-6xl space-y-12 px-4 py-12 sm:px-6">
        {enabledSections.length === 0 ? (
          <div className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
            No sections enabled yet. Enable or add sections in the Event Public Page Builder.
          </div>
        ) : (
          sectionGroups.map((group) =>
            group.kind === "pair" ? (
              <div key={`${group.left.id}-${group.right.id}`} className="event-grid-2">
                {[group.left, group.right].map((section) => (
                  <section
                    key={section.id}
                    id={`section-${section.id}`}
                    className="flex scroll-mt-20 flex-col space-y-4"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: accentColor }}
                      />
                      <Sparkles className="h-4 w-4 shrink-0" style={{ color: accentColor }} />
                      <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
                        {section.title}
                      </h2>
                    </div>
                    <div className="flex-1">
                      {renderSectionBody(section, primaryColor, accentColor, isDark, "classic")}
                    </div>
                  </section>
                ))}
              </div>
            ) : (
              <section
                key={group.section.id}
                id={`section-${group.section.id}`}
                className="scroll-mt-20 space-y-4"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="h-6 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: accentColor }}
                  />
                  <Sparkles className="h-4 w-4 shrink-0" style={{ color: accentColor }} />
                  <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                    {group.section.title}
                  </h2>
                </div>
                {renderSectionBody(group.section, primaryColor, accentColor, isDark, "classic")}
              </section>
            )
          )
        )}

        <EventMediaShowcase
          eventName={event.name}
          galleryUrls={event.gallery_urls}
          promoVideoUrl={event.promo_video_url}
          primaryColor={primaryColor}
          accentColor={accentColor}
          isDark={isDark}
          templateId="classic"
        />

        {/* Passes Showcase Section */}
        {ticketCategories.length > 0 && (
          <section id="event-passes" className="scroll-mt-20 space-y-4">
            <div className="flex items-center gap-3">
              <span
                className="h-6 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: accentColor }}
              />
              <Ticket className="h-4 w-4 shrink-0" style={{ color: accentColor }} />
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Event Passes</h2>
            </div>
            <div className="event-grid-3">
              {ticketCategories.map((cat, idx) => {
                const soldOut = cat.remaining_seats <= 0;
                return (
                  <div
                    key={cat.id ?? idx}
                    className={`flex flex-col justify-between rounded-2xl border p-5 transition-all hover:shadow-md ${cardSurface}`}
                    style={{ borderTopWidth: "3px", borderTopColor: primaryColor }}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-white"
                          style={{ backgroundColor: primaryColor }}
                        >
                          Free Pass
                        </span>
                        <span className={`text-xs font-semibold ${mutedText}`}>
                          {soldOut ? "Sold Out" : `${cat.remaining_seats} seats left`}
                        </span>
                      </div>
                      <h3 className="mt-3 text-lg font-bold">{cat.name}</h3>
                      {cat.description && (
                        <p className={`mt-1.5 text-sm leading-relaxed ${mutedText}`}>
                          {cat.description}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={onRegisterClick}
                      className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                      style={{ backgroundColor: soldOut ? "#64748b" : primaryColor }}
                    >
                      {isRegistrationOpen
                        ? soldOut
                          ? "Check Passes"
                          : "Select & Register"
                        : registerLabel}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Bottom Event Callout Banner */}
        <section
          className="overflow-hidden rounded-3xl p-7 text-white shadow-xl sm:p-10"
          style={{
            background: `linear-gradient(135deg, ${primaryColor} 0%, ${accentColor} 100%)`,
          }}
        >
          <div className="event-cta-row">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider backdrop-blur-sm">
                <Calendar className="h-3.5 w-3.5" />
                {dateParts.full}
              </div>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
                Ready to attend {event.name}?
              </h2>
              <p className="mt-2 text-sm text-white/90 sm:text-base">
                Reserve your free spot in seconds and receive your instant confirmation pass.
              </p>
            </div>
            <button
              type="button"
              onClick={onRegisterClick}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-bold text-slate-900 shadow-lg transition-transform hover:-translate-y-0.5 sm:text-base"
            >
              <Ticket className="h-4 w-4" style={{ color: primaryColor }} />
              {registerLabel}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      </div>

      {/* Minimal Branded Event Footer */}
      <footer
        className={`border-t px-4 py-6 text-center text-xs ${
          isDark ? "border-slate-800 text-slate-400" : "border-slate-200 text-slate-500"
        }`}
      >
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 sm:flex-row">
          <span className="font-medium">
            {event.name} · Hosted by {organizationName || event.organizer_details}
          </span>
          <span>Free Event Registration</span>
        </div>
      </footer>
    </div>
  );
}
