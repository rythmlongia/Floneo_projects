import { connection, type NextRequest } from "next/server";
import { z } from "zod";
import { handler, HttpError } from "@/lib/api";
import { getAvailability, listServices } from "@/lib/bookings";
import { bookingRules, business } from "@/lib/config";
import { nowInZone } from "@/lib/time";

export const GET = handler(async (req: NextRequest) => {
  await connection();
  const serviceId = z.coerce.number().int().positive().parse(req.nextUrl.searchParams.get("serviceId"));
  const service = (await listServices()).find((s) => s.id === serviceId);
  if (!service) throw new HttpError(404, "Service not found.");
  const today = nowInZone(business.timezone).date;
  const days = await getAvailability(service.duration_min, today, bookingRules.maxDaysAhead);
  return Response.json({ today, service, days }, { headers: { "Cache-Control": "no-store" } });
});
