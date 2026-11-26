"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  api,
  ApiError,
  StatusBadgeClass,
  STATUS_STYLES,
  type BookingDTO,
  type BookingStatus,
  type ServiceDTO,
} from "@/components/client";
import { business, formatMoney } from "@/lib/config";
import { addDays, formatDate, formatTime, hhmmToMinutes, minutesToHhmm, WEEKDAYS } from "@/lib/time";

type Tab = "overview" | "bookings" | "services" | "hours";

export function AdminApp() {
  const [auth, setAuth] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>("overview");

  useEffect(() => {
    api<{ authenticated: boolean }>("/api/admin/session").then((r) => setAuth(r.authenticated));
  }, []);

  // Any 401 from a child view signs the user out of the UI.
  const onError = useCallback((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) setAuth(false);
    else alert((e as Error).message);
  }, []);

  if (auth === null) return <div className="grid flex-1 place-items-center text-muted">Loading…</div>;
  if (!auth) return <Login onDone={() => setAuth(true)} />;

  const tabs: [Tab, string][] = [
    ["overview", "Overview"],
    ["bookings", "Bookings"],
    ["services", "Services"],
    ["hours", "Opening hours"],
  ];

  return (
    <div className="flex flex-1 flex-col md:flex-row">
      <aside className="grain flex shrink-0 flex-col bg-ink text-paper md:w-60">
        <div className="flex items-center gap-2.5 px-5 py-5">
          <span className="pole h-7 w-2 rounded-full" />
          <div>
            <p className="font-display font-semibold">{business.name}</p>
            <p className="text-xs text-paper/50">Staff dashboard</p>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:pb-0">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`cursor-pointer rounded-lg px-3 py-2 text-left text-sm whitespace-nowrap transition ${
                tab === id ? "bg-white/10 text-paper" : "text-paper/60 hover:bg-white/5 hover:text-paper"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="mt-auto hidden space-y-1 p-3 text-sm md:block">
          <Link href="/" className="block rounded-lg px-3 py-2 text-paper/60 hover:bg-white/5 hover:text-paper">
            ← View website
          </Link>
          <button
            className="w-full cursor-pointer rounded-lg px-3 py-2 text-left text-paper/60 hover:bg-white/5 hover:text-paper"
            onClick={async () => {
              await api("/api/admin/session", { method: "DELETE" });
              setAuth(false);
            }}
          >
            Sign out
          </button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-5 sm:p-8">
        {tab === "overview" && <Overview onError={onError} goBookings={() => setTab("bookings")} />}
        {tab === "bookings" && <Bookings onError={onError} />}
        {tab === "services" && <Services onError={onError} />}
        {tab === "hours" && <HoursEditor onError={onError} />}
      </main>
    </div>
  );
}

type ErrFn = (e: unknown) => void;

function Login({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="grain grid flex-1 place-items-center bg-ink px-5">
      <form
        className="w-full max-w-sm rounded-2xl bg-paper p-8 shadow-2xl"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr(null);
          try {
            await api("/api/admin/session", { method: "POST", json: { password: pw } });
            onDone();
          } catch (e) {
            setErr((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <span className="pole block h-8 w-2.5 rounded-full" />
        <h1 className="mt-4 font-display text-2xl font-semibold">Staff sign in</h1>
        <p className="mt-1 text-sm text-muted">{business.name} dashboard</p>
        <label className="label mt-6" htmlFor="pw">Password</label>
        <input id="pw" type="password" className="input" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} />
        {err && <p className="mt-2 text-sm text-blood">{err}</p>}
        <button className="btn-primary mt-6 w-full" disabled={busy || !pw}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <Link href="/" className="mt-4 block text-center text-sm text-muted hover:text-ink">
          ← Back to website
        </Link>
      </form>
    </div>
  );
}

function PageTitle({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
      </div>
      {children}
    </div>
  );
}

// ---------------- Overview ----------------

interface Stats {
  today: string;
  stats: Record<string, number>;
  daily: { date: string; n: number }[];
}

function Overview({ onError, goBookings }: { onError: ErrFn; goBookings: () => void }) {
  const [data, setData] = useState<Stats | null>(null);
  const [todayList, setTodayList] = useState<BookingDTO[] | null>(null);

  const load = useCallback(
    () =>
      api<Stats>("/api/admin/stats")
        .then(async (s) => {
          setData(s);
          const { bookings } = await api<{ bookings: BookingDTO[] }>(
            `/api/admin/bookings?from=${s.today}&to=${s.today}`,
          );
          setTodayList(bookings);
        })
        .catch(onError),
    [onError],
  );

  useEffect(() => {
    load();
  }, [load]);

  if (!data) return <div className="h-64 animate-pulse rounded-2xl bg-paper-2" />;
  const s = data.stats;
  const max = Math.max(1, ...data.daily.map((d) => d.n));
  const cards = [
    ["Today", s.today, "appointments"],
    ["Next 7 days", s.next7, "confirmed"],
    ["Revenue this month", formatMoney(s.revenue_month), "from completed"],
    ["Upcoming value", formatMoney(s.pipeline), "confirmed bookings"],
    ["New bookings", s.created_7d, "last 7 days"],
    ["Cancelled / no-show", `${s.cancelled_month} / ${s.no_show_month}`, "this month"],
  ];

  return (
    <>
      <PageTitle title="Overview" sub={formatDate(data.today)} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {cards.map(([label, value, hint]) => (
          <div key={label} className="card p-4">
            <p className="text-xs text-muted">{label}</p>
            <p className="mt-1 font-display text-2xl font-semibold">{value}</p>
            <p className="text-xs text-muted/80">{hint}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Today’s schedule</h2>
            <button className="text-sm text-brass-dark hover:underline" onClick={goBookings}>
              All bookings →
            </button>
          </div>
          {!todayList ? (
            <div className="mt-4 h-32 animate-pulse rounded-xl bg-paper-2" />
          ) : todayList.length === 0 ? (
            <p className="mt-6 py-8 text-center text-sm text-muted">No appointments today.</p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {todayList.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center gap-3 py-3">
                  <span className="w-20 font-mono text-sm">{formatTime(b.start_min)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{b.customer_name}</p>
                    <p className="truncate text-xs text-muted">{b.service_name}</p>
                  </div>
                  <StatusSelect booking={b} onError={onError} onChange={load} />
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card p-5">
          <h2 className="font-semibold">Next 14 days</h2>
          <div className="mt-6 flex h-40 items-end gap-1.5">
            {data.daily.map((d) => (
              <div key={d.date} className="group flex flex-1 flex-col items-center gap-1">
                <span className="text-[10px] text-muted opacity-0 group-hover:opacity-100">{d.n}</span>
                <div
                  className="w-full rounded-t-md bg-brass/80 transition group-hover:bg-brass"
                  style={{ height: `${Math.max(3, (d.n / max) * 120)}px` }}
                  title={`${formatDate(d.date, "short")}: ${d.n} bookings`}
                />
                <span className="text-[10px] text-muted">{new Date(`${d.date}T00:00:00Z`).getUTCDate()}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

function StatusSelect({ booking, onError, onChange }: { booking: BookingDTO; onError: ErrFn; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <select
      aria-label="Booking status"
      disabled={busy}
      value={booking.status}
      className={`${StatusBadgeClass(booking.status)} cursor-pointer appearance-none py-1 pr-3 outline-none`}
      onChange={async (e) => {
        setBusy(true);
        try {
          await api(`/api/admin/bookings/${booking.id}`, { method: "PATCH", json: { status: e.target.value } });
          onChange();
        } catch (err) {
          onError(err);
        } finally {
          setBusy(false);
        }
      }}
    >
      {(Object.keys(STATUS_STYLES) as BookingStatus[]).map((s) => (
        <option key={s} value={s}>
          {STATUS_STYLES[s].label}
        </option>
      ))}
    </select>
  );
}

// ---------------- Bookings ----------------

function localToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: business.timezone }).format(new Date());
}

function Bookings({ onError }: { onError: ErrFn }) {
  const [filters, setFilters] = useState(() => {
    const t = localToday();
    return { from: t, to: addDays(t, 13), status: "all", q: "" };
  });
  const [rows, setRows] = useState<BookingDTO[] | null>(null);
  const [open, setOpen] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v !== ""));
      const { bookings } = await api<{ bookings: BookingDTO[] }>(`/api/admin/bookings?${qs}`);
      setRows(bookings);
    } catch (e) {
      onError(e);
    }
  }, [filters, onError]);

  useEffect(() => {
    const t = setTimeout(load, 250); // debounce typing in the search box
    return () => clearTimeout(t);
  }, [load]);

  const set = (k: keyof typeof filters) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setFilters({ ...filters, [k]: e.target.value });

  const total = rows?.filter((r) => r.status !== "cancelled").reduce((a, r) => a + r.price_cents, 0) ?? 0;

  return (
    <>
      <PageTitle
        title="Bookings"
        sub={rows ? `${rows.length} bookings · ${formatMoney(total)} excluding cancellations` : undefined}
      />
      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="label">From</label>
          <input type="date" className="input" value={filters.from} onChange={set("from")} />
        </div>
        <div>
          <label className="label">To</label>
          <input type="date" className="input" value={filters.to} onChange={set("to")} />
        </div>
        <div>
          <label className="label">Status</label>
          <select className="input" value={filters.status} onChange={set("status")}>
            <option value="all">All statuses</option>
            {(Object.keys(STATUS_STYLES) as BookingStatus[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_STYLES[s].label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Search</label>
          <input className="input" placeholder="Name, email, phone, code" value={filters.q} onChange={set("q")} />
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs text-muted uppercase">
              <th className="px-4 py-3 font-semibold">When</th>
              <th className="px-4 py-3 font-semibold">Customer</th>
              <th className="px-4 py-3 font-semibold">Service</th>
              <th className="px-4 py-3 font-semibold">Code</th>
              <th className="px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {!rows && (
              <tr>
                <td colSpan={5} className="p-8 text-center text-muted">Loading…</td>
              </tr>
            )}
            {rows?.length === 0 && (
              <tr>
                <td colSpan={5} className="p-8 text-center text-muted">No bookings match these filters.</td>
              </tr>
            )}
            {rows?.map((b) => (
              <FragmentRow key={b.id} b={b} open={open === b.id} toggle={() => setOpen(open === b.id ? null : b.id)} onError={onError} reload={load} />
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function FragmentRow({
  b,
  open,
  toggle,
  onError,
  reload,
}: {
  b: BookingDTO;
  open: boolean;
  toggle: () => void;
  onError: ErrFn;
  reload: () => void;
}) {
  return (
    <>
      <tr className={`cursor-pointer hover:bg-paper-2/50 ${b.status === "cancelled" ? "opacity-60" : ""}`} onClick={toggle}>
        <td className="px-4 py-3 whitespace-nowrap">
          <p className="font-medium">{formatDate(b.booking_date, "short")}</p>
          <p className="text-xs text-muted">
            {formatTime(b.start_min)} – {formatTime(b.end_min)}
          </p>
        </td>
        <td className="px-4 py-3">
          <p className="font-medium">{b.customer_name}</p>
          <p className="text-xs text-muted">{b.customer_phone}</p>
        </td>
        <td className="px-4 py-3">
          <p>{b.service_name}</p>
          <p className="text-xs text-muted">{formatMoney(b.price_cents)}</p>
        </td>
        <td className="px-4 py-3 font-mono text-xs">{b.code}</td>
        <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
          <StatusSelect booking={b} onError={onError} onChange={reload} />
        </td>
      </tr>
      {open && (
        <tr className="bg-paper-2/40">
          <td colSpan={5} className="px-4 py-4 text-sm">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <p className="label">Email</p>
                <a className="text-brass-dark hover:underline" href={`mailto:${b.customer_email}`}>{b.customer_email}</a>
              </div>
              <div>
                <p className="label">Phone</p>
                <a className="text-brass-dark hover:underline" href={`tel:${b.customer_phone}`}>{b.customer_phone || "—"}</a>
              </div>
              <div>
                <p className="label">Booked</p>
                <p>{new Date(b.created_at).toLocaleString("en-GB", { timeZone: business.timezone })}</p>
              </div>
              <div className="sm:col-span-3">
                <p className="label">Notes</p>
                <p className="whitespace-pre-wrap">{b.notes || "—"}</p>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

// ---------------- Services ----------------

interface ServiceForm {
  name: string;
  description: string;
  duration_min: string;
  price: string;
  active: boolean;
}

const emptyForm: ServiceForm = { name: "", description: "", duration_min: "30", price: "", active: true };

function Services({ onError }: { onError: ErrFn }) {
  const [list, setList] = useState<ServiceDTO[] | null>(null);
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [form, setForm] = useState<ServiceForm>(emptyForm);

  const load = useCallback(
    () =>
      api<{ services: ServiceDTO[] }>("/api/admin/services")
        .then((r) => setList(r.services))
        .catch(onError),
    [onError],
  );
  useEffect(() => {
    load();
  }, [load]);

  const startEdit = (s: ServiceDTO | null) => {
    setEditing(s ? s.id : "new");
    setForm(
      s
        ? { name: s.name, description: s.description, duration_min: String(s.duration_min), price: String(s.price_cents / 100), active: s.active }
        : emptyForm,
    );
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = {
      name: form.name,
      description: form.description,
      duration_min: Number(form.duration_min),
      price_cents: Math.round(Number(form.price) * 100),
      active: form.active,
    };
    try {
      if (editing === "new") await api("/api/admin/services", { method: "POST", json: body });
      else await api(`/api/admin/services/${editing}`, { method: "PATCH", json: body });
      setEditing(null);
      load();
    } catch (err) {
      onError(err);
    }
  };

  const toggle = async (s: ServiceDTO) => {
    try {
      await api(`/api/admin/services/${s.id}`, { method: "PATCH", json: { active: !s.active } });
      load();
    } catch (e) {
      onError(e);
    }
  };

  const editor = (
    <form onSubmit={save} className="card mb-4 grid animate-rise gap-3 p-5 sm:grid-cols-6">
      <div className="sm:col-span-3">
        <label className="label">Name</label>
        <input className="input" required minLength={2} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </div>
      <div className="sm:col-span-1">
        <label className="label">Minutes</label>
        <input className="input" type="number" min={5} max={480} step={5} required value={form.duration_min} onChange={(e) => setForm({ ...form, duration_min: e.target.value })} />
      </div>
      <div className="sm:col-span-2">
        <label className="label">Price ({business.currency})</label>
        <input className="input" type="number" min={0} step="0.01" required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
      </div>
      <div className="sm:col-span-6">
        <label className="label">Description</label>
        <input className="input" maxLength={300} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      </div>
      <label className="flex items-center gap-2 text-sm sm:col-span-3">
        <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="accent-brass" />
        Visible to customers
      </label>
      <div className="flex justify-end gap-2 sm:col-span-3">
        <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
        <button className="btn-primary">{editing === "new" ? "Add service" : "Save changes"}</button>
      </div>
    </form>
  );

  return (
    <>
      <PageTitle title="Services" sub="What customers can book, how long it takes and what it costs.">
        <button className="btn-brass" onClick={() => startEdit(null)}>+ New service</button>
      </PageTitle>
      {editing === "new" && editor}
      <div className="grid gap-3">
        {list?.map((s) =>
          editing === s.id ? (
            <div key={s.id}>{editor}</div>
          ) : (
            <div key={s.id} className={`card flex flex-wrap items-center gap-4 p-4 ${s.active ? "" : "opacity-60"}`}>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {s.name}
                  {!s.active && <span className="ml-2 rounded-full bg-stone-200 px-2 py-0.5 text-xs font-normal">Hidden</span>}
                </p>
                <p className="truncate text-sm text-muted">{s.description}</p>
              </div>
              <span className="text-sm text-muted">{s.duration_min} min</span>
              <span className="w-24 text-right font-semibold">{formatMoney(s.price_cents)}</span>
              <div className="flex gap-2">
                <button className="btn-ghost px-3 py-1.5" onClick={() => toggle(s)}>{s.active ? "Hide" : "Show"}</button>
                <button className="btn-ghost px-3 py-1.5" onClick={() => startEdit(s)}>Edit</button>
              </div>
            </div>
          ),
        )}
      </div>
    </>
  );
}

// ---------------- Hours ----------------

interface HourRow {
  weekday: number;
  open: boolean;
  from: string;
  to: string;
}

function HoursEditor({ onError }: { onError: ErrFn }) {
  const [rows, setRows] = useState<HourRow[] | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api<{ hours: { weekday: number; open_min: number | null; close_min: number | null }[] }>("/api/admin/hours")
      .then(({ hours }) =>
        setRows(
          hours.map((h) => ({
            weekday: h.weekday,
            open: h.open_min !== null,
            from: minutesToHhmm(h.open_min ?? 600),
            to: minutesToHhmm(h.close_min ?? 1200),
          })),
        ),
      )
      .catch(onError);
  }, [onError]);

  if (!rows) return <div className="h-64 animate-pulse rounded-2xl bg-paper-2" />;
  const update = (i: number, patch: Partial<HourRow>) => {
    setSaved(false);
    setRows(rows.map((r, j) => (i === j ? { ...r, ...patch } : r)));
  };
  const order = [1, 2, 3, 4, 5, 6, 0];

  return (
    <>
      <PageTitle title="Opening hours" sub="Changes apply to new bookings immediately. Existing bookings are kept." />
      <form
        className="card max-w-2xl divide-y divide-line"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api("/api/admin/hours", {
              method: "PUT",
              json: {
                hours: rows.map((r) => ({
                  weekday: r.weekday,
                  open_min: r.open ? hhmmToMinutes(r.from) : null,
                  close_min: r.open ? hhmmToMinutes(r.to) : null,
                })),
              },
            });
            setSaved(true);
          } catch (err) {
            onError(err);
          }
        }}
      >
        {order.map((wd) => {
          const i = rows.findIndex((r) => r.weekday === wd);
          const r = rows[i];
          return (
            <div key={wd} className="flex flex-wrap items-center gap-4 px-5 py-3">
              <span className="w-28 font-medium">{WEEKDAYS[wd]}</span>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="accent-brass" checked={r.open} onChange={(e) => update(i, { open: e.target.checked })} />
                Open
              </label>
              {r.open ? (
                <div className="flex items-center gap-2">
                  <input type="time" className="input w-32" value={r.from} onChange={(e) => update(i, { from: e.target.value })} />
                  <span className="text-muted">to</span>
                  <input type="time" className="input w-32" value={r.to} onChange={(e) => update(i, { to: e.target.value })} />
                </div>
              ) : (
                <span className="text-sm text-blood">Closed</span>
              )}
            </div>
          );
        })}
        <div className="flex items-center justify-end gap-3 px-5 py-4">
          {saved && <span className="text-sm text-sage">✓ Saved</span>}
          <button className="btn-primary">Save hours</button>
        </div>
      </form>
    </>
  );
}
