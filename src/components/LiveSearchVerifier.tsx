import { useState } from 'react';
import { ExternalLink, Globe, Loader2, Search, ShieldCheck } from 'lucide-react';
import { useAuth } from '../lib/auth-context.tsx';
import MarkdownMessage from './MarkdownMessage.tsx';
import type { LiveVerifyResponse } from '../lib/types.ts';

interface Props {
  scholarshipId?: string;
  scholarshipTitle?: string;
  compact?: boolean;
}

const QUICK_LIVE_QUERIES = [
  'Uganda STEM scholarships 2026 2027',
  'Mastercard Foundation Makerere deadline',
  'Chevening Uganda 2026 2027',
  'DAAD In-Region East Africa',
];

export default function LiveSearchVerifier({
  scholarshipId,
  scholarshipTitle,
  compact = false,
}: Props) {
  const { authFetch } = useAuth();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LiveVerifyResponse | null>(null);

  const runVerify = async (customQuery?: string) => {
    const q = (customQuery ?? query).trim();
    if (!scholarshipId && q.length < 3) {
      setError('Enter at least 3 characters to search live scholarship cycles.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/scholarships/verify-live', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scholarshipId,
          query: q,
        }),
      });
      const data = (await res.json()) as Partial<LiveVerifyResponse> & { error?: string };
      if (!res.ok || !data.summary) {
        throw new Error(
          data.error || 'Could not retrieve live web verification right now.'
        );
      }
      setResult(data as LiveVerifyResponse);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Live verification request failed.'
      );
    } finally {
      setLoading(false);
    }
  };

  if (scholarshipId) {
    return (
      <section className="rounded-2xl border border-lavender-border bg-white p-6 shadow-card">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-brand">
              <Globe className="h-3.5 w-3.5" />
              Live Web Search
            </div>
            <h2 className="mt-1 font-heading text-lg font-bold text-navy">
              Live Web Cycle Verification
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Query current official pages on the web for the latest{' '}
              {scholarshipTitle ?? 'scholarship'} deadline and application notices.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void runVerify()}
            disabled={loading}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-navy-light disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Checking Web...
              </>
            ) : (
              <>
                <Search className="h-3.5 w-3.5" />
                {result ? 'Refresh Live Check' : 'Check Live Cycle'}
              </>
            )}
          </button>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
          >
            {error}
          </p>
        )}

        {result && (
          <div className="mt-4 rounded-2xl border border-lavender-border bg-lavender-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                Grounded via Live Web Search
              </span>
              <span>
                Checked {new Date(result.checkedAt).toLocaleString()}
              </span>
            </div>
            <div className="mt-3">
              <MarkdownMessage text={result.summary} />
            </div>

            {result.groundingSources.length > 0 && (
              <div className="mt-4 border-t border-lavender-border pt-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Cited Web Sources ({result.groundingSources.length})
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {result.groundingSources.map((src, i) => (
                    <a
                      key={i}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex max-w-full items-center gap-1.5 rounded-xl border border-lavender-border bg-white px-3 py-1.5 text-xs font-semibold text-violet-brand transition hover:border-violet-brand"
                    >
                      <ExternalLink className="h-3 w-3 shrink-0" />
                      <span className="truncate">{src.title}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    );
  }

  return (
    <section
      className={`rounded-2xl border border-lavender-border bg-white shadow-card ${
        compact ? 'p-4 sm:p-5' : 'p-6'
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-brand">
            <Globe className="h-3.5 w-3.5" />
            Live Web Search · Real-Time Verification
          </p>
          <h2 className="mt-0.5 font-heading text-base font-bold text-navy">
            Verify Live Scholarship Calls &amp; Deadlines Across the Web
          </h2>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runVerify();
        }}
        className="mt-3 flex flex-col gap-2.5 sm:flex-row"
      >
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g., Commonwealth Shared Scholarships 2027 Uganda deadline or DAAD In-Region..."
          aria-label="Live scholarship web verification query"
          className="flex-1 rounded-xl border border-lavender-border bg-lavender-surface px-3.5 py-2.5 text-xs text-navy placeholder:text-slate-400 focus:border-violet-brand focus:bg-white focus:outline-none sm:text-sm"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-navy-light disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Searching...
            </>
          ) : (
            <>
              <Search className="h-3.5 w-3.5" />
              Verify Live
            </>
          )}
        </button>
      </form>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {QUICK_LIVE_QUERIES.map((preset) => (
          <button
            key={preset}
            type="button"
            disabled={loading}
            onClick={() => {
              setQuery(preset);
              void runVerify(preset);
            }}
            className="rounded-lg border border-lavender-border bg-lavender-surface px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-violet-brand hover:text-violet-brand disabled:opacity-50"
          >
            {preset}
          </button>
        ))}
      </div>

      {error && (
        <p
          role="alert"
          className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700"
        >
          {error}
        </p>
      )}

      {result && (
        <div className="mt-4 rounded-2xl border border-lavender-border bg-lavender-surface p-4">
          <div className="text-xs leading-relaxed text-navy sm:text-sm">
            <MarkdownMessage text={result.summary} />
          </div>
          {result.groundingSources.length > 0 && (
            <div className="mt-3 border-t border-lavender-border pt-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Sources Returned by Live Web Search
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {result.groundingSources.map((src, i) => (
                  <a
                    key={i}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex max-w-full items-center gap-1.5 rounded-xl border border-lavender-border bg-white px-3 py-1.5 text-xs font-semibold text-violet-brand hover:border-violet-brand"
                  >
                    <ExternalLink className="h-3 w-3 shrink-0" />
                    <span className="truncate">{src.title}</span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
