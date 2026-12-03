import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  BellRing,
  Bookmark,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  LogOut,
  Mail,
  Send,
  User,
  X,
} from 'lucide-react';
import type { DigestLogEntry, Scholarship, UserProfile } from '../lib/types.ts';
import { useAuth } from '../lib/auth-context.tsx';
import {
  EDUCATION_LEVELS,
  FIELDS_OF_STUDY,
  formatDateEAT,
  getFieldLabel,
} from '../lib/validation.ts';
import ScholarshipCard from '../components/ScholarshipCard.tsx';
import RecommendedForYou from '../components/RecommendedForYou.tsx';

interface ApproachingItem {
  scholarship: Scholarship;
  daysRemaining: number;
}

interface DashboardPayload {
  user: UserProfile;
  savedScholarships: Scholarship[];
  recentScholarships: Scholarship[];
  approachingWithin30Days: ApproachingItem[];
  recentUserDigests: DigestLogEntry[];
  resendConfigured: boolean;
}

export default function DashboardPage() {
  const { user, authFetch, setUser, logout } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const [fullName, setFullName] = useState(user?.full_name ?? '');
  const [educationLevel, setEducationLevel] = useState<string>(user?.education_level ?? '');
  const [fieldOfStudy, setFieldOfStudy] = useState(user?.field_of_study ?? '');
  const [digestEnabled, setDigestEnabled] = useState(user?.email_digest_enabled ?? true);
  const [alertSubscription, setAlertSubscription] = useState(
    user?.alert_subscription_preference ?? true
  );
  const [deadlineReminder, setDeadlineReminder] = useState(
    user?.deadline_reminder_preference ?? true
  );
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [sendingDigest, setSendingDigest] = useState(false);
  const [digestMsg, setDigestMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [previewData, setPreviewData] = useState<{
    subject: string;
    text: string;
  } | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/dashboard');
      if (res.ok) {
        const payload = (await res.json()) as DashboardPayload;
        setData(payload);
        setFullName(payload.user.full_name);
        setEducationLevel(payload.user.education_level);
        setFieldOfStudy(payload.user.field_of_study);
        setDigestEnabled(payload.user.email_digest_enabled);
        setAlertSubscription(payload.user.alert_subscription_preference ?? true);
        setDeadlineReminder(payload.user.deadline_reminder_preference ?? true);
      }
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    if (user) {
      void loadDashboard();
    }
  }, [user, loadDashboard]);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setSavingProfile(true);
    try {
      const res = await authFetch('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          full_name: fullName,
          education_level: educationLevel,
          field_of_study: fieldOfStudy,
          email_digest_enabled: digestEnabled,
          alert_subscription_preference: alertSubscription,
          deadline_reminder_preference: deadlineReminder,
        }),
      });
      const resData = (await res.json()) as { user?: UserProfile; error?: string };
      if (res.ok && resData.user) {
        setUser(resData.user);
        setData((prev) => (prev ? { ...prev, user: resData.user! } : prev));
        setProfileMsg('Profile and notification preferences saved.');
      } else {
        setProfileMsg(resData.error || 'Could not update profile.');
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSendMyDigest = async () => {
    setDigestMsg(null);
    setSendingDigest(true);
    try {
      const res = await authFetch('/api/digest/send-mine', { method: 'POST' });
      const resData = (await res.json()) as { message?: string; error?: string };
      if (res.ok && resData.message) {
        setDigestMsg({ type: 'ok', text: resData.message });
        void loadDashboard();
      } else {
        setDigestMsg({
          type: 'err',
          text: resData.error || 'Could not send digest email.',
        });
      }
    } finally {
      setSendingDigest(false);
    }
  };

  const handlePreviewDigest = async () => {
    setDigestMsg(null);
    setLoadingPreview(true);
    try {
      const res = await authFetch('/api/digest/preview');
      const resData = (await res.json()) as {
        preview?: { subject: string; text: string } | null;
      };
      if (res.ok && resData.preview) {
        setPreviewData(resData.preview);
      } else {
        setDigestMsg({
          type: 'err',
          text: 'Save an active scholarship with a deadline within 30 days (such as RUFORUM TAGDev 2.0) to preview your weekly digest.',
        });
      }
    } finally {
      setLoadingPreview(false);
    }
  };

  const activeProfile = data?.user ?? user;
  const savedScholarships = data?.savedScholarships ?? [];
  const recentScholarships = data?.recentScholarships ?? [];
  const approaching = data?.approachingWithin30Days ?? [];
  const upcomingDeadlines = savedScholarships.filter(
    (s) => s.status !== 'expired' && s.application_deadline
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-violet-brand">
            Student Workspace · Registered Account
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold text-navy sm:text-3xl">
            Welcome, {activeProfile.full_name || activeProfile.email}
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Signed in as <strong className="text-navy">{activeProfile.email}</strong>
            {activeProfile.education_level ? ` · ${activeProfile.education_level}` : ''}
            {activeProfile.field_of_study
              ? ` · ${getFieldLabel(activeProfile.field_of_study, activeProfile.education_level)}`
              : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/discover"
            className="inline-flex items-center gap-1.5 rounded-xl bg-violet-brand px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-hover"
          >
            Browse Scholarships
          </Link>
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-lavender-border bg-white px-4 py-2.5 text-xs font-semibold text-navy hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </div>

      {/* AI Recommendation Engine Component */}
      <RecommendedForYou
        profile={activeProfile}
        onProfileUpdated={(updated) => {
          setEducationLevel(updated.education_level);
          setFieldOfStudy(updated.field_of_study);
          setData((prev) => (prev ? { ...prev, user: updated } : prev));
        }}
      />

      {/* Deadline Reminders + Weekly Email Digest + Profile */}
      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        <section className="min-w-0 rounded-2xl border border-lavender-border bg-white p-6 shadow-card lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-violet-brand" />
              <h2 className="font-heading text-lg font-bold text-navy">
                Saved Opportunity Deadlines &amp; Weekly Digest
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-lavender-brand px-2.5 py-1 text-[11px] font-semibold text-violet-brand">
              <BellRing className="h-3.5 w-3.5" />
              {activeProfile.email_digest_enabled ? 'Weekly Digest On' : 'Digest Paused'}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Personal reminders based on scholarships you saved. Our weekly background
            digest emails you whenever a saved scholarship closes within 30 days.
          </p>

          {loading ? (
            <div className="mt-4 h-24 animate-pulse rounded-xl bg-slate-100" />
          ) : upcomingDeadlines.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">
              No dated deadlines on your saved list yet. Save scholarships in{' '}
              <Link to="/discover" className="font-semibold text-violet-brand underline">
                Discover
              </Link>{' '}
              to track them here.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {upcomingDeadlines.map((s) => {
                const within30 = approaching.find((a) => a.scholarship.id === s.id);
                return (
                  <li
                    key={s.id}
                    className="flex items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div className="min-w-0">
                      <Link
                        to={`/scholarships/${s.slug}`}
                        className="font-semibold text-navy hover:text-violet-brand"
                      >
                        {s.title}
                      </Link>
                      {within30 && (
                        <p className="mt-0.5 text-[11px] font-medium text-amber-800">
                          Included in 30-day digest ({within30.daysRemaining} days left)
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 rounded-lg bg-gold-soft px-2.5 py-1 font-semibold tabular-nums text-amber-800">
                      {formatDateEAT(s.application_deadline)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          {/* On-demand Digest Preview & Send */}
          <div className="mt-5 flex flex-col justify-between gap-3 rounded-2xl border border-lavender-border bg-lavender-surface p-4 sm:flex-row sm:items-center">
            <div className="text-xs text-slate-700">
              <p className="font-bold text-navy">
                Approaching within 30 days: {approaching.length}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Delivered to {activeProfile.email} every week automatically
                {data && !data.resendConfigured
                  ? ' (Preview available without a Resend API key)'
                  : '.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={loadingPreview || approaching.length === 0}
                onClick={() => void handlePreviewDigest()}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-lavender-border bg-white px-3.5 py-2 text-xs font-semibold text-navy transition hover:border-violet-brand disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Eye className="h-3.5 w-3.5 text-violet-brand" />
                {loadingPreview ? 'Loading...' : 'Preview Digest'}
              </button>
              <button
                type="button"
                disabled={sendingDigest || approaching.length === 0}
                onClick={() => void handleSendMyDigest()}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-navy px-4 py-2 text-xs font-semibold text-white transition hover:bg-navy-light disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Mail className="h-3.5 w-3.5" />
                {sendingDigest ? 'Sending...' : 'Send Digest Email Now'}
              </button>
            </div>
          </div>

          {digestMsg && (
            <div
              className={`mt-3 flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium ${
                digestMsg.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-800'
                  : 'bg-gold-soft text-amber-900'
              }`}
            >
              <Send className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{digestMsg.text}</span>
            </div>
          )}
        </section>

        <section className="min-w-0 rounded-2xl border border-lavender-border bg-white p-6 shadow-card lg:col-span-5">
          <div className="flex items-center gap-2">
            <User className="h-5 w-5 text-violet-brand" />
            <h2 className="font-heading text-lg font-bold text-navy">
              Profile &amp; Notification Settings
            </h2>
          </div>

          {profileMsg && (
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{profileMsg}</span>
            </div>
          )}

          <form onSubmit={(e) => void handleSaveProfile(e)} className="mt-4 space-y-3">
            <div>
              <label htmlFor="full_name" className="block text-xs font-bold text-navy">
                Full Name
              </label>
              <input
                id="full_name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3 py-2 text-sm text-navy"
              />
            </div>

            <div>
              <label htmlFor="prof-email" className="block text-xs font-bold text-navy">
                Email
              </label>
              <input
                id="prof-email"
                type="email"
                disabled
                value={activeProfile.email}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-500"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="prof-level" className="block text-xs font-bold text-navy">
                  Education Level
                </label>
                <select
                  id="prof-level"
                  value={educationLevel}
                  onChange={(e) => setEducationLevel(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3 py-2 text-xs font-medium text-navy"
                >
                  <option value="">Not set</option>
                  {EDUCATION_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="prof-field" className="block text-xs font-bold text-navy">
                  {educationLevel === 'Secondary / A-Level'
                    ? 'A-Level Subject Track'
                    : 'Field of Study'}
                </label>
                <select
                  id="prof-field"
                  value={fieldOfStudy}
                  onChange={(e) => setFieldOfStudy(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3 py-2 text-xs font-medium text-navy"
                >
                  <option value="">Not set</option>
                  {FIELDS_OF_STUDY.map((f) => (
                    <option key={f} value={f}>
                      {getFieldLabel(f, educationLevel)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-lavender-border">
              <p className="text-xs font-bold text-navy">Notification &amp; Reminder Preferences</p>
              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-navy">
                <input
                  type="checkbox"
                  checked={alertSubscription}
                  onChange={(e) => setAlertSubscription(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-violet-brand focus:ring-violet-brand"
                />
                <span>Email alerts when new scholarships are published</span>
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-navy">
                <input
                  type="checkbox"
                  checked={deadlineReminder}
                  onChange={(e) => setDeadlineReminder(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-violet-brand focus:ring-violet-brand"
                />
                <span>Email reminders before saved scholarship deadlines (5 days, 1 day, and on deadline)</span>
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-navy">
                <input
                  type="checkbox"
                  checked={digestEnabled}
                  onChange={(e) => setDigestEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-violet-brand focus:ring-violet-brand"
                />
                <span>Receive weekly 30-day deadline email digests</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-xl bg-violet-brand px-4 py-2 text-xs font-semibold text-white hover:bg-violet-hover disabled:opacity-60"
            >
              {savingProfile ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </section>
      </div>

      {/* Saved Scholarships */}
      <section className="mt-10">
        <div className="flex items-center gap-2">
          <Bookmark className="h-5 w-5 text-violet-brand" />
          <h2 className="font-heading text-xl font-bold text-navy">
            Saved Scholarships ({savedScholarships.length})
          </h2>
        </div>

        {savedScholarships.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-lavender-border bg-white p-8 text-center">
            <p className="text-sm text-slate-600">
              You haven&apos;t saved any scholarships yet.
            </p>
            <Link
              to="/discover"
              className="mt-4 inline-block rounded-xl bg-violet-brand px-5 py-2.5 text-xs font-semibold text-white"
            >
              Explore Scholarships
            </Link>
          </div>
        ) : (
          <div className="mt-4 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {savedScholarships.map((item) => (
              <ScholarshipCard
                key={item.id}
                scholarship={item}
                onSaveChange={() => void loadDashboard()}
              />
            ))}
          </div>
        )}
      </section>

      {/* Recently Viewed */}
      {recentScholarships.length > 0 && (
        <section className="mt-12">
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-violet-brand" />
            <h2 className="font-heading text-xl font-bold text-navy">Recently Viewed</h2>
          </div>
          <div className="mt-4 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {recentScholarships.map((item) => (
              <ScholarshipCard
                key={item.id}
                scholarship={item}
                onSaveChange={() => void loadDashboard()}
              />
            ))}
          </div>
        </section>
      )}

      {/* Weekly Digest In-App Preview Modal */}
      {previewData && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="digest-preview-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-sm"
        >
          <div className="relative max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-lavender-border bg-white p-6 shadow-2xl sm:p-8">
            <button
              type="button"
              onClick={() => setPreviewData(null)}
              aria-label="Close digest preview"
              className="absolute right-4 top-4 rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-navy"
            >
              <X className="h-5 w-5" />
            </button>
            <p className="text-[11px] font-bold uppercase tracking-widest text-violet-brand">
              Weekly Email Digest Preview
            </p>
            <h2
              id="digest-preview-title"
              className="mt-1 font-heading text-lg font-bold text-navy"
            >
              {previewData.subject}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Recipient: {activeProfile.email}
            </p>

            <div className="mt-4 space-y-3 rounded-2xl border border-lavender-border bg-lavender-surface p-4">
              {approaching.map(({ scholarship, daysRemaining }) => (
                <div
                  key={scholarship.id}
                  className="rounded-xl border border-lavender-border bg-white p-3.5"
                >
                  <p className="text-[11px] font-bold uppercase text-violet-brand">
                    {scholarship.provider_name}
                  </p>
                  <p className="mt-0.5 font-heading text-sm font-bold text-navy">
                    {scholarship.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Deadline: <strong>{formatDateEAT(scholarship.application_deadline)}</strong> ·{' '}
                    <span className="font-semibold text-amber-800">
                      {daysRemaining} day{daysRemaining === 1 ? '' : 's'} remaining
                    </span>
                  </p>
                </div>
              ))}
            </div>

            <pre className="mt-4 whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 font-sans">
              {previewData.text}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
