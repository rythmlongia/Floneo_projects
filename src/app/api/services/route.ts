import { connection } from "next/server";
import { handler } from "@/lib/api";
import { listServices } from "@/lib/bookings";

export const GET = handler(async () => {
  await connection();
  return Response.json({ services: await listServices() });
});
