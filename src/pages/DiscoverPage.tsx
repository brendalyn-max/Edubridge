import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { Scholarship } from '../lib/types.ts';
import { useAuth } from '../lib/auth-context.tsx';
import {
  EDUCATION_LEVELS,
  FIELDS_OF_STUDY,
  FUNDING_TYPES,
  getFieldLabel,
  matchesCourseOrKeyword,
  matchesFieldFilter,
  matchesLocationFilter,
  POPULAR_COURSE_SEARCHES,
  UGANDA_LOCATIONS,
} from '../lib/validation.ts';
import ScholarshipCard from '../components/ScholarshipCard.tsx';

const PAGE_SIZE = 6;

export default function DiscoverPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { authFetch } = useAuth();
  const resultsRef = useRef<HTMLDivElement | null>(null);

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
    'hide_expired' | 'month' | 'quarter' | 'rolling' | 'any'
  >('hide_expired');
  const [sortBy, setSortBy] = useState<'soonest' | 'latest' | 'verified' | 'alpha'>(
    'soonest'
  );
  const [page, setPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const isALevelSelected = selectedLevels.includes('Secondary / A-Level');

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
    setDeadlineFilter('hide_expired');
    setSortBy('soonest');
    setPage(1);
    setSearchParams({});
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    const nextParams = new URLSearchParams();
    if (query.trim()) nextParams.set('q', query.trim());
    if (selectedLevels.length === 1) nextParams.set('level', selectedLevels[0]);
    if (selectedFields.length === 1) nextParams.set('field', selectedFields[0]);
    setSearchParams(nextParams, { replace: true });
    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const applyQuickCourse = (courseTerm: string) => {
    setPage(1);
    if (courseTerm === 'S.5 / A-Level') {
      setQuery('');
      setSelectedLevels(['Secondary / A-Level']);
    } else {
      setQuery(courseTerm);
    }
    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const baseActiveList = useMemo(() => {
    const now = new Date();
    const in30Days = new Date(now.getTime() + 30 * 86400000);
    const in90Days = new Date(now.getTime() + 90 * 86400000);

    return scholarships.filter((s) => {
      if (deadlineFilter === 'hide_expired' && s.status === 'expired') return false;
      if (deadlineFilter === 'rolling' && (!s.is_rolling || s.status === 'expired'))
        return false;
      if (deadlineFilter === 'month') {
        if (!s.application_deadline || s.status === 'expired') return false;
        const d = new Date(s.application_deadline);
        if (d < now || d > in30Days) return false;
      }
      if (deadlineFilter === 'quarter') {
        if (!s.application_deadline || s.status === 'expired') return false;
        const d = new Date(s.application_deadline);
        if (d < now || d > in90Days) return false;
      }
      return true;
    });
  }, [scholarships, deadlineFilter]);

  // Live per-option counts so checkboxes clearly indicate available scholarships
  const optionCounts = useMemo(() => {
    const levelCounts: Record<string, number> = {};
    for (const lvl of EDUCATION_LEVELS) {
      levelCounts[lvl] = baseActiveList.filter((s) => s.education_level === lvl).length;
    }

    const fieldPool =
      selectedLevels.length > 0
        ? baseActiveList.filter((s) => selectedLevels.includes(s.education_level))
        : baseActiveList;
    const fieldCounts: Record<string, number> = {};
    for (const fld of FIELDS_OF_STUDY) {
      fieldCounts[fld] = fieldPool.filter((s) =>
        matchesFieldFilter(s.field_of_study, [fld])
      ).length;
    }

    const locationCounts: Record<string, number> = {};
    for (const loc of UGANDA_LOCATIONS) {
      locationCounts[loc] = fieldPool.filter((s) =>
        matchesLocationFilter(s.location, [loc])
      ).length;
    }

    const fundingCounts: Record<string, number> = {};
    for (const ft of FUNDING_TYPES) {
      fundingCounts[ft] = fieldPool.filter((s) => s.funding_type === ft).length;
    }

    return { levelCounts, fieldCounts, locationCounts, fundingCounts };
  }, [baseActiveList, selectedLevels]);

  const filtered = useMemo(() => {
    const results = baseActiveList.filter((s) => {
      if (!matchesCourseOrKeyword(s, query)) return false;

      if (selectedLevels.length > 0 && !selectedLevels.includes(s.education_level)) {
        return false;
      }
      if (!matchesFieldFilter(s.field_of_study, selectedFields)) {
        return false;
      }
      if (!matchesLocationFilter(s.location, selectedLocations)) {
        return false;
      }
      if (selectedFunding.length > 0 && !selectedFunding.includes(s.funding_type)) {
        return false;
      }
      return true;
    });

    results.sort((a, b) => {
      // Keep open & upcoming ahead of closed/expired
      if (a.status === 'expired' && b.status !== 'expired') return 1;
      if (a.status !== 'expired' && b.status === 'expired') return -1;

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
    baseActiveList,
    query,
    selectedLevels,
    selectedFields,
    selectedLocations,
    selectedFunding,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const hasActiveFilters = Boolean(
    query.trim() ||
      selectedLevels.length > 0 ||
      selectedFields.length > 0 ||
      selectedLocations.length > 0 ||
      selectedFunding.length > 0 ||
      deadlineFilter !== 'hide_expired'
  );

  const filterSidebarContent = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-heading text-sm font-bold text-navy">Filter Scholarships</h2>
        <button
          type="button"
          onClick={resetAll}
          className="inline-flex items-center gap-1 text-xs font-semibold text-violet-brand hover:underline"
        >
          <RotateCcw className="h-3 w-3" />
          Reset All
        </button>
      </div>

      {/* Education Level */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          1. Education Level
        </h3>
        <div className="mt-2.5 space-y-2">
          {EDUCATION_LEVELS.map((lvl) => (
            <label
              key={lvl}
              className="flex cursor-pointer items-center justify-between gap-2 text-xs text-slate-700"
            >
              <span className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={selectedLevels.includes(lvl)}
                  onChange={() => toggleItem(selectedLevels, lvl, setSelectedLevels)}
                  className="h-4 w-4 rounded border-slate-300 text-violet-brand focus:ring-violet-brand"
                />
                <span className={selectedLevels.includes(lvl) ? 'font-semibold text-navy' : ''}>
                  {lvl}
                </span>
              </span>
              <span className="tabular-nums text-[11px] text-slate-400">
                ({optionCounts.levelCounts[lvl] ?? 0})
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* Field / A-Level Combinations */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          {isALevelSelected ? '2. A-Level Subject Track' : '2. Course / Field of Study'}
        </h3>
        {isALevelSelected && (
          <p className="mt-1 text-[11px] text-violet-brand">
            Showing Ugandan S.5–S.6 UACE subject combinations.
          </p>
        )}
        <div className="mt-2.5 space-y-2">
          {FIELDS_OF_STUDY.map((fld) => {
            const label = getFieldLabel(
              fld,
              isALevelSelected ? 'Secondary / A-Level' : undefined
            );
            return (
              <label
                key={fld}
                className="flex cursor-pointer items-start justify-between gap-2 text-xs text-slate-700"
              >
                <span className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={selectedFields.includes(fld)}
                    onChange={() => toggleItem(selectedFields, fld, setSelectedFields)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-violet-brand focus:ring-violet-brand"
                  />
                  <span
                    className={
                      selectedFields.includes(fld) ? 'font-semibold text-navy' : ''
                    }
                  >
                    {label}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums text-[11px] text-slate-400">
                  ({optionCounts.fieldCounts[fld] ?? 0})
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Location */}
      <div>
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            3. Location in Uganda
          </h3>
          {selectedLocations.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setPage(1);
                setSelectedLocations([]);
              }}
              className="text-[11px] font-semibold text-violet-brand hover:underline"
            >
              Any
            </button>
          )}
        </div>
        <p className="mt-1 text-[11px] text-slate-400">
          Regional selections also include nationwide All Uganda awards.
        </p>
        <div className="mt-2.5 space-y-2">
          {UGANDA_LOCATIONS.map((loc) => (
            <label
              key={loc}
              className="flex cursor-pointer items-center justify-between gap-2 text-xs text-slate-700"
            >
              <span className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={selectedLocations.includes(loc)}
                  onChange={() => toggleItem(selectedLocations, loc, setSelectedLocations)}
                  className="h-4 w-4 rounded border-slate-300 text-violet-brand focus:ring-violet-brand"
                />
                <span
                  className={
                    selectedLocations.includes(loc) ? 'font-semibold text-navy' : ''
                  }
                >
                  {loc}
                </span>
              </span>
              <span className="tabular-nums text-[11px] text-slate-400">
                ({optionCounts.locationCounts[loc] ?? 0})
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* Funding Type */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          4. Funding Type
        </h3>
        <div className="mt-2.5 space-y-2">
          {FUNDING_TYPES.map((ft) => (
            <label
              key={ft}
              className="flex cursor-pointer items-center justify-between gap-2 text-xs text-slate-700"
            >
              <span className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={selectedFunding.includes(ft)}
                  onChange={() => toggleItem(selectedFunding, ft, setSelectedFunding)}
                  className="h-4 w-4 rounded border-slate-300 text-violet-brand focus:ring-violet-brand"
                />
                <span
                  className={selectedFunding.includes(ft) ? 'font-semibold text-navy' : ''}
                >
                  {ft}
                </span>
              </span>
              <span className="tabular-nums text-[11px] text-slate-400">
                ({optionCounts.fundingCounts[ft] ?? 0})
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* Application Cycle */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          5. Application Window
        </h3>
        <div className="mt-2.5 space-y-2">
          {[
            { value: 'hide_expired', label: 'Open & Upcoming Only' },
            { value: 'month', label: 'Closing Within 30 Days' },
            { value: 'quarter', label: 'Next 3 Months' },
            { value: 'rolling', label: 'Rolling Admissions' },
            { value: 'any', label: 'Include Closed / Past Cycles' },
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
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-violet-brand">
            Scholarship Directory · Uganda &amp; Global
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold text-navy sm:text-3xl">
            Discover Scholarships &amp; Bursaries
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Search by course, A-Level subject combination, education level, or Ugandan region.
          </p>
        </div>
        <span className="inline-flex w-fit shrink-0 items-center rounded-xl border border-lavender-border bg-white px-3.5 py-1.5 text-xs font-semibold tabular-nums text-navy shadow-sm">
          {filtered.length} matching {filtered.length === 1 ? 'opportunity' : 'opportunities'}
        </span>
      </div>

      {/* Unified Course & Keyword Search Form */}
      <form
        onSubmit={handleSearchSubmit}
        className="mt-6 rounded-2xl border border-lavender-border bg-white p-3 shadow-card"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 px-2">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setPage(1);
                setQuery(e.target.value);
              }}
              aria-label="Search scholarships by course, A-Level subject, or provider"
              placeholder="Search course, A-Level subject, or university (e.g., Medicine, Nursing, PCM, Law, S.5)..."
              className="min-w-0 w-full bg-transparent py-1.5 text-sm text-navy placeholder:text-slate-400 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setPage(1);
                  setQuery('');
                }}
                aria-label="Clear search text"
                className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-navy"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-lavender-border bg-lavender-surface px-3.5 py-2 text-xs font-semibold text-navy lg:hidden"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-violet-brand" />
              {mobileFiltersOpen ? 'Hide Filters' : 'Filters'}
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

            <button
              type="submit"
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-violet-brand px-5 py-2 text-xs font-semibold text-white transition hover:bg-violet-hover"
            >
              <Search className="h-3.5 w-3.5" />
              Search
            </button>
          </div>
        </div>

        {/* Popular Ugandan Courses & A-Level Shortcuts */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
          <span className="mr-1 text-[11px] font-semibold text-slate-500">
            Popular searches:
          </span>
          {POPULAR_COURSE_SEARCHES.map((term) => {
            const active =
              term === 'S.5 / A-Level'
                ? selectedLevels.includes('Secondary / A-Level')
                : query.toLowerCase() === term.toLowerCase();
            return (
              <button
                key={term}
                type="button"
                onClick={() => applyQuickCourse(term)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                  active
                    ? 'border-violet-brand bg-lavender-brand text-violet-brand font-semibold'
                    : 'border-lavender-border bg-lavender-surface text-slate-700 hover:border-violet-brand hover:text-violet-brand'
                }`}
              >
                {term}
              </button>
            );
          })}
        </div>
      </form>

      {mobileFiltersOpen && (
        <div className="mt-4 rounded-2xl border border-lavender-border bg-white p-5 shadow-card lg:hidden">
          {filterSidebarContent}
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <aside className="hidden h-fit min-w-0 rounded-2xl border border-lavender-border bg-white p-5 shadow-card lg:col-span-3 lg:block">
          {filterSidebarContent}
        </aside>

        <div ref={resultsRef} id="results-list" className="min-w-0 lg:col-span-9">
          {/* Active Filter Summary Chips */}
          {hasActiveFilters && (
            <div className="mb-5 flex flex-wrap items-center gap-2 rounded-2xl border border-lavender-border bg-white px-4 py-3 text-xs">
              <span className="font-semibold text-navy">Active filters:</span>
              {query.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setPage(1);
                    setQuery('');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-lavender-brand px-2.5 py-1 font-medium text-violet-brand"
                >
                  Search: &ldquo;{query.trim()}&rdquo;
                  <X className="h-3 w-3" />
                </button>
              )}
              {selectedLevels.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => toggleItem(selectedLevels, lvl, setSelectedLevels)}
                  className="inline-flex items-center gap-1 rounded-lg bg-lavender-brand px-2.5 py-1 font-medium text-violet-brand"
                >
                  {lvl}
                  <X className="h-3 w-3" />
                </button>
              ))}
              {selectedFields.map((fld) => (
                <button
                  key={fld}
                  type="button"
                  onClick={() => toggleItem(selectedFields, fld, setSelectedFields)}
                  className="inline-flex items-center gap-1 rounded-lg bg-lavender-brand px-2.5 py-1 font-medium text-violet-brand"
                >
                  {getFieldLabel(fld, isALevelSelected ? 'Secondary / A-Level' : undefined)}
                  <X className="h-3 w-3" />
                </button>
              ))}
              {selectedLocations.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => toggleItem(selectedLocations, loc, setSelectedLocations)}
                  className="inline-flex items-center gap-1 rounded-lg bg-lavender-brand px-2.5 py-1 font-medium text-violet-brand"
                >
                  {loc}
                  <X className="h-3 w-3" />
                </button>
              ))}
              {selectedFunding.map((ft) => (
                <button
                  key={ft}
                  type="button"
                  onClick={() => toggleItem(selectedFunding, ft, setSelectedFunding)}
                  className="inline-flex items-center gap-1 rounded-lg bg-lavender-brand px-2.5 py-1 font-medium text-violet-brand"
                >
                  {ft}
                  <X className="h-3 w-3" />
                </button>
              ))}
              <button
                type="button"
                onClick={resetAll}
                className="ml-auto text-xs font-semibold text-slate-500 hover:text-navy hover:underline"
              >
                Clear all
              </button>
            </div>
          )}

          {paginated.length === 0 ? (
            <div className="rounded-2xl border border-lavender-border bg-white p-10 text-center shadow-card">
              <h2 className="font-heading text-lg font-bold text-navy">
                No matching scholarships found
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Try clearing one of your filters, or include closed cycles to see upcoming
                annual programmes.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={resetAll}
                  className="rounded-xl bg-violet-brand px-5 py-2.5 text-xs font-semibold text-white hover:bg-violet-hover"
                >
                  Show All Open Scholarships
                </button>
                {deadlineFilter !== 'any' && (
                  <button
                    type="button"
                    onClick={() => setDeadlineFilter('any')}
                    className="rounded-xl border border-lavender-border bg-white px-5 py-2.5 text-xs font-semibold text-navy hover:bg-lavender-surface"
                  >
                    Include Past / Closed Cycles
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="grid gap-6 sm:grid-cols-2">
                {paginated.map((scholarship) => (
                  <ScholarshipCard key={scholarship.id} scholarship={scholarship} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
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
