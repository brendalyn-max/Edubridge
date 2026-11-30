import { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  CheckCircle2,
  Edit3,
  ExternalLink,
  Globe,
  KeyRound,
  Loader2,
  Mail,
  Plus,
  Send,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import type {
  DigestLogEntry,
  LiveVerifyResponse,
  OpportunitySubmission,
  Scholarship,
  UserProfile,
} from '../lib/types.ts';
import { useAuth } from '../lib/auth-context.tsx';
import {
  EDUCATION_LEVELS,
  FUNDING_TYPES,
  formatDateEAT,
} from '../lib/validation.ts';

interface AdminStatusResponse {
  isAdmin: boolean;
  adminClaimed: boolean;
  hasEnvPasscode: boolean;
}

interface AdminDataResponse {
  scholarships: Scholarship[];
  submissions: OpportunitySubmission[];
  digestLogs: DigestLogEntry[];
  eligibleRecipients: Array<{
    userId: string;
    email: string;
    full_name: string;
    approachingCount: number;
  }>;
  lastWeeklyDigestAt: string | null;
  resendConfigured: boolean;
}

export default function AdminPage() {
  const { user, authFetch, setSession } = useAuth();

  const [status, setStatus] = useState<AdminStatusResponse | null>(null);
  const [passcode, setPasscode] = useState('');
  const [claimError, setClaimError] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);

  const [data, setData] = useState<AdminDataResponse | null>(null);
  const [tab, setTab] = useState<'scholarships' | 'submissions' | 'digest'>(
    'scholarships'
  );
  const [editing, setEditing] = useState<Scholarship | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [verifyingTargetId, setVerifyingTargetId] = useState<string | null>(null);
  const [liveVerifyResult, setLiveVerifyResult] = useState<{
    targetId: string;
    title: string;
    data?: LiveVerifyResponse;
    error?: string;
  } | null>(null);

  // Scholarship Form Controlled State
  const [title, setTitle] = useState('');
  const [providerName, setProviderName] = useState('');
  const [providerWebsite, setProviderWebsite] = useState('');
  const [officialApplicationUrl, setOfficialApplicationUrl] = useState('');
  const [educationLevel, setEducationLevel] = useState<string>('Undergraduate');
  const [fieldOfStudy, setFieldOfStudy] = useState('STEM & Engineering');
  const [fundingType, setFundingType] = useState<string>('Full Tuition + Stipend');
  const [location, setLocation] = useState('All Uganda');
  const [schStatus, setSchStatus] = useState<'open' | 'upcoming' | 'expired'>('open');
  const [verificationStatus, setVerificationStatus] = useState<
    'verified' | 'unverified' | 'demo'
  >('unverified');
  const [deadline, setDeadline] = useState('');
  const [isRolling, setIsRolling] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [description, setDescription] = useState('');
  const [eligibility, setEligibility] = useState('');
  const [benefits, setBenefits] = useState('');
  const [requiredDocs, setRequiredDocs] = useState('');

  const populateForm = (item: Scholarship | null) => {
    setEditing(item);
    setTitle(item?.title ?? '');
    setProviderName(item?.provider_name ?? '');
    setProviderWebsite(item?.provider_website ?? '');
    setOfficialApplicationUrl(item?.official_application_url ?? '');
    setEducationLevel(item?.education_level ?? 'Undergraduate');
    setFieldOfStudy(item?.field_of_study ?? 'STEM & Engineering');
    setFundingType(item?.funding_type ?? 'Full Tuition + Stipend');
    setLocation(item?.location ?? 'All Uganda');
    setSchStatus(item?.status ?? 'open');
    setVerificationStatus(item?.verification_status ?? 'unverified');
    setDeadline(item?.application_deadline ?? '');
    setIsRolling(item?.is_rolling ?? false);
    setIsFeatured(item?.is_featured ?? false);
    setDescription(item?.description ?? '');
    setEligibility((item?.eligibility ?? []).join('\n'));
    setBenefits((item?.benefits ?? []).join('\n'));
    setRequiredDocs((item?.required_documents ?? []).join('\n'));
  };

  const loadAdmin = useCallback(async () => {
    const statusRes = await authFetch('/api/admin/status');
    if (statusRes.ok) {
      const s = (await statusRes.json()) as AdminStatusResponse;
      setStatus(s);
      if (s.isAdmin) {
        const dataRes = await authFetch('/api/admin/data');
        if (dataRes.ok) {
          setData((await dataRes.json()) as AdminDataResponse);
        }
      }
    }
  }, [authFetch]);

  useEffect(() => {
    if (user) {
      void loadAdmin();
    }
  }, [user, loadAdmin]);

  if (!user) {
    return <Navigate to="/login?message=Sign+in+to+access+the+Admin+Console" replace />;
  }

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaimError(null);
    setClaiming(true);
    try {
      const res = await authFetch('/api/admin/claim', {
        method: 'POST',
        body: JSON.stringify({ passcode }),
      });
      const resData = (await res.json()) as {
        token?: string;
        user?: UserProfile;
        error?: string;
      };
      if (!res.ok || !resData.token || !resData.user) {
        setClaimError(resData.error || 'Could not verify admin access.');
        return;
      }
      setSession(resData.token, resData.user);
      setPasscode('');
      await loadAdmin();
    } finally {
      setClaiming(false);
    }
  };

  if (status && !status.isAdmin) {
    const firstRun = !status.adminClaimed && !status.hasEnvPasscode;
    return (
      <div className="mx-auto max-w-md px-4 py-14">
        <div className="rounded-3xl border border-lavender-border bg-white p-7 shadow-card sm:p-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-lavender-brand text-violet-brand">
            <KeyRound className="h-5 w-5" />
          </div>
          <h1 className="mt-4 font-heading text-2xl font-bold text-navy">
            {firstRun ? 'Initial Admin Setup' : 'Administrator Verification'}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            {firstRun
              ? 'No administrator has been claimed yet. Choose a strong admin passcode (8+ chars, uppercase & number) to claim the EduBridge Admin Console.'
              : 'Enter the administrator passcode to access the EduBridge verification and email digest console.'}
          </p>

          {claimError && (
            <div className="mt-4 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {claimError}
            </div>
          )}

          <form onSubmit={(e) => void handleClaimAdmin(e)} className="mt-5 space-y-4">
            <div>
              <label htmlFor="admin-passcode" className="block text-xs font-bold text-navy">
                {firstRun ? 'Choose Admin Passcode' : 'Administrator Passcode'}
              </label>
              <input
                id="admin-passcode"
                type="password"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={claiming}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-brand px-4 py-3 text-sm font-semibold text-white hover:bg-violet-hover disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" />
              {claiming
                ? 'Verifying...'
                : firstRun
                  ? 'Claim Admin Access'
                  : 'Unlock Admin Console'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const handleSaveScholarship = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setBusy(true);
    try {
      const url = editing
        ? `/api/admin/scholarships/${encodeURIComponent(editing.id)}`
        : '/api/admin/scholarships';
      const res = await authFetch(url, {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify({
          title,
          provider_name: providerName,
          provider_website: providerWebsite,
          official_application_url: officialApplicationUrl || null,
          education_level: educationLevel,
          field_of_study: fieldOfStudy,
          funding_type: fundingType,
          location,
          status: schStatus,
          verification_status: verificationStatus,
          application_deadline: deadline || null,
          is_rolling: isRolling,
          is_featured: isFeatured,
          description,
          eligibility,
          benefits,
          required_documents: requiredDocs,
        }),
      });
      const resData = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMsg(resData.error || 'Could not save scholarship.');
      } else {
        setMsg(editing ? 'Scholarship updated.' : 'Scholarship created.');
        setShowForm(false);
        populateForm(null);
        await loadAdmin();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleQuickStatus = async (
    id: string,
    verification_status: 'verified' | 'unverified',
    newStatus: 'open' | 'upcoming' | 'expired'
  ) => {
    setBusy(true);
    try {
      await authFetch(`/api/admin/scholarships/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ verification_status, status: newStatus }),
      });
      await loadAdmin();
    } finally {
      setBusy(false);
    }
  };

  const handleReviewSubmission = async (
    id: string,
    review_status: 'approved' | 'rejected',
    admin_notes: string
  ) => {
    setBusy(true);
    try {
      await authFetch(`/api/admin/submissions/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ review_status, admin_notes }),
      });
      await loadAdmin();
    } finally {
      setBusy(false);
    }
  };

  const handleRunWeeklyDigest = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await authFetch('/api/admin/digest/run', { method: 'POST' });
      const resData = (await res.json()) as {
        summary?: { processed: number; sent: number; skipped: number; failed: number };
      };
      if (res.ok && resData.summary) {
        const s = resData.summary;
        setMsg(
          `Weekly digest run complete: ${s.processed} eligible · ${s.sent} sent · ${s.skipped} skipped (no API key) · ${s.failed} failed.`
        );
        await loadAdmin();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleLiveVerify = async (params: {
    targetId: string;
    title: string;
    scholarshipId?: string;
    query?: string;
    providerName?: string | null;
    officialWebsite?: string | null;
  }) => {
    setVerifyingTargetId(params.targetId);
    setLiveVerifyResult(null);
    try {
      const res = await authFetch('/api/scholarships/verify-live', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scholarshipId: params.scholarshipId,
          query: params.query,
          providerName: params.providerName ?? undefined,
          officialWebsite: params.officialWebsite ?? undefined,
        }),
      });
      const resData = (await res.json()) as Partial<LiveVerifyResponse> & {
        error?: string;
      };
      if (!res.ok || !resData.summary) {
        setLiveVerifyResult({
          targetId: params.targetId,
          title: params.title,
          error: resData.error || 'Could not verify with Google Search right now.',
        });
        return;
      }
      setLiveVerifyResult({
        targetId: params.targetId,
        title: params.title,
        data: resData as LiveVerifyResponse,
      });
    } catch {
      setLiveVerifyResult({
        targetId: params.targetId,
        title: params.title,
        error: 'Network error running Google Search verification.',
      });
    } finally {
      setVerifyingTargetId(null);
    }
  };

  const scholarships = data?.scholarships ?? [];
  const submissions = data?.submissions ?? [];
  const digestLogs = data?.digestLogs ?? [];
  const eligibleRecipients = data?.eligibleRecipients ?? [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-violet-brand">
            Protected Administration
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold text-navy sm:text-3xl">
            EduBridge Verification &amp; Digest Console
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            populateForm(null);
            setShowForm((s) => !s);
          }}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-violet-brand px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-hover sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Add Scholarship
        </button>
      </div>

      {msg && (
        <div className="mt-4 rounded-xl border border-lavender-border bg-lavender-brand px-4 py-3 text-xs font-semibold text-navy">
          {msg}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={(e) => void handleSaveScholarship(e)}
          className="mt-6 space-y-4 rounded-3xl border border-lavender-border bg-white p-6 shadow-card"
        >
          <h2 className="font-heading text-lg font-bold text-navy">
            {editing ? `Edit: ${editing.title}` : 'Add New Scholarship'}
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Scholarship Title *"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              required
              value={providerName}
              onChange={(e) => setProviderName(e.target.value)}
              placeholder="Provider Name *"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="url"
              required
              value={providerWebsite}
              onChange={(e) => setProviderWebsite(e.target.value)}
              placeholder="Official Provider Website (https://...) *"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="url"
              value={officialApplicationUrl}
              onChange={(e) => setOfficialApplicationUrl(e.target.value)}
              placeholder="Official Application Portal URL (https://...)"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
            <select
              value={educationLevel}
              onChange={(e) => setEducationLevel(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
            >
              {EDUCATION_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <input
              value={fieldOfStudy}
              onChange={(e) => setFieldOfStudy(e.target.value)}
              placeholder="Field of Study"
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <select
              value={fundingType}
              onChange={(e) => setFundingType(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
            >
              {FUNDING_TYPES.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location"
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <select
              value={schStatus}
              onChange={(e) =>
                setSchStatus(e.target.value as 'open' | 'upcoming' | 'expired')
              }
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
            >
              <option value="open">open</option>
              <option value="upcoming">upcoming</option>
              <option value="expired">expired</option>
            </select>
            <select
              value={verificationStatus}
              onChange={(e) =>
                setVerificationStatus(
                  e.target.value as 'verified' | 'unverified' | 'demo'
                )
              }
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
            >
              <option value="verified">verified</option>
              <option value="unverified">unverified</option>
              <option value="demo">demo</option>
            </select>
          </div>

          <div className="grid items-center gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600">
                Deadline
              </label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-navy">
              <input
                type="checkbox"
                checked={isRolling}
                onChange={(e) => setIsRolling(e.target.checked)}
              />
              Rolling Deadline
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold text-navy">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
              />
              Featured on Homepage
            </label>
          </div>

          <textarea
            required
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Opportunity Description *"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <textarea
              rows={3}
              value={eligibility}
              onChange={(e) => setEligibility(e.target.value)}
              placeholder="Eligibility (one requirement per line)"
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <textarea
              rows={3}
              value={benefits}
              onChange={(e) => setBenefits(e.target.value)}
              placeholder="Benefits (one per line)"
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <textarea
              rows={3}
              value={requiredDocs}
              onChange={(e) => setRequiredDocs(e.target.value)}
              placeholder="Required Documents (one per line)"
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-violet-brand px-5 py-2.5 text-xs font-semibold text-white"
            >
              {busy ? 'Saving...' : 'Save Scholarship'}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Tabs */}
      <div className="mt-8 flex flex-wrap gap-2 border-b border-lavender-border pb-3">
        <button
          type="button"
          onClick={() => setTab('scholarships')}
          className={`rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === 'scholarships'
              ? 'bg-navy text-white'
              : 'border border-lavender-border bg-white text-slate-600'
          }`}
        >
          Scholarships ({scholarships.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('submissions')}
          className={`rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === 'submissions'
              ? 'bg-navy text-white'
              : 'border border-lavender-border bg-white text-slate-600'
          }`}
        >
          Submitted Reports (
          {submissions.filter((s) => s.review_status === 'pending').length} pending)
        </button>
        <button
          type="button"
          onClick={() => setTab('digest')}
          className={`rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === 'digest'
              ? 'bg-navy text-white'
              : 'border border-lavender-border bg-white text-slate-600'
          }`}
        >
          Weekly Email Digest ({eligibleRecipients.length} ready)
        </button>
      </div>

      {tab === 'scholarships' ? (
        <div className="mt-6 space-y-3">
          {scholarships.map((s) => (
            <div
              key={s.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-lavender-border bg-white p-5 shadow-sm lg:flex-row lg:items-center"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-heading text-sm font-bold text-navy">
                    {s.title}
                  </span>
                  <span className="rounded-lg bg-lavender-brand px-2.5 py-0.5 text-[10px] font-bold uppercase text-violet-brand">
                    {s.status}
                  </span>
                  <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                    {s.verification_status}
                  </span>
                </div>
                <p className="mt-1 truncate text-xs text-slate-500">
                  {s.provider_name} · Apply URL: {s.official_application_url ?? 'Missing'}{' '}
                  · Verified:{' '}
                  {s.last_verified_at ? formatDateEAT(s.last_verified_at) : 'Never'}
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap gap-2">
                <button
                  type="button"
                  disabled={verifyingTargetId === s.id}
                  onClick={() =>
                    void handleLiveVerify({
                      targetId: s.id,
                      title: s.title,
                      scholarshipId: s.id,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-lavender-border bg-lavender-surface px-3 py-2 text-xs font-semibold text-violet-brand hover:border-violet-brand disabled:opacity-60"
                >
                  {verifyingTargetId === s.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Globe className="h-3.5 w-3.5" />
                  )}
                  Check Web
                </button>
                <button
                  type="button"
                  onClick={() => {
                    populateForm(s);
                    setShowForm(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-lavender-border px-3 py-2 text-xs font-semibold text-navy hover:bg-lavender-surface"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleQuickStatus(s.id, 'verified', 'open')}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Verify &amp; Open
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void handleQuickStatus(
                      s.id,
                      s.verification_status === 'demo'
                        ? 'unverified'
                        : s.verification_status,
                      'expired'
                    )
                  }
                  className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  Mark Expired
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : tab === 'submissions' ? (
        <div className="mt-6 space-y-4">
          {submissions.length === 0 ? (
            <div className="rounded-2xl border border-lavender-border bg-white p-8 text-center text-sm text-slate-600">
              No community reports or opportunity submissions yet.
            </div>
          ) : (
            submissions.map((sub) => (
              <div
                key={sub.id}
                className="rounded-2xl border border-lavender-border bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="rounded-lg bg-lavender-brand px-2.5 py-0.5 text-[10px] font-bold uppercase text-violet-brand">
                      {sub.submission_type.replace('_', ' ')}
                    </span>
                    <h3 className="mt-2 font-heading text-sm font-bold text-navy">
                      {sub.scholarship_name}
                    </h3>
                  </div>
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold uppercase text-slate-700">
                    {sub.review_status}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-600">{sub.description}</p>
                <p className="mt-2 text-[11px] text-slate-500">
                  Website: {sub.official_website_url ?? 'N/A'} · Apply URL:{' '}
                  {sub.application_url ?? 'N/A'} · Contact:{' '}
                  {sub.contact_email ?? 'Anonymous'}
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={verifyingTargetId === sub.id}
                    onClick={() =>
                      void handleLiveVerify({
                        targetId: sub.id,
                        title: sub.scholarship_name,
                        query: sub.scholarship_name,
                        providerName: sub.provider_name,
                        officialWebsite: sub.official_website_url,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-lavender-border bg-lavender-surface px-3.5 py-2 text-xs font-semibold text-violet-brand hover:border-violet-brand disabled:opacity-60"
                  >
                    {verifyingTargetId === sub.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Globe className="h-3.5 w-3.5" />
                    )}
                    Verify via Google Search
                  </button>
                  {sub.review_status === 'pending' && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void handleReviewSubmission(
                            sub.id,
                            'approved',
                            'Reviewed & verified'
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void handleReviewSubmission(
                            sub.id,
                            'rejected',
                            'Could not verify source'
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-lavender-border bg-white p-6 shadow-sm sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <Mail className="h-5 w-5 text-violet-brand" />
                <h2 className="font-heading text-base font-bold text-navy">
                  Weekly 30-Day Deadline Digest Scheduler (Resend)
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Resend status:{' '}
                <strong>
                  {data?.resendConfigured
                    ? 'Configured (RESEND_API_KEY active)'
                    : 'Awaiting RESEND_API_KEY in Secrets'}
                </strong>{' '}
                · Last weekly run:{' '}
                {data?.lastWeeklyDigestAt
                  ? formatDateEAT(data.lastWeeklyDigestAt)
                  : 'Not run yet'}{' '}
                · Eligible students right now: {eligibleRecipients.length}
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRunWeeklyDigest()}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-violet-brand px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-hover disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              Run Weekly Digest Now
            </button>
          </div>

          <div className="rounded-2xl border border-lavender-border bg-white p-6 shadow-sm">
            <h3 className="font-heading text-sm font-bold text-navy">
              Recent Digest Delivery Log
            </h3>
            {digestLogs.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                No digest deliveries recorded yet.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100 text-xs">
                {digestLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="font-semibold text-navy">
                        {log.recipient_email} ·{' '}
                        <span className="tabular-nums">
                          {log.scholarship_count} scholarship
                          {log.scholarship_count === 1 ? '' : 's'}
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Triggered by {log.triggered_by} ·{' '}
                        {log.scholarship_titles.join(', ')}
                      </p>
                      {log.error && (
                        <p className="mt-0.5 text-[11px] text-amber-800">{log.error}</p>
                      )}
                    </div>
                    <span className="w-fit shrink-0 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold uppercase text-slate-700">
                      {log.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {liveVerifyResult && (
        <section className="mt-8 rounded-2xl border border-violet-brand/30 bg-white p-6 shadow-card">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-brand">
                <Globe className="h-3.5 w-3.5" />
                Google Search Verification · {liveVerifyResult.title}
              </p>
              <h2 className="mt-1 font-heading text-base font-bold text-navy">
                Live Web Verification Report
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setLiveVerifyResult(null)}
              aria-label="Close live verification report"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-navy"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {liveVerifyResult.error ? (
            <p className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {liveVerifyResult.error}
            </p>
          ) : (
            liveVerifyResult.data && (
              <div className="mt-3 rounded-2xl border border-lavender-border bg-lavender-surface p-4">
                <div className="whitespace-pre-wrap text-xs leading-relaxed text-navy sm:text-sm">
                  {liveVerifyResult.data.summary}
                </div>
                {liveVerifyResult.data.groundingSources.length > 0 && (
                  <div className="mt-3 border-t border-lavender-border pt-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Grounded Sources ({liveVerifyResult.data.groundingSources.length})
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {liveVerifyResult.data.groundingSources.map((src, i) => (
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
            )
          )}
        </section>
      )}
    </div>
  );
}
