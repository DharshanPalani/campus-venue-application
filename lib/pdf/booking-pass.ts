import "server-only";

/**
 * Booking pass PDF.
 *
 * The pass is what a requester shows at the venue gate, so it is generated on
 * the server from the authoritative booking row (never from client input) and
 * carries a QR code that links back to the tracking page.
 *
 * `pdf-lib` is imported as a value (not a type) because we embed the standard
 * Helvetica fonts, which keeps the output small and avoids shipping font files.
 */
import { PDFDocument, StandardFonts, rgb, type Color, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";

import { APP_URL, COLLEGE } from "@/lib/config";
import {
  DATE_FORMATS,
  durationMinutes,
  formatInstant,
  humanDuration,
} from "@/lib/time";
import { BOOKING_STATUS_LABELS, type BookingDetail, type BookingStatus } from "@/types/domain";

const PAGE_WIDTH = 595.28; // A4 portrait, in points
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

const COLOR = {
  ink: rgb(0.06, 0.09, 0.16),
  body: rgb(0.21, 0.25, 0.32),
  muted: rgb(0.45, 0.49, 0.55),
  line: rgb(0.85, 0.87, 0.9),
  brand: rgb(0.05, 0.35, 0.5),
  headerText: rgb(1, 1, 1),
  ok: rgb(0.06, 0.47, 0.3),
  warn: rgb(0.72, 0.45, 0.06),
  bad: rgb(0.68, 0.15, 0.15),
  panel: rgb(0.96, 0.97, 0.98),
} as const;

const STATUS_COLOR: Record<BookingStatus, Color> = {
  APPROVED: COLOR.ok,
  PENDING: COLOR.warn,
  REJECTED: COLOR.bad,
  CANCELLED: COLOR.muted,
};

export interface BookingPassOptions {
  /** Where the QR code points. Defaults to the public tracking page. */
  verificationUrl?: string;
  /** Omit the QR block (e.g. for an email attachment that strips images). */
  includeQr?: boolean;
}

/** Helvetica only encodes WinAnsi, so exotic glyphs are folded away first. */
function sanitize(value: string): string {
  return value
    .replace(/[\u2018\u2019\u201B]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[\u00A0\u2007\u202F]/g, " ")
    .replace(/[\u2022\u25CF]/g, "-")
    // Anything outside Latin-1 cannot be drawn with the standard fonts.
    .replace(/[^\u0020-\u00FF]/g, "?")
    .replace(/\s+/g, " ")
    .trim();
}

/** Greedy word wrap that respects the font metrics of the target size. */
function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = sanitize(text).split(" ").filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    // A single word longer than the column is hard split so it never overflows.
    if (font.widthOfTextAtSize(word, size) <= maxWidth) {
      line = word;
      continue;
    }
    let chunk = "";
    for (const character of word) {
      if (font.widthOfTextAtSize(chunk + character, size) > maxWidth) {
        lines.push(chunk);
        chunk = character;
      } else {
        chunk += character;
      }
    }
    line = chunk;
  }
  if (line) lines.push(line);
  return lines;
}

export function bookingPassFilename(booking: Pick<BookingDetail, "reference">): string {
  return `venue-pass-${booking.reference.toLowerCase()}.pdf`;
}

interface Fonts {
  regular: PDFFont;
  bold: PDFFont;
}

interface Cursor {
  y: number;
}

function drawHeader(page: PDFPage, fonts: Fonts, booking: BookingDetail): void {
  const headerHeight = 92;
  page.drawRectangle({
    x: 0,
    y: PAGE_HEIGHT - headerHeight,
    width: PAGE_WIDTH,
    height: headerHeight,
    color: COLOR.brand,
  });

  page.drawText(sanitize(COLLEGE.name), {
    x: MARGIN,
    y: PAGE_HEIGHT - 44,
    size: 17,
    font: fonts.bold,
    color: COLOR.headerText,
  });
  page.drawText("Venue booking pass", {
    x: MARGIN,
    y: PAGE_HEIGHT - 64,
    size: 11,
    font: fonts.regular,
    color: rgb(0.85, 0.93, 0.96),
  });

  if (COLLEGE.address) {
    page.drawText(sanitize(COLLEGE.address), {
      x: MARGIN,
      y: PAGE_HEIGHT - 80,
      size: 8.5,
      font: fonts.regular,
      color: rgb(0.8, 0.9, 0.94),
    });
  }

  // Status pill, right aligned inside the header band.
  const label = sanitize(BOOKING_STATUS_LABELS[booking.status].toUpperCase());
  const size = 9;
  const padding = 9;
  const width = fonts.bold.widthOfTextAtSize(label, size) + padding * 2;
  const x = PAGE_WIDTH - MARGIN - width;
  page.drawRectangle({
    x,
    y: PAGE_HEIGHT - 58,
    width,
    height: 22,
    color: rgb(1, 1, 1),
  });
  page.drawText(label, {
    x: x + padding,
    y: PAGE_HEIGHT - 51,
    size,
    font: fonts.bold,
    color: STATUS_COLOR[booking.status],
  });
}

function drawSectionTitle(
  page: PDFPage,
  fonts: Fonts,
  cursor: Cursor,
  title: string,
): void {
  page.drawText(sanitize(title.toUpperCase()), {
    x: MARGIN,
    y: cursor.y,
    size: 8.5,
    font: fonts.bold,
    color: COLOR.muted,
  });
  cursor.y -= 6;
  page.drawLine({
    start: { x: MARGIN, y: cursor.y },
    end: { x: PAGE_WIDTH - MARGIN, y: cursor.y },
    thickness: 0.7,
    color: COLOR.line,
  });
  cursor.y -= 18;
}

/** A label/value pair; long values wrap and push the cursor down. */
function drawRow(
  page: PDFPage,
  fonts: Fonts,
  cursor: Cursor,
  label: string,
  value: string,
  options: { labelWidth?: number; size?: number } = {},
): void {
  const size = options.size ?? 10.5;
  const labelWidth = options.labelWidth ?? 110;
  const valueX = MARGIN + labelWidth;
  const maxWidth = PAGE_WIDTH - MARGIN - valueX;

  page.drawText(sanitize(label), {
    x: MARGIN,
    y: cursor.y,
    size,
    font: fonts.regular,
    color: COLOR.muted,
  });

  const lines = wrapText(value || "—", fonts.regular, size, maxWidth);
  for (const [index, line] of lines.entries()) {
    page.drawText(line, {
      x: valueX,
      y: cursor.y - index * (size + 3),
      size,
      font: fonts.regular,
      color: COLOR.body,
    });
  }
  cursor.y -= Math.max(1, lines.length) * (size + 3) + 6;
}


const ROW_SIZE = 10.5;
const ROW_LABEL_WIDTH = 110;

interface PassSection {
  title: string;
  rows: { label: string; value: string }[];
}

/**
 * A booking that could not fit the remaining space continues on a fresh page,
 * so a long purpose or a long list of requirements never gets clipped.
 */
async function ensureSpace(
  pdf: PDFDocument,
  page: PDFPage,
  fonts: Fonts,
  cursor: Cursor,
  needed: number,
): Promise<PDFPage> {
  if (cursor.y - needed >= 236) return page;

  const next = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  next.drawText(sanitize(`${COLLEGE.name} — venue booking pass (continued)`), {
    x: MARGIN,
    y: PAGE_HEIGHT - 60,
    size: 10,
    font: fonts.bold,
    color: COLOR.brand,
  });
  cursor.y = PAGE_HEIGHT - 88;
  return next;
}

/** Everything the pass shows, in display order. */
function sectionsFor(booking: BookingDetail, timeZone: string): PassSection[] {
  return [
    {
      title: "Booking details",
      rows: [
        {
          label: "Reference",
          value: booking.reference,
        },
        { label: "Status", value: BOOKING_STATUS_LABELS[booking.status] },
        { label: "Venue", value: booking.venue_name },
        { label: "Location", value: booking.venue_location || "Campus" },
        {
          label: "Date",
          value: formatInstant(booking.effective_start, timeZone, DATE_FORMATS.dayLong),
        },
        {
          label: "Time",
          value: `${formatInstant(booking.effective_start, timeZone, DATE_FORMATS.time)} – ${formatInstant(
            booking.effective_end,
            timeZone,
            DATE_FORMATS.time,
          )}`,
        },
        {
          label: "Duration",
          value: humanDuration(durationMinutes(booking.effective_start, booking.effective_end)),
        },
        { label: "Attendees", value: `${booking.attendee_count} (capacity ${booking.venue_capacity})` },
        { label: "Event title", value: booking.title || booking.purpose },
        { label: "Department event ID", value: booking.department_event_id || "-" },
        { label: "Event level", value: booking.event_level_name || "-" },
        { label: "Event type", value: booking.event_type_name || "-" },
        { label: "Purpose", value: booking.purpose },
      ],
    },
    {
      title: "Requested by",
      rows: [
        { label: "Name", value: booking.requester_name },
        { label: "Department", value: booking.requester_department || booking.department || "-" },
        { label: "Email", value: booking.requester_email },
        { label: "Phone", value: booking.contact_phone || "-" },
      ],
    },
    ...(booking.requirements || booking.notes
      ? [
          {
            title: "Notes",
            rows: [
              ...(booking.requirements
                ? [{ label: "Requirements", value: booking.requirements }]
                : []),
              ...(booking.notes ? [{ label: "Requester note", value: booking.notes }] : []),
            ],
          },
        ]
      : []),
    ...(booking.status === "REJECTED" || booking.status === "CANCELLED"
      ? [
          {
            title: "Decision",
            rows: [
              { label: "Handled by", value: booking.reviewed_by_name ?? "Campus office" },
              { label: "Reason", value: booking.decision_reason ?? "-" },
            ],
          },
        ]
      : []),
  ];
}


/**
 * Renders the pass. Pure function of the booking row + config, so it can be
 * called from a route handler, a server action or a script.
 */
export async function renderBookingPass(
  booking: BookingDetail,
  options: BookingPassOptions = {},
): Promise<Uint8Array> {
  const timeZone = COLLEGE.timeZone;
  const pdf = await PDFDocument.create();
  const fonts: Fonts = {
    regular: await pdf.embedFont(StandardFonts.Helvetica),
    bold: await pdf.embedFont(StandardFonts.HelveticaBold),
  };

  pdf.setTitle(`Venue booking pass ${booking.reference}`);
  pdf.setAuthor(COLLEGE.name);
  pdf.setSubject(`Venue booking ${booking.reference} — ${booking.venue_name}`);
  pdf.setCreator(`${COLLEGE.shortName} campus venue booking`);
  pdf.setCreationDate(new Date());

  let page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  const cursor: Cursor = { y: PAGE_HEIGHT - 92 - 34 };
  drawHeader(page, fonts, booking);

  page.drawText(sanitize(booking.reference), {
    x: MARGIN,
    y: cursor.y,
    size: 24,
    font: fonts.bold,
    color: COLOR.ink,
  });
  page.drawText(
    sanitize(`Requested ${formatInstant(booking.created_at, timeZone, DATE_FORMATS.dateTime)}`),
    { x: MARGIN, y: cursor.y - 18, size: 9, font: fonts.regular, color: COLOR.muted },
  );
  cursor.y -= 42;
  page.drawLine({
    start: { x: MARGIN, y: cursor.y },
    end: { x: PAGE_WIDTH - MARGIN, y: cursor.y },
    thickness: 1,
    color: COLOR.line,
  });
  cursor.y -= 26;

  for (const section of sectionsFor(booking, timeZone)) {
    page = await ensureSpace(pdf, page, fonts, cursor, 66);
    drawSectionTitle(page, fonts, cursor, section.title);

    for (const row of section.rows) {
      const lines = wrapText(
        row.value || "-",
        fonts.regular,
        ROW_SIZE,
        PAGE_WIDTH - MARGIN - (MARGIN + ROW_LABEL_WIDTH),
      );
      page = await ensureSpace(
        pdf,
        page,
        fonts,
        cursor,
        Math.max(1, lines.length) * (ROW_SIZE + 3) + 8,
      );
      drawRow(page, fonts, cursor, row.label, row.value, {
        labelWidth: ROW_LABEL_WIDTH,
        size: ROW_SIZE,
      });
    }
    cursor.y -= 12;
  }

  // QR + verification block, kept together at the bottom of the last page.
  page = await ensureSpace(pdf, page, fonts, cursor, 190);
  const qrSize = 104;
  const verificationUrl =
    options.verificationUrl ?? `${APP_URL}/bookings/track?reference=${booking.reference}`;

  if (options.includeQr !== false) {
    const png = await QRCode.toBuffer(verificationUrl, {
      type: "png",
      width: 320,
      margin: 1,
      errorCorrectionLevel: "M",
    });
    const image = await pdf.embedPng(png);
    page.drawImage(image, { x: MARGIN, y: cursor.y - qrSize, width: qrSize, height: qrSize });
  }

  const textX = MARGIN + (options.includeQr === false ? 0 : qrSize + 20);
  const textWidth = PAGE_WIDTH - MARGIN - textX;
  page.drawText("Scan to verify this pass", {
    x: textX,
    y: cursor.y - 4,
    size: 10.5,
    font: fonts.bold,
    color: COLOR.ink,
  });
  for (const [index, line] of wrapText(verificationUrl, fonts.regular, 9, textWidth).entries()) {
    page.drawText(line, {
      x: textX,
      y: cursor.y - 22 - index * 12,
      size: 9,
      font: fonts.regular,
      color: COLOR.brand,
    });
  }
  cursor.y -= qrSize + 18;

  page.drawLine({
    start: { x: MARGIN, y: cursor.y },
    end: { x: PAGE_WIDTH - MARGIN, y: cursor.y },
    thickness: 0.7,
    color: COLOR.line,
  });
  page.drawText(
    sanitize(
      `${COLLEGE.shortName} venue pass ${booking.reference} · generated ${formatInstant(
        new Date(),
        timeZone,
        DATE_FORMATS.dateTimeLong,
      )}`,
    ),
    { x: MARGIN, y: cursor.y - 16, size: 8, font: fonts.regular, color: COLOR.muted },
  );

  return pdf.save();
}
