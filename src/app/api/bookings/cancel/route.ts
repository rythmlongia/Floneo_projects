import { z } from "zod";
import { handler, readJson } from "@/lib/api";
import { cancelBookingByCustomer } from "@/lib/bookings";

const schema = z.object({ code: z.string().trim().min(4).max(12), email: z.email() });

export const POST = handler(async (req: Request) => {
  const { code, email } = schema.parse(await readJson(req));
  const booking = await cancelBookingByCustomer(code, email);
  return Response.json({ booking, canCancel: false });
});
