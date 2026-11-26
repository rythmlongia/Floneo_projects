import Link from "next/link";
import { business } from "@/lib/config";

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="group flex items-center gap-2.5">
      <span className="pole h-8 w-2.5 rounded-full ring-1 ring-black/10" aria-hidden />
      <span
        className={`font-display text-xl font-semibold tracking-tight ${light ? "text-paper" : "text-ink"}`}
      >
        {business.name}
      </span>
    </Link>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-paper/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Logo />
        <nav className="flex items-center gap-1 text-sm">
          <Link href="/#services" className="hidden rounded-full px-3 py-2 text-muted hover:text-ink sm:block">
            Services
          </Link>
          <Link href="/#visit" className="hidden rounded-full px-3 py-2 text-muted hover:text-ink sm:block">
            Visit
          </Link>
          <Link href="/manage" className="rounded-full px-3 py-2 text-muted hover:text-ink">
            My booking
          </Link>
          <Link href="/book" className="btn-primary ml-1 py-2">
            Book now
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-auto bg-ink text-paper/70">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 sm:grid-cols-3">
        <div>
          <Logo light />
          <p className="mt-3 max-w-xs text-sm">{business.tagline}</p>
        </div>
        <div className="text-sm">
          <p className="font-semibold text-paper">Visit</p>
          <p className="mt-2">{business.address}</p>
          <p className="mt-1">{business.phone}</p>
        </div>
        <div className="text-sm sm:text-right">
          <p className="font-semibold text-paper">Quick links</p>
          <div className="mt-2 flex flex-col gap-1 sm:items-end">
            <Link href="/book" className="hover:text-paper">
              Book an appointment
            </Link>
            <Link href="/manage" className="hover:text-paper">
              Manage or cancel
            </Link>
            <Link href="/admin" className="hover:text-paper">
              Staff login
            </Link>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-paper/40">
        © {business.name}. Built with Next.js, Node.js & PostgreSQL.
      </div>
    </footer>
  );
}
