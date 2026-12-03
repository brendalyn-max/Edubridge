import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Link2Off,
  Loader2,
  PlusCircle,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../lib/auth-context.tsx';
import type { SubmissionType } from '../lib/types.ts';

const TYPES: Array<{
  value: SubmissionType;
  label: string;
  desc: string;
  icon: typeof AlertTriangle;
}> = [
  {
    value: 'incorrect_info',
    label: 'Incorrect Information',
    desc: 'Wrong eligibility, degree level, or funding details',
    icon: AlertTriangle,
  },
  {
    value: 'expired_deadline',
    label: 'Expired Deadline',
    desc: 'Applications have already closed',
    icon: Clock,
  },
  {
    value: 'broken_link',
    label: 'Broken Official Link',
    desc: 'The application page returns a 404 or error',
    icon: Link2Off,
  },
  {
    value: 'suspicious_scam',
    label: 'Suspicious / Potential Scam',
    desc: 'Requests fees, personal IDs, or looks fraudulent',
    icon: ShieldAlert,
  },
  {
    value: 'new_opportunity',
    label: 'Submit Missing Opportunity',
    desc: 'Share a verified scholarship not yet listed on EduBridge',
    icon: PlusCircle,
  },
];

export default function ReportPage() {
  const [searchParams] = useSearchParams();
  const { authFetch } = useAuth();

  const initialTitle = searchParams.get('title') ?? '';
  const initialTypeParam = searchParams.get('type') as SubmissionType | null;
  const initialType = TYPES.some((t) => t.value === initialTypeParam)
    ? (initialTypeParam as SubmissionType)
    : 'incorrect_info';

  const [scholarshipName, setScholarshipName] = useState(initialTitle);
  const [providerName, setProviderName] = useState('');
  const [officialWebsiteUrl, setOfficialWebsiteUrl] = useState('');
  const [applicationUrl, setApplicationUrl] = useState('');
  const [deadlineText, setDeadlineText] = useState('');
  const [selectedType, setSelectedType] = useState<SubmissionType>(initialType);
  const [description, setDescription] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ error?: string; success?: string } | null>(
    null
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await authFetch('/api/reports', {
        method: 'POST',
        body: JSON.stringify({
          submission_type: selectedType,
          scholarship_name: scholarshipName,
          provider_name: providerName,
          official_website_url: officialWebsiteUrl,
          application_url: applicationUrl,
          deadline_text: deadlineText,
          description,
          contact_email: contactEmail,
        }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setFeedback({ error: data.error || 'Could not save your submission.' });
      } else {
        setFeedback({ success: data.message });
        setScholarshipName('');
        setProviderName('');
        setOfficialWebsiteUrl('');
        setApplicationUrl('');
        setDeadlineText('');
        setDescription('');
      }
    } catch {
      setFeedback({ error: 'Network error while submitting report.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="text-center">
        <p className="text-[11px] font-bold uppercase tracking-widest text-violet-brand">
          Community Trust &amp; Safety
        </p>
        <h1 className="mt-2 font-heading text-3xl font-bold text-navy sm:text-4xl">
          Report an Opportunity
        </h1>
        <p className="mx-auto mt-2.5 max-w-xl text-sm text-slate-600">
          Your vigilance helps keep EduBridge accurate, up-to-date, and safe for Ugandan
          students. Submit a missing scholarship or flag a listing that changed.
        </p>
      </div>

      {/* Safety Reminder Banner */}
      <div className="mt-7 flex items-start gap-3.5 rounded-2xl border border-amber-300 bg-gold-soft p-4 shadow-sm">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
        <div className="text-xs leading-relaxed text-amber-950">
          <p className="font-bold">Safety Reminder: Never Pay to Apply</p>
          <p className="mt-0.5">
            Legitimate scholarship providers and EduBridge will never ask you to pay an
            application fee, processing fee, or mobile money deposit to third parties. If
            someone demands payment, report it immediately.
          </p>
        </div>
      </div>

      {/* Form Card */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="mt-7 space-y-6 rounded-3xl border border-lavender-border bg-white p-6 shadow-card sm:p-8"
      >
        {feedback?.error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
            {feedback.error}
          </div>
        )}
        {feedback?.success && (
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>{feedback.success}</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="scholarship_name"
              className="block text-xs font-bold text-navy"
            >
              Scholarship Name <span className="text-rose-500">*</span>
            </label>
            <input
              id="scholarship_name"
              type="text"
              required
              value={scholarshipName}
              onChange={(e) => setScholarshipName(e.target.value)}
              placeholder="e.g., Mastercard Foundation Scholars Program"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="provider_name" className="block text-xs font-bold text-navy">
              Provider Name
            </label>
            <input
              id="provider_name"
              type="text"
              value={providerName}
              onChange={(e) => setProviderName(e.target.value)}
              placeholder="e.g., Makerere University / ACU"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="official_website_url"
              className="block text-xs font-bold text-navy"
            >
              Official Website URL
            </label>
            <input
              id="official_website_url"
              type="url"
              value={officialWebsiteUrl}
              onChange={(e) => setOfficialWebsiteUrl(e.target.value)}
              placeholder="https://provider.org"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="application_url" className="block text-xs font-bold text-navy">
              Application URL
            </label>
            <input
              id="application_url"
              type="url"
              value={applicationUrl}
              onChange={(e) => setApplicationUrl(e.target.value)}
              placeholder="https://apply.provider.org"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="deadline_text" className="block text-xs font-bold text-navy">
              Deadline (if known)
            </label>
            <input
              id="deadline_text"
              type="text"
              value={deadlineText}
              onChange={(e) => setDeadlineText(e.target.value)}
              placeholder="e.g., Jan 13, 2027"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <span className="block text-xs font-bold text-navy">
            What are you reporting or submitting? <span className="text-rose-500">*</span>
          </span>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {TYPES.map((t) => {
              const Icon = t.icon;
              const active = selectedType === t.value;
              return (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setSelectedType(t.value)}
                  className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition ${
                    active
                      ? 'border-violet-brand bg-lavender-brand/70 ring-1 ring-violet-brand'
                      : 'border-slate-200 bg-white hover:border-violet-brand/40'
                  }`}
                >
                  <Icon
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      active ? 'text-violet-brand' : 'text-slate-400'
                    }`}
                  />
                  <div>
                    <p className="text-xs font-bold text-navy">{t.label}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{t.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="description" className="block text-xs font-bold text-navy">
              Detailed Description <span className="text-rose-500">*</span>
            </label>
            <span className="text-[11px] tabular-nums text-slate-400">
              {description.length}/500
            </span>
          </div>
          <textarea
            id="description"
            required
            maxLength={500}
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Share what you noticed (e.g., official portal says the deadline passed, eligibility changed, or details for a missing opportunity)..."
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="contact_email" className="block text-xs font-bold text-navy">
              Your Email
            </label>
            <span className="text-[11px] text-slate-400">Optional — for follow-up</span>
          </div>
          <input
            id="contact_email"
            type="email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            placeholder="student@example.com"
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-col justify-between gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
          <p className="text-[11px] text-slate-500">
            Reports are reviewed by our verification team within 24–48 hours.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-brand px-6 py-3 text-xs font-semibold text-white transition hover:bg-violet-hover disabled:opacity-70"
          >
            {submitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Submitting report...
              </>
            ) : (
              <>
                Submit Report
                <Send className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
