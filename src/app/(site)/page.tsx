import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { getHours, listServices } from "@/lib/bookings";
import { business, formatMoney } from "@/lib/config";
import { formatTime, WEEKDAYS } from "@/lib/time";

export default function HomePage() {
  return (
    <>
      <Hero />
      <section id="services" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">The menu</p>
            <h2 className="mt-2 font-display text-4xl font-semibold tracking-tight sm:text-5xl">
              Services & prices
            </h2>
          </div>
          <p className="max-w-sm text-muted">
            Transparent pricing, no surprises. Every service includes a consultation and a hot-towel finish.
          </p>
        </div>
        <Suspense fallback={<ServicesSkeleton />}>
          <Services />
        </Suspense>
      </section>
      <HowItWorks />
      <section id="visit" className="mx-auto grid max-w-6xl scroll-mt-20 gap-6 px-5 py-20 md:grid-cols-5">
        <div className="md:col-span-2">
          <p className="eyebrow">Visit us</p>
          <h2 className="mt-2 font-display text-4xl font-semibold tracking-tight">Find the chair.</h2>
          <p className="mt-4 text-muted">{business.address}</p>
          <p className="mt-1 text-muted">{business.phone}</p>
          <p className="mt-1 text-muted">{business.email}</p>
          <div className="mt-8 grid gap-4">
            {[
              ["“Best fade I’ve had in Bengaluru. Booking took 20 seconds.”", "Arjun M."],
              ["“On time, every time. The hot towel shave is unreal.”", "Kabir S."],
            ].map(([quote, who]) => (
              <figure key={who} className="card p-5">
                <blockquote className="font-display text-lg leading-snug">{quote}</blockquote>
                <figcaption className="mt-2 text-sm text-muted">— {who}</figcaption>
              </figure>
            ))}
          </div>
        </div>
        <div className="card overflow-hidden md:col-span-3">
          <div className="pole h-2" />
          <div className="p-6 sm:p-8">
            <h3 className="font-display text-2xl font-semibold">Opening hours</h3>
            <Suspense fallback={<div className="mt-6 h-64 animate-pulse rounded-xl bg-paper-2" />}>
              <HoursTable />
            </Suspense>
          </div>
        </div>
      </section>
      <section className="px-5 pb-20">
        <div className="grain mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 rounded-3xl bg-ink p-10 text-paper sm:flex-row sm:items-center sm:p-14">
          <div>
            <h2 className="font-display text-3xl font-semibold sm:text-4xl">Ready for a fresh cut?</h2>
            <p className="mt-2 text-paper/60">Pick a time that suits you — we’ll have the chair ready.</p>
          </div>
          <Link href="/book" className="btn-brass px-7 py-3 text-base">
            Book an appointment →
          </Link>
        </div>
      </section>
    </>
  );
}

function Hero() {
  return (
    <section className="grain relative overflow-hidden bg-ink text-paper">
      <div className="pole absolute top-0 right-0 hidden h-full w-6 opacity-90 lg:block" aria-hidden />
      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 sm:py-28 lg:grid-cols-[1.4fr_1fr] lg:items-center">
        <div className="animate-rise">
          <p className="eyebrow">Est. 2019 · Bengaluru</p>
          <h1 className="mt-4 font-display text-5xl leading-[1.02] font-semibold tracking-tight sm:text-7xl">
            Sharp cuts.
            <br />
            <span className="text-brass italic">Zero</span> waiting.
          </h1>
          <p className="mt-6 max-w-lg text-lg text-paper/65">
            Classic barbering with modern precision. Choose your service, grab a live time slot and walk
            straight into the chair.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/book" className="btn-brass px-7 py-3 text-base">
              Book your cut
            </Link>
            <Link
              href="/#services"
              className="btn border border-white/20 px-7 py-3 text-base text-paper hover:bg-white/10"
            >
              See prices
            </Link>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 [animation-delay:120ms] animate-rise">
          {[
            ["4.9★", "Google rating"],
            ["12k+", "Cuts delivered"],
            ["< 30s", "To book online"],
            ["2", "Master barbers"],
          ].map(([n, l]) => (
            <div key={l} className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
              <p className="font-display text-3xl font-semibold text-paper">{n}</p>
              <p className="mt-1 text-sm text-paper/50">{l}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

async function Services() {
  await connection();
  const services = await listServices();
  return (
    <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {services.map((s) => (
        <Link
          key={s.id}
          href={`/book?service=${s.id}`}
          className="card group flex flex-col p-6 transition hover:-translate-y-0.5 hover:border-brass/50 hover:shadow-lg hover:shadow-brass/5"
        >
          <div className="flex items-start justify-between gap-4">
            <h3 className="font-display text-xl font-semibold">{s.name}</h3>
            <span className="shrink-0 font-display text-xl font-semibold text-brass-dark">
              {formatMoney(s.price_cents)}
            </span>
          </div>
          <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{s.description}</p>
          <div className="mt-5 flex items-center justify-between text-sm">
            <span className="rounded-full bg-paper-2 px-3 py-1 text-muted">{s.duration_min} min</span>
            <span className="font-medium text-ink opacity-0 transition group-hover:opacity-100">Book →</span>
          </div>
        </Link>
      ))}
    </div>
  );
}

function ServicesSkeleton() {
  return (
    <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="card h-44 animate-pulse bg-paper-2/60" />
      ))}
    </div>
  );
}

async function HoursTable() {
  await connection();
  const hours = await getHours();
  // Show Monday first.
  const ordered = [...hours.slice(1), hours[0]].filter(Boolean);
  return (
    <dl className="mt-6 divide-y divide-line">
      {ordered.map((h) => (
        <div key={h.weekday} className="flex items-center justify-between py-3 text-sm">
          <dt className="font-medium">{WEEKDAYS[h.weekday]}</dt>
          <dd className={h.open_min == null ? "text-blood" : "text-muted"}>
            {h.open_min == null || h.close_min == null
              ? "Closed"
              : `${formatTime(h.open_min)} – ${formatTime(h.close_min)}`}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function HowItWorks() {
  const steps = [
    ["01", "Pick a service", "From a quick beard tidy to the full works — every price is upfront."],
    ["02", "Grab a live slot", "See real availability for the next three weeks and choose what suits you."],
    ["03", "Walk right in", "Get a booking code instantly. Need to change plans? Cancel online."],
  ];
  return (
    <section className="border-y border-line bg-paper-2/60">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 md:grid-cols-3">
        {steps.map(([n, t, d]) => (
          <div key={n}>
            <span className="font-display text-5xl font-semibold text-brass/40">{n}</span>
            <h3 className="mt-3 font-display text-2xl font-semibold">{t}</h3>
            <p className="mt-2 text-muted">{d}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
