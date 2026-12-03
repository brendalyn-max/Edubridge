import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Flag,
  Globe,
  GraduationCap,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import type { Scholarship } from '../lib/types.ts';
import { useAuth } from '../lib/auth-context.tsx';
import { formatDateEAT, getFieldLabel } from '../lib/validation.ts';
import ApplyActions from '../components/ApplyActions.tsx';
import DocumentChecklist from '../components/DocumentChecklist.tsx';
import LiveSearchVerifier from '../components/LiveSearchVerifier.tsx';
import SaveButton from '../components/SaveButton.tsx';

export default function ScholarshipDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user, authFetch } = useAuth();

  const [scholarship, setScholarship] = useState<Scholarship | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setNotFound(false);
      try {
        const res = await authFetch(`/api/scholarships/${encodeURIComponent(slug)}`);
        if (res.status === 404) {
          if (!cancelled) setNotFound(true);
          return;
        }
        if (!res.ok) throw new Error('Failed to load scholarship');
        const data = (await res.json()) as { scholarship: Scholarship };
        if (!cancelled) {
          setScholarship(data.scholarship);
        }
      } catch {
        if (!cancelled) setNotFound(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [slug, authFetch]);

  useEffect(() => {
    if (user && scholarship?.id) {
      void authFetch(`/api/recently-viewed/${encodeURIComponent(scholarship.id)}`, {
        method: 'POST',
      });
    }
  }, [user, scholarship?.id, authFetch]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="h-44 animate-pulse rounded-3xl bg-white" />
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <div className="h-80 animate-pulse rounded-2xl bg-white lg:col-span-8" />
          <div className="h-80 animate-pulse rounded-3xl bg-white lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (notFound || !scholarship) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-heading text-2xl font-bold text-navy">
          Scholarship not found
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          This listing may have moved or been removed from the directory.
        </p>
        <Link
          to="/discover"
          className="mt-6 inline-block rounded-xl bg-violet-brand px-5 py-2.5 text-xs font-semibold text-white"
        >
          Browse All Scholarships
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <nav aria-label="Breadcrumb" className="text-xs text-slate-500">
        <Link to="/" className="hover:text-violet-brand">
          Home
        </Link>
        <span className="mx-2">/</span>
        <Link to="/discover" className="hover:text-violet-brand">
          Discover Scholarships
        </Link>
        <span className="mx-2">/</span>
        <span className="font-medium text-navy">{scholarship.title}</span>
      </nav>

      {/* Top Header Card */}
      <section className="mt-5 rounded-3xl border border-lavender-border bg-white p-6 shadow-card sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold">
            {scholarship.verification_status === 'verified' ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1 text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                Verified Source
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-gold-soft px-3 py-1 text-amber-800">
                Awaiting Verification
              </span>
            )}
            <span className="text-violet-brand">
              {getFieldLabel(scholarship.field_of_study, scholarship.education_level)}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="text-slate-600">{scholarship.funding_type}</span>
          </div>

          <SaveButton scholarshipId={scholarship.id} />
        </div>

        <h1 className="mt-4 font-heading text-2xl font-bold text-navy sm:text-3xl">
          {scholarship.title}
        </h1>
        <p className="mt-1 text-sm font-medium text-slate-600">
          Provider: <span className="text-navy">{scholarship.provider_name}</span>
        </p>

        {/* 3-Column Strip */}
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-3 rounded-2xl border border-lavender-border bg-lavender-surface p-3.5">
            <MapPin className="h-5 w-5 shrink-0 text-violet-brand" />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Eligible Location
              </p>
              <p className="text-xs font-semibold text-navy">{scholarship.location}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-lavender-border bg-lavender-surface p-3.5">
            <GraduationCap className="h-5 w-5 shrink-0 text-violet-brand" />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Education Level
              </p>
              <p className="text-xs font-semibold text-navy">
                {scholarship.education_level}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-lavender-border bg-lavender-surface p-3.5">
            <Calendar className="h-5 w-5 shrink-0 text-gold-brand" />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Application Deadline
              </p>
              <p className="text-xs font-semibold tabular-nums text-navy">
                {formatDateEAT(scholarship.application_deadline, scholarship.is_rolling)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content + Sticky Sidebar */}
      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="min-w-0 space-y-6 lg:col-span-8">
          <section className="rounded-2xl border border-lavender-border bg-white p-6 shadow-card">
            <h2 className="font-heading text-lg font-bold text-navy">
              Opportunity Description
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              {scholarship.description}
            </p>
          </section>

          <section className="rounded-2xl border border-lavender-border bg-white p-6 shadow-card">
            <h2 className="font-heading text-lg font-bold text-navy">
              Eligibility Criteria
            </h2>
            <div className="mt-4 space-y-3">
              {scholarship.eligibility.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-3 rounded-xl border border-lavender-border bg-lavender-surface/70 p-3.5"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-violet-brand" />
                  <p className="text-xs leading-relaxed text-navy sm:text-sm">{item}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-lavender-border bg-white p-6 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-lg font-bold text-navy">
                Benefits &amp; Coverage
              </h2>
              <span className="rounded-lg bg-gold-soft px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                {scholarship.funding_type}
              </span>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {scholarship.benefits.map((benefit, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-lavender-border bg-lavender-surface p-4"
                >
                  <Award className="h-5 w-5 text-violet-brand" />
                  <p className="mt-2 text-xs font-semibold leading-relaxed text-navy">
                    {benefit}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <DocumentChecklist documents={scholarship.required_documents} />

          <LiveSearchVerifier
            scholarshipId={scholarship.id}
            scholarshipTitle={scholarship.title}
          />
        </div>

        <aside className="min-w-0 lg:col-span-4">
          <div className="sticky top-24 space-y-4 rounded-3xl border border-lavender-border bg-white p-6 shadow-card">
            <p className="text-[10px] font-bold uppercase tracking-widest text-violet-brand">
              Application Summary
            </p>
            <h2 className="font-heading text-lg font-bold text-navy">
              Key Dates &amp; Funding
            </h2>

            <dl className="divide-y divide-slate-100 text-xs">
              <div className="flex justify-between gap-2 py-2.5">
                <dt className="text-slate-500">Deadline</dt>
                <dd className="text-right font-semibold tabular-nums text-navy">
                  {formatDateEAT(
                    scholarship.application_deadline,
                    scholarship.is_rolling
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-2 py-2.5">
                <dt className="text-slate-500">Status</dt>
                <dd className="text-right font-semibold capitalize text-navy">
                  {scholarship.status}
                </dd>
              </div>
              <div className="flex justify-between gap-2 py-2.5">
                <dt className="text-slate-500">Level</dt>
                <dd className="text-right font-semibold text-navy">{scholarship.education_level}</dd>
              </div>
              <div className="flex justify-between gap-2 py-2.5">
                <dt className="text-slate-500">Funding</dt>
                <dd className="text-right font-semibold text-navy">{scholarship.funding_type}</dd>
              </div>
              <div className="flex justify-between gap-2 py-2.5">
                <dt className="text-slate-500">Last Verified</dt>
                <dd className="inline-flex items-center gap-1 font-semibold tabular-nums text-navy">
                  <Clock className="h-3 w-3 text-slate-400" />
                  {scholarship.last_verified_at
                    ? formatDateEAT(scholarship.last_verified_at)
                    : 'Pending'}
                </dd>
              </div>
            </dl>

            <div className="rounded-xl border border-lavender-border bg-lavender-surface p-3 text-xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Provider Information Portal
              </p>
              <a
                href={scholarship.provider_website}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex items-center gap-1.5 break-all font-semibold text-violet-brand hover:underline"
              >
                <Globe className="h-3.5 w-3.5 shrink-0" />
                {scholarship.provider_website}
              </a>
            </div>

            <ApplyActions scholarship={scholarship} />

            <div className="border-t border-slate-100 pt-3 text-center">
              <Link
                to={`/report?title=${encodeURIComponent(scholarship.title)}`}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-navy"
              >
                <Flag className="h-3.5 w-3.5" />
                Report an issue with this listing
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
