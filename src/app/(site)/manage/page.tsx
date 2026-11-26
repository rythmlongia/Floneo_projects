import type { Metadata } from "next";
import { ManageBooking } from "./ManageBooking";

export const metadata: Metadata = { title: "Manage your booking" };

export default function ManagePage() {
  return (
    <div className="mx-auto max-w-2xl px-5 py-12 sm:py-16">
      <p className="eyebrow">Manage booking</p>
      <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight sm:text-5xl">Find your appointment</h1>
      <p className="mt-3 text-muted">Enter your booking code and the email you booked with to view or cancel.</p>
      <ManageBooking />
    </div>
  );
}
