import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Clock,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import type { Scholarship } from '../lib/types.ts';
import { formatDateEAT, getFieldLabel } from '../lib/validation.ts';
import SaveButton from './SaveButton.tsx';

interface ScholarshipCardProps {
  scholarship: Scholarship;
  onSaveChange?: (saved: boolean) => void;
}

export default function ScholarshipCard({
  scholarship,
  onSaveChange,
}: ScholarshipCardProps) {
  const renderStatus = () => {
    if (scholarship.status === 'expired') {
      return (
        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700">
          <Clock className="h-3 w-3" />
          Closed / Expired
        </span>
      );
    }
    if (scholarship.verification_status === 'verified') {
      return (
        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
          <ShieldCheck className="h-3 w-3" />
          Verified
        </span>
      );
    }
    return (
      <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-gold-soft px-2.5 py-1 text-[11px] font-semibold text-amber-800">
        <AlertTriangle className="h-3 w-3" />
        Awaiting Verification
      </span>
    );
  };

  return (
    <article className="flex h-full min-w-0 flex-col justify-between rounded-2xl border border-lavender-border bg-white p-5 shadow-card transition hover:border-violet-brand/40">
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-lavender-brand text-xs font-bold text-violet-brand">
              {scholarship.provider_name.slice(0, 2).toUpperCase()}
            </span>
            <p className="truncate text-xs font-medium text-slate-600">
              {scholarship.provider_name}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {renderStatus()}
            <SaveButton
              scholarshipId={scholarship.id}
              compact
              onChange={onSaveChange}
            />
          </div>
        </div>

        <h3 className="mt-3.5 font-heading text-base font-bold leading-snug text-navy">
          <Link
            to={`/scholarships/${scholarship.slug}`}
            className="transition-colors hover:text-violet-brand"
          >
            {scholarship.title}
          </Link>
        </h3>

        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium text-slate-600">
          <span className="font-semibold text-violet-brand">
            {scholarship.education_level}
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            {getFieldLabel(scholarship.field_of_study, scholarship.education_level)}
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>{scholarship.location}</span>
        </div>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Wallet className="h-3.5 w-3.5 text-violet-brand" />
            {scholarship.funding_type}
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            {formatDateEAT(scholarship.application_deadline, scholarship.is_rolling)}
          </span>
        </div>

        <Link
          to={`/scholarships/${scholarship.slug}`}
          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-brand px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-violet-hover"
        >
          View Details
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  );
}
