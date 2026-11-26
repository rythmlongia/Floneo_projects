import "server-only";
import { randomInt } from "node:crypto";
import { bookingRules, business } from "./config";
import { query, transaction, type Db } from "./db";
import { addDays, nowInZone, weekdayOf } from "./time";

export type BookingStatus = "confirmed" | "completed" | "cancelled" | "no_show";

export interface Service {
  id: number;
  name: string;
  description: string;
  duration_min: number;
  price_cents: number;
  active: boolean;
  sort_order: number;
}

export interface Booking {
  id: number;
  code: string;
  service_id: number;
  service_name: string;
  price_cents: number;
  booking_date: string;
  start_min: number;
  end_min: number;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  notes: string;
  status: BookingStatus;
  created_at: string;
}

export interface Hours {
  weekday: number;
  open_min: number | null;
  close_min: number | null;
}

export class BookingError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

// ---------- services & hours ----------

export async function listServices(opts: { includeInactive?: boolean } = {}) {
  const { rows } = await query<Service>(
    `SELECT id, name, description, duration_min, price_cents, active, sort_order
       FROM services ${opts.includeInactive ? "" : "WHERE active"}
      ORDER BY sort_order, id`,
  );
  return rows;
}

export async function getHours(db: Db = { query }) {
  const { rows } = await db.query<Hours>(
    "SELECT weekday, open_min, close_min FROM business_hours ORDER BY weekday",
  );
  return rows;
}

// ---------- availability ----------

type Interval = { start_min: number; end_min: number };

/** Max number of bookings running simultaneously anywhere inside [start, end). */
function peakOverlap(start: number, end: number, booked: Interval[]): number {
  const overlapping = booked.filter((b) => b.start_min < end && b.end_min > start);
  if (overlapping.length === 0) return 0;
  // Concurrency can only increase at `start` or at the start of a booking.
  const points = [start, ...overlapping.map((b) => b.start_min).filter((p) => p > start)];
  let peak = 0;
  for (const p of points) {
    const n = overlapping.filter((b) => b.start_min <= p && b.end_min > p).length;
    if (n > peak) peak = n;
  }
  return peak;
}

export interface DayAvailability {
  date: string;
  open: boolean;
  slots: number[]; // start times in minutes since midnight
}

/**
 * Computes bookable start times for a service across a range of days with two
 * queries (hours + bookings), so the whole calendar loads in a single request.
 */
export async function getAvailability(
  durationMin: number,
  fromDate: string,
  days: number,
  db: Db = { query },
): Promise<DayAvailability[]> {
  const now = nowInZone(business.timezone);
  const lastDate = addDays(now.date, bookingRules.maxDaysAhead - 1);
  const toDate = addDays(fromDate, days - 1);

  const hours = await getHours(db);
  const { rows: booked } = await db.query<Interval & { booking_date: string }>(
    `SELECT booking_date, start_min, end_min FROM bookings
      WHERE booking_date BETWEEN $1 AND $2 AND status IN ('confirmed', 'completed')`,
    [fromDate, toDate],
  );

  const result: DayAvailability[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(fromDate, i);
    const h = hours.find((x) => x.weekday === weekdayOf(date));
    const inWindow = date >= now.date && date <= lastDate;
    if (!inWindow || !h || h.open_min == null || h.close_min == null) {
      result.push({ date, open: Boolean(inWindow && h?.open_min != null), slots: [] });
      continue;
    }
    const dayBookings = booked.filter((b) => b.booking_date === date);
    const earliest = date === now.date ? now.minutes + bookingRules.leadTimeMin : 0;
    const slots: number[] = [];
    for (let s = h.open_min; s + durationMin <= h.close_min; s += bookingRules.slotStepMin) {
      if (s < earliest) continue;
      if (peakOverlap(s, s + durationMin, dayBookings) < bookingRules.capacity) slots.push(s);
    }
    result.push({ date, open: true, slots });
  }
  return result;
}

// ---------- create / lookup / cancel ----------

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I

function newCode() {
  let s = "";
  for (let i = 0; i < 6; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return s;
}

export interface NewBooking {
  serviceId: number;
  date: string;
  startMin: number;
  name: string;
  email: string;
  phone: string;
  notes: string;
}

export async function createBooking(input: NewBooking): Promise<Booking> {
  return transaction(async (tx) => {
    // Serialise bookings for the same day so two customers can't grab the last
    // chair at the same moment. The lock is released at COMMIT/ROLLBACK.
    await tx.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`booking:${input.date}`]);

    const { rows: services } = await tx.query<Service>(
      "SELECT * FROM services WHERE id = $1 AND active",
      [input.serviceId],
    );
    const service = services[0];
    if (!service) throw new BookingError("That service is no longer available.", 404);

    const [day] = await getAvailability(service.duration_min, input.date, 1, tx);
    if (!day.slots.includes(input.startMin)) {
      throw new BookingError("Sorry, that time was just taken. Please pick another slot.", 409);
    }

    const { rows } = await tx.query<Booking>(
      `INSERT INTO bookings (code, service_id, service_name, price_cents, booking_date,
                             start_min, end_min, customer_name, customer_email,
                             customer_phone, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        newCode(),
        service.id,
        service.name,
        service.price_cents,
        input.date,
        input.startMin,
        input.startMin + service.duration_min,
        input.name,
        input.email.toLowerCase(),
        input.phone,
        input.notes,
      ],
    );
    return rows[0];
  });
}

export async function findBooking(code: string, email: string) {
  const { rows } = await query<Booking>(
    "SELECT * FROM bookings WHERE code = $1 AND customer_email = lower($2)",
    [code.trim().toUpperCase(), email.trim()],
  );
  return rows[0] ?? null;
}

export function canCustomerCancel(b: Booking): boolean {
  if (b.status !== "confirmed") return false;
  const now = nowInZone(business.timezone);
  if (b.booking_date > now.date) {
    // Cutoff could still cross midnight; compare in absolute minutes.
    const daysAhead =
      (Date.parse(`${b.booking_date}T00:00:00Z`) - Date.parse(`${now.date}T00:00:00Z`)) / 86_400_000;
    return daysAhead * 1440 + b.start_min - now.minutes >= bookingRules.cancelCutoffMin;
  }
  return b.booking_date === now.date && b.start_min - now.minutes >= bookingRules.cancelCutoffMin;
}

export async function cancelBookingByCustomer(code: string, email: string) {
  const booking = await findBooking(code, email);
  if (!booking) throw new BookingError("We couldn't find a booking with those details.", 404);
  if (!canCustomerCancel(booking)) {
    throw new BookingError(
      `Online cancellation closes ${bookingRules.cancelCutoffMin / 60} hours before your appointment. Please call us.`,
      409,
    );
  }
  const { rows } = await query<Booking>(
    `UPDATE bookings SET status = 'cancelled', updated_at = now() WHERE id = $1 RETURNING *`,
    [booking.id],
  );
  return rows[0];
}
