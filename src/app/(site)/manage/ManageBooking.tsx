"use client";

import Link from "next/link";
import { useState } from "react";
import { api, StatusBadgeClass, STATUS_STYLES, type BookingDTO } from "@/components/client";
import { formatMoney } from "@/lib/config";
import { formatDate, formatTime } from "@/lib/time";

interface Result {
  booking: BookingDTO;
  canCancel: boolean;
}

export function ManageBooking() {
  const [creds, setCreds] = useState({ code: "", email: "" });
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  async function run(url: string) {
    setBusy(true);
    setError(null);
    try {
      setResult(await api<Result>(url, { method: "POST", json: creds }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <div className="mt-8">
      <form
        className="card grid gap-4 p-6 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          run("/api/bookings/lookup");
        }}
      >
        <div>
          <label className="label" htmlFor="code">Booking code</label>
          <input
            id="code"
            className="input font-mono tracking-widest uppercase"
            required
            maxLength={12}
            placeholder="ABC123"
            value={creds.code}
            onChange={(e) => setCreds({ ...creds, code: e.target.value.toUpperCase() })}
          />
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            className="input"
            required
            value={creds.email}
            onChange={(e) => setCreds({ ...creds, email: e.target.value })}
          />
        </div>
        <button className="btn-primary" disabled={busy}>
          {busy && !result ? "Searching…" : "Find booking"}
        </button>
      </form>

      {error && (
        <div role="alert" className="mt-5 rounded-xl border border-blood/20 bg-blood/5 px-4 py-3 text-sm text-blood">
          {error}
        </div>
      )}

      {result && (
        <div className="card mt-6 animate-rise overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-6 py-4">
            <span className="font-mono text-lg tracking-widest">{result.booking.code}</span>
            <span className={StatusBadgeClass(result.booking.status)}>
              {STATUS_STYLES[result.booking.status].label}
            </span>
          </div>
          <div className="p-6">
            <h2 className="font-display text-2xl font-semibold">{result.booking.service_name}</h2>
            <p className="mt-1 text-muted">
              {formatDate(result.booking.booking_date)} · {formatTime(result.booking.start_min)} –{" "}
              {formatTime(result.booking.end_min)} · {formatMoney(result.booking.price_cents)}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {result.canCancel && !confirming && (
                <button className="btn-ghost text-blood" onClick={() => setConfirming(true)}>
                  Cancel appointment
                </button>
              )}
              {confirming && (
                <div className="flex w-full flex-wrap items-center gap-3 rounded-xl bg-blood/5 p-4">
                  <span className="flex-1 text-sm">Cancel this appointment? Your slot will be released.</span>
                  <button className="btn-ghost" onClick={() => setConfirming(false)}>
                    Keep it
                  </button>
                  <button
                    className="btn bg-blood text-white hover:bg-blood/90"
                    disabled={busy}
                    onClick={() => run("/api/bookings/cancel")}
                  >
                    Yes, cancel
                  </button>
                </div>
              )}
              {result.booking.status === "cancelled" && (
                <Link href="/book" className="btn-brass">
                  Book a new time
                </Link>
              )}
              {result.booking.status === "confirmed" && !result.canCancel && (
                <p className="text-sm text-muted">
                  Online cancellation has closed for this appointment. Please call the shop to make changes.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
