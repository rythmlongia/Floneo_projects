import { z } from "zod";
import { handler, readJson } from "@/lib/api";
import { createBooking } from "@/lib/bookings";
import { isValidDate } from "@/lib/time";

const schema = z.object({
  serviceId: z.number().int().positive(),
  date: z.string().refine(isValidDate, "invalid date"),
  startMin: z.number().int().min(0).max(1439),
  name: z.string().trim().min(2, "please enter your name").max(80),
  email: z.email("please enter a valid email").max(120),
  phone: z
    .string()
    .trim()
    .min(7, "please enter a phone number")
    .max(20)
    .regex(/^[+\d\s()-]*$/, "phone can contain digits, spaces, + and - only"),
  notes: z.string().trim().max(500).default(""),
  // Honeypot: real users never see or fill this field.
  website: z.string().max(0, "invalid submission").optional(),
});

export const POST = handler(async (req: Request) => {
  const input = schema.parse(await readJson(req));
  const booking = await createBooking(input);
  return Response.json({ booking }, { status: 201 });
});
