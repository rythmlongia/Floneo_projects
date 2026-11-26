import { z } from "zod";
import { handler, HttpError, readJson, requireAdmin } from "@/lib/api";
import type { Service } from "@/lib/bookings";
import { query } from "@/lib/db";
import { serviceSchema } from "@/lib/validation";

// Column names come from this fixed list, never from user input.
const COLUMNS = ["name", "description", "duration_min", "price_cents", "active"] as const;

export const PATCH = handler(async (req: Request, ctx: RouteContext<"/api/admin/services/[id]">) => {
  await requireAdmin();
  const id = z.coerce.number().int().positive().parse((await ctx.params).id);
  const s = serviceSchema.partial().parse(await readJson(req));
  const fields = COLUMNS.filter((c) => s[c] !== undefined);
  if (fields.length === 0) throw new HttpError(400, "Nothing to update.");
  const sets = fields.map((c, i) => `${c} = $${i + 2}`).join(", ");
  const { rows } = await query<Service>(`UPDATE services SET ${sets} WHERE id = $1 RETURNING *`, [
    id,
    ...fields.map((c) => s[c]),
  ]);
  if (!rows[0]) throw new HttpError(404, "Service not found.");
  return Response.json({ service: rows[0] });
});
