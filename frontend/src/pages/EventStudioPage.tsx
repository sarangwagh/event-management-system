import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Film,
  ImagePlus,
  Images,
  Loader2,
  Save,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { z } from "zod";
import { ApiError, resolveMediaUrl } from "@/api/client";
import { createEvent, fetchEvent, updateEvent, uploadImage } from "@/api/events";
import { FormBuilder } from "@/components/builder/FormBuilder";
import { LandingPageBuilder } from "@/components/builder/LandingPageBuilder";
import { PublishPanel } from "@/components/builder/PublishPanel";
import { TicketsBuilder } from "@/components/builder/TicketsBuilder";
import { parsePromoVideoSource } from "@/components/public/EventMediaShowcase";
import { AppShell } from "@/components/layout/AppShell";
import { AlertBanner } from "@/components/ui/alert-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { validateImageFile } from "@/lib/utils";
import type { EventSummary } from "@/types/events";

const TIME_RE = /^\d{2}:\d{2}$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UNSAFE_SCHEME_RE = /^\s*(javascript|data|vbscript)\s*:/i;

function getTodayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getCurrentTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

function buildEventSchema(
  requireFutureOrTodayDate: boolean,
  originalDate?: string,
  originalStartTime?: string
) {
  return z
    .object({
      name: z
        .string()
        .trim()
        .min(3, "Event name must be at least 3 characters")
        .max(200, "Event name cannot exceed 200 characters"),
      category: z
        .string()
        .trim()
        .min(2, "Category must be at least 2 characters")
        .max(100, "Category cannot exceed 100 characters"),
      description: z
        .string()
        .trim()
        .min(10, "Description must be at least 10 characters")
        .max(5000, "Description cannot exceed 5,000 characters"),
      event_date: z
        .string()
        .regex(ISO_DATE_RE, "Enter a valid event date (YYYY-MM-DD)")
        .refine((val) => !Number.isNaN(Date.parse(val)), "Enter a valid calendar date")
        .refine((val) => Number(val.slice(0, 4)) <= 2100, "Event year must be 2100 or earlier")
        .refine(
          (val) => {
            if (!requireFutureOrTodayDate && originalDate && val === originalDate) {
              return true;
            }
            return val >= getTodayIsoLocal();
          },
          "Event date cannot be in the past"
        ),
      start_time: z.string().regex(TIME_RE, "Start time is required"),
      end_time: z.string().regex(TIME_RE, "End time is required"),
      mode: z.enum(["online", "offline"]),
      venue: z
        .string()
        .trim()
        .min(2, "Venue or joining platform must be at least 2 characters")
        .max(300, "Venue cannot exceed 300 characters")
        .refine(
          (val) => !UNSAFE_SCHEME_RE.test(val),
          "Venue or meeting link contains an unsupported URL scheme"
        ),
      organizer_details: z
        .string()
        .trim()
        .min(2, "Organizer details must be at least 2 characters")
        .max(1000, "Organizer details cannot exceed 1,000 characters"),
      contact_info: z
        .string()
        .trim()
        .min(5, "Contact information must be at least 5 characters")
        .max(300, "Contact info cannot exceed 300 characters"),
      promo_video_url: z
        .string()
        .trim()
        .max(500, "Video link cannot exceed 500 characters")
        .optional()
        .or(z.literal(""))
        .refine(
          (val) => {
            if (!val) return true;
            try {
              const parsed = new URL(val);
              return (
                (parsed.protocol === "http:" || parsed.protocol === "https:") &&
                parsed.hostname.includes(".")
              );
            } catch {
              return false;
            }
          },
          "Enter a valid http:// or https:// video link (e.g. YouTube or Vimeo)"
        ),
    })
    .refine((data) => data.end_time > data.start_time, {
      message: "End time must be after start time",
      path: ["end_time"],
    })
    .refine(
      (data) => {
        if (data.event_date !== getTodayIsoLocal()) return true;
        if (
          !requireFutureOrTodayDate &&
          originalDate === data.event_date &&
          originalStartTime &&
          data.start_time === originalStartTime
        ) {
          return true;
        }
        return data.start_time > getCurrentTimeHHMM();
      },
      {
        message: "Start time for today's event must be in the future",
        path: ["start_time"],
      }
    );
}

type EventFormValues = z.infer<ReturnType<typeof buildEventSchema>>;
type StudioTab = "details" | "landing" | "form" | "tickets" | "publish";
const VALID_TABS: StudioTab[] = ["details", "tickets", "form", "landing", "publish"];

export function EventStudioPage() {
  const { eventId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const isEditing = Boolean(eventId);
  const navigate = useNavigate();

  const initialTabParam = searchParams.get("tab") as StudioTab | null;
  const [activeTab, setActiveTab] = useState<StudioTab>(
    isEditing && initialTabParam && VALID_TABS.includes(initialTabParam)
      ? initialTabParam
      : "details"
  );
  const [eventData, setEventData] = useState<EventSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(isEditing);
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [galleryUrls, setGalleryUrls] = useState<string[]>([]);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [galleryError, setGalleryError] = useState<string | null>(null);
  const [uploadingField, setUploadingField] = useState<"banner" | "logo" | "gallery" | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    trigger,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<EventFormValues>({
    resolver: zodResolver(
      buildEventSchema(!isEditing, eventData?.event_date, eventData?.start_time.slice(0, 5))
    ),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: {
      mode: "offline",
      start_time: "10:00",
      end_time: "17:00",
    },
  });

  const selectedMode = watch("mode");
  const promoVideoVal = watch("promo_video_url");
  const parsedPromoPreview = parsePromoVideoSource(promoVideoVal);

  useEffect(() => {
    const tabParam = searchParams.get("tab") as StudioTab | null;
    if (isEditing && tabParam && VALID_TABS.includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [isEditing, searchParams]);

  function syncEventForm(ev: EventSummary) {
    setEventData(ev);
    setBannerUrl(ev.banner_url);
    setLogoUrl(ev.logo_url);
    setGalleryUrls(ev.gallery_urls ?? []);
    reset({
      name: ev.name,
      category: ev.category,
      description: ev.description,
      event_date: ev.event_date,
      start_time: ev.start_time.slice(0, 5),
      end_time: ev.end_time.slice(0, 5),
      mode: ev.mode,
      venue: ev.venue,
      organizer_details: ev.organizer_details,
      contact_info: ev.contact_info,
      promo_video_url: ev.promo_video_url ?? "",
    });
  }

  useEffect(() => {
    if (!eventId) return;
    setLoading(true);
    fetchEvent(eventId)
      .then((ev) => syncEventForm(ev))
      .catch((err) => {
        setServerError(err instanceof Error ? err.message : "Failed to load event");
      })
      .finally(() => setLoading(false));
  }, [eventId, reset]);

  async function handleImageUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    field: "banner" | "logo"
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    const setFieldErr = field === "banner" ? setBannerError : setLogoError;
    const validationErr = validateImageFile(file);
    if (validationErr) {
      setFieldErr(validationErr);
      e.target.value = "";
      return;
    }
    setFieldErr(null);
    setServerError(null);
    setUploadingField(field);
    try {
      const res = await uploadImage(file, "events");
      if (field === "banner") setBannerUrl(res.url);
      else setLogoUrl(res.url);
    } catch (err) {
      setFieldErr(err instanceof Error ? err.message : "Image upload failed");
    } finally {
      setUploadingField(null);
    }
  }

  async function handleGalleryUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const fileList = Array.from(e.target.files ?? []);
    if (fileList.length === 0) return;

    const remainingSlots = 12 - galleryUrls.length;
    if (remainingSlots <= 0) {
      setGalleryError("Maximum of 12 gallery images reached.");
      e.target.value = "";
      return;
    }

    const toProcess = fileList.slice(0, remainingSlots);
    if (fileList.length > remainingSlots) {
      setGalleryError(`Only ${remainingSlots} more image(s) allowed (max 12 per event).`);
    } else {
      setGalleryError(null);
    }

    for (const file of toProcess) {
      const validationErr = validateImageFile(file);
      if (validationErr) {
        setGalleryError(validationErr);
        e.target.value = "";
        return;
      }
    }

    setUploadingField("gallery");
    try {
      const uploaded: string[] = [];
      for (const file of toProcess) {
        const res = await uploadImage(file, "events");
        uploaded.push(res.url);
      }
      setGalleryUrls((prev) => Array.from(new Set([...prev, ...uploaded])).slice(0, 12));
    } catch (err) {
      setGalleryError(err instanceof Error ? err.message : "Gallery image upload failed");
    } finally {
      setUploadingField(null);
      e.target.value = "";
    }
  }

  function moveGalleryImage(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= galleryUrls.length) return;
    setGalleryUrls((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  }

  function goToTab(tab: StudioTab) {
    setActiveTab(tab);
    if (isEditing) {
      setSearchParams({ tab }, { replace: true });
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function onSubmitDetails(values: EventFormValues, advanceNext = false) {
    setServerError(null);
    setSavedNotice(null);
    const payload = {
      ...values,
      start_time: `${values.start_time}:00`.slice(0, 8),
      end_time: `${values.end_time}:00`.slice(0, 8),
      banner_url: bannerUrl,
      logo_url: logoUrl,
      gallery_urls: galleryUrls,
      promo_video_url: values.promo_video_url?.trim() || null,
    };

    try {
      if (isEditing && eventId) {
        const updated = await updateEvent(eventId, payload);
        setEventData(updated);
        if (advanceNext) {
          goToTab("tickets");
        } else {
          setSavedNotice("Event details saved.");
        }
      } else {
        const created = await createEvent(payload);
        navigate(`/events/${created.id}/edit?tab=tickets`, { replace: true });
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (Array.isArray(err.detail)) {
          for (const item of err.detail as { loc?: unknown[]; msg?: string }[]) {
            const locField = item.loc?.[item.loc.length - 1];
            if (typeof locField === "string" && item.msg) {
              setError(locField as keyof EventFormValues, { message: item.msg });
            }
          }
        }
        setServerError(err.message);
      } else {
        setServerError("Unable to save event.");
      }
    }
  }

  const tabs: { id: StudioTab; label: string; enabled: boolean }[] = [
    { id: "details", label: "1. Details & Media", enabled: true },
    { id: "tickets", label: "2. Tickets & Capacity", enabled: isEditing },
    { id: "form", label: "3. Registration Form", enabled: isEditing },
    { id: "landing", label: "4. Event Public Page", enabled: isEditing },
    { id: "publish", label: "5. Preview & Publish", enabled: isEditing },
  ];

  return (
    <AppShell>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/dashboard">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
                {isEditing ? eventData?.name || "Edit Event" : "Create New Event"}
              </h1>
              {eventData && <Badge variant="secondary">{eventData.status}</Badge>}
            </div>
            <p className="text-xs text-muted-foreground sm:text-sm">
              Step-by-step Event Studio — configure details, tickets, registration form, and event public page.
            </p>
          </div>
        </div>
      </div>

      <div className="no-scrollbar mb-6 flex gap-2 overflow-x-auto border-b pb-3 sm:flex-wrap">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            disabled={!tab.enabled}
            onClick={() => goToTab(tab.id)}
            className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? "bg-primary text-primary-foreground"
                : tab.enabled
                ? "bg-white text-slate-700 hover:bg-slate-100 border"
                : "cursor-not-allowed bg-slate-100 text-slate-400"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Loading event...</span>
        </div>
      ) : isEditing && !eventData ? (
        <Card className="border-destructive/40">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <p className="text-base font-semibold text-slate-900">Unable to load event</p>
            <p className="max-w-md text-sm text-destructive">
              {serverError || "This event could not be found or you do not have access to it."}
            </p>
            <Link to="/dashboard">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4" />
                Back to Dashboard
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : activeTab === "tickets" && eventData ? (
        <TicketsBuilder
          event={eventData}
          onUpdated={() => {
            if (eventId) {
              fetchEvent(eventId).then(syncEventForm).catch(() => {});
            }
          }}
          onSaveAndNext={() => goToTab("form")}
        />
      ) : activeTab === "form" && eventData ? (
        <FormBuilder
          event={eventData}
          onSaveAndNext={() => goToTab("landing")}
        />
      ) : activeTab === "landing" && eventData ? (
        <LandingPageBuilder
          event={eventData}
          onSaveAndNext={() => goToTab("publish")}
        />
      ) : activeTab === "publish" && eventData ? (
        <PublishPanel event={eventData} onEventUpdated={setEventData} />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 shadow-sm">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Event Details &amp; Media</h2>
              <p className="text-xs text-muted-foreground sm:text-sm">
                Provide core information, schedule, venue, organizer details, and event visuals.
              </p>
            </div>
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              {isEditing ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1 sm:flex-initial"
                    disabled={isSubmitting || uploadingField !== null}
                    onClick={() => void handleSubmit((vals) => onSubmitDetails(vals, false))()}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4" />
                        Save Details
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    className="flex-1 sm:flex-initial"
                    disabled={isSubmitting || uploadingField !== null}
                    onClick={() => void handleSubmit((vals) => onSubmitDetails(vals, true))()}
                  >
                    Save &amp; Next
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  className="w-full sm:w-auto"
                  disabled={isSubmitting || uploadingField !== null}
                  onClick={() => void handleSubmit((vals) => onSubmitDetails(vals, true))()}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      Create Event &amp; Next
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>

          <Card>
            <CardContent className="pt-6">
            <form
              onSubmit={handleSubmit((vals) => onSubmitDetails(vals, false))}
              className="space-y-5"
              noValidate
            >
              <AlertBanner
                variant="error"
                message={serverError}
                onDismiss={() => setServerError(null)}
              />
              <AlertBanner
                variant="success"
                message={savedNotice}
                onDismiss={() => setSavedNotice(null)}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="name">Event Name *</Label>
                  <Input
                    id="name"
                    maxLength={200}
                    placeholder="TechFest 2027"
                    aria-invalid={Boolean(errors.name)}
                    {...register("name")}
                  />
                  {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="category">Category *</Label>
                  <Input
                    id="category"
                    maxLength={100}
                    placeholder="Technology, Workshop, Hackathon..."
                    aria-invalid={Boolean(errors.category)}
                    {...register("category")}
                  />
                  {errors.category && (
                    <p className="text-xs text-destructive">{errors.category.message}</p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="description">Event Description *</Label>
                <Textarea
                  id="description"
                  maxLength={5000}
                  placeholder="Describe what attendees will learn, build, or experience..."
                  aria-invalid={Boolean(errors.description)}
                  {...register("description")}
                />
                {errors.description && (
                  <p className="text-xs text-destructive">{errors.description.message}</p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="event_date">Event Date *</Label>
                  <Input
                    id="event_date"
                    type="date"
                    min={!isEditing ? getTodayIsoLocal() : undefined}
                    max="2100-12-31"
                    aria-invalid={Boolean(errors.event_date)}
                    {...register("event_date", {
                      onBlur: () => {
                        void trigger("start_time");
                      },
                    })}
                  />
                  {errors.event_date && (
                    <p className="text-xs text-destructive">{errors.event_date.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="start_time">Start Time *</Label>
                  <Input
                    id="start_time"
                    type="time"
                    aria-invalid={Boolean(errors.start_time)}
                    {...register("start_time", {
                      onBlur: () => {
                        void trigger("end_time");
                      },
                    })}
                  />
                  {errors.start_time && (
                    <p className="text-xs text-destructive">{errors.start_time.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="end_time">End Time *</Label>
                  <Input
                    id="end_time"
                    type="time"
                    aria-invalid={Boolean(errors.end_time)}
                    {...register("end_time")}
                  />
                  {errors.end_time && (
                    <p className="text-xs text-destructive">{errors.end_time.message}</p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="mode">Event Format *</Label>
                  <select
                    id="mode"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    {...register("mode")}
                  >
                    <option value="offline">Offline (In-Person)</option>
                    <option value="online">Online (Virtual)</option>
                  </select>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="venue">
                    {selectedMode === "online" ? "Platform / Meeting Link *" : "Venue Address *"}
                  </Label>
                  <Input
                    id="venue"
                    maxLength={300}
                    aria-invalid={Boolean(errors.venue)}
                    placeholder={
                      selectedMode === "online"
                        ? "Zoom / Google Meet (link shared after registration)"
                        : "Main Auditorium, Bengaluru"
                    }
                    {...register("venue")}
                  />
                  {errors.venue && <p className="text-xs text-destructive">{errors.venue.message}</p>}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="organizer_details">Organizer Details *</Label>
                  <Input
                    id="organizer_details"
                    maxLength={1000}
                    aria-invalid={Boolean(errors.organizer_details)}
                    placeholder="Hosted by TechClub Innovation Team"
                    {...register("organizer_details")}
                  />
                  {errors.organizer_details && (
                    <p className="text-xs text-destructive">{errors.organizer_details.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="contact_info">Contact Information *</Label>
                  <Input
                    id="contact_info"
                    maxLength={300}
                    aria-invalid={Boolean(errors.contact_info)}
                    placeholder="events@techclub.org | +91 98765 43210"
                    {...register("contact_info")}
                  />
                  {errors.contact_info && (
                    <p className="text-xs text-destructive">{errors.contact_info.message}</p>
                  )}
                </div>
              </div>

              <div className="grid gap-6 rounded-lg border bg-slate-50 p-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="banner_upload">Event Banner Image</Label>
                  <div className="flex flex-wrap items-center gap-3">
                    {bannerUrl ? (
                      <img
                        src={resolveMediaUrl(bannerUrl) ?? ""}
                        alt="Event banner preview"
                        className="h-16 w-28 shrink-0 rounded-md border bg-white object-contain"
                      />
                    ) : (
                      <div className="flex h-16 w-28 shrink-0 items-center justify-center rounded-md border border-dashed bg-white text-muted-foreground">
                        <ImagePlus className="h-5 w-5" />
                      </div>
                    )}
                    <div className="flex min-w-[180px] flex-1 items-center gap-2">
                      <Input
                        id="banner_upload"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        aria-invalid={Boolean(bannerError)}
                        disabled={uploadingField === "banner"}
                        onChange={(e) => handleImageUpload(e, "banner")}
                      />
                      {bannerUrl && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="shrink-0"
                          title="Remove banner"
                          onClick={() => {
                            setBannerUrl(null);
                            setBannerError(null);
                          }}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                  {bannerError && <p className="text-xs text-destructive">{bannerError}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="logo_upload">Event Logo Image</Label>
                  <div className="flex flex-wrap items-center gap-3">
                    {logoUrl ? (
                      <img
                        src={resolveMediaUrl(logoUrl) ?? ""}
                        alt="Event logo preview"
                        className="h-16 w-16 shrink-0 rounded-md border bg-white object-contain"
                      />
                    ) : (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md border border-dashed bg-white text-muted-foreground">
                        <ImagePlus className="h-5 w-5" />
                      </div>
                    )}
                    <div className="flex min-w-[180px] flex-1 items-center gap-2">
                      <Input
                        id="logo_upload"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        aria-invalid={Boolean(logoError)}
                        disabled={uploadingField === "logo"}
                        onChange={(e) => handleImageUpload(e, "logo")}
                      />
                      {logoUrl && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="shrink-0"
                          title="Remove logo"
                          onClick={() => {
                            setLogoUrl(null);
                            setLogoError(null);
                          }}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                  {logoError && <p className="text-xs text-destructive">{logoError}</p>}
                </div>

                {/* Multiple Event Gallery Images */}
                <div className="space-y-3 border-t pt-4 sm:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <Label htmlFor="gallery_upload" className="inline-flex items-center gap-1.5">
                        <Images className="h-4 w-4 text-primary" />
                        Event Photo Gallery (optional, up to 12 images)
                      </Label>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Select multiple PNG, JPEG, or WebP photos to showcase on your public event page.
                      </p>
                    </div>
                    <Badge variant="outline" className="font-mono text-xs">
                      {galleryUrls.length} / 12
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <Input
                      id="gallery_upload"
                      type="file"
                      multiple
                      accept="image/png,image/jpeg,image/webp"
                      aria-invalid={Boolean(galleryError)}
                      disabled={uploadingField === "gallery" || galleryUrls.length >= 12}
                      onChange={handleGalleryUpload}
                      className="max-w-sm bg-white"
                    />
                    {uploadingField === "gallery" && (
                      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Uploading photos...
                      </span>
                    )}
                  </div>
                  {galleryError && <p className="text-xs text-destructive">{galleryError}</p>}

                  {galleryUrls.length > 0 && (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
                      {galleryUrls.map((url, idx) => (
                        <div
                          key={`${url}-${idx}`}
                          className="group relative overflow-hidden rounded-lg border bg-white p-1 shadow-2xs"
                        >
                          <img
                            src={resolveMediaUrl(url) ?? ""}
                            alt={`Event gallery ${idx + 1}`}
                            className="h-20 w-full rounded object-cover"
                          />
                          <div className="mt-1 flex items-center justify-between gap-1 px-0.5">
                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveGalleryImage(idx, -1)}
                                title="Move left"
                                className="rounded p-0.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                              >
                                <ChevronLeft className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === galleryUrls.length - 1}
                                onClick={() => moveGalleryImage(idx, 1)}
                                title="Move right"
                                className="rounded p-0.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                              >
                                <ChevronRight className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <button
                              type="button"
                              title="Remove image"
                              onClick={() =>
                                setGalleryUrls((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="rounded p-0.5 text-destructive hover:bg-destructive/10"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Promotional Video Link */}
                <div className="space-y-1.5 border-t pt-4 sm:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label htmlFor="promo_video_url" className="inline-flex items-center gap-1.5">
                      <Film className="h-4 w-4 text-primary" />
                      Promotional Video Link (optional)
                    </Label>
                    {parsedPromoPreview && !errors.promo_video_url && (
                      <Badge variant="secondary" className="text-[11px]">
                        {parsedPromoPreview.kind === "iframe"
                          ? `${parsedPromoPreview.provider} Embed Ready`
                          : parsedPromoPreview.kind === "video"
                            ? "Direct Video Player Ready"
                            : "External Video Card Ready"}
                      </Badge>
                    )}
                  </div>
                  <Input
                    id="promo_video_url"
                    type="url"
                    maxLength={500}
                    className="bg-white"
                    aria-invalid={Boolean(errors.promo_video_url)}
                    placeholder="https://www.youtube.com/watch?v=... or https://vimeo.com/..."
                    {...register("promo_video_url")}
                  />
                  {errors.promo_video_url ? (
                    <p className="text-xs text-destructive">{errors.promo_video_url.message}</p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Supports YouTube, Vimeo, direct MP4/WebM URLs, or any HTTPS video showcase link.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-3">
                {isEditing ? (
                  <>
                    <Button
                      type="submit"
                      variant="outline"
                      disabled={isSubmitting || uploadingField !== null}
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Save className="h-4 w-4" />
                          Save Details
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      disabled={isSubmitting || uploadingField !== null}
                      onClick={() => void handleSubmit((vals) => onSubmitDetails(vals, true))()}
                    >
                      Save &amp; Next
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </>
                ) : (
                  <Button type="submit" disabled={isSubmitting || uploadingField !== null}>
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      <>
                        Create Event &amp; Next
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
        </div>
      )}
    </AppShell>
  );
}
