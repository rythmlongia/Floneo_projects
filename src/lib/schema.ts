import type { Db } from "./db";

export const SCHEMA_SQL = [
  `CREATE TABLE IF NOT EXISTS services (
    id           SERIAL PRIMARY KEY,
    name         TEXT NOT NULL,
    description  TEXT NOT NULL DEFAULT '',
    duration_min INT  NOT NULL CHECK (duration_min BETWEEN 5 AND 480),
    price_cents  INT  NOT NULL CHECK (price_cents >= 0),
    active       BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order   INT  NOT NULL DEFAULT 0,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS business_hours (
    weekday   INT PRIMARY KEY CHECK (weekday BETWEEN 0 AND 6),
    open_min  INT,
    close_min INT,
    CHECK ((open_min IS NULL AND close_min IS NULL)
        OR (open_min >= 0 AND close_min <= 1440 AND open_min < close_min))
  )`,
  `CREATE TABLE IF NOT EXISTS bookings (
    id             SERIAL PRIMARY KEY,
    code           TEXT NOT NULL UNIQUE,
    service_id     INT  NOT NULL REFERENCES services(id),
    service_name   TEXT NOT NULL,
    price_cents    INT  NOT NULL,
    booking_date   DATE NOT NULL,
    start_min      INT  NOT NULL,
    end_min        INT  NOT NULL,
    customer_name  TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    customer_phone TEXT NOT NULL DEFAULT '',
    notes          TEXT NOT NULL DEFAULT '',
    status         TEXT NOT NULL DEFAULT 'confirmed'
                   CHECK (status IN ('confirmed', 'completed', 'cancelled', 'no_show')),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (start_min >= 0 AND end_min <= 1440 AND start_min < end_min)
  )`,
  `CREATE INDEX IF NOT EXISTS bookings_date_idx ON bookings (booking_date, start_min)`,
  `CREATE INDEX IF NOT EXISTS bookings_email_idx ON bookings (lower(customer_email))`,
];

const DEFAULT_SERVICES = [
  ["Signature Haircut", "Consultation, precision cut, wash and style finished with product.", 45, 60000],
  ["Skin Fade", "Clean, seamless fade from skin to length, sharpened with a straight razor line-up.", 50, 70000],
  ["Beard Sculpt", "Shape, trim and hot-towel finish with conditioning beard oil.", 30, 40000],
  ["Cut + Beard Combo", "Our signature haircut paired with a full beard sculpt.", 75, 95000],
  ["Hot Towel Shave", "Traditional straight-razor shave with hot towels and a cooling balm.", 40, 55000],
  ["Kids Cut (under 12)", "Patient, friendly cut for the little ones.", 30, 35000],
] as const;

// [weekday, open, close] – null means closed. 0 = Sunday.
const DEFAULT_HOURS: [number, number | null, number | null][] = [
  [0, 11 * 60, 17 * 60],
  [1, null, null],
  [2, 10 * 60, 20 * 60],
  [3, 10 * 60, 20 * 60],
  [4, 10 * 60, 20 * 60],
  [5, 10 * 60, 21 * 60],
  [6, 9 * 60, 21 * 60],
];

export async function seed(db: Db) {
  const { rows } = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM services");
  if (rows[0].n === 0) {
    let order = 0;
    for (const [name, description, duration, price] of DEFAULT_SERVICES) {
      await db.query(
        `INSERT INTO services (name, description, duration_min, price_cents, sort_order)
         VALUES ($1, $2, $3, $4, $5)`,
        [name, description, duration, price, order++],
      );
    }
  }
  for (const [weekday, open, close] of DEFAULT_HOURS) {
    await db.query(
      `INSERT INTO business_hours (weekday, open_min, close_min) VALUES ($1, $2, $3)
       ON CONFLICT (weekday) DO NOTHING`,
      [weekday, open, close],
    );
  }
}
