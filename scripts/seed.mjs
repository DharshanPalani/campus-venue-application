#!/usr/bin/env node
/**
 * Development seed data.
 *
 *   npm run db:seed
 *
 * Clears application data and inserts a realistic college dataset:
 *   1 venue administrator, 4 staff/students, 8 venues (one inactive) and
 *   bookings in every state — including one that the administrator
 *   rescheduled, so the "modified by admin" UI has something to show.
 */
import { pathToFileURL } from "node:url";

import bcrypt from "bcryptjs";
import { fromZonedTime } from "date-fns-tz";
import pg from "pg";

const TZ = process.env.COLLEGE_TIME_ZONE || "Asia/Kolkata";
const PASSWORDS = { admin: "Admin@123", user: "Student@123" };

/** Builds a UTC instant from a college-local day offset + wall-clock time. */
function at(dayOffset, time) {
  const base = new Date();
  base.setDate(base.getDate() + dayOffset);
  const yyyy = base.getFullYear();
  const mm = String(base.getMonth() + 1).padStart(2, "0");
  const dd = String(base.getDate()).padStart(2, "0");
  return fromZonedTime(`${yyyy}-${mm}-${dd}T${time}:00`, TZ);
}

function referenceFor(date, n) {
  const year = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
  }).format(date);
  return `BK-${year}-${String(n).padStart(5, "0")}`;
}

const VENUES = [
  {
    name: "Auditorium",
    slug: "auditorium",
    category: "AUDITORIUM",
    location: "Main Block · Ground Floor",
    capacity: 500,
    description:
      "The college's principal venue for convocations, annual day celebrations, guest lectures and large departmental events. Air conditioned with raked seating, a full stage, green rooms and dedicated power backup.",
    facilities: [
      "Projector",
      "Sound System",
      "Air Conditioning",
      "Stage & Lighting",
      "Green Room",
      "Power Backup",
    ],
    rules:
      "Bookings must end by 9:00 PM. Decorations are permitted only with prior written approval. Food and beverages are not allowed inside the seating area. The organiser is responsible for restoring the venue.",
    open_time: "08:00",
    close_time: "21:00",
    slot_minutes: 60,
    image: "auditorium.png",
    image_alt: "Auditorium with raked seating and a full stage",
  },
  {
    name: "Seminar Hall",
    slug: "seminar-hall",
    category: "SEMINAR_HALL",
    location: "Academic Block A · 2nd Floor",
    capacity: 180,
    description:
      "A tiered seminar hall suited to technical symposia, workshops, placement drives and departmental seminars. Equipped with a 120-inch display, lectern microphones and interpretation-ready audio.",
    facilities: [
      "Projector",
      "Sound System",
      "Air Conditioning",
      "Podium",
      "Wi-Fi",
    ],
    rules:
      "Rehearsals must be booked separately. Please leave the audio console to the technician on duty.",
    open_time: "08:00",
    close_time: "18:00",
    slot_minutes: 60,
    image: "seminar-hall.png",
    image_alt: "Tiered seminar hall with a presentation screen",
  },
  {
    name: "Conference Room",
    slug: "conference-room",
    category: "CONFERENCE_ROOM",
    location: "Administrative Block · 1st Floor",
    capacity: 40,
    description:
      "Boardroom used for management meetings, academic council sessions, accreditation visits and interviews. Includes a video conferencing suite and a fixed U-shaped table.",
    facilities: [
      "Video Conferencing",
      "Projector",
      "Air Conditioning",
      "Whiteboard",
      "Wi-Fi",
    ],
    rules:
      "Short sessions are preferred. Please confirm guest Wi-Fi requirements at least a day in advance.",
    open_time: "09:00",
    close_time: "18:00",
    slot_minutes: 30,
    image: "conference-room.png",
    image_alt: "Conference room with a U-shaped table",
  },
  {
    name: "Computer Lab",
    slug: "computer-lab",
    category: "LAB",
    location: "BCA Block · 2nd Floor",
    capacity: 60,
    description:
      "Teaching lab with 60 networked workstations, a shared server rack and a demonstration console. Used for programming practicals, coding contests and software training.",
    facilities: [
      "60 Workstations",
      "Projector",
      "Air Conditioning",
      "LAN",
      "UPS Backup",
    ],
    rules:
      "Software installation requests need approval from the Head of Department. External storage devices are not permitted without authorisation.",
    open_time: "08:30",
    close_time: "17:30",
    slot_minutes: 60,
    image: "computer-lab.png",
    image_alt: "Computer lab with rows of workstations",
  },
  {
    name: "Main Open Ground",
    slug: "main-open-ground",
    category: "OPEN_GROUND",
    location: "Campus Grounds · North Wing",
    capacity: 2000,
    description:
      "The main outdoor ground used for sports meets, cultural festivals and large open-air gatherings, with provision for a temporary stage, generator and public address system.",
    facilities: [
      "Temporary Stage",
      "PA System",
      "Flood Lights",
      "Canteen Space",
      "Parking",
    ],
    rules:
      "Weather dependent. Lighting must be switched off by 8:00 PM. Ground maintenance after heavy rain may force a cancellation with prior notice.",
    open_time: "06:00",
    close_time: "20:00",
    slot_minutes: 60,
    image: "open-ground.png",
    image_alt: "Open ground with flood lights",
  },
  {
    name: "Meeting Room",
    slug: "meeting-room",
    category: "MEETING_ROOM",
    location: "Library Block · 1st Floor",
    capacity: 12,
    description:
      "Compact discussion room for club committee meetings, project reviews and mentoring sessions, with a wall-mounted display.",
    facilities: ["Display Screen", "Whiteboard", "Wi-Fi", "Air Conditioning"],
    rules:
      "Maximum 12 people. Please keep noise levels low; the reading hall is adjacent.",
    open_time: "09:00",
    close_time: "17:00",
    slot_minutes: 30,
    image: "meeting-room.png",
    image_alt: "Small meeting room with a display screen",
  },
  {
    name: "Classroom B-204",
    slug: "classroom-b-204",
    category: "CLASSROOM",
    location: "Academic Block B · 2nd Floor",
    capacity: 70,
    description:
      "Standard lecture classroom available outside regular timetable hours for remedial classes, club sessions and department meetings.",
    facilities: ["Projector", "Whiteboard", "Ceiling Fans", "Public Address"],
    rules:
      "Bookings are only confirmed outside scheduled class hours. Furniture must be restored to its original layout.",
    open_time: "08:00",
    close_time: "17:00",
    slot_minutes: 60,
    image: "classroom.png",
    image_alt: "Classroom with rows of desks and a projector",
  },
  {
    name: "Physics Laboratory",
    slug: "physics-laboratory",
    category: "LAB",
    location: "Science Block · Ground Floor",
    capacity: 45,
    description:
      "Undergraduate physics laboratory, currently withdrawn from booking while the optical bench equipment is being serviced.",
    facilities: ["Lab Benches", "Apparatus Store", "Fume Hood"],
    rules: "Staff supervision is mandatory for all laboratory sessions.",
    open_time: "09:00",
    close_time: "16:00",
    slot_minutes: 60,
    image: null,
    image_alt: "",
    is_active: false,
  },
];

const USERS = [
  {
    email: "admin@example.test",
    full_name: "Dr. Meenakshi Raman",
    role: "ADMIN",
    department: "Administration",
    designation: "Venue Administrator",
    phone: "+91 98430 11021",
    password: PASSWORDS.admin,
  },
  {
    email: "dharshan@example.test",
    full_name: "Dharshan Palani",
    role: "USER",
    department: "BCA",
    designation: "III Year Student",
    phone: "+91 90031 44567",
    password: PASSWORDS.user,
  },
  {
    email: "aarthi@example.test",
    full_name: "Aarthi Sundaram",
    role: "USER",
    department: "Computer Science",
    designation: "II Year Student",
    phone: "+91 90876 22431",
    password: PASSWORDS.user,
  },
  {
    email: "rahul@example.test",
    full_name: "Rahul Verma",
    role: "USER",
    department: "Mechanical",
    designation: "IV Year Student",
    phone: "+91 99860 77123",
    password: PASSWORDS.user,
  },
  {
    email: "suresh.nair@example.test",
    full_name: "Prof. Suresh Nair",
    role: "USER",
    department: "Electronics & Communication",
    designation: "Assistant Professor",
    phone: "+91 94433 88210",
    password: PASSWORDS.user,
  },
];
/**
 * Booking fixtures. Days are relative to "today" in the college timezone so the
 * dataset always contains upcoming, today's and past bookings.
 */
const BOOKINGS = [
  {
    user: "dharshan@example.test",
    venue: "auditorium",
    day: 3,
    start: "10:00",
    end: "12:00",
    status: "APPROVED",
    approved: {
      day: 3,
      start: "14:00",
      end: "16:00",
      changes: [
        {
          field: "requested_time",
          label: "Date & time",
          from: "10:00 AM – 12:00 PM",
          to: "2:00 PM – 4:00 PM",
        },
      ],
      note: "The auditorium is reserved for the NAAC peer team visit in the morning. Your session has been moved to the afternoon.",
    },
    purpose: "Department Seminar — Cloud Native Systems",
    historySummary: "Requested the Auditorium for a department seminar",
    attendees: 120,
    department: "BCA",
    contact_name: "Dharshan Palani",
    contact_email: "dharshan@example.test",
    contact_phone: "+91 90031 44567",
    requirements: "Two cordless microphones and a laptop HDMI cable.",
    notes: "A guest speaker from industry will be presenting.",
  },
  {
    user: "aarthi@example.test",
    venue: "seminar-hall",
    day: 1,
    start: "09:00",
    end: "11:00",
    status: "PENDING",
    purpose: "Coding Club Orientation",
    historySummary:
      "Requested the Seminar Hall for the coding club orientation",
    attendees: 90,
    department: "Computer Science",
    contact_name: "Aarthi Sundaram",
    contact_email: "aarthi@example.test",
    contact_phone: "+91 90876 22431",
    requirements: "Projector and one microphone.",
  },
  {
    user: "rahul@example.test",
    venue: "computer-lab",
    day: 2,
    start: "13:00",
    end: "15:00",
    status: "PENDING",
    purpose: "SAE Baja — Design Review Session",
    historySummary: "Requested the Computer Lab for a design review",
    attendees: 45,
    department: "Mechanical",
    contact_name: "Rahul Verma",
    contact_email: "rahul@example.test",
    requirements: "CAD software licences on all machines.",
  },
  {
    user: "dharshan@example.test",
    venue: "auditorium",
    day: 3,
    start: "14:30",
    end: "15:30",
    status: "PENDING",
    purpose: "Placement Preparation Talk",
    historySummary: "Requested the Auditorium for a placement talk",
    attendees: 200,
    department: "Training & Placement",
    contact_name: "Dharshan Palani",
    contact_email: "dharshan@example.test",
    notes:
      "Kept on purpose: this pending request overlaps an approved booking.",
    createdDayOffset: -1,
  },
  {
    user: "suresh.nair@example.test",
    venue: "conference-room",
    day: 0,
    start: "11:00",
    end: "12:30",
    status: "APPROVED",
    purpose: "IEEE Student Chapter Review",
    historySummary: "Requested the Conference Room for the IEEE chapter review",
    attendees: 24,
    department: "Electronics & Communication",
    contact_name: "Prof. Suresh Nair",
    contact_email: "suresh.nair@example.test",
    requirements: "Video conferencing link for an external reviewer.",
    createdDayOffset: -5,
  },
  {
    user: "suresh.nair@example.test",
    venue: "seminar-hall",
    day: 4,
    start: "14:00",
    end: "17:00",
    status: "APPROVED",
    purpose: "VLSI Design Workshop",
    historySummary: "Requested the Seminar Hall for a two-day VLSI workshop",
    attendees: 140,
    department: "Electronics & Communication",
    contact_name: "Prof. Suresh Nair",
    contact_email: "suresh.nair@example.test",
    requirements: "Two breakout rooms for lab sessions.",
    createdDayOffset: -4,
  },
  {
    user: "rahul@example.test",
    venue: "main-open-ground",
    day: -6,
    start: "08:00",
    end: "10:00",
    status: "REJECTED",
    reason:
      "The ground is booked for the inter-college athletics meet on the requested date. Please choose another date.",
    purpose: "Department Sports Trials",
    historySummary: "Requested the Main Open Ground for sports trials",
    attendees: 300,
    department: "Physical Education",
    contact_name: "Rahul Verma",
    contact_email: "rahul@example.test",
    createdDayOffset: -12,
  },
  {
    user: "aarthi@example.test",
    venue: "meeting-room",
    day: -2,
    start: "15:00",
    end: "16:00",
    status: "CANCELLED",
    cancelled_by: "USER",
    reason: "Cancelled by the requester — the review meeting was postponed.",
    purpose: "Project Review — Team Helios",
    historySummary: "Requested the Meeting Room for a project review",
    attendees: 8,
    department: "Computer Science",
    contact_name: "Aarthi Sundaram",
    contact_email: "aarthi@example.test",
    createdDayOffset: -7,
  },
  {
    user: "rahul@example.test",
    venue: "classroom-b-204",
    day: 1,
    start: "15:00",
    end: "17:00",
    status: "APPROVED",
    purpose: "Remedial Class — Engineering Mathematics II",
    historySummary: "Requested Classroom B-204 for a remedial class",
    attendees: 55,
    department: "Mathematics",
    contact_name: "Rahul Verma",
    contact_email: "rahul@example.test",
    createdDayOffset: -2,
  },
];

/**
 * Inserts bookings across every state together with their audit history.
 * `approved` marks an administrator reschedule (requested != approved).
 */
async function seedBookings(db, { userId, venueId, log }) {
  const admin = userId["admin@example.test"];
  let counter = 0;

  async function booking(input) {
    counter += 1;
    const start = at(input.day, input.start);
    const end = at(input.day, input.end);
    const isApproved = input.status === "APPROVED";
    const approvedVenueSlug = input.approved?.venue ?? input.venue;
    const approvedStart = input.approved
      ? at(input.approved.day, input.approved.start)
      : null;
    const approvedEnd = input.approved
      ? at(input.approved.day, input.approved.end)
      : null;
    const createdOffset = input.createdDayOffset ?? -3;

    const { rows } = await db.query(
      `INSERT INTO bookings (
          reference, user_id, venue_id, requested_start, requested_end,
          approved_venue_id, approved_start, approved_end,
          purpose, attendee_count, department, contact_name, contact_email, contact_phone,
          requirements, notes, status, decision_reason,
          reviewed_by, reviewed_at, approved_at, rejected_at, cancelled_at, cancelled_by,
          created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26)
       RETURNING id`,
      [
        referenceFor(start, counter),
        userId[input.user],
        venueId[input.venue],
        start,
        end,
        isApproved ? venueId[approvedVenueSlug] : null,
        isApproved ? (approvedStart ?? start) : null,
        isApproved ? (approvedEnd ?? end) : null,
        input.purpose,
        input.attendees,
        input.department,
        input.contact_name,
        input.contact_email,
        input.contact_phone ?? "",
        input.requirements ?? "",
        input.notes ?? "",
        input.status,
        input.reason ?? null,
        input.status === "PENDING" ? null : admin,
        input.status === "PENDING" ? null : at(input.day, "09:15"),
        isApproved ? at(input.day, "09:15") : null,
        input.status === "REJECTED" ? at(input.day, "09:15") : null,
        input.status === "CANCELLED" ? at(input.day, "12:00") : null,
        input.status === "CANCELLED"
          ? input.cancelled_by === "ADMIN"
            ? admin
            : userId[input.user]
          : null,
        at(createdOffset, "16:20"),
        at(createdOffset, "16:20"),
      ],
    );

    const id = rows[0].id;
    await db.query(
      `INSERT INTO booking_history (booking_id, actor_id, actor_role, action, summary, created_at)
       VALUES ($1, $2, 'USER', 'CREATED', $3, $4)`,
      [
        id,
        userId[input.user],
        input.historySummary ?? "Booking request submitted",
        at(createdOffset, "16:20"),
      ],
    );

    if (input.approved) {
      await db.query(
        `INSERT INTO booking_history (booking_id, actor_id, actor_role, action, summary, changes, note, created_at)
         VALUES ($1, $2, 'ADMIN', 'UPDATED', $3, $4::jsonb, $5, $6)`,
        [
          id,
          admin,
          "Administrator rescheduled the request",
          JSON.stringify(input.approved.changes ?? []),
          input.approved.note ?? null,
          at(input.day, "09:10"),
        ],
      );
    }

    if (input.status !== "PENDING") {
      const action =
        input.status === "APPROVED"
          ? "APPROVED"
          : input.status === "REJECTED"
            ? "REJECTED"
            : "CANCELLED";
      const byUser =
        input.status === "CANCELLED" && input.cancelled_by !== "ADMIN";
      await db.query(
        `INSERT INTO booking_history (booking_id, actor_id, actor_role, action, summary, note, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          id,
          byUser ? userId[input.user] : admin,
          byUser ? "USER" : "ADMIN",
          action,
          input.status === "APPROVED"
            ? "Booking approved — venue reserved"
            : input.status === "REJECTED"
              ? "Booking rejected by the administrator"
              : "Booking cancelled",
          input.reason ?? null,
          at(input.day, "09:15"),
        ],
      );
    }
  }

  for (const input of BOOKINGS) await booking(input);
  await db.query("SELECT setval('booking_reference_seq', $1, true)", [counter]);
  log(`✔ ${counter} bookings`);
  return counter;
}

async function seed({ silent = false, client } = {}) {
  const log = (...args) => {
    if (!silent) console.log(...args);
  };
  const ownClient = !client;
  const db =
    client ?? new pg.Client({ connectionString: process.env.DATABASE_URL });
  if (ownClient) await db.connect();

  try {
    await db.query("BEGIN");
    await db.query(
      "TRUNCATE booking_history, bookings, venue_images, venues, sessions, users RESTART IDENTITY CASCADE",
    );
    await db.query("ALTER SEQUENCE booking_reference_seq RESTART WITH 1");

    // --- users -------------------------------------------------------------
    const userId = {};
    for (const user of USERS) {
      const hash = await bcrypt.hash(user.password, 10);
      const { rows } = await db.query(
        `INSERT INTO users (full_name, email, password_hash, role, department, designation, phone)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
        [
          user.full_name,
          user.email.toLowerCase(),
          hash,
          user.role,
          user.department,
          user.designation,
          user.phone,
        ],
      );
      userId[user.email] = rows[0].id;
    }
    log(`✔ ${USERS.length} users`);

    // --- venues + primary image -------------------------------------------
    const venueId = {};
    for (const venue of VENUES) {
      const { rows } = await db.query(
        `INSERT INTO venues (name, slug, category, description, location, capacity, facilities,
                             rules, open_time, close_time, slot_minutes, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
        [
          venue.name,
          venue.slug,
          venue.category,
          venue.description,
          venue.location,
          venue.capacity,
          venue.facilities,
          venue.rules,
          venue.open_time,
          venue.close_time,
          venue.slot_minutes,
          venue.is_active ?? true,
        ],
      );
      venueId[venue.slug] = rows[0].id;

      if (venue.image) {
        await db.query(
          `INSERT INTO venue_images (venue_id, url, alt_text, is_primary, sort_order)
           VALUES ($1, $2, $3, true, 0)`,
          [rows[0].id, `/venues/${venue.image}`, venue.image_alt ?? ""],
        );
      }
    }
    log(`✔ ${VENUES.length} venues`);

    const history = await seedBookings(db, { userId, venueId, log });
    await db.query("COMMIT");
    log(`✔ ${history} bookings with audit history`);
    log("");
    log("Sign in with:");
    log(`  Admin  admin / ${PASSWORDS.admin}`);
    log(`  User   dharshan / ${PASSWORDS.user}`);
    log(`  User   suresh.nair / ${PASSWORDS.user}`);
    return { users: USERS.length, venues: VENUES.length, bookings: history };
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    if (ownClient) await db.end();
  }
}

const isDirectRun =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  seed()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error("✖ Seed failed:", error.message);
      process.exit(1);
    });
}

export { seed, VENUES, USERS, PASSWORDS, at };
