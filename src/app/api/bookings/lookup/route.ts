import { z } from "zod";
import { handler, HttpError, readJson } from "@/lib/api";
import { canCustomerCancel, findBooking } from "@/lib/bookings";

const schema = z.object({ code: z.string().trim().min(4).max(12), email: z.email() });

// POST (not GET) so the customer's email never ends up in URLs or logs.
export const POST = handler(async (req: Request) => {
  const { code, email } = schema.parse(await readJson(req));
  const booking = await findBooking(code, email);
  if (!booking) throw new HttpError(404, "We couldn't find a booking with those details.");
  return Response.json({ booking, canCancel: canCustomerCancel(booking) });
});
