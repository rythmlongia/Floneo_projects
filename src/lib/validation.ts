import { z } from "zod";

export const serviceSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).default(""),
  duration_min: z.number().int().min(5).max(480),
  price_cents: z.number().int().min(0).max(10_000_000),
  active: z.boolean().default(true),
});
