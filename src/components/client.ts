// Shared client-side types & helpers (safe to import in "use client" files).

export interface ServiceDTO {
  id: number;
  name: string;
  description: string;
  duration_min: number;
  price_cents: number;
  active: boolean;
  sort_order: number;
}

export type BookingStatus = "confirmed" | "completed" | "cancelled" | "no_show";

export interface BookingDTO {
  id: number;
  code: string;
  service_id: number;
  service_name: string;
  price_cents: number;
  booking_date: string;
  start_min: number;
  end_min: number;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  notes: string;
  status: BookingStatus;
  created_at: string;
}

export async function api<T>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: init?.json !== undefined ? { "Content-Type": "application/json" } : init?.headers,
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? `Request failed (${res.status})`);
  return data as T;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const STATUS_STYLES: Record<BookingStatus, { label: string; cls: string }> = {
  confirmed: { label: "Confirmed", cls: "bg-sky-50 text-sky-800 ring-sky-200" },
  completed: { label: "Completed", cls: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
  cancelled: { label: "Cancelled", cls: "bg-stone-100 text-stone-600 ring-stone-200" },
  no_show: { label: "No-show", cls: "bg-rose-50 text-rose-800 ring-rose-200" },
};

export function StatusBadgeClass(s: BookingStatus) {
  return `inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${STATUS_STYLES[s].cls}`;
}

/** Builds an .ics calendar file for a booking (floating local time). */
export function icsFor(b: BookingDTO, businessName: string, address: string): string {
  const stamp = (date: string, min: number) =>
    `${date.replaceAll("-", "")}T${String(Math.floor(min / 60)).padStart(2, "0")}${String(min % 60).padStart(2, "0")}00`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//booking//EN",
    "BEGIN:VEVENT",
    `UID:${b.code}@booking`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    `DTSTART:${stamp(b.booking_date, b.start_min)}`,
    `DTEND:${stamp(b.booking_date, b.end_min)}`,
    `SUMMARY:${b.service_name} at ${businessName}`,
    `LOCATION:${address.replaceAll(",", "\\,")}`,
    `DESCRIPTION:Booking code ${b.code}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
