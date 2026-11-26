# Northline Barbers: Online Booking System

A full-stack appointment booking app for a small business (a barbershop). Customers book
live time slots online, and staff run the day from a password-protected dashboard.

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Node.js route handlers · PostgreSQL · Tailwind CSS 4 · Zod

## Features

**Customers**
- Marketing site with services and prices, opening hours, and location. All of it is read live from the database.
- A 3-step booking flow (service → date & time → details) with **real-time availability** for the next 21 days.
- An instant booking code and an "Add to calendar" (.ics) download.
- Look up and cancel a booking with the code and email. Online cancellation closes 2 hours before the appointment.

**Staff dashboard (`/admin`)**
- Overview: today's schedule, bookings for the next 7 days, revenue this month, the value of upcoming bookings, cancellations and no-shows, and a 14-day load chart.
- Bookings table with date, status and text filters. Click a row to see contact details and notes. You can change a booking's status inline (confirmed / completed / cancelled / no-show).
- Services CRUD: add or edit a service, set its price and duration, and hide or show it.
- An editor for weekly opening hours.

**Engineering details worth talking about**
- **No double-booking, even under concurrent requests.** Each booking runs in a transaction
  that takes a per-day PostgreSQL advisory lock (`pg_advisory_xact_lock`). It then re-checks
  availability before inserting. A test fires 5 simultaneous requests at one slot, and exactly
  `BOOKING_CAPACITY` (2) of them succeed.
- **Multi-chair capacity.** Availability uses a sweep that computes peak overlap, so bookings of different
  lengths share chairs correctly.
- **Timezone-safe.** Bookings are stored as a local `DATE` plus minutes since midnight in the shop's
  timezone, so "today" and the lead time are right whatever timezone the server runs in.
- Prices are snapshotted onto each booking, so later price changes don't rewrite history.
- Every input is validated with Zod. All SQL is parameterised, and a honeypot field catches spam bots.
- Customer lookups use POST, so emails never appear in URLs or logs.
- Admin auth is an HMAC-signed, httpOnly cookie, and the password is compared in constant time.
- The schema migrates and seeds itself on first boot, so there's no separate migration step to forget.

## Run locally

You don't need to install PostgreSQL. If `DATABASE_URL` is empty, the app uses
[PGlite](https://pglite.dev), a real embedded PostgreSQL, and stores its data in `./.data`.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The staff dashboard is at http://localhost:3000/admin, and the password is `admin` in development.

To use a real PostgreSQL instead, copy `.env.example` to `.env.local` and set `DATABASE_URL`.

## Deploy to Render (free)

1. Push this folder to a new GitHub repository.
2. On [render.com](https://render.com), go to **New → Blueprint** and select the repo.
   `render.yaml` creates both the **web service** and a **PostgreSQL database** and wires them together.
3. When prompted, enter an `ADMIN_PASSWORD`. `SESSION_SECRET` is generated for you.
4. Wait for the deploy to finish (about 3–5 min), then open the URL Render gives you.

Notes:
- Free web services go to sleep after 15 minutes without traffic, so the first request after that takes about 30 seconds.
- Render's free PostgreSQL expires after 30 days. You can upgrade it, or point `DATABASE_URL` at
  [Neon](https://neon.tech) or [Supabase](https://supabase.com) and set `DATABASE_SSL=true`.

**Other hosts:** it's a standard Next.js app (`npm run build && npm start`), so it also runs on
Railway, Fly.io or any VPS. Set `DATABASE_URL` and `ADMIN_PASSWORD` there.

## Configuration

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string (required in production) |
| `DATABASE_SSL` | `true` to enable SSL for providers that need it |
| `ADMIN_PASSWORD` | Staff dashboard password (required in production) |
| `SESSION_SECRET` | Secret used to sign admin session cookies |
| `BUSINESS_TIMEZONE` | Shop timezone, default `Asia/Kolkata` |
| `BOOKING_CAPACITY` | Customers served at the same time (chairs), default `2` |

The business name, address and booking rules (slot length, lead time, how far ahead people can book, cancellation cutoff)
are set in `src/lib/config.ts`.

## Project structure

```
src/
  app/
    (site)/            public website: home, /book, /manage
    admin/             staff dashboard (client app)
    api/               REST API (Node.js route handlers)
      availability/    GET slots for the next 21 days
      bookings/        POST create · lookup · cancel
      admin/           session, bookings, services, hours, stats
      health/          used by Render's health check
  lib/
    db.ts              pg pool or PGlite, transactions, auto-migrate
    schema.ts          tables, indexes, seed data
    bookings.ts        availability algorithm and booking logic
    auth.ts            signed-cookie admin sessions
```
