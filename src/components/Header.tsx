import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  Compass,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../lib/auth-context.tsx';

const navLinks = [
  { href: '/', label: 'Home' },
  { href: '/discover', label: 'Discover' },
  { href: '/campus-map', label: 'Campus Map' },
  { href: '/how-it-works', label: 'How It Works' },
  { href: '/report', label: 'Report Issue' },
];

export default function Header() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const firstName = user?.full_name?.trim().split(' ')[0] || 'Student';

  return (
    <header className="sticky top-0 z-40 border-b border-lavender-border bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-brand"
        >
          <img
            src="/edubridge-logo.jpeg"
            alt="EduBridge — Where Opportunity Meets Potential"
            className="hidden h-10 w-auto object-contain mix-blend-multiply sm:block md:h-11"
          />
          <img
            src="/edubridge-mark.jpeg"
            alt="EduBridge logo"
            className="h-9 w-9 object-contain mix-blend-multiply sm:hidden"
          />
          <span className="font-heading text-lg font-bold tracking-tight text-navy sm:hidden">
            Edu<span className="text-violet-brand">Bridge</span>
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav aria-label="Main navigation" className="hidden items-center gap-6 lg:flex">
          {navLinks.map((link) => {
            const active =
              link.href === '/' ? pathname === '/' : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                to={link.href}
                className={`shrink-0 whitespace-nowrap text-sm transition-colors ${
                  active
                    ? 'font-semibold text-violet-brand underline decoration-2 underline-offset-8'
                    : 'font-medium text-slate-600 hover:text-navy'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Desktop Right Actions */}
        <div className="hidden shrink-0 items-center gap-2.5 md:flex">
          {user && user.role === 'partner' && (
            <Link
              to="/partner"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-lavender-border bg-lavender-brand px-3 py-2 text-xs font-semibold text-violet-brand hover:bg-violet-brand/10"
            >
              <Building2 className="h-3.5 w-3.5" />
              Partner Portal
            </Link>
          )}
          {user && user.role === 'admin' && (
            <Link
              to="/admin"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-lavender-border bg-lavender-brand px-3 py-2 text-xs font-semibold text-violet-brand hover:bg-violet-brand/10"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Admin
            </Link>
          )}
          {user ? (
            <Link
              to="/dashboard"
              title={`Signed in as ${user.full_name} (${user.email})`}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                pathname.startsWith('/dashboard')
                  ? 'border-violet-brand bg-lavender-brand text-violet-brand'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:border-emerald-400'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>Hi, {firstName} · Dashboard</span>
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="shrink-0 whitespace-nowrap px-2.5 py-2 text-xs font-semibold text-slate-600 hover:text-navy"
              >
                Sign In
              </Link>
              <Link
                to="/signup"
                className="shrink-0 whitespace-nowrap rounded-xl border border-lavender-border px-3 py-2 text-xs font-semibold text-navy hover:border-violet-brand hover:text-violet-brand"
              >
                Register Free
              </Link>
            </>
          )}
          <Link
            to="/discover"
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-violet-brand px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-violet-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-brand focus-visible:ring-offset-2"
          >
            Find Scholarships
            <Compass className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Mobile Hamburger */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label="Toggle navigation menu"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-lavender-border text-navy md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-lavender-border bg-white px-4 pb-5 pt-3 lg:hidden">
          {user && (
            <Link
              to="/dashboard"
              onClick={() => setMobileOpen(false)}
              className="mb-3 flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-950"
            >
              <span className="flex min-w-0 items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span className="truncate font-semibold">
                  Signed in as {user.full_name}
                </span>
              </span>
              <span className="shrink-0 font-bold text-violet-brand">Dashboard &rarr;</span>
            </Link>
          )}

          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {[
              ...navLinks,
              { href: '/about', label: 'About EduBridge' },
              { href: '/providers', label: 'For Providers & Partners' },
            ].map((link) => {
              const active =
                link.href === '/' ? pathname === '/' : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  to={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-xl px-3.5 py-3 text-sm font-medium ${
                    active
                      ? 'bg-lavender-brand font-semibold text-violet-brand'
                      : 'text-slate-700 hover:bg-lavender-surface'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
            <div className="my-2 border-t border-lavender-border" />
            {user && user.role === 'partner' && (
              <Link
                to="/partner"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl bg-lavender-brand px-3.5 py-3 text-sm font-semibold text-violet-brand"
              >
                Partner Portal
              </Link>
            )}
            {user && user.role === 'admin' && (
              <Link
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl bg-lavender-brand px-3.5 py-3 text-sm font-semibold text-violet-brand"
              >
                Admin Console
              </Link>
            )}
            {!user && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl border border-lavender-border py-2.5 text-center text-sm font-semibold text-navy"
                >
                  Sign In
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl border border-violet-brand py-2.5 text-center text-sm font-semibold text-violet-brand"
                >
                  Register Free
                </Link>
              </div>
            )}
            <Link
              to="/discover"
              onClick={() => setMobileOpen(false)}
              className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-violet-brand px-4 py-3 text-sm font-semibold text-white"
            >
              Find Scholarships
              <Compass className="h-4 w-4" />
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
