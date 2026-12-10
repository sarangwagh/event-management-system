import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Film,
  Images,
  Play,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { resolveMediaUrl } from "@/api/client";
import type { LandingTemplateId } from "@/types/landing";

type ParsedVideoSource =
  | { kind: "iframe"; embedUrl: string; provider: "YouTube" | "Vimeo" }
  | { kind: "video"; src: string }
  | { kind: "link"; href: string; host: string };

export function parsePromoVideoSource(rawUrl: string | null | undefined): ParsedVideoSource | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");

  // YouTube (watch?v=, youtu.be/, shorts/, embed/)
  if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
    let videoId = parsed.searchParams.get("v");
    if (!videoId && parsed.pathname.startsWith("/shorts/")) {
      videoId = parsed.pathname.split("/")[2] ?? null;
    } else if (!videoId && parsed.pathname.startsWith("/embed/")) {
      videoId = parsed.pathname.split("/")[2] ?? null;
    }
    if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return {
        kind: "iframe",
        embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`,
        provider: "YouTube",
      };
    }
  }
  if (host === "youtu.be") {
    const videoId = parsed.pathname.replace(/^\//, "").split("/")[0];
    if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return {
        kind: "iframe",
        embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`,
        provider: "YouTube",
      };
    }
  }

  // Vimeo (vimeo.com/<id> or player.vimeo.com/video/<id>)
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const match = parsed.pathname.match(/\/(?:video\/)?(\d{5,15})/);
    if (match?.[1]) {
      return {
        kind: "iframe",
        embedUrl: `https://player.vimeo.com/video/${match[1]}`,
        provider: "Vimeo",
      };
    }
  }

  // Direct HTML5 video file
  if (/\.(mp4|webm|ogg)$/i.test(parsed.pathname)) {
    return { kind: "video", src: trimmed };
  }

  return { kind: "link", href: trimmed, host };
}

function SectionHeading({
  title,
  eyebrow,
  numberPrefix,
  primaryColor,
  accentColor,
  isDark,
  templateId,
  icon: Icon,
}: {
  title: string;
  eyebrow: string;
  numberPrefix?: string;
  primaryColor: string;
  accentColor: string;
  isDark: boolean;
  templateId: LandingTemplateId;
  icon: typeof Images;
}) {
  if (templateId === "spotlight") {
    return (
      <div className="text-center">
        <span
          className="inline-block rounded-full px-3 py-0.5 text-[10px] font-bold uppercase tracking-widest text-white"
          style={{ backgroundColor: accentColor }}
        >
          {eyebrow}
        </span>
        <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h2>
        <div
          className="mx-auto mt-3 h-1 w-14 rounded-full"
          style={{ backgroundColor: primaryColor }}
        />
      </div>
    );
  }

  if (templateId === "editorial") {
    return (
      <div
        className={`flex items-baseline gap-3 border-b pb-2.5 ${
          isDark ? "border-slate-800" : "border-slate-200"
        }`}
      >
        {numberPrefix && (
          <span className="font-mono text-sm font-bold" style={{ color: primaryColor }}>
            {numberPrefix} /
          </span>
        )}
        <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">{title}</h2>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <span
        className="h-6 w-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: accentColor }}
      />
      <Icon className="h-4 w-4 shrink-0" style={{ color: accentColor }} />
      <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2>
    </div>
  );
}

export function EventMediaShowcase({
  eventName,
  galleryUrls = [],
  promoVideoUrl,
  primaryColor,
  accentColor,
  isDark,
  templateId,
  editorialStartIndex,
}: {
  eventName: string;
  galleryUrls?: string[];
  promoVideoUrl?: string | null;
  primaryColor: string;
  accentColor: string;
  isDark: boolean;
  templateId: LandingTemplateId;
  editorialStartIndex?: number;
}) {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const resolvedImages = galleryUrls
    .map((u) => resolveMediaUrl(u))
    .filter((u): u is string => Boolean(u));
  const parsedVideo = parsePromoVideoSource(promoVideoUrl);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIdx(null);
      else if (e.key === "ArrowLeft") {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev - 1 + resolvedImages.length) % resolvedImages.length
        );
      } else if (e.key === "ArrowRight") {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev + 1) % resolvedImages.length
        );
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [lightboxIdx, resolvedImages.length]);

  if (!parsedVideo && resolvedImages.length === 0) return null;

  const cardSurface = isDark
    ? "border-slate-800 bg-slate-900/80 text-slate-100"
    : "border-slate-200/90 bg-white text-slate-900 shadow-sm";
  const mutedText = isDark ? "text-slate-300" : "text-slate-600";
  const radiusClass =
    templateId === "editorial"
      ? "rounded-xl"
      : templateId === "spotlight"
        ? "rounded-3xl"
        : "rounded-2xl";

  let indexCursor = editorialStartIndex ?? 1;
  const videoPrefix = String(indexCursor).padStart(2, "0");
  if (parsedVideo) indexCursor += 1;
  const galleryPrefix = String(indexCursor).padStart(2, "0");

  return (
    <div id="event-media" className="scroll-mt-20 space-y-12">
      {parsedVideo && (
        <section className="space-y-4">
          <SectionHeading
            title="Event Promo Video"
            eyebrow="Watch Preview"
            numberPrefix={videoPrefix}
            primaryColor={primaryColor}
            accentColor={accentColor}
            isDark={isDark}
            templateId={templateId}
            icon={Film}
          />

          <div className={`overflow-hidden border p-3 sm:p-4 ${radiusClass} ${cardSurface}`}>
            {parsedVideo.kind === "iframe" ? (
              <div className="aspect-video w-full overflow-hidden rounded-xl bg-slate-950">
                <iframe
                  src={parsedVideo.embedUrl}
                  title={`${eventName} promotional video`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              </div>
            ) : parsedVideo.kind === "video" ? (
              <video
                src={parsedVideo.src}
                controls
                playsInline
                className="aspect-video w-full rounded-xl bg-slate-950 object-contain"
              />
            ) : (
              <div className="flex flex-col items-start justify-between gap-4 rounded-xl bg-slate-950 p-6 text-white sm:flex-row sm:items-center sm:p-8">
                <div className="flex items-center gap-4">
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-lg"
                    style={{ backgroundColor: primaryColor }}
                  >
                    <Play className="h-5 w-5 fill-current" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Promotional Video · {parsedVideo.host}
                    </p>
                    <p className="mt-0.5 text-base font-bold sm:text-lg">
                      Watch official highlight reel for {eventName}
                    </p>
                  </div>
                </div>
                <a
                  href={parsedVideo.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white shadow-md transition-opacity hover:opacity-90"
                  style={{ backgroundColor: primaryColor }}
                >
                  Watch Video
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>
            )}
          </div>
        </section>
      )}

      {resolvedImages.length > 0 && (
        <section className="space-y-4">
          <SectionHeading
            title="Event Gallery"
            eyebrow="Highlights & Moments"
            numberPrefix={galleryPrefix}
            primaryColor={primaryColor}
            accentColor={accentColor}
            isDark={isDark}
            templateId={templateId}
            icon={Images}
          />

          <div className={templateId === "editorial" ? "event-grid-2" : "event-grid-3"}>
            {resolvedImages.map((src, idx) => (
              <button
                key={`${src}-${idx}`}
                type="button"
                onClick={() => setLightboxIdx(idx)}
                className={`group relative overflow-hidden border text-left transition-all hover:-translate-y-0.5 hover:shadow-lg ${radiusClass} ${cardSurface}`}
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-slate-100">
                  <img
                    src={src}
                    alt={`${eventName} photo ${idx + 1}`}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="flex items-center justify-between px-3.5 py-2 text-xs">
                  <span className="font-medium">Photo {idx + 1}</span>
                  <span className={mutedText}>Click to expand</span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {lightboxIdx !== null &&
        resolvedImages[lightboxIdx] &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-sm"
            onClick={() => setLightboxIdx(null)}
          >
            <div
              className="relative flex max-h-[90vh] w-full max-w-4xl flex-col items-center gap-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex w-full items-center justify-between text-white">
                <span className="text-sm font-semibold">
                  {eventName} · Photo {lightboxIdx + 1} of {resolvedImages.length}
                </span>
                <button
                  type="button"
                  aria-label="Close photo preview"
                  onClick={() => setLightboxIdx(null)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="relative flex w-full items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-black/40">
                <img
                  src={resolvedImages[lightboxIdx]}
                  alt={`${eventName} gallery ${lightboxIdx + 1}`}
                  className="max-h-[75vh] w-auto max-w-full object-contain"
                />

                {resolvedImages.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous photo"
                      onClick={() =>
                        setLightboxIdx(
                          (lightboxIdx - 1 + resolvedImages.length) % resolvedImages.length
                        )
                      }
                      className="absolute left-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-slate-950/70 text-white hover:bg-slate-900"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next photo"
                      onClick={() => setLightboxIdx((lightboxIdx + 1) % resolvedImages.length)}
                      className="absolute right-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-slate-950/70 text-white hover:bg-slate-900"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
