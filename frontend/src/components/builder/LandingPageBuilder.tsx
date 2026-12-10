import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Monitor,
  Plus,
  Save,
  Smartphone,
  Tablet,
  Ticket,
  Trash2,
  X,
} from "lucide-react";
import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
import { createPortal } from "react-dom";
import { resolveMediaUrl } from "@/api/client";
import { uploadImage } from "@/api/events";
import { fetchFormFields } from "@/api/formFields";
import { fetchLandingPage, updateLandingPage } from "@/api/landing";
import { fetchTicketsConfig } from "@/api/tickets";
import { DynamicFormFields } from "@/components/public/DynamicFormFields";
import { LandingPageRenderer } from "@/components/public/LandingPageRenderer";
import { useAuth } from "@/hooks/useAuth";
import type { FormValuesMap } from "@/lib/formValidation";
import { validateImageFile } from "@/lib/utils";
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
  ScheduleItem,
  SpeakerItem,
  SponsorItem,
} from "@/types/landing";

const SECTION_CATALOG: { type: LandingSectionType; label: string }[] = [
  { type: "about", label: "About the Event" },
  { type: "schedule", label: "Event Schedule" },
  { type: "speakers", label: "Speakers / Guests" },
  { type: "sponsors", label: "Sponsors" },
  { type: "venue", label: "Venue Details" },
  { type: "faqs", label: "FAQs" },
  { type: "contact", label: "Contact Information" },
];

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

    if (config.headline.trim().length < 2 || config.headline.trim().length > 250) {
      setError("Page headline must be between 2 and 250 characters.");
      return false;
    }

    const hexRe = /^#[0-9a-fA-F]{6}$/;
    if (
      !hexRe.test(config.theme_config.primary_color) ||
      !hexRe.test(config.theme_config.accent_color) ||
      !hexRe.test(config.theme_config.background_color)
    ) {
      setError("Theme colors must be valid 6-digit hex codes (e.g. #2563eb).");
      return false;
    }

    for (const sec of config.sections) {
      if (!sec.title.trim()) {
        setError(`Every section must have a title (check ${sec.type}).`);
        return false;
      }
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

  function updateSection(index: number, updated: LandingSection) {
    if (!config) return;
    const next = [...config.sections];
    next[index] = updated;
    setConfig({ ...config, sections: next });
  }

  function removeSection(index: number) {
    if (!config) return;
    setConfig({
      ...config,
      sections: config.sections.filter((_, idx) => idx !== index),
    });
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
        <span>Loading Landing Page Builder...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Customize Your Event Page</h2>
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

      {error && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-md border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Left column: Hero & Appearance */}
        <div className="space-y-6">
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
                    placeholder="e.g. Free certificate of participation"
                    value={newHighlight}
                    onChange={(e) => setNewHighlight(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (newHighlight.trim() && config.highlights.length < 20) {
                          setConfig({
                            ...config,
                            highlights: [...config.highlights, newHighlight.trim()],
                          });
                          setNewHighlight("");
                        }
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={config.highlights.length >= 20}
                    onClick={() => {
                      if (!newHighlight.trim() || config.highlights.length >= 20) return;
                      setConfig({
                        ...config,
                        highlights: [...config.highlights, newHighlight.trim()],
                      });
                      setNewHighlight("");
                    }}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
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
                Add, remove, toggle visibility, and reorder sections with Up/Down buttons.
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
                    index={idx}
                    total={config.sections.length}
                    onMove={(dir) => moveSection(idx, dir)}
                    onRemove={() => removeSection(idx)}
                    onChange={(updated) => updateSection(idx, updated)}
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

            <div className="flex-1 overflow-y-auto bg-slate-200/85 p-0 md:p-6">
              <div
                className={`mx-auto min-h-full overflow-hidden bg-white shadow-2xl transition-all ${previewDevice === "mobile"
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
                  onRegisterClick={() => setShowPreviewRegisterModal(true)}
                  registerLabel="Register Free"
                  registerStatusText="Preview Mode"
                />
              </div>
            </div>

            {showPreviewRegisterModal && (
              <div
                className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
                onClick={() => setShowPreviewRegisterModal(false)}
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    borderTopWidth: "4px",
                    borderTopColor: config.theme_config.accent_color || "#0f172a",
                  }}
                  className={`max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border p-6 shadow-2xl ${
                    config.theme_config.appearance === "dark"
                      ? "border-slate-800 bg-slate-900 text-slate-100"
                      : "bg-white text-slate-900"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold text-white"
                        style={{ backgroundColor: config.theme_config.primary_color || "#2563eb" }}
                      >
                        <Ticket className="h-3.5 w-3.5" />
                        Free Registration
                      </span>
                      <Badge variant="outline">Preview Mode</Badge>
                    </div>
                    <button
                      type="button"
                      aria-label="Close registration preview"
                      onClick={() => setShowPreviewRegisterModal(false)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <h3 className="mt-3 text-lg font-bold">Register Now</h3>

                  <div className="mt-4 space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Ticket Categories ({previewTickets.length})
                    </p>
                    {previewTickets.length === 0 ? (
                      <p className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
                        Ticket categories configured in Step 4 will appear here.
                      </p>
                    ) : (
                      previewTickets.map((tier, idx) => (
                        <div
                          key={tier.id ?? idx}
                          className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs"
                        >
                          <span className="font-medium">{tier.name}</span>
                          <Badge variant="outline">{tier.remaining_seats} left</Badge>
                        </div>
                      ))
                    )}
                  </div>

                  {previewFields.length > 0 && (
                    <div className="mt-4 space-y-3 border-t pt-4">
                      <DynamicFormFields
                        fields={previewFields}
                        values={previewValues}
                        onChange={(k, v) =>
                          setPreviewValues((prev) => ({ ...prev, [k]: v }))
                        }
                      />
                    </div>
                  )}

                  <Button
                    type="button"
                    disabled
                    className="mt-5 w-full text-white opacity-80"
                    style={{ backgroundColor: config.theme_config.primary_color || "#2563eb" }}
                  >
                    Submission Disabled in Preview
                  </Button>
                </div>
              </div>
            )}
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
  index,
  total,
  onMove,
  onRemove,
  onChange,
  onUploadImage,
}: {
  section: LandingSection;
  index: number;
  total: number;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
  onChange: (updated: LandingSection) => void;
  onUploadImage: (file: File, onDone: (url: string) => void) => Promise<void>;
}) {
  const [titleError, setTitleError] = useState<string | null>(null);

  function validateTitle(val: string): string | null {
    const trimmed = val.trim();
    if (!trimmed) return "Section title is required.";
    if (trimmed.length > 120) return "Section title cannot exceed 120 characters.";
    return null;
  }

  return (
    <div className={`rounded-xl border p-4 ${section.enabled ? "bg-white" : "bg-slate-50 opacity-75"}`}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="capitalize">
              {section.type}
            </Badge>
            <Input
              maxLength={120}
              value={section.title}
              aria-invalid={Boolean(titleError)}
              onChange={(e) => {
                const val = e.target.value;
                onChange({ ...section, title: val });
                if (titleError) setTitleError(validateTitle(val));
              }}
              onBlur={() => setTitleError(validateTitle(section.title))}
              className="h-8 max-w-xs font-medium"
            />
          </div>
          {titleError && <p className="text-xs text-destructive">{titleError}</p>}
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
          <Textarea
            maxLength={5000}
            placeholder="Describe your event..."
            value={typeof section.content.body === "string" ? section.content.body : ""}
            onChange={(e) =>
              onChange({ ...section, content: { ...section.content, body: e.target.value } })
            }
          />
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
          onUpdate={(items) => onChange({ ...section, content: { ...section.content, items } })}
        />
      )}

      {section.type === "speakers" && (
        <SpeakersEditor
          items={Array.isArray(section.content.items) ? (section.content.items as SpeakerItem[]) : []}
          onUpdate={(items) => onChange({ ...section, content: { ...section.content, items } })}
          onUploadImage={onUploadImage}
        />
      )}

      {section.type === "sponsors" && (
        <SponsorsEditor
          items={Array.isArray(section.content.items) ? (section.content.items as SponsorItem[]) : []}
          onUpdate={(items) => onChange({ ...section, content: { ...section.content, items } })}
          onUploadImage={onUploadImage}
        />
      )}

      {section.type === "venue" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            maxLength={300}
            placeholder="Venue Name / Platform"
            value={typeof section.content.venue_name === "string" ? section.content.venue_name : ""}
            onChange={(e) =>
              onChange({ ...section, content: { ...section.content, venue_name: e.target.value } })
            }
          />
          <Input
            maxLength={50}
            placeholder="Mode (online / offline)"
            value={typeof section.content.mode === "string" ? section.content.mode : ""}
            onChange={(e) =>
              onChange({ ...section, content: { ...section.content, mode: e.target.value } })
            }
          />
          <Textarea
            className="sm:col-span-2"
            maxLength={1000}
            placeholder="Directions, check-in gate, or online joining notes"
            value={
              typeof section.content.instructions === "string" ? section.content.instructions : ""
            }
            onChange={(e) =>
              onChange({
                ...section,
                content: { ...section.content, instructions: e.target.value },
              })
            }
          />
        </div>
      )}

      {section.type === "faqs" && (
        <FaqsEditor
          items={Array.isArray(section.content.items) ? (section.content.items as FaqItem[]) : []}
          onUpdate={(items) => onChange({ ...section, content: { ...section.content, items } })}
        />
      )}

      {section.type === "contact" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            maxLength={200}
            placeholder="Organizer Name"
            value={typeof section.content.organizer === "string" ? section.content.organizer : ""}
            onChange={(e) =>
              onChange({ ...section, content: { ...section.content, organizer: e.target.value } })
            }
          />
          <Input
            maxLength={300}
            placeholder="Email / Phone"
            value={typeof section.content.contact === "string" ? section.content.contact : ""}
            onChange={(e) =>
              onChange({ ...section, content: { ...section.content, contact: e.target.value } })
            }
          />
          <Input
            className="sm:col-span-2"
            maxLength={500}
            placeholder="Optional helpdesk note"
            value={typeof section.content.note === "string" ? section.content.note : ""}
            onChange={(e) =>
              onChange({ ...section, content: { ...section.content, note: e.target.value } })
            }
          />
        </div>
      )}
    </div>
  );
}

function ScheduleItemsEditor({
  items,
  onUpdate,
}: {
  items: ScheduleItem[];
  onUpdate: (items: ScheduleItem[]) => void;
}) {
  return (
    <div className="space-y-2">
      {items.map((item, idx) => (
        <div key={idx} className="grid gap-2 rounded-lg border bg-slate-50 p-2.5 sm:grid-cols-4">
          <Input
            maxLength={40}
            placeholder="10:00 AM"
            value={item.time}
            onChange={(e) => {
              const next = [...items];
              next[idx] = { ...item, time: e.target.value };
              onUpdate(next);
            }}
          />
          <Input
            className="sm:col-span-2"
            maxLength={150}
            placeholder="Session Title"
            value={item.title}
            onChange={(e) => {
              const next = [...items];
              next[idx] = { ...item, title: e.target.value };
              onUpdate(next);
            }}
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onUpdate(items.filter((_, i) => i !== idx))}
          >
            Remove
          </Button>
          <Input
            className="sm:col-span-4"
            maxLength={500}
            placeholder="Short description"
            value={item.description}
            onChange={(e) => {
              const next = [...items];
              next[idx] = { ...item, description: e.target.value };
              onUpdate(next);
            }}
          />
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => onUpdate([...items, { time: "", title: "", description: "" }])}
      >
        <Plus className="h-3.5 w-3.5" />
        Add Schedule Slot
      </Button>
    </div>
  );
}

function SpeakersEditor({
  items,
  onUpdate,
  onUploadImage,
}: {
  items: SpeakerItem[];
  onUpdate: (items: SpeakerItem[]) => void;
  onUploadImage: (file: File, onDone: (url: string) => void) => Promise<void>;
}) {
  return (
    <div className="space-y-2">
      {items.map((item, idx) => (
        <div key={idx} className="grid gap-2 rounded-lg border bg-slate-50 p-2.5 sm:grid-cols-2">
          <Input
            maxLength={120}
            placeholder="Speaker Name"
            value={item.name}
            onChange={(e) => {
              const next = [...items];
              next[idx] = { ...item, name: e.target.value };
              onUpdate(next);
            }}
          />
          <Input
            maxLength={120}
            placeholder="Role / Organization"
            value={item.role}
            onChange={(e) => {
              const next = [...items];
              next[idx] = { ...item, role: e.target.value };
              onUpdate(next);
            }}
          />
          <Input
            className="sm:col-span-2"
            maxLength={500}
            placeholder="Short bio"
            value={item.bio}
            onChange={(e) => {
              const next = [...items];
              next[idx] = { ...item, bio: e.target.value };
              onUpdate(next);
            }}
          />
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
  onUpdate,
  onUploadImage,
}: {
  items: SponsorItem[];
  onUpdate: (items: SponsorItem[]) => void;
  onUploadImage: (file: File, onDone: (url: string) => void) => Promise<void>;
}) {
  return (
    <div className="space-y-2">
      {items.map((item, idx) => (
        <div key={idx} className="grid gap-2 rounded-lg border bg-slate-50 p-2.5 sm:grid-cols-3">
          <Input
            maxLength={120}
            placeholder="Sponsor Name"
            value={item.name}
            onChange={(e) => {
              const next = [...items];
              next[idx] = { ...item, name: e.target.value };
              onUpdate(next);
            }}
          />
          <Input
            maxLength={80}
            placeholder="Tier (e.g. Platinum)"
            value={item.tier}
            onChange={(e) => {
              const next = [...items];
              next[idx] = { ...item, tier: e.target.value };
              onUpdate(next);
            }}
          />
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
  onUpdate,
}: {
  items: FaqItem[];
  onUpdate: (items: FaqItem[]) => void;
}) {
  return (
    <div className="space-y-2">
      {items.map((item, idx) => (
        <div key={idx} className="space-y-2 rounded-lg border bg-slate-50 p-2.5">
          <div className="flex gap-2">
            <Input
              maxLength={300}
              placeholder="Question"
              value={item.question}
              onChange={(e) => {
                const next = [...items];
                next[idx] = { ...item, question: e.target.value };
                onUpdate(next);
              }}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onUpdate(items.filter((_, i) => i !== idx))}
            >
              Remove
            </Button>
          </div>
          <Textarea
            maxLength={1500}
            placeholder="Answer"
            value={item.answer}
            onChange={(e) => {
              const next = [...items];
              next[idx] = { ...item, answer: e.target.value };
              onUpdate(next);
            }}
          />
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => onUpdate([...items, { question: "", answer: "" }])}
      >
        <Plus className="h-3.5 w-3.5" />
        Add FAQ
      </Button>
    </div>
  );
}
