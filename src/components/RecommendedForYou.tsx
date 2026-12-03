import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  ExternalLink,
  RefreshCw,
  Sparkles,
  Wallet,
} from 'lucide-react';
import type { ScholarshipRecommendation, UserProfile } from '../lib/types.ts';
import { useAuth } from '../lib/auth-context.tsx';
import {
  canApplyOfficially,
  EDUCATION_LEVELS,
  FIELDS_OF_STUDY,
  formatDateEAT,
  getFieldLabel,
} from '../lib/validation.ts';

interface RecommendedForYouProps {
  profile: UserProfile;
  onProfileUpdated: (updated: UserProfile) => void;
}

export default function RecommendedForYou({
  profile,
  onProfileUpdated,
}: RecommendedForYouProps) {
  const { authFetch, setUser } = useAuth();
  const [recommendations, setRecommendations] = useState<ScholarshipRecommendation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasRequested, setHasRequested] = useState(false);

  // Quick inline profile completion if missing education level or field
  const [quickLevel, setQuickLevel] = useState(profile.education_level || '');
  const [quickField, setQuickField] = useState(profile.field_of_study || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const profileComplete = Boolean(profile.education_level && profile.field_of_study);

  const fetchRecommendations = useCallback(async () => {
    if (!profile.education_level || !profile.field_of_study) return;
    setLoading(true);
    setError(null);
    setHasRequested(true);
    try {
      const res = await authFetch('/api/recommendations', {
        method: 'POST',
        body: JSON.stringify({
          education_level: profile.education_level,
          field_of_study: profile.field_of_study,
        }),
      });
      const data = (await res.json()) as {
        recommendations?: ScholarshipRecommendation[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Could not generate recommendations.');
        setRecommendations([]);
      } else {
        setRecommendations(data.recommendations ?? []);
      }
    } catch {
      setError('Network error while contacting the recommendation service.');
    } finally {
      setLoading(false);
    }
  }, [authFetch, profile.education_level, profile.field_of_study]);

  useEffect(() => {
    setQuickLevel(profile.education_level || '');
    setQuickField(profile.field_of_study || '');
  }, [profile.education_level, profile.field_of_study]);

  useEffect(() => {
    if (profileComplete && !hasRequested) {
      void fetchRecommendations();
    }
  }, [profileComplete, hasRequested, fetchRecommendations]);

  const handleQuickSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickLevel || !quickField) return;
    setSavingProfile(true);
    setError(null);
    try {
      const res = await authFetch('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          education_level: quickLevel,
          field_of_study: quickField,
        }),
      });
      const data = (await res.json()) as { user?: UserProfile; error?: string };
      if (res.ok && data.user) {
        setUser(data.user);
        onProfileUpdated(data.user);
        setHasRequested(false);
      } else {
        setError(data.error || 'Could not update your profile.');
      }
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <section className="mt-8 rounded-3xl border border-lavender-border bg-white p-6 shadow-card sm:p-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-violet-brand">
            <Sparkles className="h-3.5 w-3.5 text-gold-brand" />
            Smart Profile Match
          </div>
          <h2 className="mt-1 font-heading text-xl font-bold text-navy">
            Recommended for You
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            {profileComplete
              ? `Tailored matches comparing your ${profile.education_level} · ${profile.field_of_study} profile against active scholarships.`
              : 'Set your education level and field of study to receive personalized scholarship recommendations.'}
          </p>
        </div>

        {profileComplete && (
          <button
            type="button"
            disabled={loading}
            onClick={() => void fetchRecommendations()}
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-lavender-border bg-lavender-surface px-4 py-2 text-xs font-semibold text-navy transition hover:bg-lavender-brand disabled:opacity-60 sm:self-auto"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-violet-brand ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Analyzing...' : 'Refresh Matches'}
          </button>
        )}
      </div>

      {!profileComplete ? (
        <form
          onSubmit={(e) => void handleQuickSaveProfile(e)}
          className="mt-5 grid gap-3 rounded-2xl border border-lavender-border bg-lavender-surface p-4 sm:grid-cols-3 sm:items-end"
        >
          <div>
            <label
              htmlFor="rec-level"
              className="block text-xs font-bold text-navy"
            >
              Education Level
            </label>
            <select
              id="rec-level"
              required
              value={quickLevel}
              onChange={(e) => setQuickLevel(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-navy focus:border-violet-brand focus:outline-none"
            >
              <option value="">Select level...</option>
              {EDUCATION_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="rec-field"
              className="block text-xs font-bold text-navy"
            >
              {quickLevel === 'Secondary / A-Level'
                ? 'A-Level Subject Track'
                : 'Field of Study'}
            </label>
            <select
              id="rec-field"
              required
              value={quickField}
              onChange={(e) => setQuickField(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-navy focus:border-violet-brand focus:outline-none"
            >
              <option value="">Select field...</option>
              {FIELDS_OF_STUDY.map((f) => (
                <option key={f} value={f}>
                  {getFieldLabel(f, quickLevel)}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={savingProfile || !quickLevel || !quickField}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-brand px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-violet-hover disabled:opacity-60"
          >
            {savingProfile ? 'Saving...' : 'Save & Match Scholarships'}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </form>
      ) : loading ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-2xl border border-lavender-border bg-lavender-surface"
            />
          ))}
        </div>
      ) : error ? (
        <div className="mt-5 flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-gold-soft p-4 text-xs text-amber-950 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void fetchRecommendations()}
            className="shrink-0 rounded-xl bg-navy px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-light"
          >
            Retry
          </button>
        </div>
      ) : recommendations.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-lavender-border bg-lavender-surface p-6 text-center text-xs text-slate-600">
          No active scholarships matched right now. Try refreshing or browsing the full{' '}
          <Link to="/discover" className="font-semibold text-violet-brand underline">
            Discover directory
          </Link>
          .
        </div>
      ) : (
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {recommendations.map((rec) => {
            const sch = rec.scholarship;
            if (!sch) return null;
            const applyStatus = canApplyOfficially(sch);
            return (
              <article
                key={rec.scholarshipId}
                className="flex flex-col justify-between rounded-2xl border border-lavender-border bg-lavender-surface/60 p-5 transition hover:border-violet-brand/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-violet-brand">
                      {rec.matchLabel}
                    </span>
                    <span className="rounded-lg bg-white px-2.5 py-1 text-xs font-bold tabular-nums text-navy shadow-sm">
                      {rec.matchScore}% Match
                    </span>
                  </div>

                  <h3 className="mt-2.5 font-heading text-base font-bold leading-snug text-navy">
                    <Link
                      to={`/scholarships/${sch.slug}`}
                      className="hover:text-violet-brand"
                    >
                      {sch.title}
                    </Link>
                  </h3>

                  <p className="mt-1 text-xs font-medium text-slate-500">
                    {sch.provider_name} · {sch.education_level}
                  </p>

                  <p className="mt-3 text-xs leading-relaxed text-slate-700">
                    {rec.reason}
                  </p>

                  <p className="mt-2 text-[11px] font-medium text-navy">
                    <span className="font-bold text-violet-brand">Next step: </span>
                    {rec.nextStep}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-lavender-border pt-3.5">
                  <div className="flex items-center gap-3 text-[11px] text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Wallet className="h-3.5 w-3.5 text-violet-brand" />
                      {sch.funding_type}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      {formatDateEAT(sch.application_deadline, sch.is_rolling)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      to={`/scholarships/${sch.slug}`}
                      className="rounded-xl border border-lavender-border bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:border-violet-brand"
                    >
                      Details
                    </Link>
                    {applyStatus.allowed && sch.official_application_url && (
                      <a
                        href={sch.official_application_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl bg-violet-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-hover"
                      >
                        Apply
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
