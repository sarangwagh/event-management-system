import { X } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

type AlertBannerVariant = "error" | "success" | "warning" | "info";

const VARIANT_CLASSES: Record<AlertBannerVariant, string> = {
  error: "border-destructive/40 bg-destructive/10 text-destructive",
  success: "border-emerald-300 bg-emerald-50 text-emerald-800",
  warning: "border-amber-300 bg-amber-50 text-amber-800",
  info: "border-slate-300 bg-slate-50 text-slate-800",
};

interface AlertBannerProps {
  message?: ReactNode;
  variant?: AlertBannerVariant;
  onDismiss?: () => void;
  autoDismissMs?: number;
  className?: string;
}

export function AlertBanner({
  message,
  variant = "error",
  onDismiss,
  autoDismissMs = 5000,
  className,
}: AlertBannerProps) {
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    if (!message || !onDismissRef.current || autoDismissMs <= 0) return;
    const timer = window.setTimeout(() => {
      onDismissRef.current?.();
    }, autoDismissMs);
    return () => window.clearTimeout(timer);
  }, [message, autoDismissMs]);

  if (!message) return null;

  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start justify-between gap-3 rounded-md border px-4 py-2.5 text-sm",
        VARIANT_CLASSES[variant],
        className
      )}
    >
      <div className="min-w-0 flex-1">{message}</div>
      {onDismiss && (
        <button
          type="button"
          aria-label="Dismiss message"
          onClick={onDismiss}
          className="shrink-0 rounded p-0.5 opacity-75 transition-opacity hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
