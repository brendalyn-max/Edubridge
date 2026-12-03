import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckSquare,
  ExternalLink,
  Info,
  ShieldCheck,
  Square,
  X,
} from 'lucide-react';
import type { Scholarship } from '../lib/types.ts';
import { canApplyOfficially, isValidHttpsUrl } from '../lib/validation.ts';

interface ApplyActionsProps {
  scholarship: Scholarship;
}

export default function ApplyActions({ scholarship }: ApplyActionsProps) {
  const [showHandoffModal, setShowHandoffModal] = useState(false);
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});
  const { allowed, reason } = canApplyOfficially(scholarship);
  const hasProviderWebsite = isValidHttpsUrl(scholarship.provider_website);

  const checklist =
    scholarship.required_documents.length > 0
      ? scholarship.required_documents
      : [
          'National ID or Passport copy',
          'Official academic transcripts',
          'Admission or supporting documents',
        ];

  const completedCount = checklist.filter((_, idx) => checkedItems[idx]).length;

  return (
    <>
      {allowed && scholarship.official_application_url ? (
        <div className="space-y-2.5">
          <a
            href={scholarship.official_application_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-brand px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-violet-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-brand focus-visible:ring-offset-2"
          >
            Apply on Official Website
            <ExternalLink className="h-4 w-4" />
          </a>

          <button
            type="button"
            onClick={() => setShowHandoffModal(true)}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-lavender-border bg-lavender-surface px-3 py-2 text-xs font-semibold text-navy transition hover:bg-lavender-brand"
          >
            <Info className="h-3.5 w-3.5 text-violet-brand" />
            Pre-Application Handoff &amp; Checklist
          </button>

          <p className="text-center text-[11px] leading-relaxed text-slate-500">
            Opens {scholarship.provider_name}&apos;s official external portal in a new tab.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-gold-soft p-3 text-xs text-amber-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>{reason}</span>
          </div>

          {hasProviderWebsite && (
            <a
              href={scholarship.provider_website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-brand focus-visible:ring-offset-2"
            >
              Visit Provider Website for Next Intake
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
        </div>
      )}

      {showHandoffModal && allowed && scholarship.official_application_url && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="handoff-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-sm"
        >
          <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-lavender-border bg-white p-6 shadow-2xl sm:p-8">
            <button
              type="button"
              onClick={() => setShowHandoffModal(false)}
              aria-label="Close handoff dialog"
              className="absolute right-4 top-4 rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-navy"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="text-center">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-violet-brand">
                Official Handoff · External Portal
              </p>
              <h2
                id="handoff-title"
                className="mt-2 font-heading text-xl font-bold text-navy sm:text-2xl"
              >
                You are leaving EduBridge
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                You are about to visit the official application portal for{' '}
                <strong className="text-navy">{scholarship.title}</strong>. EduBridge only
                helps you discover opportunities—we do not process applications or award
                funding.
              </p>
            </div>

            <div className="mt-5 rounded-2xl border border-lavender-border bg-lavender-surface p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Destination URL
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                  <ShieldCheck className="h-3 w-3" />
                  Verified Link
                </span>
              </div>
              <p className="mt-1 break-all font-mono text-xs text-navy">
                {scholarship.official_application_url}
              </p>
            </div>

            <div className="mt-5 rounded-2xl border border-lavender-border p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-navy">
                  Quick Pre-Application Checklist
                </p>
                <span className="text-[11px] font-semibold tabular-nums text-violet-brand">
                  {completedCount}/{checklist.length} ready
                </span>
              </div>
              <div className="mt-3 space-y-2">
                {checklist.map((doc, idx) => {
                  const checked = !!checkedItems[idx];
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        setCheckedItems((prev) => ({ ...prev, [idx]: !prev[idx] }))
                      }
                      className="flex w-full items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-left text-xs text-slate-700 hover:bg-lavender-brand/40"
                    >
                      {checked ? (
                        <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-violet-brand" />
                      ) : (
                        <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                      )}
                      <span className={checked ? 'text-slate-400 line-through' : ''}>
                        {doc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 space-y-2.5">
              <a
                href={scholarship.official_application_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-brand px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-violet-hover"
              >
                Continue to Official Website
                <ExternalLink className="h-4 w-4" />
              </a>
              <button
                type="button"
                onClick={() => setShowHandoffModal(false)}
                className="inline-flex w-full items-center justify-center gap-1.5 py-2 text-xs font-semibold text-slate-500 hover:text-navy"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Scholarship Details
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
