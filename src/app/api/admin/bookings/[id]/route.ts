import { z } from "zod";
import { handler, HttpError, readJson, requireAdmin } from "@/lib/api";
import type { Booking } from "@/lib/bookings";
import { query } from "@/lib/db";

const schema = z.object({ status: z.enum(["confirmed", "completed", "cancelled", "no_show"]) });

export const PATCH = handler(async (req: Request, ctx: RouteContext<"/api/admin/bookings/[id]">) => {
  await requireAdmin();
  const id = z.coerce.number().int().positive().parse((await ctx.params).id);
  const { status } = schema.parse(await readJson(req));
  const { rows } = await query<Booking>(
    "UPDATE bookings SET status = $1, updated_at = now() WHERE id = $2 RETURNING *",
    [status, id],
  );
  if (!rows[0]) throw new HttpError(404, "Booking not found.");
  return Response.json({ booking: rows[0] });
});
