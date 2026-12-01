import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import type { Scholarship } from '../lib/types.ts';
import { useAuth } from '../lib/auth-context.tsx';
import {
  EDUCATION_LEVELS,
  FIELDS_OF_STUDY,
  FUNDING_TYPES,
  UGANDA_LOCATIONS,
} from '../lib/validation.ts';
import ScholarshipCard from '../components/ScholarshipCard.tsx';
import LiveSearchVerifier from '../components/LiveSearchVerifier.tsx';

const PAGE_SIZE = 6;

export default function DiscoverPage() {
  const [searchParams] = useSearchParams();
  const { authFetch } = useAuth();

  const [scholarships, setScholarships] = useState<Scholarship[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [selectedLevels, setSelectedLevels] = useState<string[]>(() => {
    const lvl = searchParams.get('level');
    return lvl ? [lvl] : [];
  });
  const [selectedFields, setSelectedFields] = useState<string[]>(() => {
    const f = searchParams.get('field');
    return f ? [f] : [];
  });
  const [selectedLocations, setSelectedLocations] = useState<string[]>([]);
  const [selectedFunding, setSelectedFunding] = useState<string[]>([]);
  const [deadlineFilter, setDeadlineFilter] = useState<
    'any' | 'month' | 'quarter' | 'rolling' | 'hide_expired'
  >('any');
  const [sortBy, setSortBy] = useState<'soonest' | 'latest' | 'verified' | 'alpha'>(
    'soonest'
  );
  const [page, setPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const loadScholarships = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/scholarships');
      if (!res.ok) throw new Error('Failed to load scholarships');
      const data = (await res.json()) as { scholarships?: Scholarship[] };
      setScholarships(data.scholarships ?? []);
    } catch {
      setError('We encountered an issue connecting to the scholarship directory.');
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    void loadScholarships();
  }, [loadScholarships]);

  const toggleItem = (list: string[], value: string, setter: (v: string[]) => void) => {
    setPage(1);
    setter(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  const resetAll = () => {
    setQuery('');
    setSelectedLevels([]);
    setSelectedFields([]);
    setSelectedLocations([]);
    setSelectedFunding([]);
    setDeadlineFilter('any');
    setSortBy('soonest');
    setPage(1);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = new Date();
    const in30Days = new Date(now.getTime() + 30 * 86400000);
    const in90Days = new Date(now.getTime() + 90 * 86400000);

    const results = scholarships.filter((s) => {
      if (q) {
        const haystack = [
          s.title,
          s.provider_name,
          s.field_of_study,
          s.location,
          s.description,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      if (selectedLevels.length > 0 && !selectedLevels.includes(s.education_level)) {
        return false;
      }
      if (selectedFields.length > 0 && !selectedFields.includes(s.field_of_study)) {
        return false;
      }
      if (
        selectedLocations.length > 0 &&
        !selectedLocations.includes('All') &&
        !selectedLocations.includes(s.location)
      ) {
        return false;
      }
      if (selectedFunding.length > 0 && !selectedFunding.includes(s.funding_type)) {
        return false;
      }
      if (deadlineFilter === 'rolling' && !s.is_rolling) return false;
      if (deadlineFilter === 'hide_expired' && s.status === 'expired') return false;
      if (deadlineFilter === 'month') {
        if (!s.application_deadline) return false;
        const d = new Date(s.application_deadline);
        if (d < now || d > in30Days) return false;
      }
      if (deadlineFilter === 'quarter') {
        if (!s.application_deadline) return false;
        const d = new Date(s.application_deadline);
        if (d < now || d > in90Days) return false;
      }
      return true;
    });

    results.sort((a, b) => {
      if (sortBy === 'alpha') return a.title.localeCompare(b.title);
      if (sortBy === 'verified') {
        return (
          new Date(b.last_verified_at ?? 0).getTime() -
          new Date(a.last_verified_at ?? 0).getTime()
        );
      }
      const timeA = a.application_deadline
        ? new Date(a.application_deadline).getTime()
        : Number.MAX_SAFE_INTEGER;
      const timeB = b.application_deadline
        ? new Date(b.application_deadline).getTime()
        : Number.MAX_SAFE_INTEGER;
      return sortBy === 'soonest' ? timeA - timeB : timeB - timeA;
    });

    return results;
  }, [
    scholarships,
    query,
    selectedLevels,
    selectedFields,
    selectedLocations,
    selectedFunding,
    deadlineFilter,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const fullFundingPct = scholarships.length
    ? Math.round(
        (scholarships.filter((s) => s.funding_type.includes('Full')).length /
          scholarships.length) *
          100
      )
    : 0;
  const otherFundingPct = 100 - fullFundingPct;

  const filterSidebarContent = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-heading text-sm font-bold text-navy">Filter Criteria</h2>
        <button
          type="button"
          onClick={resetAll}
          className="inline-flex items-center gap-1 text-xs font-semibold text-violet-brand hover:underline"
        >
          <RotateCcw className="h-3 w-3" />
          Reset All
        </button>
      </div>

      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Education Level
        </h3>
        <div className="mt-2.5 space-y-2">
          {EDUCATION_LEVELS.map((lvl) => (
            <label
              key={lvl}
              className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-700"
            >
              <input
                type="checkbox"
                checked={selectedLevels.includes(lvl)}
                onChange={() => toggleItem(selectedLevels, lvl, setSelectedLevels)}
                className="h-4 w-4 rounded border-slate-300 text-violet-brand focus:ring-violet-brand"
              />
              <span>{lvl}</span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Field of Study
        </h3>
        <div className="mt-2.5 space-y-2">
          {FIELDS_OF_STUDY.map((fld) => (
            <label
              key={fld}
              className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-700"
            >
              <input
                type="checkbox"
                checked={selectedFields.includes(fld)}
                onChange={() => toggleItem(selectedFields, fld, setSelectedFields)}
                className="h-4 w-4 rounded border-slate-300 text-violet-brand focus:ring-violet-brand"
              />
              <span>{fld}</span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Location
        </h3>
        <div className="mt-2.5 space-y-2">
          {(['All', ...UGANDA_LOCATIONS] as const).map((loc) => {
            const isChecked =
              loc === 'All'
                ? selectedLocations.length === 0 || selectedLocations.includes('All')
                : selectedLocations.includes(loc);
            return (
              <label
                key={loc}
                className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-700"
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => {
                    setPage(1);
                    if (loc === 'All') {
                      setSelectedLocations([]);
                    } else {
                      toggleItem(selectedLocations, loc, setSelectedLocations);
                    }
                  }}
                  className="h-4 w-4 rounded border-slate-300 text-violet-brand focus:ring-violet-brand"
                />
                <span>{loc}</span>
              </label>
            );
          })}
        </div>
      </div>

      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Funding Type
        </h3>
        <div className="mt-2.5 space-y-2">
          {FUNDING_TYPES.map((ft) => (
            <label
              key={ft}
              className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-700"
            >
              <input
                type="checkbox"
                checked={selectedFunding.includes(ft)}
                onChange={() => toggleItem(selectedFunding, ft, setSelectedFunding)}
                className="h-4 w-4 rounded border-slate-300 text-violet-brand focus:ring-violet-brand"
              />
              <span>{ft}</span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Application Deadline
        </h3>
        <div className="mt-2.5 space-y-2">
          {[
            { value: 'any', label: 'Any Deadline' },
            { value: 'hide_expired', label: 'Open / Upcoming Only' },
            { value: 'month', label: 'Closing Within 30 Days' },
            { value: 'quarter', label: 'Next 3 Months' },
            { value: 'rolling', label: 'Rolling Admissions' },
          ].map((opt) => (
            <label
              key={opt.value}
              className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-700"
            >
              <input
                type="radio"
                name="deadlineFilter"
                checked={deadlineFilter === opt.value}
                onChange={() => {
                  setPage(1);
                  setDeadlineFilter(opt.value as typeof deadlineFilter);
                }}
                className="h-4 w-4 border-slate-300 text-violet-brand focus:ring-violet-brand"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-lavender-border bg-lavender-surface p-4">
        <p className="text-xs font-bold text-navy">Directory Breakdown</p>
        <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
          <div style={{ width: `${fullFundingPct}%` }} className="h-full bg-violet-brand" />
          <div style={{ width: `${otherFundingPct}%` }} className="h-full bg-gold-brand" />
        </div>
        <div className="mt-2.5 flex items-center justify-between text-[11px] tabular-nums text-slate-600">
          <span>Full Tuition ({fullFundingPct}%)</span>
          <span>Other ({otherFundingPct}%)</span>
        </div>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="h-8 w-64 animate-pulse rounded-xl bg-slate-200" />
        <div className="mt-6 h-12 w-full animate-pulse rounded-2xl bg-slate-200" />
        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          <div className="h-96 animate-pulse rounded-2xl bg-slate-200 lg:col-span-3" />
          <div className="grid gap-6 sm:grid-cols-2 lg:col-span-9">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-64 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-heading text-xl font-bold text-navy">
          Could not load scholarships
        </h1>
        <p className="mt-2 text-sm text-slate-600">{error}</p>
        <button
          type="button"
          onClick={() => void loadScholarships()}
          className="mt-6 rounded-xl bg-violet-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-hover"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-violet-brand">
            Scholarship Directory · Uganda &amp; Global
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold text-navy sm:text-3xl">
            Discover Opportunities
          </h1>
        </div>
        <span className="inline-flex w-fit items-center rounded-xl border border-lavender-border bg-white px-3.5 py-1.5 text-xs font-semibold tabular-nums text-navy shadow-sm">
          Showing {filtered.length} of {scholarships.length} opportunities
        </span>
      </div>

      {/* Search & Sort Bar */}
      <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-lavender-border bg-white p-3 shadow-card sm:flex-row sm:items-center">
        <div className="flex flex-1 items-center gap-2.5 px-2">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setPage(1);
              setQuery(e.target.value);
            }}
            aria-label="Search scholarships"
            placeholder="Search by scholarship name, provider, field of study, or region..."
            className="w-full bg-transparent py-1.5 text-sm text-navy placeholder:text-slate-400 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-lavender-border bg-lavender-surface px-3.5 py-2 text-xs font-semibold text-navy lg:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-violet-brand" />
            Filters
          </button>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort scholarships"
            className="rounded-xl border border-lavender-border bg-lavender-surface px-3 py-2 text-xs font-semibold text-navy focus:border-violet-brand focus:outline-none"
          >
            <option value="soonest">Sort: Deadline Soonest</option>
            <option value="latest">Sort: Deadline Latest</option>
            <option value="verified">Sort: Recently Verified</option>
            <option value="alpha">Sort: Title A–Z</option>
          </select>
        </div>
      </div>

      {mobileFiltersOpen && (
        <div className="mt-4 rounded-2xl border border-lavender-border bg-white p-5 shadow-card lg:hidden">
          {filterSidebarContent}
        </div>
      )}

      <div className="mt-6">
        <LiveSearchVerifier compact />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <aside className="hidden h-fit rounded-2xl border border-lavender-border bg-white p-5 shadow-card lg:col-span-3 lg:block">
          {filterSidebarContent}
        </aside>

        <div className="lg:col-span-9">
          {paginated.length === 0 ? (
            <div className="rounded-2xl border border-lavender-border bg-white p-10 text-center shadow-card">
              <h2 className="font-heading text-lg font-bold text-navy">
                No matching scholarships found
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Try clearing some filters or searching with broader keywords.
              </p>
              <button
                type="button"
                onClick={resetAll}
                className="mt-5 rounded-xl bg-violet-brand px-5 py-2.5 text-xs font-semibold text-white hover:bg-violet-hover"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid gap-6 sm:grid-cols-2">
                {paginated.map((scholarship) => (
                  <ScholarshipCard key={scholarship.id} scholarship={scholarship} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-xl border border-lavender-border bg-white px-3 py-2 text-xs font-semibold text-navy disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Previous
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPage(p)}
                      className={`h-8 w-8 rounded-xl text-xs font-semibold tabular-nums ${
                        p === safePage
                          ? 'bg-violet-brand text-white'
                          : 'border border-lavender-border bg-white text-navy hover:bg-lavender-surface'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 rounded-xl border border-lavender-border bg-white px-3 py-2 text-xs font-semibold text-navy disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
