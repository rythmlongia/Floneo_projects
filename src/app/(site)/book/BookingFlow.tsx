"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api, ApiError, icsFor, type BookingDTO, type ServiceDTO } from "@/components/client";
import { business, formatMoney } from "@/lib/config";
import { formatDate, formatTime } from "@/lib/time";

interface Day {
  date: string;
  open: boolean;
  slots: number[];
}

type Step = 1 | 2 | 3 | 4;

export function BookingFlow() {
  const params = useSearchParams();
  const [services, setServices] = useState<ServiceDTO[] | null>(null);
  const [service, setService] = useState<ServiceDTO | null>(null);
  const [days, setDays] = useState<Day[] | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<number | null>(null);
  const [step, setStep] = useState<Step>(1);
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState<BookingDTO | null>(null);

  const loadAvailability = useCallback(async (s: ServiceDTO, keepDate?: string | null) => {
    const { days } = await api<{ days: Day[] }>(`/api/availability?serviceId=${s.id}`);
    setDays(days);
    const first = days.find((d) => d.slots.length > 0);
    const keep = keepDate && days.find((d) => d.date === keepDate && d.slots.length > 0);
    setDate(keep ? keepDate : (first?.date ?? null));
  }, []);

  const chooseService = useCallback(
    (s: ServiceDTO) => {
      setError(null);
      setService(s);
      setSlot(null);
      setDays(null);
      setStep(2);
      loadAvailability(s).catch((e) => setError(e.message));
    },
    [loadAvailability],
  );

  useEffect(() => {
    api<{ services: ServiceDTO[] }>("/api/services")
      .then(({ services }) => {
        setServices(services);
        const pre = services.find((s) => String(s.id) === params.get("service"));
        if (pre) chooseService(pre);
      })
      .catch((e) => setError(e.message));
  }, [params, chooseService]);

  const selectedDay = days?.find((d) => d.date === date);

  return (
    <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_340px]">
      <div className="min-w-0">
        {step < 4 && <Stepper step={step} onJump={(s) => s < step && setStep(s)} />}
        {error && (
          <div role="alert" className="mt-6 rounded-xl border border-blood/20 bg-blood/5 px-4 py-3 text-sm text-blood">
            {error}
          </div>
        )}

        {step === 1 && (
          <section className="mt-8 animate-rise">
            <h2 className="font-display text-2xl font-semibold">Choose a service</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {!services &&
                Array.from({ length: 6 }, (_, i) => <div key={i} className="card h-28 animate-pulse" />)}
              {services?.map((s) => (
                <button
                  key={s.id}
                  onClick={() => chooseService(s)}
                  className={`card cursor-pointer p-5 text-left transition hover:border-brass/60 ${
                    service?.id === s.id ? "border-brass ring-4 ring-brass/10" : ""
                  }`}
                >
                  <div className="flex justify-between gap-3">
                    <span className="font-semibold">{s.name}</span>
                    <span className="font-semibold text-brass-dark">{formatMoney(s.price_cents)}</span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-sm text-muted">{s.description}</p>
                  <p className="mt-3 text-xs font-medium text-muted">{s.duration_min} minutes</p>
                </button>
              ))}
            </div>
          </section>
        )}

        {step === 2 && service && (
          <section className="mt-8 animate-rise">
            <h2 className="font-display text-2xl font-semibold">Pick a date & time</h2>
            {!days ? (
              <div className="mt-5 h-64 animate-pulse rounded-2xl bg-paper-2" />
            ) : (
              <>
                <DateStrip days={days} value={date} onChange={(d) => (setDate(d), setSlot(null))} />
                <div className="mt-6">
                  {selectedDay && selectedDay.slots.length > 0 ? (
                    <SlotGrid slots={selectedDay.slots} value={slot} onChange={setSlot} />
                  ) : (
                    <p className="card p-6 text-center text-muted">
                      No times left on this day — try another date.
                    </p>
                  )}
                </div>
                <div className="mt-8 flex justify-between">
                  <button className="btn-ghost" onClick={() => setStep(1)}>
                    ← Change service
                  </button>
                  <button className="btn-primary" disabled={slot === null} onClick={() => setStep(3)}>
                    Continue
                  </button>
                </div>
              </>
            )}
          </section>
        )}

        {step === 3 && service && date && slot !== null && (
          <DetailsForm
            onBack={() => setStep(2)}
            onSubmit={async (details) => {
              setError(null);
              try {
                const { booking } = await api<{ booking: BookingDTO }>("/api/bookings", {
                  method: "POST",
                  json: { serviceId: service.id, date, startMin: slot, ...details },
                });
                setBooking(booking);
                setStep(4);
                window.scrollTo({ top: 0, behavior: "smooth" });
              } catch (e) {
                setError((e as Error).message);
                if (e instanceof ApiError && e.status === 409) {
                  setSlot(null);
                  setDays(null);
                  setStep(2);
                  await loadAvailability(service, date);
                }
              }
            }}
          />
        )}

        {step === 4 && booking && <Confirmation booking={booking} />}
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="card overflow-hidden">
          <div className="pole h-1.5" />
          <div className="p-6">
            <p className="eyebrow">Your appointment</p>
            <dl className="mt-4 space-y-3 text-sm">
              <SummaryRow label="Service" value={service?.name} />
              <SummaryRow label="Duration" value={service ? `${service.duration_min} min` : undefined} />
              <SummaryRow label="Date" value={date && step > 1 ? formatDate(date) : undefined} />
              <SummaryRow
                label="Time"
                value={slot !== null && service ? `${formatTime(slot)} – ${formatTime(slot + service.duration_min)}` : undefined}
              />
            </dl>
            <div className="mt-5 flex items-baseline justify-between border-t border-line pt-4">
              <span className="text-sm text-muted">Pay at the shop</span>
              <span className="font-display text-2xl font-semibold">
                {service ? formatMoney(service.price_cents) : "—"}
              </span>
            </div>
          </div>
        </div>
        <p className="mt-4 px-1 text-xs leading-relaxed text-muted">
          Free cancellation online up to 2 hours before your appointment. Questions? Call {business.phone}.
        </p>
      </aside>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className={`text-right font-medium ${value ? "" : "text-muted/50"}`}>{value ?? "—"}</dd>
    </div>
  );
}

function Stepper({ step, onJump }: { step: Step; onJump: (s: Step) => void }) {
  const labels = ["Service", "Date & time", "Your details"];
  return (
    <ol className="flex items-center gap-2 text-sm">
      {labels.map((l, i) => {
        const n = (i + 1) as Step;
        const done = n < step;
        const active = n === step;
        return (
          <li key={l} className="flex items-center gap-2">
            <button
              onClick={() => onJump(n)}
              disabled={!done}
              className={`flex items-center gap-2 rounded-full py-1 pr-3 pl-1 transition ${
                active ? "bg-ink text-paper" : done ? "cursor-pointer text-ink hover:bg-paper-2" : "text-muted"
              }`}
            >
              <span
                className={`grid size-6 place-items-center rounded-full text-xs font-semibold ${
                  active ? "bg-brass text-white" : done ? "bg-ink text-paper" : "bg-paper-2"
                }`}
              >
                {done ? "✓" : n}
              </span>
              <span className="hidden sm:inline">{l}</span>
            </button>
            {i < labels.length - 1 && <span className="h-px w-6 bg-line" />}
          </li>
        );
      })}
    </ol>
  );
}

function DateStrip({ days, value, onChange }: { days: Day[]; value: string | null; onChange: (d: string) => void }) {
  return (
    <div className="-mx-1 mt-5 flex gap-2 overflow-x-auto px-1 pb-2">
      {days.map((d) => {
        const dt = new Date(`${d.date}T00:00:00Z`);
        const available = d.slots.length > 0;
        const selected = d.date === value;
        return (
          <button
            key={d.date}
            disabled={!available}
            onClick={() => onChange(d.date)}
            className={`flex w-16 shrink-0 cursor-pointer flex-col items-center rounded-2xl border py-3 transition disabled:cursor-not-allowed ${
              selected
                ? "border-ink bg-ink text-paper"
                : available
                  ? "border-line bg-white hover:border-brass"
                  : "border-transparent bg-paper-2/60 text-muted/50"
            }`}
          >
            <span className="text-[11px] font-semibold uppercase">
              {dt.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" })}
            </span>
            <span className="font-display text-2xl font-semibold">{dt.getUTCDate()}</span>
            <span className={`text-[10px] ${selected ? "text-paper/60" : "text-muted"}`}>
              {!d.open ? "Closed" : available ? `${d.slots.length} free` : "Full"}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function SlotGrid({ slots, value, onChange }: { slots: number[]; value: number | null; onChange: (s: number) => void }) {
  const groups = useMemo(
    () =>
      [
        ["Morning", slots.filter((s) => s < 12 * 60)],
        ["Afternoon", slots.filter((s) => s >= 12 * 60 && s < 17 * 60)],
        ["Evening", slots.filter((s) => s >= 17 * 60)],
      ] as const,
    [slots],
  );
  return (
    <div className="space-y-5">
      {groups.map(
        ([label, list]) =>
          list.length > 0 && (
            <div key={label}>
              <p className="label">{label}</p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {list.map((s) => (
                  <button
                    key={s}
                    onClick={() => onChange(s)}
                    className={`cursor-pointer rounded-xl border py-2.5 text-sm font-medium transition ${
                      value === s
                        ? "border-brass bg-brass text-white shadow-md shadow-brass/20"
                        : "border-line bg-white hover:border-brass"
                    }`}
                  >
                    {formatTime(s)}
                  </button>
                ))}
              </div>
            </div>
          ),
      )}
    </div>
  );
}

interface Details {
  name: string;
  email: string;
  phone: string;
  notes: string;
  website: string;
}

function DetailsForm({ onBack, onSubmit }: { onBack: () => void; onSubmit: (d: Details) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="mt-8 animate-rise"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        await onSubmit({
          name: String(f.get("name") ?? ""),
          email: String(f.get("email") ?? ""),
          phone: String(f.get("phone") ?? ""),
          notes: String(f.get("notes") ?? ""),
          website: String(f.get("website") ?? ""),
        });
        setBusy(false);
      }}
    >
      <h2 className="font-display text-2xl font-semibold">Your details</h2>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="name">Full name</label>
          <input id="name" name="name" className="input" required minLength={2} maxLength={80} autoComplete="name" />
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" className="input" required maxLength={120} autoComplete="email" />
        </div>
        <div>
          <label className="label" htmlFor="phone">Phone</label>
          <input id="phone" name="phone" type="tel" className="input" required minLength={7} maxLength={20} autoComplete="tel" placeholder="+91 …" />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="notes">Notes for your barber (optional)</label>
          <textarea id="notes" name="notes" rows={3} maxLength={500} className="input resize-none" placeholder="e.g. keep the length on top, sensitive skin…" />
        </div>
        {/* Honeypot field for bots — hidden from people and screen readers. */}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      </div>
      <div className="mt-8 flex justify-between">
        <button type="button" className="btn-ghost" onClick={onBack}>
          ← Back
        </button>
        <button type="submit" className="btn-brass px-7" disabled={busy}>
          {busy ? "Booking…" : "Confirm booking"}
        </button>
      </div>
    </form>
  );
}

function Confirmation({ booking }: { booking: BookingDTO }) {
  const download = () => {
    const blob = new Blob([icsFor(booking, business.name, business.address)], { type: "text/calendar" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `booking-${booking.code}.ics`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <section className="animate-rise">
      <div className="card overflow-hidden">
        <div className="bg-ink px-8 py-10 text-paper">
          <div className="grid size-12 place-items-center rounded-full bg-sage text-2xl">✓</div>
          <h2 className="mt-5 font-display text-3xl font-semibold">You’re booked in, {booking.customer_name.split(" ")[0]}!</h2>
          <p className="mt-2 text-paper/60">Save your booking code — you’ll need it to manage your appointment.</p>
          <p className="mt-6 inline-block rounded-xl border border-white/15 bg-white/5 px-5 py-3 font-mono text-3xl tracking-[0.3em] text-brass">
            {booking.code}
          </p>
        </div>
        <dl className="grid gap-5 p-8 text-sm sm:grid-cols-2">
          <Info label="Service" value={booking.service_name} />
          <Info label="Price" value={formatMoney(booking.price_cents)} />
          <Info label="Date" value={formatDate(booking.booking_date)} />
          <Info label="Time" value={`${formatTime(booking.start_min)} – ${formatTime(booking.end_min)}`} />
          <Info label="Where" value={business.address} />
          <Info label="Booked under" value={booking.customer_email} />
        </dl>
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <button className="btn-primary" onClick={download}>
          Add to calendar
        </button>
        <Link href="/manage" className="btn-ghost">
          Manage booking
        </Link>
        <Link href="/" className="btn-ghost">
          Back to home
        </Link>
      </div>
    </section>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="label">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
