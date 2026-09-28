/**
 * Presentation helpers for the UI layer.
 *
 * Instants are formatted with `lib/time.ts` (timezone aware). Calendar *day
 * keys* (`yyyy-MM-dd`) are formatted by pure string maths instead: turning a day
 * key into a `Date` and formatting it in the browser's timezone would shift the
 * day for anyone west of UTC, which is exactly the bug the booking calendar
 * cannot afford.
 */
import { COLLEGE } from "@/lib/config";
import { DATE_FORMATS, formatInstant, humanDuration, minutesOfDay } from "@/lib/time";

const TZ = COLLEGE.timeZone;

const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const MONTHS_SHORT = MONTHS_LONG.map((month) => month.slice(0, 3));

function partsOfDayKey(dayKey: string): { year: number; month: number; day: number; weekdayIndex: number } {
  const [year, month, day] = dayKey.split("-").map(Number);
  const utc = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));
  return {
    year: year ?? 1970,
    month: month ?? 1,
    day: day ?? 1,
    weekdayIndex: utc.getUTCDay(),
  };
}

/** "2026-03-04" -> "Wednesday, 4 March 2026" (style: long | medium | short). */
export function formatDayKey(dayKey: string, style: "long" | "medium" | "short" = "long"): string {
  const { year, month, day, weekdayIndex } = partsOfDayKey(dayKey);
  if (style === "long") {
    return `${WEEKDAYS_LONG[weekdayIndex]}, ${day} ${MONTHS_LONG[month - 1]} ${year}`;
  }
  if (style === "medium") {
    return `${WEEKDAYS_SHORT[weekdayIndex]}, ${day} ${MONTHS_SHORT[month - 1]} ${year}`;
  }
  return `${day} ${MONTHS_SHORT[month - 1]}`;
}

/** "2026-03-04" -> "Mar 2026" */
export function formatMonthKey(monthKey: string): string {
  const [year, month] = monthKey.split("-").map(Number);
  return `${MONTHS_LONG[(month ?? 1) - 1]} ${year ?? ""}`.trim();
}

export function weekdayShortOfDayKey(dayKey: string): string {
  return WEEKDAYS_SHORT[partsOfDayKey(dayKey).weekdayIndex]!;
}

export function dayNumberOfDayKey(dayKey: string): number {
  return partsOfDayKey(dayKey).day;
}

/** "14:00" -> "2:00 PM" — used wherever a venue's opening hours are shown. */
export function formatClockLabel(time: string): string {
  const total = minutesOfDay(time);
  const hours24 = Math.floor(total / 60) % 24;
  const minutes = String(total % 60).padStart(2, "0");
  const suffix = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${minutes} ${suffix}`;
}

/** 30 -> "30 min", 90 -> "1 hr 30 min" */
export function slotLabel(minutes: number): string {
  return humanDuration(minutes);
}

/** UTC instant -> "4 Mar 2026, 10:30 AM" in the college timezone. */
export function formatStamp(value: Date | string | null | undefined): string {
  return formatInstant(value, TZ, DATE_FORMATS.stamp);
}

/** UTC instant -> "10:30 AM" in the college timezone. */
export function formatTimeOfDay(value: Date | string | null | undefined): string {
  return formatInstant(value, TZ, DATE_FORMATS.time);
}

/** UTC instants -> "10:30 AM – 12:00 PM". */
export function formatTimeRange(
  start: Date | string | null | undefined,
  end: Date | string | null | undefined,
): string {
  if (!start || !end) return "—";
  return `${formatTimeOfDay(start)} – ${formatTimeOfDay(end)}`;
}

/** UTC instant -> college-local "yyyy-MM-dd" for date inputs and links. */
export function dayKeyOf(value: Date | string): string {
  return formatInstant(value, TZ, "yyyy-MM-dd");
}

/** UTC instant -> "HH:mm" wall clock in the college timezone. */
export function clockOf(value: Date | string): string {
  return formatInstant(value, TZ, DATE_FORMATS.clock);
}
