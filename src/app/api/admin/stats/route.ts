import { connection } from "next/server";
import { handler, requireAdmin } from "@/lib/api";
import { business } from "@/lib/config";
import { query } from "@/lib/db";
import { addDays, nowInZone } from "@/lib/time";

export const GET = handler(async () => {
  await connection();
  await requireAdmin();
  const today = nowInZone(business.timezone).date;
  const monthStart = `${today.slice(0, 7)}-01`;
  const { rows } = await query<Record<string, number>>(
    `SELECT
       count(*) FILTER (WHERE booking_date = $1 AND status IN ('confirmed','completed'))::int AS today,
       count(*) FILTER (WHERE booking_date BETWEEN $1 AND $2 AND status = 'confirmed')::int AS next7,
       coalesce(sum(price_cents) FILTER (WHERE booking_date BETWEEN $3 AND $1
                                          AND status = 'completed'), 0)::int AS revenue_month,
       coalesce(sum(price_cents) FILTER (WHERE booking_date >= $1 AND status = 'confirmed'), 0)::int
         AS pipeline,
       count(*) FILTER (WHERE booking_date >= $3 AND status = 'cancelled')::int AS cancelled_month,
       count(*) FILTER (WHERE booking_date >= $3 AND status = 'no_show')::int AS no_show_month,
       count(*) FILTER (WHERE created_at > now() - interval '7 days')::int AS created_7d
     FROM bookings`,
    [today, addDays(today, 6), monthStart],
  );
  const { rows: daily } = await query<{ date: string; n: number }>(
    `SELECT d::date::text AS date, count(b.id)::int AS n
       FROM generate_series($1::date, $2::date, interval '1 day') d
       LEFT JOIN bookings b ON b.booking_date = d::date AND b.status IN ('confirmed','completed')
      GROUP BY d ORDER BY d`,
    [today, addDays(today, 13)],
  );
  return Response.json({ today, stats: rows[0], daily });
});
