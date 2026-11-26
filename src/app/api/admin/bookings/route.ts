import { connection, type NextRequest } from "next/server";
import { z } from "zod";
import { handler, requireAdmin } from "@/lib/api";
import type { Booking } from "@/lib/bookings";
import { query } from "@/lib/db";
import { isValidDate } from "@/lib/time";

const params = z.object({
  from: z.string().refine(isValidDate).optional(),
  to: z.string().refine(isValidDate).optional(),
  status: z.enum(["all", "confirmed", "completed", "cancelled", "no_show"]).default("all"),
  q: z.string().trim().max(100).optional(),
});

export const GET = handler(async (req: NextRequest) => {
  await connection();
  await requireAdmin();
  const p = params.parse(Object.fromEntries(req.nextUrl.searchParams));
  const where: string[] = [];
  const args: unknown[] = [];
  const param = (v: unknown) => {
    args.push(v);
    return `$${args.length}`;
  };
  if (p.from) where.push(`booking_date >= ${param(p.from)}`);
  if (p.to) where.push(`booking_date <= ${param(p.to)}`);
  if (p.status !== "all") where.push(`status = ${param(p.status)}`);
  if (p.q) {
    const n = param(`%${p.q.toLowerCase()}%`);
    where.push(
      `(lower(customer_name) LIKE ${n} OR customer_email LIKE ${n} OR lower(code) LIKE ${n} OR customer_phone LIKE ${n})`,
    );
  }
  const { rows } = await query<Booking>(
    `SELECT * FROM bookings ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY booking_date, start_min LIMIT 500`,
    args,
  );
  return Response.json({ bookings: rows });
});
