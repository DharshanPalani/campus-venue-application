"use client";

import { useState } from "react";

import { Field, Input } from "@/components/ui/fields";
import type { BookingCreateInput } from "@/validations/booking";

type ScheduleEntry = BookingCreateInput["schedule"][number];
type BookingTimes = Pick<ScheduleEntry, "startTime" | "endTime">;

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function monthKey(day: string): string {
  return day.slice(0, 7);
}

function monthDays(month: string): { days: string[]; firstWeekday: number } {
  const [year, monthNumber] = month.split("-").map(Number);
  const first = new Date(Date.UTC(year!, monthNumber! - 1, 1));
  const daysInMonth = new Date(Date.UTC(year!, monthNumber!, 0)).getUTCDate();

  return {
    firstWeekday: first.getUTCDay(),
    days: Array.from({ length: daysInMonth }, (_, index) => {
      const date = new Date(Date.UTC(year!, monthNumber! - 1, index + 1));
      return date.toISOString().slice(0, 10);
    }),
  };
}

function shiftMonth(month: string, amount: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year!, monthNumber! - 1 + amount, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function formatMonth(month: string): string {
  return new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T00:00:00Z`));
}

function formatDay(day: string): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${day}T00:00:00Z`));
}

export function BookingScheduleFields({
  mode,
  day,
  selectedDays,
  startTime,
  endTime,
  maxDay,
  error,
}: {
  mode: "dates" | "times";
  day: string;
  selectedDays: string[];
  startTime: string;
  endTime: string;
  maxDay: string;
  error?: string;
}) {
  const [month, setMonth] = useState(monthKey(day));
  const [entries, setEntries] = useState<ScheduleEntry[]>(
    (selectedDays.length ? selectedDays : [day]).map((selectedDay) => ({
      day: selectedDay,
      startTime,
      endTime,
    })),
  );
  const [defaultTimes, setDefaultTimes] = useState<BookingTimes>({
    startTime,
    endTime,
  });
  const [customDays, setCustomDays] = useState<Set<string>>(new Set());
  const { days, firstWeekday } = monthDays(month);
  const selectedDaySet = new Set(entries.map((entry) => entry.day));
  const sortedEntries = [...entries].sort((left, right) =>
    left.day.localeCompare(right.day),
  );
  const minimumMonth = monthKey(day);
  const maximumMonth = monthKey(maxDay);

  function toggleDay(selectedDay: string) {
    if (selectedDaySet.has(selectedDay)) {
      setCustomDays((daysWithCustomTimes) => {
        const next = new Set(daysWithCustomTimes);
        next.delete(selectedDay);
        return next;
      });
      setEntries((current) =>
        current.filter((entry) => entry.day !== selectedDay),
      );
      return;
    }

    setEntries((current) => [
      ...current,
      {
        day: selectedDay,
        ...defaultTimes,
      },
    ]);
  }

  function updateDefaultTimes(update: Partial<BookingTimes>) {
    setDefaultTimes((current) => ({ ...current, ...update }));
    setEntries((current) =>
      current.map((entry) =>
        customDays.has(entry.day) ? entry : { ...entry, ...update },
      ),
    );
  }

  function updateEntry(dayToUpdate: string, update: Partial<ScheduleEntry>) {
    setCustomDays((current) => new Set(current).add(dayToUpdate));
    setEntries((current) =>
      current.map((entry) =>
        entry.day === dayToUpdate ? { ...entry, ...update } : entry,
      ),
    );
  }

  function resetEntry(dayToReset: string) {
    setCustomDays((current) => {
      const next = new Set(current);
      next.delete(dayToReset);
      return next;
    });
    setEntries((current) =>
      current.map((entry) => ({
        ...entry,
        ...(entry.day === dayToReset ? defaultTimes : {}),
      })),
    );
  }

  function applyDefaultToAll() {
    setEntries((current) =>
      current.map((entry) => ({ ...entry, ...defaultTimes })),
    );
    setCustomDays(new Set());
  }

  const schedule = sortedEntries.map(
    ({ day: selectedDay, startTime: startsAt, endTime: endsAt }) => ({
      day: selectedDay,
      startTime: startsAt,
      endTime: endsAt,
    }),
  );

  return (
    <section className="space-y-4">
      <input
        type="hidden"
        name="schedule"
        value={JSON.stringify(schedule)}
        readOnly
      />
      {error ? (
        <p role="alert" className="text-xs font-medium text-rose-600">
          {error}
        </p>
      ) : null}

      {mode === "dates" ? (
        <>
          <div className="rounded-lg border border-slate-200 p-4">
            <div className="mb-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setMonth((current) => shiftMonth(current, -1))}
                disabled={month <= minimumMonth}
                aria-label="Previous month"
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>
              <h3 aria-live="polite" className="font-semibold text-slate-900">
                {formatMonth(month)}
              </h3>
              <button
                type="button"
                onClick={() => setMonth((current) => shiftMonth(current, 1))}
                disabled={month >= maximumMonth}
                aria-label="Next month"
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>

            <div
              role="group"
              aria-label={`${formatMonth(month)} booking dates`}
              className="grid grid-cols-7 gap-1.5"
            >
              {WEEKDAYS.map((weekday) => (
                <span
                  key={weekday}
                  aria-hidden
                  className="py-2 text-center text-xs font-semibold text-slate-500"
                >
                  {weekday}
                </span>
              ))}
              {Array.from({ length: firstWeekday }, (_, index) => (
                <span key={`blank-${index}`} aria-hidden />
              ))}
              {days.map((date) => {
                const disabled = date < day || date > maxDay;
                const selected = selectedDaySet.has(date);
                return (
                  <button
                    key={date}
                    type="button"
                    disabled={disabled}
                    aria-pressed={selected}
                    aria-label={`${formatDay(date)}${selected ? ", selected" : ""}`}
                    onClick={() => toggleDay(date)}
                    className={`aspect-square rounded-md text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:text-slate-300 ${
                      selected
                        ? "bg-brand-700 text-white hover:bg-brand-800"
                        : "text-slate-700 hover:bg-brand-50"
                    }`}
                  >
                    {Number(date.slice(-2))}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-sm font-medium text-slate-700">
            {entries.length} date{entries.length === 1 ? "" : "s"} selected
          </p>
          {!entries.length ? (
            <p className="text-sm text-slate-600">
              Select one or more dates on the calendar to continue.
            </p>
          ) : null}
        </>
      ) : (
        <>
          <div className="rounded-xl border border-brand-200 bg-brand-50/60 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Default time
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">
                  Used for dates you leave unchanged.
                </p>
              </div>
              {entries.length > 1 ? (
                <button
                  type="button"
                  onClick={applyDefaultToAll}
                  className="text-xs font-semibold text-brand-700 hover:text-brand-800"
                >
                  Apply to all dates
                </button>
              ) : null}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field name="defaultStartTime" label="Starts" required>
                <Input
                  id="defaultStartTime"
                  type="time"
                  value={defaultTimes.startTime}
                  required
                  onChange={(event) =>
                    updateDefaultTimes({ startTime: event.currentTarget.value })
                  }
                />
              </Field>
              <Field name="defaultEndTime" label="Ends" required>
                <Input
                  id="defaultEndTime"
                  type="time"
                  value={defaultTimes.endTime}
                  required
                  onChange={(event) =>
                    updateDefaultTimes({ endTime: event.currentTarget.value })
                  }
                />
              </Field>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {sortedEntries.map((entry) => {
              const isCustom = customDays.has(entry.day);
              return (
                <div
                  key={entry.day}
                  className="rounded-xl border border-slate-200 bg-white p-4"
                >
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-slate-900">
                      {formatDay(entry.day)}
                    </p>
                    {isCustom ? (
                      <button
                        type="button"
                        onClick={() => resetEntry(entry.day)}
                        className="shrink-0 text-xs font-semibold text-brand-700 hover:text-brand-800"
                      >
                        Use default
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setCustomDays((current) =>
                            new Set(current).add(entry.day),
                          )
                        }
                        className="shrink-0 text-xs font-semibold text-brand-700 hover:text-brand-800"
                      >
                        Change
                      </button>
                    )}
                  </div>
                  {isCustom ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field name={`start-${entry.day}`} label="Starts" required>
                        <Input
                          id={`start-${entry.day}`}
                          type="time"
                          value={entry.startTime}
                          required
                          onChange={(event) =>
                            updateEntry(entry.day, {
                              startTime: event.currentTarget.value,
                            })
                          }
                        />
                      </Field>
                      <Field name={`end-${entry.day}`} label="Ends" required>
                        <Input
                          id={`end-${entry.day}`}
                          type="time"
                          value={entry.endTime}
                          required
                          onChange={(event) =>
                            updateEntry(entry.day, {
                              endTime: event.currentTarget.value,
                            })
                          }
                        />
                      </Field>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">
                      Uses default time
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
