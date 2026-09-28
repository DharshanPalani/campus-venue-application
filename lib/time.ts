/**
 * Timezone-aware date helpers.
 *
 * Every instant stored in PostgreSQL is UTC. Anything a human reads or picks is
 * expressed in the college's timezone (`COLLEGE.timeZone`), which is passed in
 * explicitly so the same helpers can run on the server and in the browser.
 */
import { addDays, addMinutes, differenceInMinutes, format, isValid } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

export { addDays, addMinutes, differenceInMinutes };

/** `yyyy-MM-dd` key of a calendar day in the college's timezone. */
export type DayKey = string;

export function toDate(value: Date | string | number): Date {
  return value instanceof Date ? value : new Date(value);
}

/** The calendar day (in `timeZone`) that an instant falls on. */
export function toDayKey(value: Date | string | number, timeZone: string): DayKey {
  return formatInTimeZone(toDate(value), timeZone, "yyyy-MM-dd");
}

export function todayKey(timeZone: string): DayKey {
  return toDayKey(new Date(), timeZone);
}

export function addDaysKey(dayKey: DayKey, days: number): DayKey {
  const [y, m, d] = dayKey.split("-").map(Number);
  const shifted = addDays(new Date(Date.UTC(y, m - 1, d)), days);
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, "0")}-${String(
    shifted.getUTCDate(),
  ).padStart(2, "0")}`;
}

/** UTC instant of local midnight starting the given calendar day. */
export function startOfDayInstant(dayKey: DayKey, timeZone: string): Date {
  return fromZonedTime(`${dayKey}T00:00:00`, timeZone);
}

/** UTC instant of local midnight ending the given calendar day. */
export function endOfDayInstant(dayKey: DayKey, timeZone: string): Date {
  return startOfDayInstant(addDaysKey(dayKey, 1), timeZone);
}

export function dayRangeInstants(dayKey: DayKey, timeZone: string): { from: Date; to: Date } {
  return { from: startOfDayInstant(dayKey, timeZone), to: endOfDayInstant(dayKey, timeZone) };
}

/** Combines a calendar day and a wall-clock time ("09:30") into a UTC instant. */
export function zonedDateTimeToInstant(dayKey: DayKey, time: string, timeZone: string): Date {
  return fromZonedTime(`${dayKey}T${normalizeTime(time)}:00`, timeZone);
}

/** "9:5" / "09:05:00" -> "09:05" */
export function normalizeTime(time: string): string {
  const [rawHours, rawMinutes] = time.split(":");
  return `${String(Number(rawHours)).padStart(2, "0")}:${String(Number(rawMinutes ?? 0)).padStart(2, "0")}`;
}

/** Minutes since local midnight for a "HH:mm" clock value. */
export function minutesOfDay(time: string): number {
  const [hours, minutes] = normalizeTime(time).split(":").map(Number);
  return hours * 60 + minutes;
}

export function timeFromMinutes(minutes: number): string {
  const wrapped = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(wrapped / 60)).padStart(2, "0")}:${String(wrapped % 60).padStart(2, "0")}`;
}

/** Minutes since local midnight for an instant. */
export function minutesSinceLocalMidnight(value: Date | string, timeZone: string): number {
  return minutesOfDay(formatInTimeZone(toDate(value), timeZone, "HH:mm"));
}

export function formatInstant(
  value: Date | string | null | undefined,
  timeZone: string,
  pattern: string,
): string {
  if (!value) return "—";
  const date = toDate(value);
  if (!isValid(date)) return "—";
  return formatInTimeZone(date, timeZone, pattern);
}

export const DATE_FORMATS = {
  dayLong: "EEEE, d MMMM yyyy",
  dayShort: "EEE, d MMM yyyy",
  dayCompact: "d MMM yyyy",
  monthYear: "MMMM yyyy",
  time: "h:mm a",
  timeShort: "h a",
  dateTime: "d MMM yyyy, h:mm a",
  dateTimeLong: "EEEE, d MMMM yyyy 'at' h:mm a",
  stamp: "d MMM yyyy, h:mm a",
  weekdayShort: "EEE",
  dayNumber: "d",
  clock: "HH:mm",
} as const;

export function formatDayLong(value: Date | string, timeZone: string, pattern = DATE_FORMATS.dayLong) {
  return formatInstant(value, timeZone, pattern);
}

export function formatTime(value: Date | string, timeZone: string): string {
  return formatInstant(value, timeZone, DATE_FORMATS.time);
}

export function formatDateTime(value: Date | string, timeZone: string): string {
  return formatInstant(value, timeZone, DATE_FORMATS.dateTime);
}

export function formatTimeRange(start: Date | string, end: Date | string, timeZone: string): string {
  return `${formatTime(start, timeZone)} – ${formatTime(end, timeZone)}`;
}

export function formatDateLongWithTimeRange(
  start: Date | string,
  end: Date | string,
  timeZone: string,
): string {
  return `${formatInstant(start, timeZone, DATE_FORMATS.dayLong)}, ${formatTimeRange(start, end, timeZone)}`;
}

/** ISO string suitable for `<input type="datetime-local">` in the college tz. */
export function toLocalInputValue(value: Date | string, timeZone: string): string {
  return formatInTimeZone(toDate(value), timeZone, "yyyy-MM-dd'T'HH:mm");
}

/** Parses a `datetime-local` value as college-local time into a UTC instant. */
export function parseLocalInputValue(value: string, timeZone: string): Date {
  return fromZonedTime(value, timeZone);
}

export function isoInstant(value: Date | string | null | undefined): string | null {
  return value ? toDate(value).toISOString() : null;
}

// -- durations & ranges -------------------------------------------------------

/** Half-open interval comparison: [aStart, aEnd) vs [bStart, bEnd). */
export function intervalsOverlap(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart.getTime() < bEnd.getTime() && bStart.getTime() < aEnd.getTime();
}

export function durationMinutes(start: Date, end: Date): number {
  return Math.round((end.getTime() - start.getTime()) / 60_000);
}

export function humanDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins} min`;
  if (mins === 0) return hours === 1 ? "1 hour" : `${hours} hours`;
  return `${hours} hr ${mins} min`;
}

export function snapMinutesToGrid(minutes: number, grid: number): number {
  return Math.round(minutes / grid) * grid;
}

/** Inclusive list of local clock slots between two "HH:mm" boundaries. */
export function clockSlots(openTime: string, closeTime: string, stepMinutes: number): string[] {
  const start = minutesOfDay(openTime);
  const end = minutesOfDay(closeTime);
  const slots: string[] = [];
  for (let minute = start; minute <= end; minute += stepMinutes) slots.push(timeFromMinutes(minute));
  return slots;
}

/** The next `count` calendar day keys starting today (college timezone). */
export function upcomingDayKeys(timeZone: string, count: number, from?: DayKey): DayKey[] {
  const first = from ?? todayKey(timeZone);
  return Array.from({ length: count }, (_, index) => addDaysKey(first, index));
}

export function isPastInstant(value: Date | string, now = new Date()): boolean {
  return toDate(value).getTime() < now.getTime();
}

/** "2 hours 30 minutes from now" style relative label used on the dashboard. */
export function relativeLabel(value: Date | string, timeZone: string, now = new Date()): string {
  const minutes = Math.round((toDate(value).getTime() - now.getTime()) / 60_000);
  if (minutes < 0) return `${humanDuration(Math.abs(minutes))} ago`;
  if (minutes < 60) return `in ${minutes} min`;
  if (minutes < 60 * 24) return `in ${humanDuration(minutes)}`;
  const days = Math.round(minutes / (60 * 24));
  return days === 1 ? "tomorrow" : `in ${days} days`;
}

/** Formats a range for compact display, e.g. "9:00 AM – 11:00 AM". */
export function formatRangeCompact(
  start: Date | string | null,
  end: Date | string | null,
  timeZone: string,
): string {
  if (!start || !end) return "—";
  return formatTimeRange(start, end, timeZone);
}

/** Two instants on the same calendar day (in `timeZone`)? */
export function isSameLocalDay(a: Date | string, b: Date | string, timeZone: string): boolean {
  return toDayKey(a, timeZone) === toDayKey(b, timeZone);
}

export function patternForDayNumber(): string {
  return DATE_FORMATS.dayNumber;
}

export function formatWeekday(value: Date | string, timeZone: string): string {
  return formatInstant(value, timeZone, DATE_FORMATS.weekdayShort);
}

export function formatMonthYear(value: Date | string, timeZone: string): string {
  return formatInstant(value, timeZone, DATE_FORMATS.monthYear);
}

export function localDateInstance(dayKey: DayKey): Date {
  const [y, m, d] = dayKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatDateFns(value: Date, pattern: string): string {
  return format(value, pattern);
}
