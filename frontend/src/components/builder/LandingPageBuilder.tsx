import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  GripVertical,
  ImagePlus,
  LayoutTemplate,
  Loader2,
  Monitor,
  Plus,
  Save,
  Smartphone,
  Tablet,
  Trash2,
  X,
} from "lucide-react";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { resolveMediaUrl } from "@/api/client";
import { uploadImage } from "@/api/events";
import { fetchFormFields } from "@/api/formFields";
import { fetchLandingPage, updateLandingPage } from "@/api/landing";
import { fetchTicketsConfig } from "@/api/tickets";
import { LandingPageRenderer } from "@/components/public/LandingPageRenderer";
import { RegistrationDialogModal } from "@/components/public/RegistrationDialogModal";
import { useAuth } from "@/hooks/useAuth";
import type { FormValuesMap } from "@/lib/formValidation";
import { validateImageFile } from "@/lib/utils";
import { AlertBanner } from "@/components/ui/alert-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { EventSummary } from "@/types/events";
import type { FormFieldConfig } from "@/types/formFields";
import type { StudioStepHandle } from "@/types/studio";
import type { TicketCategory } from "@/types/tickets";
import type {
  AppearanceOption,
  FaqItem,
  FontFamilyOption,
  LandingPageConfig,
  LandingSection,
  LandingSectionType,
  LandingTemplateId,
  ScheduleItem,
  SpeakerItem,
  SponsorItem,
} from "@/types/landing";

const TEMPLATE_OPTIONS: {
  id: LandingTemplateId;
  name: string;
  tagline: string;
}[] = [
  {
    id: "classic",
    name: "Conference Showcase",
    tagline: "Split hero + schedule timeline",
  },
  {
    id: "spotlight",
    name: "Festival Spotlight",
    tagline: "Centered stage + overlapping info dock",
  },
  {
    id: "editorial",
    name: "Editorial Dossier",
    tagline: "Framed poster + sticky sidebar feed",
  },
];

const SECTION_CATALOG: { type: LandingSectionType; label: string }[] = [
  { type: "about", label: "About the Event" },
  { type: "schedule", label: "Event Schedule" },
  { type: "speakers", label: "Speakers / Guests" },
  { type: "sponsors", label: "Sponsors" },
  { type: "venue", label: "Venue Details" },
  { type: "faqs", label: "FAQs" },
  { type: "contact", label: "Contact Information" },
];

const UNSAFE_SCHEME_RE = /^\s*(javascript|data|vbscript)\s*:/i;

function checkTextLength(
  raw: unknown,
  label: string,
  minLen: number,
  maxLen: number
): string | null {
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  if (trimmed.length < minLen) {
    if (minLen <= 1) return `${label} is required.`;
    return `${label} must be at least ${minLen} characters.`;
  }
  if (trimmed.length > maxLen) {
    return `${label} cannot exceed ${maxLen} characters.`;
  }
  return null;
}

function validateSectionFields(section: LandingSection): Record<string, string> {
  const errs: Record<string, string> = {};
  const titleErr = checkTextLength(section.title, "Section title", 1, 120);
  if (titleErr) errs.title = titleErr;

  const content = section.content;
  if (section.type === "about") {
    const bodyErr = checkTextLength(content.body, "About description", 5, 5000);
    if (bodyErr) errs.body = bodyErr;
  } else if (section.type === "schedule") {
    const items = Array.isArray(content.items) ? (content.items as ScheduleItem[]) : [];
    if (section.enabled && items.length === 0) {
      errs.items_empty = "Add at least one schedule slot or hide this section.";
    }
    items.forEach((item, idx) => {
      const timeErr = checkTextLength(item.time, "Time", 1, 40);
      if (timeErr) errs[`item-${idx}-time`] = timeErr;
      const itemTitleErr = checkTextLength(item.title, "Session title", 2, 150);
      if (itemTitleErr) errs[`item-${idx}-title`] = itemTitleErr;
      const descErr = checkTextLength(item.description ?? "", "Description", 0, 500);
      if (descErr) errs[`item-${idx}-description`] = descErr;
    });
  } else if (section.type === "speakers") {
    const items = Array.isArray(content.items) ? (content.items as SpeakerItem[]) : [];
    items.forEach((item, idx) => {
      const nameErr = checkTextLength(item.name, "Speaker name", 2, 120);
      if (nameErr) errs[`item-${idx}-name`] = nameErr;
      const roleErr = checkTextLength(item.role, "Role / organization", 2, 120);
      if (roleErr) errs[`item-${idx}-role`] = roleErr;
      const bioErr = checkTextLength(item.bio ?? "", "Bio", 0, 500);
      if (bioErr) errs[`item-${idx}-bio`] = bioErr;
    });
  } else if (section.type === "sponsors") {
    const items = Array.isArray(content.items) ? (content.items as SponsorItem[]) : [];
    items.forEach((item, idx) => {
      const nameErr = checkTextLength(item.name, "Sponsor name", 2, 120);
      if (nameErr) errs[`item-${idx}-name`] = nameErr;
      const tierErr = checkTextLength(item.tier, "Sponsor tier", 2, 80);
      if (tierErr) errs[`item-${idx}-tier`] = tierErr;
    });
  } else if (section.type === "venue") {
    const venueErr = checkTextLength(content.venue_name, "Venue name / platform", 2, 300);
    if (venueErr) {
      errs.venue_name = venueErr;
    } else if (
      typeof content.venue_name === "string" &&
      UNSAFE_SCHEME_RE.test(content.venue_name)
    ) {
      errs.venue_name = "Venue or link contains an unsupported URL scheme.";
    }
    const modeVal = typeof content.mode === "string" ? content.mode.trim().toLowerCase() : "";
    if (modeVal !== "online" && modeVal !== "offline") {
      errs.mode = "Mode must be either 'online' or 'offline'.";
    }
    const instErr = checkTextLength(content.instructions ?? "", "Instructions", 0, 1000);
    if (instErr) errs.instructions = instErr;
  } else if (section.type === "faqs") {
    const items = Array.isArray(content.items) ? (content.items as FaqItem[]) : [];
    if (section.enabled && items.length === 0) {
      errs.items_empty = "Add at least one FAQ item or hide this section.";
    }
    items.forEach((item, idx) => {
      const qErr = checkTextLength(item.question, "Question", 3, 300);
      if (qErr) errs[`item-${idx}-question`] = qErr;
      const aErr = checkTextLength(item.answer, "Answer", 2, 1500);
      if (aErr) errs[`item-${idx}-answer`] = aErr;
    });
  } else if (section.type === "contact") {
    const orgErr = checkTextLength(content.organizer, "Organizer name", 2, 200);
    if (orgErr) errs.organizer = orgErr;
    const contactErr = checkTextLength(content.contact, "Contact info", 5, 300);
    if (contactErr) errs.contact = contactErr;
    const noteErr = checkTextLength(content.note ?? "", "Helpdesk note", 0, 500);
    if (noteErr) errs.note = noteErr;
  }

  return errs;
}

function createDefaultSection(type: LandingSectionType, event: EventSummary): LandingSection {
  const uniqueSuffix =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : `${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const id = `sec-${type}-${uniqueSuffix}`;
  switch (type) {
    case "about":
      return {
        id,
        type,
        title: "About the Event",
        enabled: true,
        content: { body: event.description, image_url: null },
      };
    case "schedule":
      return {
        id,
        type,
        title: "Event Schedule",
        enabled: true,
        content: {
          items: [{ time: event.start_time.slice(0, 5), title: "Opening Session", description: "" }],
        },
      };
    case "speakers":
      return {
        id,
        type,
        title: "Speakers / Guests",
        enabled: true,
        content: { items: [{ name: "", role: "", bio: "", image_url: null }] },
      };
    case "sponsors":
      return {
        id,
        type,
        title: "Sponsors",
        enabled: true,
        content: { items: [{ name: "", tier: "Gold Sponsor", logo_url: null }] },
      };
    case "venue":
      return {
        id,
        type,
        title: "Venue Details",
        enabled: true,
        content: { venue_name: event.venue, mode: event.mode, instructions: "" },
      };
    case "faqs":
      return {
        id,
        type,
        title: "FAQs",
        enabled: true,
        content: { items: [{ question: "", answer: "" }] },
      };
    case "contact":
      return {
        id,
        type,
        title: "Contact Information",
        enabled: true,
        content: { organizer: event.organizer_details, contact: event.contact_info, note: "" },
      };
  }
}

export const LandingPageBuilder = forwardRef<
  StudioStepHandle,
  { event: EventSummary; onSaveAndNext?: () => void }
>(function LandingPageBuilder({ event, onSaveAndNext }, ref) {
  const { organization } = useAuth();
  const [config, setConfig] = useState<LandingPageConfig | null>(null);
  const [previewFields, setPreviewFields] = useState<FormFieldConfig[]>([]);
  const [previewTickets, setPreviewTickets] = useState<TicketCategory[]>([]);
  const [previewSelectedTicketId, setPreviewSelectedTicketId] = useState<number | null>(null);
  const [previewValues, setPreviewValues] = useState<FormValuesMap>({});
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [showPreviewRegisterModal, setShowPreviewRegisterModal] = useState(false);
  const [newHighlight, setNewHighlight] = useState("");
  const [newSectionType, setNewSectionType] = useState<LandingSectionType>("about");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [sectionErrors, setSectionErrors] = useState<Record<string, Record<string, string>>>({});
  const [draggedSectionId, setDraggedSectionId] = useState<string | null>(null);
  const [dropIndicator, setDropIndicator] = useState<{
    id: string;
    position: "before" | "after";
  } | null>(null);

  function setSingleFieldError(key: string, msg: string | null) {
    setFieldErrors((prev) => {
      const next = { ...prev };
      if (msg) next[key] = msg;
      else delete next[key];
      return next;
    });
  }

  function validateHeadline(val: string): string | null {
    const trimmed = val.trim();
    if (trimmed.length < 2 || trimmed.length > 250) {
      return "Page headline must be between 2 and 250 characters.";
    }
    return null;
  }

  function validateSubheadline(val: string | null): string | null {
    if (val && val.trim().length > 500) {
      return "Subheadline cannot exceed 500 characters.";
    }
    return null;
  }

  function validateHexColor(val: string): string | null {
    return /^#[0-9a-fA-F]{6}$/.test(val)
      ? null
      : "Enter a valid 6-digit hex color (e.g. #2563eb).";
  }

  useEffect(() => {
    setLoading(true);
    fetchLandingPage(event.id)
      .then((data) => setConfig(data))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load builder"))
      .finally(() => setLoading(false));
  }, [event.id]);

  useEffect(() => {
    if (!showPreviewModal) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showPreviewRegisterModal) {
          setShowPreviewRegisterModal(false);
        } else {
          setShowPreviewModal(false);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    Promise.all([fetchFormFields(event.id), fetchTicketsConfig(event.id)])
      .then(([fields, tickets]) => {
        setPreviewFields(fields);
        setPreviewTickets(tickets.categories);
        const firstAvailable = tickets.categories.find((c) => c.remaining_seats > 0);
        setPreviewSelectedTicketId(
          firstAvailable?.id ?? tickets.categories[0]?.id ?? null
        );
      })
      .catch(() => { });

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [event.id, showPreviewModal, showPreviewRegisterModal]);

  async function handleUploadSectionImage(
    file: File,
    onDone: (url: string) => void
  ) {
    const fileError = validateImageFile(file);
    if (fileError) {
      setError(fileError);
      return;
    }
    setError(null);
    try {
      const res = await uploadImage(file, "landing");
      onDone(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed");
    }
  }

  async function handleSave(): Promise<boolean> {
    if (loading || !config) return false;
    setError(null);
    setNotice(null);

    const headlineErr = validateHeadline(config.headline);
    const subErr = validateSubheadline(config.subheadline);
    const primaryErr = validateHexColor(config.theme_config.primary_color);
    const accentErr = validateHexColor(config.theme_config.accent_color);
    const nextFieldErrs: Record<string, string> = {};
    if (headlineErr) nextFieldErrs.headline = headlineErr;
    if (subErr) nextFieldErrs.subheadline = subErr;
    if (primaryErr) nextFieldErrs.primary_color = primaryErr;
    if (accentErr) nextFieldErrs.accent_color = accentErr;
    setFieldErrors(nextFieldErrs);

    if (headlineErr || subErr) {
      setError(headlineErr || subErr);
      return false;
    }
    if (primaryErr || accentErr || !/^#[0-9a-fA-F]{6}$/.test(config.theme_config.background_color)) {
      setError("Theme colors must be valid 6-digit hex codes (e.g. #2563eb).");
      return false;
    }

    const nextSectionErrors: Record<string, Record<string, string>> = {};
    let firstSectionErrorMsg: string | null = null;
    for (const sec of config.sections) {
      const secErrs = validateSectionFields(sec);
      if (Object.keys(secErrs).length > 0) {
        nextSectionErrors[sec.id] = secErrs;
        if (!firstSectionErrorMsg) {
          const firstMsg = Object.values(secErrs)[0];
          firstSectionErrorMsg = `Please fix validation errors in "${sec.title.trim() || sec.type}": ${firstMsg}`;
        }
      }
    }
    setSectionErrors(nextSectionErrors);
    if (firstSectionErrorMsg) {
      setError(firstSectionErrorMsg);
      return false;
    }

    setSaving(true);
    try {
      const updated = await updateLandingPage(event.id, {
        template_id: config.template_id,
        headline: config.headline.trim(),
        subheadline: config.subheadline?.trim() || null,
        highlights: config.highlights.map((h) => h.trim()).filter(Boolean),
        theme_config: config.theme_config,
        sections: config.sections.map((sec) => ({ ...sec, title: sec.title.trim() })),
      });
      setConfig(updated);
      setNotice("Landing page changes saved.");
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save landing page");
      return false;
    } finally {
      setSaving(false);
    }
  }

  useImperativeHandle(ref, () => ({ save: handleSave }));

  function moveSection(index: number, direction: -1 | 1) {
    if (!config) return;
    const target = index + direction;
    if (target < 0 || target >= config.sections.length) return;
    const next = [...config.sections];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setConfig({ ...config, sections: next });
  }

  function reorderSections(fromIndex: number, targetIndex: number, position: "before" | "after") {
    if (!config) return;
    const rawTarget = position === "after" ? targetIndex + 1 : targetIndex;
    const insertAt = fromIndex < rawTarget ? rawTarget - 1 : rawTarget;
    if (
      fromIndex < 0 ||
      fromIndex >= config.sections.length ||
      insertAt < 0 ||
      insertAt >= config.sections.length ||
      insertAt === fromIndex
    ) {
      return;
    }
    const next = [...config.sections];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(insertAt, 0, moved);
    setConfig({ ...config, sections: next });
  }

  function updateSection(index: number, updated: LandingSection) {
    if (!config) return;
    const next = [...config.sections];
    next[index] = updated;
    setConfig({ ...config, sections: next });
  }

  function updateSectionFieldError(section: LandingSection, fieldKey: string, forceValidate = false) {
    setSectionErrors((prev) => {
      const current = prev[section.id] ?? {};
      const shouldCheck = forceValidate || Boolean(current[fieldKey]);
      if (!shouldCheck) return prev;
      const latestErrs = validateSectionFields(section);
      const nextForSec = { ...current };
      if (latestErrs[fieldKey]) nextForSec[fieldKey] = latestErrs[fieldKey];
      else delete nextForSec[fieldKey];
      const nextAll = { ...prev };
      if (Object.keys(nextForSec).length > 0) nextAll[section.id] = nextForSec;
      else delete nextAll[section.id];
      return nextAll;
    });
  }

  function revalidateSectionIfNeeded(section: LandingSection) {
    setSectionErrors((prev) => {
      if (!prev[section.id]) return prev;
      const fresh = validateSectionFields(section);
      const nextAll = { ...prev };
      if (Object.keys(fresh).length > 0) nextAll[section.id] = fresh;
      else delete nextAll[section.id];
      return nextAll;
    });
  }

  function removeSection(index: number) {
    if (!config) return;
    const removed = config.sections[index];
    setConfig({
      ...config,
      sections: config.sections.filter((_, idx) => idx !== index),
    });
    if (removed) {
      setSectionErrors((prev) => {
        if (!prev[removed.id]) return prev;
        const next = { ...prev };
        delete next[removed.id];
        return next;
      });
    }
  }

  function addSection() {
    if (!config) return;
    setConfig({
      ...config,
      sections: [...config.sections, createDefaultSection(newSectionType, event)],
    });
  }

  if (loading || !config) {
    return (
      <div className="flex items-center justify-center gap-2 py-12 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span>Loading Event Public Page Builder...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Customize Event Public Page</h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Customize headings, highlights, colors, fonts, images, and reorder sections.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => setShowPreviewModal(true)}>
            <Eye className="h-4 w-4" />
            Preview Page
          </Button>
          <Button variant="outline" onClick={handleSave} disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Save
              </>
            )}
          </Button>
          {onSaveAndNext && (
            <Button
              onClick={async () => {
                if (await handleSave()) onSaveAndNext();
              }}
              disabled={saving}
            >
              Save &amp; Next
              <ArrowRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />
      <AlertBanner variant="success" message={notice} onDismiss={() => setNotice(null)} />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Left column: Template, Hero & Appearance */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <LayoutTemplate className="h-4 w-4 text-primary" />
                <CardTitle className="text-base">Page Layout Template</CardTitle>
              </div>
              <CardDescription>
                Pick a distinct structural layout; all your theme colors and sections adapt automatically.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3">
              {TEMPLATE_OPTIONS.map((tpl) => {
                const isSelected = (config.template_id || "classic") === tpl.id;
                const pCol = config.theme_config.primary_color || "#2563eb";
                const aCol = config.theme_config.accent_color || "#0f172a";
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setConfig({ ...config, template_id: tpl.id })}
                    className={`group relative flex flex-col overflow-hidden rounded-xl border p-2.5 text-left transition-all ${
                      isSelected
                        ? "border-primary bg-primary/5 ring-2 ring-primary/25"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    {/* Miniature Template Wireframe */}
                    <div className="mb-2.5 h-20 w-full overflow-hidden rounded-lg border border-slate-200/80 bg-slate-50 p-1.5">
                      {tpl.id === "classic" && (
                        <div className="flex h-full flex-col gap-1">
                          <div className="flex items-center justify-between gap-1 rounded bg-white px-1.5 py-1 shadow-2xs">
                            <div className="h-1.5 w-8 rounded-full bg-slate-300" />
                            <div className="h-2 w-4 rounded-full" style={{ backgroundColor: pCol }} />
                          </div>
                          <div className="grid flex-1 grid-cols-12 gap-1">
                            <div
                              className="col-span-7 flex flex-col justify-center gap-1 rounded p-1.5"
                              style={{ background: `linear-gradient(135deg, ${pCol}, ${aCol})` }}
                            >
                              <div className="h-1.5 w-10 rounded bg-white/90" />
                              <div className="h-1 w-7 rounded bg-white/60" />
                            </div>
                            <div className="col-span-5 flex flex-col justify-center gap-1 rounded border bg-white p-1">
                              <div className="h-1.5 w-full rounded bg-slate-200" />
                              <div className="h-1.5 w-4/5 rounded bg-slate-200" />
                              <div className="h-1.5 w-full rounded" style={{ backgroundColor: aCol }} />
                            </div>
                          </div>
                        </div>
                      )}

                      {tpl.id === "spotlight" && (
                        <div className="flex h-full flex-col">
                          <div
                            className="flex flex-1 flex-col items-center justify-center gap-1 rounded-t px-2 py-1"
                            style={{ background: `radial-gradient(circle, ${pCol}, ${aCol})` }}
                          >
                            <div className="h-1.5 w-12 rounded-full bg-white/30" />
                            <div className="h-2 w-16 rounded bg-white/95" />
                            <div className="h-2 w-8 rounded-full bg-white" />
                          </div>
                          <div className="-mt-1.5 grid grid-cols-4 gap-1 px-1">
                            {[0, 1, 2, 3].map((k) => (
                              <div key={k} className="h-3.5 rounded border bg-white shadow-2xs" />
                            ))}
                          </div>
                        </div>
                      )}

                      {tpl.id === "editorial" && (
                        <div className="flex h-full flex-col gap-1">
                          <div className="grid grid-cols-12 gap-1 border-b border-slate-200 pb-1">
                            <div className="col-span-7 flex flex-col justify-center gap-1 px-1">
                              <div className="h-1.5 w-10 rounded bg-slate-800" />
                              <div className="h-1 w-8 rounded bg-slate-400" />
                            </div>
                            <div
                              className="col-span-5 h-6 rounded"
                              style={{ background: `linear-gradient(135deg, ${pCol}, ${aCol})` }}
                            />
                          </div>
                          <div className="grid flex-1 grid-cols-12 gap-1">
                            <div className="col-span-4 rounded border bg-white p-1">
                              <div className="h-1.5 w-full rounded" style={{ backgroundColor: pCol }} />
                              <div className="mt-1 h-1 w-4/5 rounded bg-slate-200" />
                            </div>
                            <div className="col-span-8 flex flex-col gap-1 px-1">
                              <div className="h-1.5 w-full border-b border-slate-300" />
                              <div className="h-1.5 w-5/6 rounded bg-slate-200" />
                              <div className="h-1.5 w-full border-b border-slate-300" />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex items-start justify-between gap-1">
                      <div>
                        <p className="text-xs font-bold text-slate-900">{tpl.name}</p>
                        <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                          {tpl.tagline}
                        </p>
                      </div>
                      {isSelected && (
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary text-white">
                          <Check className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Hero Headings &amp; Highlights</CardTitle>
              <CardDescription>Customize the main header banner and key takeaways.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="lp-headline">Page Headline *</Label>
                <Input
                  id="lp-headline"
                  maxLength={250}
                  value={config.headline}
                  aria-invalid={Boolean(fieldErrors.headline)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setConfig({ ...config, headline: val });
                    if (fieldErrors.headline) setSingleFieldError("headline", validateHeadline(val));
                  }}
                  onBlur={() =>
                    setSingleFieldError("headline", validateHeadline(config.headline))
                  }
                />
                {fieldErrors.headline && (
                  <p className="text-xs text-destructive">{fieldErrors.headline}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lp-subheadline">Subheadline</Label>
                <Textarea
                  id="lp-subheadline"
                  maxLength={500}
                  value={config.subheadline ?? ""}
                  aria-invalid={Boolean(fieldErrors.subheadline)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setConfig({ ...config, subheadline: val });
                    if (fieldErrors.subheadline) {
                      setSingleFieldError("subheadline", validateSubheadline(val));
                    }
                  }}
                  onBlur={() =>
                    setSingleFieldError("subheadline", validateSubheadline(config.subheadline))
                  }
                />
                {fieldErrors.subheadline && (
                  <p className="text-xs text-destructive">{fieldErrors.subheadline}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="lp-hero-banner">Custom Hero Banner Image (optional override)</Label>
                <div className="flex items-center gap-3">
                  {config.theme_config.hero_banner_url || event.banner_url ? (
                    <img
                      src={
                        resolveMediaUrl(config.theme_config.hero_banner_url || event.banner_url) ??
                        ""
                      }
                      alt="Hero banner"
                      className="h-14 w-24 rounded-md border object-cover"
                    />
                  ) : (
                    <div className="flex h-14 w-24 items-center justify-center rounded-md border border-dashed bg-slate-50 text-muted-foreground">
                      <ImagePlus className="h-4 w-4" />
                    </div>
                  )}
                  <Input
                    id="lp-hero-banner"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      void handleUploadSectionImage(file, (url) =>
                        setConfig({
                          ...config,
                          theme_config: { ...config.theme_config, hero_banner_url: url },
                        })
                      );
                    }}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Event Highlights</Label>
                <div className="flex gap-2">
                  <Input
                    maxLength={120}
                    aria-invalid={Boolean(fieldErrors.newHighlight)}
                    placeholder="e.g. Free certificate of participation"
                    value={newHighlight}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewHighlight(val);
                      if (fieldErrors.newHighlight) {
                        setSingleFieldError(
                          "newHighlight",
                          val.length > 0 && !val.trim()
                            ? "Highlight cannot be blank spaces."
                            : null
                        );
                      }
                    }}
                    onBlur={() => {
                      if (newHighlight.length > 0 && !newHighlight.trim()) {
                        setSingleFieldError("newHighlight", "Highlight cannot be blank spaces.");
                      } else if (newHighlight.trim().length > 120) {
                        setSingleFieldError("newHighlight", "Highlight cannot exceed 120 characters.");
                      } else {
                        setSingleFieldError("newHighlight", null);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        const trimmed = newHighlight.trim();
                        if (!trimmed) {
                          setSingleFieldError("newHighlight", "Enter highlight text before adding.");
                          return;
                        }
                        if (config.highlights.length < 20) {
                          setConfig({
                            ...config,
                            highlights: [...config.highlights, trimmed],
                          });
                          setNewHighlight("");
                          setSingleFieldError("newHighlight", null);
                        }
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={config.highlights.length >= 20}
                    onClick={() => {
                      const trimmed = newHighlight.trim();
                      if (!trimmed) {
                        setSingleFieldError("newHighlight", "Enter highlight text before adding.");
                        return;
                      }
                      if (config.highlights.length >= 20) return;
                      setConfig({
                        ...config,
                        highlights: [...config.highlights, trimmed],
                      });
                      setNewHighlight("");
                      setSingleFieldError("newHighlight", null);
                    }}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                {fieldErrors.newHighlight && (
                  <p className="text-xs text-destructive">{fieldErrors.newHighlight}</p>
                )}
                <div className="flex flex-wrap gap-2">
                  {config.highlights.map((item, idx) => (
                    <Badge key={idx} variant="secondary" className="gap-1.5 py-1">
                      {item}
                      <button
                        type="button"
                        onClick={() =>
                          setConfig({
                            ...config,
                            highlights: config.highlights.filter((_, i) => i !== idx),
                          })
                        }
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Colors, Fonts &amp; Appearance</CardTitle>
              <CardDescription>Style your public event page without writing CSS.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="primary-color">Primary Brand Color</Label>
                <div className="flex items-center gap-2">
                  <input
                    id="primary-color"
                    type="color"
                    value={
                      /^#[0-9a-fA-F]{6}$/.test(config.theme_config.primary_color)
                        ? config.theme_config.primary_color
                        : "#2563eb"
                    }
                    onChange={(e) => {
                      setConfig({
                        ...config,
                        theme_config: { ...config.theme_config, primary_color: e.target.value },
                      });
                      setSingleFieldError("primary_color", null);
                    }}
                    className="h-10 w-12 cursor-pointer rounded border p-1"
                  />
                  <Input
                    maxLength={7}
                    value={config.theme_config.primary_color}
                    aria-invalid={Boolean(fieldErrors.primary_color)}
                    onChange={(e) => {
                      const val = e.target.value;
                      setConfig({
                        ...config,
                        theme_config: { ...config.theme_config, primary_color: val },
                      });
                      if (fieldErrors.primary_color) {
                        setSingleFieldError("primary_color", validateHexColor(val));
                      }
                    }}
                    onBlur={() =>
                      setSingleFieldError(
                        "primary_color",
                        validateHexColor(config.theme_config.primary_color)
                      )
                    }
                  />
                </div>
                {fieldErrors.primary_color && (
                  <p className="text-xs text-destructive">{fieldErrors.primary_color}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="accent-color">Accent Color</Label>
                <div className="flex items-center gap-2">
                  <input
                    id="accent-color"
                    type="color"
                    value={
                      /^#[0-9a-fA-F]{6}$/.test(config.theme_config.accent_color)
                        ? config.theme_config.accent_color
                        : "#0f172a"
                    }
                    onChange={(e) => {
                      setConfig({
                        ...config,
                        theme_config: { ...config.theme_config, accent_color: e.target.value },
                      });
                      setSingleFieldError("accent_color", null);
                    }}
                    className="h-10 w-12 cursor-pointer rounded border p-1"
                  />
                  <Input
                    maxLength={7}
                    value={config.theme_config.accent_color}
                    aria-invalid={Boolean(fieldErrors.accent_color)}
                    onChange={(e) => {
                      const val = e.target.value;
                      setConfig({
                        ...config,
                        theme_config: { ...config.theme_config, accent_color: val },
                      });
                      if (fieldErrors.accent_color) {
                        setSingleFieldError("accent_color", validateHexColor(val));
                      }
                    }}
                    onBlur={() =>
                      setSingleFieldError(
                        "accent_color",
                        validateHexColor(config.theme_config.accent_color)
                      )
                    }
                  />
                </div>
                {fieldErrors.accent_color && (
                  <p className="text-xs text-destructive">{fieldErrors.accent_color}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="font-family">Font Style</Label>
                <select
                  id="font-family"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={config.theme_config.font_family}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      theme_config: {
                        ...config.theme_config,
                        font_family: e.target.value as FontFamilyOption,
                      },
                    })
                  }
                >
                  <option value="inter">Modern Sans (Inter)</option>
                  <option value="poppins">Tight Display Sans</option>
                  <option value="serif">Editorial Serif</option>
                  <option value="mono">Tech Monospace</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="appearance-mode">Page Appearance</Label>
                <select
                  id="appearance-mode"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={config.theme_config.appearance}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      theme_config: {
                        ...config.theme_config,
                        appearance: e.target.value as AppearanceOption,
                      },
                    })
                  }
                >
                  <option value="light">Clean White</option>
                  <option value="soft">Soft Slate</option>
                  <option value="dark">Dark Showcase</option>
                </select>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right column: Sections Editor */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Page Sections ({config.sections.length})</CardTitle>
              <CardDescription>
                Drag sections by their handle (or use Up/Down arrows) to reorder, toggle visibility,
                and customize content.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2 rounded-lg border bg-slate-50 p-3">
                <select
                  className="flex h-9 flex-1 rounded-md border border-input bg-white px-3 text-sm"
                  value={newSectionType}
                  onChange={(e) => setNewSectionType(e.target.value as LandingSectionType)}
                >
                  {SECTION_CATALOG.map((item) => (
                    <option key={item.type} value={item.type}>
                      {item.label}
                    </option>
                  ))}
                </select>
                <Button type="button" size="sm" disabled={config.sections.length >= 30} onClick={addSection}>
                  <Plus className="h-4 w-4" />
                  Add Section
                </Button>
              </div>

              <div className="space-y-4">
                {config.sections.map((section, idx) => (
                  <SectionEditorCard
                    key={section.id}
                    section={section}
                    errors={sectionErrors[section.id] ?? {}}
                    index={idx}
                    total={config.sections.length}
                    isDragging={draggedSectionId === section.id}
                    dropPosition={
                      dropIndicator?.id === section.id ? dropIndicator.position : null
                    }
                    onDragStart={() => setDraggedSectionId(section.id)}
                    onDragOverSection={(position) => {
                      if (!draggedSectionId || draggedSectionId === section.id) {
                        setDropIndicator(null);
                        return;
                      }
                      setDropIndicator((prev) =>
                        prev?.id === section.id && prev.position === position
                          ? prev
                          : { id: section.id, position }
                      );
                    }}
                    onDropOnSection={(position) => {
                      if (!draggedSectionId || draggedSectionId === section.id) return;
                      const fromIndex = config.sections.findIndex(
                        (item) => item.id === draggedSectionId
                      );
                      if (fromIndex !== -1) {
                        reorderSections(fromIndex, idx, position);
                      }
                      setDraggedSectionId(null);
                      setDropIndicator(null);
                    }}
                    onDragEnd={() => {
                      setDraggedSectionId(null);
                      setDropIndicator(null);
                    }}
                    onMove={(dir) => moveSection(idx, dir)}
                    onRemove={() => removeSection(idx)}
                    onChange={(updated, changedKey) => {
                      updateSection(idx, updated);
                      if (changedKey) {
                        updateSectionFieldError(updated, changedKey, false);
                      } else {
                        revalidateSectionIfNeeded(updated);
                      }
                    }}
                    onBlurField={(fieldKey) => updateSectionFieldError(section, fieldKey, true)}
                    onUploadImage={handleUploadSectionImage}
                  />
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Live Preview Modal rendered in document.body portal so parent layouts never overlap */}
      {showPreviewModal &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex flex-col bg-slate-900/90 backdrop-blur-sm">
            <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b bg-white px-4 py-3 shadow-sm sm:px-6">
              <div className="flex min-w-0 items-center gap-2.5">
                <Badge>Live Preview</Badge>
                <span className="truncate text-sm font-semibold text-slate-800">{event.name}</span>
                <Badge variant="outline" className="hidden capitalize sm:inline-flex">
                  {event.status}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Live Template Switcher in Preview Modal */}
                <div className="inline-flex items-center gap-1 rounded-lg border bg-slate-100 p-1">
                  {TEMPLATE_OPTIONS.map((tpl) => {
                    const active = (config.template_id || "classic") === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setConfig({ ...config, template_id: tpl.id })}
                        className={`rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                          active
                            ? "bg-primary text-primary-foreground shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {tpl.id === "classic"
                          ? "Classic"
                          : tpl.id === "spotlight"
                            ? "Spotlight"
                            : "Editorial"}
                      </button>
                    );
                  })}
                </div>

                <div className="hidden items-center gap-1 rounded-lg border bg-slate-100 p-1 md:flex">
                <button
                  type="button"
                  onClick={() => setPreviewDevice("desktop")}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${previewDevice === "desktop"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice("tablet")}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${previewDevice === "tablet"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  <Tablet className="h-3.5 w-3.5" />
                  Tablet
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice("mobile")}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${previewDevice === "mobile"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Mobile
                </button>
              </div>
              </div>

              <div className="flex items-center gap-2">
                <Button size="sm" onClick={handleSave} disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save
                </Button>
                <Button size="sm" variant="outline" onClick={() => setShowPreviewModal(false)}>
                  <X className="h-4 w-4" />
                  Close
                </Button>
              </div>
            </header>

            <div className="flex-1 overflow-y-auto bg-slate-200/85">
              <div className="min-h-full p-0 md:p-6">
                <div
                  className={`mx-auto min-h-full overflow-x-clip bg-white shadow-2xl transition-all ${previewDevice === "mobile"
                    ? "max-w-[390px] rounded-2xl border"
                    : previewDevice === "tablet"
                      ? "max-w-[768px] rounded-2xl border"
                      : "w-full md:rounded-xl md:border"
                    }`}
                >
                  <LandingPageRenderer
                    event={event}
                    config={config}
                    organizationName={organization?.name}
                    organizationLogoUrl={organization?.logo_url}
                    ticketCategories={previewTickets}
                    isRegistrationOpen
                    onRegisterClick={() => setShowPreviewRegisterModal(true)}
                    registerLabel="Register Free"
                    registerStatusText="Preview Mode"
                  />
                </div>
              </div>
            </div>

            <RegistrationDialogModal
              open={showPreviewRegisterModal}
              onClose={() => setShowPreviewRegisterModal(false)}
              previewMode
              zIndexClass="z-[110]"
              event={event}
              organizationName={organization?.name || event.organizer_details}
              primaryColor={config.theme_config.primary_color || "#2563eb"}
              accentColor={config.theme_config.accent_color || "#0f172a"}
              isDark={config.theme_config.appearance === "dark"}
              ticketCategories={previewTickets}
              selectedTicketId={previewSelectedTicketId}
              onSelectTicket={setPreviewSelectedTicketId}
              formFields={previewFields}
              values={previewValues}
              onChange={(k, v) =>
                setPreviewValues((prev) => ({ ...prev, [k]: v }))
              }
            />
          </div>,
          document.body
        )}
      {onSaveAndNext && (
        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <Button type="button" variant="outline" onClick={handleSave} disabled={saving}>
            <Save className="h-4 w-4" />
            Save
          </Button>
          <Button
            type="button"
            disabled={saving}
            onClick={async () => {
              if (await handleSave()) onSaveAndNext();
            }}
          >
            Save &amp; Next
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
});

function SectionEditorCard({
  section,
  errors,
  index,
  total,
  isDragging,
  dropPosition,
  onDragStart,
  onDragOverSection,
  onDropOnSection,
  onDragEnd,
  onMove,
  onRemove,
  onChange,
  onBlurField,
  onUploadImage,
}: {
  section: LandingSection;
  errors: Record<string, string>;
  index: number;
  total: number;
  isDragging: boolean;
  dropPosition: "before" | "after" | null;
  onDragStart: () => void;
  onDragOverSection: (position: "before" | "after") => void;
  onDropOnSection: (position: "before" | "after") => void;
  onDragEnd: () => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
  onChange: (updated: LandingSection, changedKey?: string) => void;
  onBlurField: (fieldKey: string) => void;
  onUploadImage: (file: File, onDone: (url: string) => void) => Promise<void>;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [dragHandleHovered, setDragHandleHovered] = useState(false);

  function computeDropPosition(e: React.DragEvent<HTMLDivElement>): "before" | "after" {
    const rect = e.currentTarget.getBoundingClientRect();
    const midpoint = rect.top + rect.height / 2;
    return e.clientY <= midpoint ? "before" : "after";
  }

  return (
    <div
      ref={cardRef}
      draggable={dragHandleHovered}
      onDragStart={(e) => {
        if (!dragHandleHovered) {
          e.preventDefault();
          return;
        }
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", section.id);
        if (cardRef.current) {
          e.dataTransfer.setDragImage(cardRef.current, 24, 24);
        }
        onDragStart();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        onDragOverSection(computeDropPosition(e));
      }}
      onDrop={(e) => {
        e.preventDefault();
        onDropOnSection(computeDropPosition(e));
      }}
      onDragEnd={() => {
        setDragHandleHovered(false);
        onDragEnd();
      }}
      className={`relative rounded-xl border p-4 transition-all ${
        isDragging
          ? "border-dashed border-primary/60 bg-blue-50/40 opacity-50 shadow-none"
          : section.enabled
            ? "bg-white"
            : "bg-slate-50 opacity-75"
      } ${dropPosition ? "ring-2 ring-primary/30" : ""}`}
    >
      {dropPosition === "before" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-2.5 left-3 right-3 z-10 flex items-center"
        >
          <span className="h-2.5 w-2.5 rounded-full bg-primary" />
          <div className="h-0.5 flex-1 rounded-full bg-primary" />
        </div>
      )}
      {dropPosition === "after" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-2.5 left-3 right-3 z-10 flex items-center"
        >
          <span className="h-2.5 w-2.5 rounded-full bg-primary" />
          <div className="h-0.5 flex-1 rounded-full bg-primary" />
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <span
              role="button"
              tabIndex={0}
              aria-label={`Drag or press Up/Down arrows to reorder ${section.title || section.type}`}
              title="Drag to reorder section"
              onPointerEnter={() => setDragHandleHovered(true)}
              onMouseEnter={() => setDragHandleHovered(true)}
              onMouseLeave={() => {
                if (!isDragging) setDragHandleHovered(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowUp") {
                  e.preventDefault();
                  onMove(-1);
                } else if (e.key === "ArrowDown") {
                  e.preventDefault();
                  onMove(1);
                }
              }}
              className="inline-flex h-8 w-6 shrink-0 cursor-grab items-center justify-center rounded text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 active:cursor-grabbing"
            >
              <GripVertical className="h-4 w-4" />
            </span>
            <Badge variant="outline" className="capitalize">
              {section.type}
            </Badge>
            <Input
              maxLength={120}
              value={section.title}
              aria-invalid={Boolean(errors.title)}
              onChange={(e) => {
                const updated = { ...section, title: e.target.value };
                onChange(updated, "title");
              }}
              onBlur={() => onBlurField("title")}
              className="h-8 max-w-xs font-medium"
            />
          </div>
          {errors.title && <p className="text-xs text-destructive">{errors.title}</p>}
        </div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={index === 0}
            onClick={() => onMove(-1)}
            title="Move up"
          >
            <ArrowUp className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={index === total - 1}
            onClick={() => onMove(1)}
            title="Move down"
          >
            <ArrowDown className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => onChange({ ...section, enabled: !section.enabled })}
            title={section.enabled ? "Hide section" : "Show section"}
          >
            {section.enabled ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onRemove}
            title="Remove section"
          >
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      </div>

      {section.type === "about" && (
        <div className="space-y-3">
          <div className="space-y-1">
            <Textarea
              maxLength={5000}
              aria-invalid={Boolean(errors.body)}
              placeholder="Describe your event (at least 5 characters)..."
              value={typeof section.content.body === "string" ? section.content.body : ""}
              onChange={(e) =>
                onChange(
                  { ...section, content: { ...section.content, body: e.target.value } },
                  "body"
                )
              }
              onBlur={() => onBlurField("body")}
            />
            {errors.body && <p className="text-xs text-destructive">{errors.body}</p>}
          </div>
          <div className="flex items-center gap-3">
            <Input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                void onUploadImage(file, (url) =>
                  onChange({ ...section, content: { ...section.content, image_url: url } })
                );
              }}
            />
            {typeof section.content.image_url === "string" && section.content.image_url && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  onChange({ ...section, content: { ...section.content, image_url: null } })
                }
              >
                Clear Image
              </Button>
            )}
          </div>
        </div>
      )}

      {section.type === "schedule" && (
        <ScheduleItemsEditor
          items={Array.isArray(section.content.items) ? (section.content.items as ScheduleItem[]) : []}
          errors={errors}
          onUpdate={(items, changedKey) =>
            onChange({ ...section, content: { ...section.content, items } }, changedKey)
          }
          onBlurField={onBlurField}
        />
      )}

      {section.type === "speakers" && (
        <SpeakersEditor
          items={Array.isArray(section.content.items) ? (section.content.items as SpeakerItem[]) : []}
          errors={errors}
          onUpdate={(items, changedKey) =>
            onChange({ ...section, content: { ...section.content, items } }, changedKey)
          }
          onBlurField={onBlurField}
          onUploadImage={onUploadImage}
        />
      )}

      {section.type === "sponsors" && (
        <SponsorsEditor
          items={Array.isArray(section.content.items) ? (section.content.items as SponsorItem[]) : []}
          errors={errors}
          onUpdate={(items, changedKey) =>
            onChange({ ...section, content: { ...section.content, items } }, changedKey)
          }
          onBlurField={onBlurField}
          onUploadImage={onUploadImage}
        />
      )}

      {section.type === "venue" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Input
              maxLength={300}
              aria-invalid={Boolean(errors.venue_name)}
              placeholder="Venue Name / Platform *"
              value={typeof section.content.venue_name === "string" ? section.content.venue_name : ""}
              onChange={(e) =>
                onChange(
                  { ...section, content: { ...section.content, venue_name: e.target.value } },
                  "venue_name"
                )
              }
              onBlur={() => onBlurField("venue_name")}
            />
            {errors.venue_name && <p className="text-xs text-destructive">{errors.venue_name}</p>}
          </div>
          <div className="space-y-1">
            <Input
              maxLength={50}
              aria-invalid={Boolean(errors.mode)}
              placeholder="Mode (online / offline) *"
              value={typeof section.content.mode === "string" ? section.content.mode : ""}
              onChange={(e) =>
                onChange(
                  { ...section, content: { ...section.content, mode: e.target.value } },
                  "mode"
                )
              }
              onBlur={() => onBlurField("mode")}
            />
            {errors.mode && <p className="text-xs text-destructive">{errors.mode}</p>}
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Textarea
              maxLength={1000}
              aria-invalid={Boolean(errors.instructions)}
              placeholder="Directions, check-in gate, or online joining notes"
              value={
                typeof section.content.instructions === "string" ? section.content.instructions : ""
              }
              onChange={(e) =>
                onChange(
                  {
                    ...section,
                    content: { ...section.content, instructions: e.target.value },
                  },
                  "instructions"
                )
              }
              onBlur={() => onBlurField("instructions")}
            />
            {errors.instructions && (
              <p className="text-xs text-destructive">{errors.instructions}</p>
            )}
          </div>
        </div>
      )}

      {section.type === "faqs" && (
        <FaqsEditor
          items={Array.isArray(section.content.items) ? (section.content.items as FaqItem[]) : []}
          errors={errors}
          onUpdate={(items, changedKey) =>
            onChange({ ...section, content: { ...section.content, items } }, changedKey)
          }
          onBlurField={onBlurField}
        />
      )}

      {section.type === "contact" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Input
              maxLength={200}
              aria-invalid={Boolean(errors.organizer)}
              placeholder="Organizer Name *"
              value={typeof section.content.organizer === "string" ? section.content.organizer : ""}
              onChange={(e) =>
                onChange(
                  { ...section, content: { ...section.content, organizer: e.target.value } },
                  "organizer"
                )
              }
              onBlur={() => onBlurField("organizer")}
            />
            {errors.organizer && <p className="text-xs text-destructive">{errors.organizer}</p>}
          </div>
          <div className="space-y-1">
            <Input
              maxLength={300}
              aria-invalid={Boolean(errors.contact)}
              placeholder="Email / Phone *"
              value={typeof section.content.contact === "string" ? section.content.contact : ""}
              onChange={(e) =>
                onChange(
                  { ...section, content: { ...section.content, contact: e.target.value } },
                  "contact"
                )
              }
              onBlur={() => onBlurField("contact")}
            />
            {errors.contact && <p className="text-xs text-destructive">{errors.contact}</p>}
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Input
              maxLength={500}
              aria-invalid={Boolean(errors.note)}
              placeholder="Optional helpdesk note"
              value={typeof section.content.note === "string" ? section.content.note : ""}
              onChange={(e) =>
                onChange(
                  { ...section, content: { ...section.content, note: e.target.value } },
                  "note"
                )
              }
              onBlur={() => onBlurField("note")}
            />
            {errors.note && <p className="text-xs text-destructive">{errors.note}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function ScheduleItemsEditor({
  items,
  errors,
  onUpdate,
  onBlurField,
}: {
  items: ScheduleItem[];
  errors: Record<string, string>;
  onUpdate: (items: ScheduleItem[], changedKey?: string) => void;
  onBlurField: (fieldKey: string) => void;
}) {
  return (
    <div className="space-y-2">
      {errors.items_empty && <p className="text-xs text-destructive">{errors.items_empty}</p>}
      {items.map((item, idx) => (
        <div key={idx} className="grid gap-2 rounded-lg border bg-slate-50 p-2.5 sm:grid-cols-4">
          <div className="space-y-1">
            <Input
              maxLength={40}
              aria-invalid={Boolean(errors[`item-${idx}-time`])}
              placeholder="10:00 AM *"
              value={item.time}
              onChange={(e) => {
                const next = [...items];
                next[idx] = { ...item, time: e.target.value };
                onUpdate(next, `item-${idx}-time`);
              }}
              onBlur={() => onBlurField(`item-${idx}-time`)}
            />
            {errors[`item-${idx}-time`] && (
              <p className="text-xs text-destructive">{errors[`item-${idx}-time`]}</p>
            )}
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Input
              maxLength={150}
              aria-invalid={Boolean(errors[`item-${idx}-title`])}
              placeholder="Session Title *"
              value={item.title}
              onChange={(e) => {
                const next = [...items];
                next[idx] = { ...item, title: e.target.value };
                onUpdate(next, `item-${idx}-title`);
              }}
              onBlur={() => onBlurField(`item-${idx}-title`)}
            />
            {errors[`item-${idx}-title`] && (
              <p className="text-xs text-destructive">{errors[`item-${idx}-title`]}</p>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onUpdate(items.filter((_, i) => i !== idx))}
          >
            Remove
          </Button>
          <div className="space-y-1 sm:col-span-4">
            <Input
              maxLength={500}
              aria-invalid={Boolean(errors[`item-${idx}-description`])}
              placeholder="Short description"
              value={item.description}
              onChange={(e) => {
                const next = [...items];
                next[idx] = { ...item, description: e.target.value };
                onUpdate(next, `item-${idx}-description`);
              }}
              onBlur={() => onBlurField(`item-${idx}-description`)}
            />
            {errors[`item-${idx}-description`] && (
              <p className="text-xs text-destructive">{errors[`item-${idx}-description`]}</p>
            )}
          </div>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={items.length >= 50}
        onClick={() => onUpdate([...items, { time: "", title: "", description: "" }], "items_empty")}
      >
        <Plus className="h-3.5 w-3.5" />
        Add Schedule Slot
      </Button>
    </div>
  );
}

function SpeakersEditor({
  items,
  errors,
  onUpdate,
  onBlurField,
  onUploadImage,
}: {
  items: SpeakerItem[];
  errors: Record<string, string>;
  onUpdate: (items: SpeakerItem[], changedKey?: string) => void;
  onBlurField: (fieldKey: string) => void;
  onUploadImage: (file: File, onDone: (url: string) => void) => Promise<void>;
}) {
  return (
    <div className="space-y-2">
      {items.map((item, idx) => (
        <div key={idx} className="grid gap-2 rounded-lg border bg-slate-50 p-2.5 sm:grid-cols-2">
          <div className="space-y-1">
            <Input
              maxLength={120}
              aria-invalid={Boolean(errors[`item-${idx}-name`])}
              placeholder="Speaker Name *"
              value={item.name}
              onChange={(e) => {
                const next = [...items];
                next[idx] = { ...item, name: e.target.value };
                onUpdate(next, `item-${idx}-name`);
              }}
              onBlur={() => onBlurField(`item-${idx}-name`)}
            />
            {errors[`item-${idx}-name`] && (
              <p className="text-xs text-destructive">{errors[`item-${idx}-name`]}</p>
            )}
          </div>
          <div className="space-y-1">
            <Input
              maxLength={120}
              aria-invalid={Boolean(errors[`item-${idx}-role`])}
              placeholder="Role / Organization *"
              value={item.role}
              onChange={(e) => {
                const next = [...items];
                next[idx] = { ...item, role: e.target.value };
                onUpdate(next, `item-${idx}-role`);
              }}
              onBlur={() => onBlurField(`item-${idx}-role`)}
            />
            {errors[`item-${idx}-role`] && (
              <p className="text-xs text-destructive">{errors[`item-${idx}-role`]}</p>
            )}
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Input
              maxLength={500}
              aria-invalid={Boolean(errors[`item-${idx}-bio`])}
              placeholder="Short bio"
              value={item.bio}
              onChange={(e) => {
                const next = [...items];
                next[idx] = { ...item, bio: e.target.value };
                onUpdate(next, `item-${idx}-bio`);
              }}
              onBlur={() => onBlurField(`item-${idx}-bio`)}
            />
            {errors[`item-${idx}-bio`] && (
              <p className="text-xs text-destructive">{errors[`item-${idx}-bio`]}</p>
            )}
          </div>
          <Input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              void onUploadImage(file, (url) => {
                const next = [...items];
                next[idx] = { ...item, image_url: url };
                onUpdate(next);
              });
            }}
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onUpdate(items.filter((_, i) => i !== idx))}
          >
            Remove Speaker
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={items.length >= 50}
        onClick={() => onUpdate([...items, { name: "", role: "", bio: "", image_url: null }])}
      >
        <Plus className="h-3.5 w-3.5" />
        Add Speaker
      </Button>
    </div>
  );
}

function SponsorsEditor({
  items,
  errors,
  onUpdate,
  onBlurField,
  onUploadImage,
}: {
  items: SponsorItem[];
  errors: Record<string, string>;
  onUpdate: (items: SponsorItem[], changedKey?: string) => void;
  onBlurField: (fieldKey: string) => void;
  onUploadImage: (file: File, onDone: (url: string) => void) => Promise<void>;
}) {
  return (
    <div className="space-y-2">
      {items.map((item, idx) => (
        <div key={idx} className="grid gap-2 rounded-lg border bg-slate-50 p-2.5 sm:grid-cols-3">
          <div className="space-y-1">
            <Input
              maxLength={120}
              aria-invalid={Boolean(errors[`item-${idx}-name`])}
              placeholder="Sponsor Name *"
              value={item.name}
              onChange={(e) => {
                const next = [...items];
                next[idx] = { ...item, name: e.target.value };
                onUpdate(next, `item-${idx}-name`);
              }}
              onBlur={() => onBlurField(`item-${idx}-name`)}
            />
            {errors[`item-${idx}-name`] && (
              <p className="text-xs text-destructive">{errors[`item-${idx}-name`]}</p>
            )}
          </div>
          <div className="space-y-1">
            <Input
              maxLength={80}
              aria-invalid={Boolean(errors[`item-${idx}-tier`])}
              placeholder="Tier (e.g. Platinum) *"
              value={item.tier}
              onChange={(e) => {
                const next = [...items];
                next[idx] = { ...item, tier: e.target.value };
                onUpdate(next, `item-${idx}-tier`);
              }}
              onBlur={() => onBlurField(`item-${idx}-tier`)}
            />
            {errors[`item-${idx}-tier`] && (
              <p className="text-xs text-destructive">{errors[`item-${idx}-tier`]}</p>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onUpdate(items.filter((_, i) => i !== idx))}
          >
            Remove
          </Button>
          <Input
            className="sm:col-span-3"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              void onUploadImage(file, (url) => {
                const next = [...items];
                next[idx] = { ...item, logo_url: url };
                onUpdate(next);
              });
            }}
          />
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={items.length >= 50}
        onClick={() => onUpdate([...items, { name: "", tier: "Partner", logo_url: null }])}
      >
        <Plus className="h-3.5 w-3.5" />
        Add Sponsor
      </Button>
    </div>
  );
}

function FaqsEditor({
  items,
  errors,
  onUpdate,
  onBlurField,
}: {
  items: FaqItem[];
  errors: Record<string, string>;
  onUpdate: (items: FaqItem[], changedKey?: string) => void;
  onBlurField: (fieldKey: string) => void;
}) {
  return (
    <div className="space-y-2">
      {errors.items_empty && <p className="text-xs text-destructive">{errors.items_empty}</p>}
      {items.map((item, idx) => (
        <div key={idx} className="space-y-2 rounded-lg border bg-slate-50 p-2.5">
          <div className="flex items-start gap-2">
            <div className="flex-1 space-y-1">
              <Input
                maxLength={300}
                aria-invalid={Boolean(errors[`item-${idx}-question`])}
                placeholder="Question *"
                value={item.question}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = { ...item, question: e.target.value };
                  onUpdate(next, `item-${idx}-question`);
                }}
                onBlur={() => onBlurField(`item-${idx}-question`)}
              />
              {errors[`item-${idx}-question`] && (
                <p className="text-xs text-destructive">{errors[`item-${idx}-question`]}</p>
              )}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onUpdate(items.filter((_, i) => i !== idx))}
            >
              Remove
            </Button>
          </div>
          <div className="space-y-1">
            <Textarea
              maxLength={1500}
              aria-invalid={Boolean(errors[`item-${idx}-answer`])}
              placeholder="Answer *"
              value={item.answer}
              onChange={(e) => {
                const next = [...items];
                next[idx] = { ...item, answer: e.target.value };
                onUpdate(next, `item-${idx}-answer`);
              }}
              onBlur={() => onBlurField(`item-${idx}-answer`)}
            />
            {errors[`item-${idx}-answer`] && (
              <p className="text-xs text-destructive">{errors[`item-${idx}-answer`]}</p>
            )}
          </div>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={items.length >= 50}
        onClick={() => onUpdate([...items, { question: "", answer: "" }], "items_empty")}
      >
        <Plus className="h-3.5 w-3.5" />
        Add FAQ
      </Button>
    </div>
  );
}
