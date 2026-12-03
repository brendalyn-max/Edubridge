import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Cpu,
  ExternalLink,
  FileCheck2,
  GraduationCap,
  HeartPulse,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sprout,
} from 'lucide-react';
import type { Scholarship } from '../lib/types.ts';
import { useAuth } from '../lib/auth-context.tsx';
import { EDUCATION_LEVELS, FIELDS_OF_STUDY, getFieldLabel } from '../lib/validation.ts';
import ScholarshipCard from '../components/ScholarshipCard.tsx';

const categories = [
  { name: 'STEM & Engineering', icon: Cpu },
  { name: 'Health & Medicine', icon: HeartPulse },
  { name: 'Business & Economics', icon: Briefcase },
  { name: 'Agriculture & Environment', icon: Sprout },
  { name: 'Arts & Humanities', icon: BookOpen },
];

export default function HomePage() {
  const navigate = useNavigate();
  const { authFetch, user } = useAuth();
  const [featured, setFeatured] = useState<Scholarship[]>([]);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState(false);

  const [keyword, setKeyword] = useState('');
  const [level, setLevel] = useState('');
  const [field, setField] = useState('');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setDbError(false);
      try {
        const res = await authFetch('/api/scholarships?featured=true');
        if (!res.ok) throw new Error('Failed to load featured scholarships');
        const data = (await res.json()) as { scholarships?: Scholarship[] };
        if (!cancelled) {
          setFeatured(data.scholarships ?? []);
        }
      } catch {
        if (!cancelled) setDbError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [authFetch]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (keyword.trim()) params.set('q', keyword.trim());
    if (level) params.set('level', level);
    if (field) params.set('field', field);
    const qs = params.toString();
    navigate(qs ? `/discover?${qs}` : '/discover');
  };

  return (
    <div className="min-w-0">
      {/* HERO SECTION */}
      <section className="border-b border-lavender-border bg-gradient-to-b from-lavender-brand/70 via-lavender-surface to-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-16">
          <div className="min-w-0 lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-lg border border-lavender-border bg-white px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-brand shadow-sm">
              <Sparkles className="h-3.5 w-3.5 text-gold-brand" />
              Trusted by Ugandan Students
            </span>

            <h1 className="mt-5 font-heading text-3xl font-bold leading-tight text-navy sm:text-5xl">
              Where Opportunity Meets{' '}
              <span className="text-violet-brand">Potential.</span>
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
              EduBridge helps Ugandan students from Senior 5 (A-Level) through Diploma,
              Undergraduate, and Postgraduate study find verified scholarships and apply
              directly on official provider portals.
            </p>

            {/* Functional Search Bar -> /discover */}
            <form
              onSubmit={handleSearchSubmit}
              className="mt-7 flex flex-col gap-2.5 rounded-2xl border border-lavender-border bg-white p-2.5 shadow-soft sm:flex-row sm:items-center"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2 px-2.5">
                <Search className="h-4 w-4 shrink-0 text-slate-400" />
                <input
                  type="text"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  aria-label="Search scholarships by course, A-Level subject, or provider"
                  placeholder="Course, A-Level subject (e.g. Medicine, PCM, Arts)..."
                  className="min-w-0 w-full bg-transparent py-2 text-sm text-navy placeholder:text-slate-400 focus:outline-none"
                />
              </div>

              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                aria-label="Filter by education level"
                className="min-w-0 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3 py-2.5 text-xs font-medium text-navy focus:border-violet-brand focus:outline-none sm:w-auto sm:max-w-[175px]"
              >
                <option value="">Education Level</option>
                {EDUCATION_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>

              <select
                value={field}
                onChange={(e) => setField(e.target.value)}
                aria-label={
                  level === 'Secondary / A-Level'
                    ? 'Filter by A-Level subject track'
                    : 'Filter by course or field of study'
                }
                className="min-w-0 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3 py-2.5 text-xs font-medium text-navy focus:border-violet-brand focus:outline-none sm:w-auto sm:max-w-[205px]"
              >
                <option value="">
                  {level === 'Secondary / A-Level'
                    ? 'A-Level Subject Track'
                    : 'Course / Field of Study'}
                </option>
                {FIELDS_OF_STUDY.map((f) => (
                  <option key={f} value={f}>
                    {getFieldLabel(f, level)}
                  </option>
                ))}
              </select>

              <button
                type="submit"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-violet-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-hover"
              >
                Search
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {/* Quick Education Level Shortcuts */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                <GraduationCap className="h-3.5 w-3.5 text-violet-brand" />
                Browse by level:
              </span>
              {EDUCATION_LEVELS.map((lvl) => (
                <Link
                  key={lvl}
                  to={`/discover?level=${encodeURIComponent(lvl)}`}
                  className="rounded-lg border border-lavender-border bg-white px-2.5 py-1 text-xs font-semibold text-navy transition hover:border-violet-brand hover:bg-lavender-brand/50 hover:text-violet-brand"
                >
                  {lvl}
                </Link>
              ))}
            </div>

            {/* Primary CTA + Trust indicators */}
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
              {user ? (
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-800"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Signed in as {user.full_name.split(' ')[0]} · Go to Dashboard
                </Link>
              ) : (
                <Link
                  to="/discover"
                  className="inline-flex items-center gap-2 rounded-xl bg-navy px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-navy-light"
                >
                  Discover All Scholarships
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
              <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-violet-brand" />
                  Direct official links
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-violet-brand" />
                  Zero application fees
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-violet-brand" />
                  No account required to browse
                </span>
              </div>
            </div>
          </div>

          {/* Right Hero Card */}
          <div className="min-w-0 lg:col-span-5">
            <div className="relative overflow-hidden rounded-3xl border border-lavender-border bg-navy p-7 text-white shadow-xl">
              <div className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold backdrop-blur">
                <ShieldCheck className="h-4 w-4 text-gold-brand" />
                <div>
                  <span className="block text-white">100% Official</span>
                  <span className="text-[10px] font-normal text-slate-300">
                    Verified application channels
                  </span>
                </div>
              </div>

              <div className="mt-10 space-y-4">
                <p className="text-xs font-bold uppercase tracking-widest text-gold-brand">
                  Uganda &amp; Global Pathways
                </p>
                <h2 className="font-heading text-2xl font-bold leading-snug">
                  Connecting Ugandan scholars to verified local &amp; international funding.
                </h2>
                <p className="text-xs leading-relaxed text-slate-300">
                  Every verified listing links directly to the secondary bursary,
                  university, government ministry, or foundation portal—never through
                  third-party middlemen.
                </p>
              </div>

              <div className="mt-8 grid grid-cols-2 gap-3 border-t border-white/10 pt-5 text-xs">
                <div className="rounded-xl bg-white/5 p-3">
                  <p className="font-heading text-base font-bold tabular-nums text-gold-brand">
                    0 UGX
                  </p>
                  <p className="text-slate-300">Cost to browse EduBridge</p>
                </div>
                <div className="rounded-xl bg-white/5 p-3">
                  <p className="font-heading text-base font-bold text-white">Direct</p>
                  <p className="text-slate-300">Official provider portals</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 01. CURATED DISCOVERY - FEATURED OPPORTUNITIES */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-violet-brand">
              01. Curated Discovery
            </p>
            <h2 className="mt-1.5 font-heading text-2xl font-bold text-navy sm:text-3xl">
              Featured Opportunities
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
              Explore verified scholarships and funding programmes open to Ugandan students
              across Secondary / A-Level (S.5–S.6), diploma, undergraduate, and postgraduate
              levels.
            </p>
          </div>
          <Link
            to="/discover"
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-violet-brand hover:text-violet-hover"
          >
            View All Scholarships
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-64 animate-pulse rounded-2xl border border-lavender-border bg-white"
              />
            ))}
          </div>
        ) : dbError ? (
          <div className="mt-8 rounded-2xl border border-amber-200 bg-gold-soft p-6 text-sm text-amber-900">
            Unable to load scholarships right now. Please refresh to try again.
          </div>
        ) : featured.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-lavender-border bg-white p-8 text-center text-sm text-slate-600">
            No featured opportunities available yet.{' '}
            <Link to="/discover" className="font-semibold text-violet-brand underline">
              Browse all scholarships
            </Link>
            .
          </div>
        ) : (
          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {featured.map((item) => (
              <ScholarshipCard key={item.id} scholarship={item} />
            ))}
          </div>
        )}
      </section>

      {/* SCHOLARSHIP CATEGORIES */}
      <section className="border-y border-lavender-border bg-white py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-heading text-xl font-bold text-navy">
                Explore by Course Track &amp; A-Level Subject
              </h2>
              <p className="text-xs text-slate-500">
                Jump directly into opportunities for Sciences (PCM/PCB), Health, Business,
                Agriculture, or Arts &amp; Humanities (HEG/LEG).
              </p>
            </div>
            <Link
              to="/discover?level=Secondary+%2F+A-Level"
              className="text-xs font-semibold text-violet-brand hover:underline"
            >
              View Secondary / A-Level Bursaries &rarr;
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {categories.map(({ name, icon: Icon }) => (
              <Link
                key={name}
                to={`/discover?field=${encodeURIComponent(name)}`}
                className="group flex flex-col items-start gap-3 rounded-2xl border border-lavender-border bg-lavender-surface p-4 transition hover:border-violet-brand hover:bg-lavender-brand/50"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-violet-brand shadow-sm transition group-hover:bg-violet-brand group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-xs font-semibold text-navy">{name}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 02. SIMPLE PROCESS - HOW EDUBRIDGE WORKS */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-violet-brand">
            02. Simple Process
          </p>
          <h2 className="mt-1.5 font-heading text-2xl font-bold text-navy sm:text-3xl">
            How EduBridge Works
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            A transparent, three-step path from discovering an opportunity to submitting
            your application directly to the official provider.
          </p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {[
            {
              step: '01',
              title: '1. Search & Filter',
              icon: SlidersHorizontal,
              body: 'Narrow down scholarships by education level (including S.5–S.6 A-Level), course or subject track, region in Uganda, and funding type.',
            },
            {
              step: '02',
              title: '2. Review Official Requirements',
              icon: FileCheck2,
              body: 'Check clear eligibility criteria, required documents, and verified deadlines before preparing your application.',
            },
            {
              step: '03',
              title: '3. Apply on Official Channel',
              icon: ExternalLink,
              body: 'Follow our direct verified link to the scholarship provider’s official website or portal to apply safely.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="rounded-2xl border border-lavender-border bg-white p-6 shadow-card"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-lavender-brand text-violet-brand">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-heading text-2xl font-bold tabular-nums text-slate-200">
                    {item.step}
                  </span>
                </div>
                <h3 className="mt-5 font-heading text-base font-bold text-navy">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.body}</p>
              </div>
            );
          })}
        </div>

        {/* Important Notice Banner */}
        <div className="mt-8 rounded-2xl border border-lavender-border bg-lavender-brand/70 px-5 py-4 text-xs leading-relaxed text-navy">
          <strong className="font-semibold text-violet-brand">Important Notice: </strong>
          EduBridge is an independent scholarship discovery platform. We help Ugandan
          students find opportunities and direct them to official application channels—we do
          not award scholarships, process applications, or decide who deserves funding.
        </div>

        {/* Bottom CTA Card */}
        <div className="mt-12 rounded-3xl bg-navy p-8 text-white sm:p-10">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <p className="text-xs font-bold uppercase tracking-widest text-gold-brand">
                Start Your Search
              </p>
              <h2 className="mt-2 font-heading text-2xl font-bold sm:text-3xl">
                Ready to explore verified funding opportunities?
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                Browse openly without an account, or create a free student profile to save
                scholarships, receive weekly deadline digests, and track recommendations.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/discover"
                className="rounded-xl bg-violet-brand px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-hover"
              >
                Discover Scholarships
              </Link>
              <Link
                to={user ? '/dashboard' : '/signup'}
                className="rounded-xl border border-white/25 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                {user ? 'Open My Dashboard' : 'Create Free Account'}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
