/**
 * Live availability for one venue, addressed by slug.
 *
 * Two shapes:
 *   GET /api/venues/main-auditorium/availability?day=2026-03-04
 *     -> the whole slot grid for that day
 *   GET /api/venues/main-auditorium/availability?day=2026-03-04&start=10:00&end=12:00
 *     -> whether that exact window is free (used by the wizard's final check)
 *
 * Pending requests belonging to other people are only described to signed-in
 * visitors; `viewerId` is what makes a user's own pending request visible.
 */
import { getCurrentUser } from "@/lib/auth/session";
import { COLLEGE } from "@/lib/config";
import { ValidationError } from "@/lib/errors";
import { apiErrorResponse, jsonResponse } from "@/lib/http";
import { todayKey } from "@/lib/time";
import {
  getDayAvailability,
  getWindowAvailability,
} from "@/services/availability.service";
import { getVenueBySlug } from "@/services/venue.service";

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK = /^\d{2}:\d{2}$/;

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;
    const search = new URL(request.url).searchParams;

    const day = search.get("day") ?? todayKey(COLLEGE.timeZone);
    if (!DAY_KEY.test(day)) {
      throw new ValidationError("Provide the day as YYYY-MM-DD.", {
        day: "Use the format YYYY-MM-DD.",
      });
    }

    const user = await getCurrentUser();
    const viewerId = user?.id;
    const startTime = search.get("start");
    const endTime = search.get("end");

    if (!startTime && !endTime) {
      return jsonResponse(await getDayAvailability({ slug, day, viewerId }));
    }

    if (!startTime || !endTime || !CLOCK.test(startTime) || !CLOCK.test(endTime)) {
      throw new ValidationError("Provide both start and end times as HH:MM.", {
        time: "Both start and end are required, in 24-hour HH:MM form.",
      });
    }

    const venue = await getVenueBySlug(slug);
    const availability = await getWindowAvailability({
      venueId: venue.id,
      day,
      startTime,
      endTime,
      viewerId,
      excludeBookingId: search.get("excludeBookingId") ?? undefined,
    });

    return jsonResponse(availability);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
