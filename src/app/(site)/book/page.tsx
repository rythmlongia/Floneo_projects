import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingFlow } from "./BookingFlow";

export const metadata: Metadata = { title: "Book an appointment" };

export default function BookPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:py-16">
      <p className="eyebrow">Online booking</p>
      <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight sm:text-5xl">
        Book your appointment
      </h1>
      <Suspense fallback={<div className="mt-10 h-96 animate-pulse rounded-2xl bg-paper-2" />}>
        <BookingFlow />
      </Suspense>
    </div>
  );
}
