// Business-wide settings. Most can be overridden with environment variables
// so the same codebase can be deployed for a different shop.

export const business = {
  name: process.env.NEXT_PUBLIC_BUSINESS_NAME ?? "Northline Barbers",
  tagline: "Sharp cuts. Zero waiting.",
  address: "14 Residency Road, Bengaluru 560025",
  phone: "+91 98765 43210",
  email: "hello@northline.example",
  // All booking dates/times are stored as local wall-clock time in this zone.
  timezone: process.env.BUSINESS_TIMEZONE ?? "Asia/Kolkata",
  currency: "INR",
  locale: "en-IN",
};

export function formatMoney(cents: number): string {
  return new Intl.NumberFormat(business.locale, {
    style: "currency",
    currency: business.currency,
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

export const bookingRules = {
  // How many customers can be served at the same time (number of chairs).
  capacity: Number(process.env.BOOKING_CAPACITY ?? 2),
  // Start times are offered every N minutes.
  slotStepMin: 15,
  // Customers can't book closer than this to "now".
  leadTimeMin: 60,
  // How far ahead the calendar opens.
  maxDaysAhead: 21,
  // Customers can cancel online up to this many minutes before the start.
  cancelCutoffMin: 120,
};
