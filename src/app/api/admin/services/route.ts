import { connection } from "next/server";
import { handler, readJson, requireAdmin } from "@/lib/api";
import { listServices, type Service } from "@/lib/bookings";
import { query } from "@/lib/db";
import { serviceSchema } from "@/lib/validation";

export const GET = handler(async () => {
  await connection();
  await requireAdmin();
  return Response.json({ services: await listServices({ includeInactive: true }) });
});

export const POST = handler(async (req: Request) => {
  await requireAdmin();
  const s = serviceSchema.parse(await readJson(req));
  const { rows } = await query<Service>(
    `INSERT INTO services (name, description, duration_min, price_cents, active, sort_order)
     VALUES ($1, $2, $3, $4, $5, (SELECT coalesce(max(sort_order), 0) + 1 FROM services))
     RETURNING *`,
    [s.name, s.description, s.duration_min, s.price_cents, s.active],
  );
  return Response.json({ service: rows[0] }, { status: 201 });
});
