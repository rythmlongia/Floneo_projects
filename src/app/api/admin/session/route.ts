import { connection } from "next/server";
import { z } from "zod";
import { handler, HttpError, readJson } from "@/lib/api";
import { checkPassword, endSession, isAdmin, startSession } from "@/lib/auth";

export const GET = handler(async () => {
  await connection();
  return Response.json({ authenticated: await isAdmin() });
});

export const POST = handler(async (req: Request) => {
  const { password } = z.object({ password: z.string().max(200) }).parse(await readJson(req));
  if (!checkPassword(password)) {
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    throw new HttpError(401, "Incorrect password.");
  }
  await startSession();
  return Response.json({ authenticated: true });
});

export const DELETE = handler(async () => {
  await endSession();
  return Response.json({ authenticated: false });
});
