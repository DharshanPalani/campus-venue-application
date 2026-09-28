/**
 * Printable booking pass.
 *
 * The PDF is rendered on demand from the booking row so the QR code and status
 * pill always match the current state of the request. Access follows the same
 * rule as the booking detail page: the owner or an administrator.
 */
import { requireUserApi } from "@/lib/auth/guards";
import { APP_URL } from "@/lib/config";
import { apiErrorResponse, NO_STORE } from "@/lib/http";
import { bookingPassFilename, renderBookingPass } from "@/lib/pdf/booking-pass";
import { getBookingForViewer } from "@/services/booking.service";

/** pdf-lib and the QR encoder both rely on Node APIs. */
export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await requireUserApi();
    const { booking } = await getBookingForViewer(user, id);

    const pdf = await renderBookingPass(booking, {
      verificationUrl: `${APP_URL}/bookings/track?reference=${encodeURIComponent(booking.reference)}`,
    });

    return new Response(new Uint8Array(pdf), {
      headers: {
        ...NO_STORE,
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${bookingPassFilename(booking)}"`,
        "Content-Length": String(pdf.byteLength),
      },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
