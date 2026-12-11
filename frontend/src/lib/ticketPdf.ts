import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import type { RegistrationConfirmation } from "@/types/public";

type RgbTuple = [number, number, number];

function parseHexToRgb(hex: string | undefined | null, fallback: RgbTuple): RgbTuple {
  if (!hex) return fallback;
  const normalized = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return fallback;
  return [
    Number.parseInt(normalized.slice(0, 2), 16),
    Number.parseInt(normalized.slice(2, 4), 16),
    Number.parseInt(normalized.slice(4, 6), 16),
  ];
}

function formatReadableDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatModeLabel(mode: string): string {
  return mode
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/** Compact check-in identifier encoded inside the ticket QR code (no confidential PII or public receipt URL). */
export function buildTicketQrValue(confirmation: RegistrationConfirmation): string {
  return confirmation.registration_code;
}

/** Generate a crisp high-contrast PNG data URL for the confirmation QR code. */
export async function generateTicketQrDataUrl(qrValue: string): Promise<string> {
  return QRCode.toDataURL(qrValue, {
    width: 360,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: "#0f172a",
      light: "#ffffff",
    },
  });
}

interface DownloadTicketPdfParams {
  confirmation: RegistrationConfirmation;
  organizationName?: string | null;
  primaryColor?: string | null;
  accentColor?: string | null;
}

/** Render and trigger download of a branded A4 PDF event ticket containing the scannable QR pass. */
export async function downloadTicketQrPdf({
  confirmation,
  organizationName,
  primaryColor,
  accentColor,
}: DownloadTicketPdfParams): Promise<void> {
  const qrValue = buildTicketQrValue(confirmation);
  const qrDataUrl = await generateTicketQrDataUrl(qrValue);

  const primaryRgb = parseHexToRgb(primaryColor ?? confirmation.primary_color, [16, 185, 129]);
  const accentRgb = parseHexToRgb(accentColor ?? confirmation.accent_color, [15, 118, 110]);
  const hostName = organizationName || confirmation.organization_name || "Event Organizer";

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const cardX = 14;
  const cardWidth = pageWidth - cardX * 2; // 182mm
  const cardTop = 16;

  // Soft outer canvas background
  doc.setFillColor(248, 250, 252);
  doc.rect(0, 0, pageWidth, doc.internal.pageSize.getHeight(), "F");

  // Branded ticket header banner
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  const titleLines = doc.splitTextToSize(confirmation.event_name, cardWidth - 20) as string[];
  const headerHeight = 24 + titleLines.length * 7;

  doc.setFillColor(...primaryRgb);
  doc.roundedRect(cardX, cardTop, cardWidth, headerHeight, 4, 4, "F");
  // Square off bottom corners of banner so it sits flush with body card
  doc.rect(cardX, cardTop + headerHeight - 4, cardWidth, 4, "F");

  // Badge pill in header
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(cardX + 10, cardTop + 7, 52, 6.2, 3, 3, "F");
  doc.setTextColor(...primaryRgb);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text("FREE EVENT PASS  •  CONFIRMED", cardX + 36, cardTop + 11.1, { align: "center" });

  // Event Title & Host
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text(titleLines, cardX + 10, cardTop + 20.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(`Hosted by ${hostName}`, cardX + 10, cardTop + headerHeight - 5.5);

  // Accent divider bar
  const accentTop = cardTop + headerHeight;
  doc.setFillColor(...accentRgb);
  doc.rect(cardX, accentTop, cardWidth, 2, "F");

  // White ticket pass body
  const bodyTop = accentTop + 2;
  const leftWidth = 114;
  const stubX = cardX + leftWidth;
  const stubWidth = cardWidth - leftWidth;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  const venueLabel = `${formatModeLabel(confirmation.mode)} — ${confirmation.venue}`;
  const venueLines = doc.splitTextToSize(venueLabel, leftWidth - 20) as string[];
  const bodyHeight = Math.max(82, 72 + venueLines.length * 4.5);

  doc.setFillColor(255, 255, 255);
  doc.roundedRect(cardX, bodyTop, cardWidth, bodyHeight, 4, 4, "F");
  doc.rect(cardX, bodyTop, cardWidth, 4, "F");

  // Outer card border
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.roundedRect(cardX, cardTop, cardWidth, headerHeight + 2 + bodyHeight, 4, 4, "S");

  // Left Pass Details
  let cursorY = bodyTop + 11;
  const leftPadX = cardX + 10;

  doc.setTextColor(100, 116, 139);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text("ATTENDEE", leftPadX, cursorY);
  cursorY += 5;
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(confirmation.participant_name, leftPadX, cursorY);
  if (confirmation.participant_email) {
    cursorY += 4.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(confirmation.participant_email, leftPadX, cursorY);
  }

  cursorY += 9;
  doc.setTextColor(100, 116, 139);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text("TICKET CATEGORY", leftPadX, cursorY);
  cursorY += 5;
  doc.setTextColor(...primaryRgb);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text(`${confirmation.ticket_category_name} (Free Pass)`, leftPadX, cursorY);

  cursorY += 9;
  doc.setTextColor(100, 116, 139);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text("DATE & TIME", leftPadX, cursorY);
  cursorY += 5;
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(
    `${formatReadableDate(confirmation.event_date)}  •  ${confirmation.start_time} – ${confirmation.end_time}`,
    leftPadX,
    cursorY
  );

  cursorY += 9;
  doc.setTextColor(100, 116, 139);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text("VENUE / FORMAT", leftPadX, cursorY);
  cursorY += 5;
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(venueLines, leftPadX, cursorY);

  // Dashed ticket tear line + semicircular notches
  doc.setDrawColor(203, 213, 225);
  doc.setLineDashPattern([2, 2], 0);
  doc.line(stubX, bodyTop + 5, stubX, bodyTop + bodyHeight - 5);
  doc.setLineDashPattern([], 0);

  doc.setFillColor(248, 250, 252);
  doc.circle(stubX, bodyTop, 3, "F");
  doc.circle(stubX, bodyTop + bodyHeight, 3, "F");

  // Right QR Stub
  const qrSize = 46;
  const qrX = stubX + (stubWidth - qrSize) / 2;
  const qrY = bodyTop + 9;
  const stubCenterX = stubX + stubWidth / 2;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(qrX - 3, qrY - 3, qrSize + 6, qrSize + 6, 3, 3, "FD");
  doc.addImage(qrDataUrl, "PNG", qrX, qrY, qrSize, qrSize);

  doc.setTextColor(15, 23, 42);
  doc.setFont("courier", "bold");
  doc.setFontSize(10);
  doc.text(confirmation.registration_code, stubCenterX, qrY + qrSize + 10, { align: "center" });

  doc.setTextColor(100, 116, 139);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text("Present QR or Ticket ID at check-in", stubCenterX, qrY + qrSize + 15, {
    align: "center",
  });

  // Submitted Registration Details Section below ticket card
  const entries = Object.entries(confirmation.form_responses || {});
  let sectionTop = bodyTop + bodyHeight + 12;

  if (entries.length > 0) {
    doc.setTextColor(100, 116, 139);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text("REGISTRATION SUMMARY", cardX, sectionTop);
    sectionTop += 4;

    const rowsToRender = entries.slice(0, 10);
    const rowTopStart = sectionTop;
    const preparedRows = rowsToRender.map(([, entry]) => {
      const valueText =
        entry.field_type === "file_upload"
          ? entry.value
            ? `${entry.file_name || "Attachment"} (Uploaded)`
            : "—"
          : Array.isArray(entry.value)
            ? entry.value.join(", ")
            : String(entry.value || "—");
      const wrappedVal = doc.splitTextToSize(valueText || "—", cardWidth - 75) as string[];
      return {
        label: entry.label,
        lines: wrappedVal,
        height: Math.max(8, wrappedVal.length * 4.5 + 3.5),
      };
    });

    const summaryBoxHeight = preparedRows.reduce((acc, r) => acc + r.height, 4);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(cardX, rowTopStart, cardWidth, summaryBoxHeight, 3, 3, "FD");

    let rowY = rowTopStart + 6;
    preparedRows.forEach((row, index) => {
      if (index > 0) {
        doc.setDrawColor(241, 245, 249);
        doc.line(cardX + 6, rowY - 4, cardX + cardWidth - 6, rowY - 4);
      }
      doc.setTextColor(100, 116, 139);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.text(row.label.slice(0, 32), cardX + 8, rowY);

      doc.setTextColor(15, 23, 42);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.text(row.lines, cardX + 68, rowY);
      rowY += row.height;
    });

    sectionTop = rowTopStart + summaryBoxHeight + 10;
  }

  // Footer note (no reusable public URL to protect participant privacy)
  doc.setTextColor(100, 116, 139);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(
    `Pass ID: ${confirmation.registration_code}  •  Hosted by ${hostName}`,
    cardX,
    Math.min(sectionTop, 282)
  );

  const safeSlug = confirmation.event_slug.replace(/[^a-zA-Z0-9_-]+/g, "-");
  const safeCode = confirmation.registration_code.replace(/[^a-zA-Z0-9_-]+/g, "-");
  doc.save(`${safeSlug}-${safeCode}-ticket.pdf`);
}
