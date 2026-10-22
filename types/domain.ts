/**
 * Domain types shared by repositories, services, server actions and the UI.
 * Column names are kept close to the database so mapping stays obvious.
 */

export type Role = "ADMIN" | "USER";

export type BookingStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

export const BOOKING_STATUSES: BookingStatus[] = ["PENDING", "APPROVED", "REJECTED", "CANCELLED"];

export type VenueCategory =
  | "AUDITORIUM"
  | "SEMINAR_HALL"
  | "CONFERENCE_ROOM"
  | "CLASSROOM"
  | "LAB"
  | "OPEN_GROUND"
  | "MEETING_ROOM"
  | "OTHER";

export const VENUE_CATEGORIES: VenueCategory[] = [
  "AUDITORIUM",
  "SEMINAR_HALL",
  "CONFERENCE_ROOM",
  "CLASSROOM",
  "LAB",
  "OPEN_GROUND",
  "MEETING_ROOM",
  "OTHER",
];

export const VENUE_CATEGORY_LABELS: Record<VenueCategory, string> = {
  AUDITORIUM: "Auditorium",
  SEMINAR_HALL: "Seminar Hall",
  CONFERENCE_ROOM: "Conference Room",
  CLASSROOM: "Classroom",
  LAB: "Laboratory",
  OPEN_GROUND: "Open Ground",
  MEETING_ROOM: "Meeting Room",
  OTHER: "Other",
};

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  PENDING: "Pending review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

export type BookingAction =
  | "CREATED"
  | "UPDATED"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED";

/** A single field change recorded in `booking_history.changes`. */
export interface BookingChange {
  field: string;
  label: string;
  from: string;
  to: string;
}

export interface User {
  id: string;
  full_name: string;
  email: string;
  role: Role;
  department: string;
  designation: string;
  phone: string;
  is_active: boolean;
  last_login_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

/** User row joined with the password hash — never sent to the client. */
export interface UserWithSecret extends User {
  password_hash: string;
}

export interface PublicUser {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  department: string;
  designation: string;
  phone: string;
  isActive: boolean;
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    role: user.role,
    department: user.department,
    designation: user.designation,
    phone: user.phone,
    isActive: user.is_active,
  };
}

export interface Venue {
  id: string;
  name: string;
  slug: string;
  category: VenueCategory;
  description: string;
  location: string;
  capacity: number;
  facilities: string[];
  rules: string;
  open_time: string;
  close_time: string;
  slot_minutes: number;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

/** Venue row joined with its primary image (see the venue_overview view). */
export interface VenueWithImage extends Venue {
  image_url: string | null;
  image_file_key: string | null;
  image_alt: string;
}

export type BookingEventOptionKind = "LEVEL" | "TYPE";

export interface BookingEventOption {
  id: string;
  kind: BookingEventOptionKind;
  name: string;
  deleted_at: Date | null;
  created_at: Date;
}

export interface Booking {
  id: string;
  reference: string;
  user_id: string;
  venue_id: string;
  requested_start: Date;
  requested_end: Date;
  approved_venue_id: string | null;
  approved_start: Date | null;
  approved_end: Date | null;
  title: string;
  department_event_id: string;
  event_level_id: string | null;
  event_type_id: string | null;
  purpose: string;
  attendee_count: number;
  department: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  requirements: string;
  notes: string;
  status: BookingStatus;
  decision_reason: string | null;
  reviewed_by: string | null;
  reviewed_at: Date | null;
  approved_at: Date | null;
  rejected_at: Date | null;
  cancelled_at: Date | null;
  cancelled_by: string | null;
  created_at: Date;
  updated_at: Date;
}

/** Booking with the venue/user details every screen needs. */
export interface BookingDetail extends Booking {
  venue_name: string;
  venue_slug: string;
  venue_location: string;
  venue_capacity: number;
  venue_image_url: string | null;
  effective_venue_id: string;
  effective_start: Date;
  effective_end: Date;
  requester_name: string;
  requester_email: string;
  requester_department: string;
  reviewed_by_name: string | null;
  history_count: number;
  updated_by_admin: boolean;
  event_level_name: string | null;
  event_type_name: string | null;
}

export interface BookingHistoryEntry {
  id: string;
  booking_id: string;
  actor_id: string | null;
  actor_role: Role | "SYSTEM";
  action: BookingAction;
  summary: string;
  changes: BookingChange[];
  note: string | null;
  created_at: Date;
  actor_name: string | null;
}

export type BookingSort = "newest" | "oldest" | "upcoming";

export interface BookingFilters {
  status?: BookingStatus | "ALL" | "UPCOMING";
  venueId?: string;
  search?: string;
  from?: string;
  to?: string;
  sort?: BookingSort;
  page?: number;
  pageSize?: number;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

/** One booking that occupies a venue during a queried window. */
export interface VenueSlotOccupancy {
  id: string;
  reference: string;
  status: BookingStatus;
  venue_id: string;
  start: Date;
  end: Date;
  purpose: string;
  requester_name: string;
  is_mine: boolean;
}

export interface AvailabilitySlot {
  start: string;
  end: string;
  label: string;
  state: "AVAILABLE" | "BOOKED" | "REQUESTED" | "PAST" | "CLOSED" | "MINE";
  bookingReference?: string;
  bookingId?: string;
}

export interface DayAvailability {
  day: DayKeyString;
  venueId: string;
  venueSlug: string;
  venueName: string;
  openTime: string;
  closeTime: string;
  slotMinutes: number;
  isActive: boolean;
  isOpenDay: boolean;
  slots: AvailabilitySlot[];
}

export type DayKeyString = string;

/** Result shape returned by server actions to `useActionState` consumers. */
export interface ActionResult<T = undefined> {
  ok: boolean;
  message?: string;
  /** Field level validation problems, keyed by field name. */
  fieldErrors?: Record<string, string>;
  data?: T;
}
