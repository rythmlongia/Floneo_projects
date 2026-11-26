import { connection } from "next/server";
import { z } from "zod";
import { handler, readJson, requireAdmin } from "@/lib/api";
import { getHours } from "@/lib/bookings";
import { transaction } from "@/lib/db";

const day = z
  .object({
    weekday: z.number().int().min(0).max(6),
    open_min: z.number().int().min(0).max(1440).nullable(),
    close_min: z.number().int().min(0).max(1440).nullable(),
  })
  .refine(
    (d) =>
      (d.open_min === null) === (d.close_min === null) &&
      (d.open_min === null || d.open_min < (d.close_min ?? 0)),
    "opening time must be before closing time",
  );

export const GET = handler(async () => {
  await connection();
  await requireAdmin();
  return Response.json({ hours: await getHours() });
});

export const PUT = handler(async (req: Request) => {
  await requireAdmin();
  const { hours } = z.object({ hours: z.array(day).length(7) }).parse(await readJson(req));
  await transaction(async (tx) => {
    for (const h of hours) {
      await tx.query(
        `INSERT INTO business_hours (weekday, open_min, close_min) VALUES ($1, $2, $3)
         ON CONFLICT (weekday) DO UPDATE SET open_min = $2, close_min = $3`,
        [h.weekday, h.open_min, h.close_min],
      );
    }
  });
  return Response.json({ hours: await getHours() });
});
