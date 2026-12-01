import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Edit3,
  Eye,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  Inbox,
  KeyRound,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { GOOGLE_APPS_SCRIPT_CODE } from '../lib/appsScriptTemplate.ts';
import GoogleSheetsPanel from '../components/GoogleSheetsPanel.tsx';
import GmailConfirmModal from '../components/GmailConfirmModal.tsx';
import {
  buildInquiryAcknowledgementGmailDraft,
  buildPartnerInviteGmailDraft,
  type GmailSendDraft,
} from '../lib/gmailService.ts';
import type {
  DigestLogEntry,
  LiveVerifyResponse,
  OpportunitySubmission,
  PartnerBillingStatus,
  PartnerInquiry,
  PartnerOnboardingStatus,
  PartnerOrgType,
  PartnerOrganization,
  PartnerPaymentRecord,
  PartnerPlanId,
  Scholarship,
  UserProfile,
} from '../lib/types.ts';
import { useAuth } from '../lib/auth-context.tsx';
import { formatUgx, getPartnerPlan, PARTNER_PRICING_PLANS } from '../lib/pricing.ts';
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
  partners: PartnerOrganization[];
  partnerInquiries: PartnerInquiry[];
  partnerPayments: PartnerPaymentRecord[];
  partnerListingCounts: Record<string, number>;
  digestLogs: DigestLogEntry[];
  eligibleRecipients: Array<{
    userId: string;
    email: string;
    full_name: string;
    approachingCount: number;
  }>;
  lastWeeklyDigestAt: string | null;
  resendConfigured: boolean;
  appsScriptConfigured?: boolean;
  zapierSecretConfigured?: boolean;
  googleSheetId?: string | null;
}

const PARTNER_ORG_TYPES: PartnerOrgType[] = [
  'University',
  'Foundation / NGO',
  'Government / Ministry',
  'Corporate Sponsor',
  'International Agency',
];

const BILLING_STATUS_OPTIONS: Array<{ value: PartnerBillingStatus; label: string }> = [
  { value: 'active', label: 'Active' },
  { value: 'trial', label: 'Trial' },
  { value: 'pending_payment', label: 'Pending Payment' },
  { value: 'suspended', label: 'Suspended' },
];

const ONBOARDING_STATUS_OPTIONS: Array<{
  value: PartnerOnboardingStatus;
  label: string;
}> = [
  { value: 'invited', label: 'Invited' },
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' },
];

export default function AdminPage() {
  const { user, authFetch, setSession } = useAuth();
  const [searchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const initialTab: 'scholarships' | 'partners' | 'submissions' | 'sheets' | 'digest' =
    requestedTab === 'partners' ||
    requestedTab === 'submissions' ||
    requestedTab === 'sheets' ||
    requestedTab === 'digest'
      ? requestedTab
      : 'scholarships';

  const [status, setStatus] = useState<AdminStatusResponse | null>(null);
  const [bootstrapStatus, setBootstrapStatus] = useState<{
    adminClaimed: boolean;
    hasEnvPasscode: boolean;
  } | null>(null);
  const [adminAuthMode, setAdminAuthMode] = useState<'setup' | 'login'>('setup');
  const [adminFullName, setAdminFullName] = useState('');
  const [adminEmailInput, setAdminEmailInput] = useState('');
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);
  const [adminAuthBusy, setAdminAuthBusy] = useState(false);

  const [passcode, setPasscode] = useState('');
  const [claimError, setClaimError] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);

  const [data, setData] = useState<AdminDataResponse | null>(null);
  const [tab, setTab] = useState<
    'scholarships' | 'partners' | 'submissions' | 'sheets' | 'digest'
  >(initialTab);
  const [editing, setEditing] = useState<Scholarship | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showPartnerForm, setShowPartnerForm] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [verifyingTargetId, setVerifyingTargetId] = useState<string | null>(null);
  const [liveVerifyResult, setLiveVerifyResult] = useState<{
    targetId: string;
    title: string;
    data?: LiveVerifyResponse;
    error?: string;
  } | null>(null);

  const [inviteBanner, setInviteBanner] = useState<{
    organizationName: string;
    inviteCode: string;
    contactName: string;
    contactEmail: string;
  } | null>(null);
  const [gmailModalState, setGmailModalState] = useState<{
    draft: GmailSendDraft;
    contextLabel: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<'code' | 'link' | 'apps_script' | null>(null);
  const [testingAppsScript, setTestingAppsScript] = useState(false);
  const [showAppsScriptCode, setShowAppsScriptCode] = useState(false);

  // Partner Onboarding Form Controlled State
  const [orgName, setOrgName] = useState('');
  const [orgType, setOrgType] = useState<PartnerOrgType>('University');
  const [orgWebsite, setOrgWebsite] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [partnerPlanId, setPartnerPlanId] = useState<PartnerPlanId>('growth_monthly');
  const [partnerBillingCycle, setPartnerBillingCycle] = useState<'monthly' | 'annual'>(
    'monthly'
  );
  const [partnerBillingStatus, setPartnerBillingStatus] =
    useState<PartnerBillingStatus>('pending_payment');
  const [partnerAgreedUgx, setPartnerAgreedUgx] = useState<string>('180000');
  const [partnerExpiryDate, setPartnerExpiryDate] = useState<string>('');
  const [partnerNotes, setPartnerNotes] = useState('');

  // Partner Payment & Listing Review Drawers State
  const [paymentDrawerPartnerId, setPaymentDrawerPartnerId] = useState<string | null>(null);
  const [listingsDrawerPartnerId, setListingsDrawerPartnerId] = useState<string | null>(
    null
  );
  const [payAmountUgx, setPayAmountUgx] = useState('');
  const [payMethod, setPayMethod] = useState('Bank Transfer');
  const [payReference, setPayReference] = useState('');
  const [payExpiresAt, setPayExpiresAt] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [reviewFeedbackMap, setReviewFeedbackMap] = useState<Record<string, string>>({});
  const [rejectingScholarshipId, setRejectingScholarshipId] = useState<string | null>(
    null
  );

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
      return;
    }
    let active = true;
    void fetch('/api/admin/bootstrap-status')
      .then((res) => (res.ok ? res.json() : null))
      .then((info: { adminClaimed?: boolean; hasEnvPasscode?: boolean } | null) => {
        if (!active || !info) return;
        const claimed = Boolean(info.adminClaimed);
        setBootstrapStatus({
          adminClaimed: claimed,
          hasEnvPasscode: Boolean(info.hasEnvPasscode),
        });
        setAdminAuthMode(claimed ? 'login' : 'setup');
      })
      .catch(() => {
        if (active) {
          setBootstrapStatus({ adminClaimed: false, hasEnvPasscode: false });
        }
      });
    return () => {
      active = false;
    };
  }, [user, loadAdmin]);

  const handleAdminBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminAuthError(null);
    setAdminAuthBusy(true);
    try {
      const res = await fetch('/api/admin/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: adminFullName.trim(),
          email: adminEmailInput.trim(),
          password: adminPasswordInput,
          passcode,
        }),
      });
      const rawText = await res.text();
      let resData: { token?: string; user?: UserProfile; error?: string } = {};
      try {
        resData = rawText ? (JSON.parse(rawText) as typeof resData) : {};
      } catch {
        setAdminAuthError(
          `Server returned HTTP ${res.status} (non-JSON). Please refresh the page or redeploy before retrying.`
        );
        return;
      }
      if (!res.ok || !resData.token || !resData.user) {
        setAdminAuthError(
          resData.error || `Could not create administrator account (HTTP ${res.status}).`
        );
        return;
      }
      setSession(resData.token, resData.user);
      setPasscode('');
      setAdminPasswordInput('');
    } catch (err) {
      setAdminAuthError(
        `Could not reach the server (${err instanceof Error ? err.message : 'connection interrupted'}). Please refresh the page and try again.`
      );
    } finally {
      setAdminAuthBusy(false);
    }
  };

  const handleAdminSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminAuthError(null);
    setAdminAuthBusy(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: adminEmailInput.trim(),
          password: adminPasswordInput,
        }),
      });
      const rawText = await res.text();
      let resData: { token?: string; user?: UserProfile; error?: string } = {};
      try {
        resData = rawText ? (JSON.parse(rawText) as typeof resData) : {};
      } catch {
        setAdminAuthError(
          `Server returned HTTP ${res.status} (non-JSON). Please refresh the page and try again.`
        );
        return;
      }
      if (!res.ok || !resData.token || !resData.user) {
        setAdminAuthError(
          resData.error || `Invalid administrator email or password (HTTP ${res.status}).`
        );
        return;
      }
      setSession(resData.token, resData.user);
      setAdminPasswordInput('');
    } catch (err) {
      setAdminAuthError(
        `Could not reach the server (${err instanceof Error ? err.message : 'connection interrupted'}). Please refresh the page and try again.`
      );
    } finally {
      setAdminAuthBusy(false);
    }
  };

  if (!user) {
    const canBootstrap = bootstrapStatus ? !bootstrapStatus.adminClaimed : false;
    const isSetupView = canBootstrap && adminAuthMode === 'setup';

    return (
      <div className="mx-auto max-w-md px-4 py-14">
        <div className="rounded-3xl border border-lavender-border bg-white p-7 shadow-card sm:p-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-lavender-brand text-violet-brand">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <p className="mt-4 text-[11px] font-bold uppercase tracking-widest text-violet-brand">
            EduBridge Admin Console
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold text-navy">
            {isSetupView ? 'Initial Admin Account Setup' : 'Administrator Sign In'}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            {isSetupView
              ? 'No administrator has been claimed yet. Create your Admin account and set your administrator passcode below to open the Admin Console.'
              : 'Sign in with your EduBridge administrator email and password to manage scholarships, partner onboarding, and notifications.'}
          </p>

          {adminAuthError && (
            <div className="mt-4 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {adminAuthError}
            </div>
          )}

          {isSetupView ? (
            <form onSubmit={(e) => void handleAdminBootstrap(e)} className="mt-5 space-y-4">
              <div>
                <label htmlFor="admin-full-name" className="block text-xs font-bold text-navy">
                  Administrator Full Name
                </label>
                <input
                  id="admin-full-name"
                  type="text"
                  required
                  value={adminFullName}
                  onChange={(e) => setAdminFullName(e.target.value)}
                  placeholder="Your full name"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="admin-email" className="block text-xs font-bold text-navy">
                  Administrator Email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  value={adminEmailInput}
                  onChange={(e) => setAdminEmailInput(e.target.value)}
                  placeholder="admin@organization.org"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="admin-password" className="block text-xs font-bold text-navy">
                  Login Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  value={adminPasswordInput}
                  onChange={(e) => setAdminPasswordInput(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Minimum 8 characters, at least 1 uppercase letter and 1 number.
                </p>
              </div>

              <div>
                <label htmlFor="admin-setup-passcode" className="block text-xs font-bold text-navy">
                  {bootstrapStatus?.hasEnvPasscode
                    ? 'Configured ADMIN_PASSCODE'
                    : 'Choose Administrator Passcode'}
                </label>
                <input
                  id="admin-setup-passcode"
                  type="password"
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
                />
                {!bootstrapStatus?.hasEnvPasscode && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    Used to verify future admin elevations (8+ chars, uppercase &amp; number).
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={adminAuthBusy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-brand px-4 py-3 text-sm font-semibold text-white hover:bg-violet-hover disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4" />
                {adminAuthBusy ? 'Creating Admin Console...' : 'Create Admin Account & Open Console'}
              </button>

              <p className="text-center text-xs text-slate-600">
                Already created an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setAdminAuthError(null);
                    setAdminAuthMode('login');
                  }}
                  className="font-semibold text-violet-brand hover:underline"
                >
                  Administrator Sign In
                </button>
              </p>
            </form>
          ) : (
            <form onSubmit={(e) => void handleAdminSignIn(e)} className="mt-5 space-y-4">
              <div>
                <label htmlFor="admin-login-email" className="block text-xs font-bold text-navy">
                  Administrator Email
                </label>
                <input
                  id="admin-login-email"
                  type="email"
                  required
                  value={adminEmailInput}
                  onChange={(e) => setAdminEmailInput(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="admin-login-password" className="block text-xs font-bold text-navy">
                  Password
                </label>
                <input
                  id="admin-login-password"
                  type="password"
                  required
                  value={adminPasswordInput}
                  onChange={(e) => setAdminPasswordInput(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={adminAuthBusy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-brand px-4 py-3 text-sm font-semibold text-white hover:bg-violet-hover disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                {adminAuthBusy ? 'Signing in...' : 'Sign In to Admin Console'}
              </button>

              {canBootstrap && (
                <p className="text-center text-xs text-slate-600">
                  First time setting up the site?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAdminAuthError(null);
                      setAdminAuthMode('setup');
                    }}
                    className="font-semibold text-violet-brand hover:underline"
                  >
                    Create Initial Admin Account
                  </button>
                </p>
              )}
            </form>
          )}
        </div>
      </div>
    );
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

  const handleReviewScholarship = async (
    scholarshipId: string,
    decision: 'approve_publish' | 'reject' | 'unpublish' | 'expire',
    adminFeedback?: string
  ) => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await authFetch(
        `/api/admin/scholarships/${encodeURIComponent(scholarshipId)}/review`,
        {
          method: 'PATCH',
          body: JSON.stringify({ decision, admin_feedback: adminFeedback ?? '' }),
        }
      );
      const resData = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMsg(resData.error || 'Could not update scholarship review decision.');
        return;
      }
      const actionLabels: Record<typeof decision, string> = {
        approve_publish: 'Scholarship verified, approved, and published to students.',
        reject: 'Scholarship returned to provider with admin feedback.',
        unpublish: 'Scholarship unpublished from public student discovery.',
        expire: 'Scholarship marked as expired.',
      };
      setMsg(actionLabels[decision]);
      setRejectingScholarshipId(null);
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

  const handleTestAppsScript = async () => {
    setTestingAppsScript(true);
    setMsg(null);
    try {
      const res = await authFetch('/api/admin/automation/test-apps-script', {
        method: 'POST',
      });
      const resData = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setMsg(resData.error || 'Could not send test event to Google Apps Script.');
      } else {
        setMsg(
          resData.message ||
            'Test event delivered to Google Apps Script! Check your Google Sheet, Google Drive Doc, and Gmail.'
        );
      }
    } finally {
      setTestingAppsScript(false);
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

  const syncDefaultPlanPrice = (planId: PartnerPlanId, cycle: 'monthly' | 'annual') => {
    const plan = getPartnerPlan(planId);
    const fee = cycle === 'annual' ? plan.annualUgx : plan.monthlyUgx;
    setPartnerAgreedUgx(String(fee));
    setPartnerBillingStatus(planId === 'community_free' ? 'active' : 'pending_payment');
  };

  const handleCreatePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setBusy(true);
    try {
      const res = await authFetch('/api/admin/partners', {
        method: 'POST',
        body: JSON.stringify({
          organization_name: orgName,
          organization_type: orgType,
          official_website: orgWebsite,
          contact_name: contactName,
          contact_email: contactEmail,
          plan_id: partnerPlanId,
          billing_cycle: partnerBillingCycle,
          billing_status: partnerBillingStatus,
          agreed_amount_ugx: partnerAgreedUgx ? Number(partnerAgreedUgx) : undefined,
          package_expires_at: partnerExpiryDate || null,
          notes: partnerNotes,
        }),
      });
      const resData = (await res.json()) as {
        partner?: PartnerOrganization;
        inviteCode?: string;
        inviteEmailSent?: boolean;
        error?: string;
      };
      if (!res.ok || !resData.partner || !resData.inviteCode) {
        setMsg(resData.error || 'Could not onboard partner organization.');
        return;
      }
      setInviteBanner({
        organizationName: resData.partner.organization_name,
        inviteCode: resData.inviteCode,
        contactName: resData.partner.contact_name,
        contactEmail: resData.partner.contact_email,
      });
      setMsg(
        resData.inviteEmailSent
          ? `Onboarded ${resData.partner.organization_name} and emailed their Partner Portal invite link.`
          : `Onboarded ${resData.partner.organization_name}. Share the one-time invite code below so they can claim their Partner Portal.`
      );
      setOrgName('');
      setOrgWebsite('');
      setContactName('');
      setContactEmail('');
      setPartnerExpiryDate('');
      setPartnerNotes('');
      setShowPartnerForm(false);
      setTab('partners');
      await loadAdmin();
    } finally {
      setBusy(false);
    }
  };

  const handleReviewInquiry = async (
    inquiryId: string,
    decision: 'approve' | 'reject'
  ) => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await authFetch(
        `/api/admin/inquiries/${encodeURIComponent(inquiryId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ decision }),
        }
      );
      const resData = (await res.json()) as {
        partner?: PartnerOrganization;
        inviteCode?: string;
        inviteEmailSent?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setMsg(resData.error || 'Could not review partner inquiry.');
        return;
      }
      if (decision === 'approve' && resData.partner && resData.inviteCode) {
        setInviteBanner({
          organizationName: resData.partner.organization_name,
          inviteCode: resData.inviteCode,
          contactName: resData.partner.contact_name,
          contactEmail: resData.partner.contact_email,
        });
        setMsg(
          resData.inviteEmailSent
            ? `Approved and onboarded ${resData.partner.organization_name} — invite email sent.`
            : `Approved and onboarded ${resData.partner.organization_name}. Share the one-time invite code below.`
        );
      } else {
        setMsg('Partner inquiry marked as declined.');
      }
      await loadAdmin();
    } finally {
      setBusy(false);
    }
  };

  const handleUpdatePartner = async (
    partnerId: string,
    patch: Partial<{
      plan_id: PartnerPlanId;
      billing_cycle: 'monthly' | 'annual';
      billing_status: PartnerBillingStatus;
      onboarding_status: PartnerOnboardingStatus;
      agreed_amount_ugx: number;
      package_expires_at: string | null;
    }>
  ) => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await authFetch(`/api/admin/partners/${encodeURIComponent(partnerId)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      const resData = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMsg(resData.error || 'Could not update partner organization.');
        return;
      }
      setMsg('Partner package and onboarding settings updated.');
      await loadAdmin();
    } finally {
      setBusy(false);
    }
  };

  const openPaymentDrawer = (partner: PartnerOrganization) => {
    if (paymentDrawerPartnerId === partner.id) {
      setPaymentDrawerPartnerId(null);
      return;
    }
    const targetPlan = partner.requested_plan_id ?? partner.plan_id;
    const targetCycle = partner.requested_billing_cycle ?? partner.billing_cycle;
    const plan = getPartnerPlan(targetPlan);
    const defaultAmt =
      partner.agreed_amount_ugx && partner.agreed_amount_ugx > 0 && !partner.requested_plan_id
        ? partner.agreed_amount_ugx
        : targetCycle === 'annual'
          ? plan.annualUgx
          : plan.monthlyUgx;
    setPayAmountUgx(String(defaultAmt || 180000));
    setPayMethod('Bank Transfer');
    setPayReference('');
    setPayExpiresAt(partner.package_expires_at ?? '');
    setPayNotes('');
    setPaymentDrawerPartnerId(partner.id);
  };

  const handleRecordPayment = async (
    partner: PartnerOrganization,
    confirmNow: boolean
  ) => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await authFetch(
        `/api/admin/partners/${encodeURIComponent(partner.id)}/payments`,
        {
          method: 'POST',
          body: JSON.stringify({
            plan_id: partner.requested_plan_id ?? partner.plan_id,
            billing_cycle: partner.requested_billing_cycle ?? partner.billing_cycle,
            amount_ugx: Number(payAmountUgx),
            payment_method: payMethod,
            payment_reference: payReference,
            package_expires_at: payExpiresAt || null,
            notes: payNotes,
            confirm_now: confirmNow,
          }),
        }
      );
      const resData = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMsg(resData.error || 'Could not record partner payment.');
        return;
      }
      setMsg(
        confirmNow
          ? `Payment confirmed and paid privileges activated for ${partner.organization_name}.`
          : `Payment recorded for ${partner.organization_name}. Click "Confirm Payment & Activate" once funds settle.`
      );
      setPayReference('');
      setPayNotes('');
      await loadAdmin();
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmPayment = async (partnerId: string, paymentId: string) => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await authFetch(
        `/api/admin/partners/${encodeURIComponent(partnerId)}/payments/${encodeURIComponent(paymentId)}/confirm`,
        { method: 'POST' }
      );
      const resData = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMsg(resData.error || 'Could not confirm payment.');
        return;
      }
      setMsg('Payment confirmed manually and paid listing privileges activated.');
      await loadAdmin();
    } finally {
      setBusy(false);
    }
  };

  const handleRegenerateInviteCode = async (partnerId: string) => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await authFetch(
        `/api/admin/partners/${encodeURIComponent(partnerId)}/regenerate-code`,
        { method: 'POST' }
      );
      const resData = (await res.json()) as {
        partner?: PartnerOrganization;
        inviteCode?: string;
        error?: string;
      };
      if (!res.ok || !resData.partner || !resData.inviteCode) {
        setMsg(resData.error || 'Could not regenerate invite code.');
        return;
      }
      setInviteBanner({
        organizationName: resData.partner.organization_name,
        inviteCode: resData.inviteCode,
        contactName: resData.partner.contact_name,
        contactEmail: resData.partner.contact_email,
      });
      setMsg(`Generated fresh invite code for ${resData.partner.organization_name}.`);
      await loadAdmin();
    } finally {
      setBusy(false);
    }
  };

  const handleCopyInvite = async (
    kind: 'code' | 'link' | 'apps_script',
    value: string
  ) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(kind);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setMsg(`Copy manually: ${value.slice(0, 120)}`);
    }
  };

  const scholarships = data?.scholarships ?? [];
  const submissions = data?.submissions ?? [];
  const partners = data?.partners ?? [];
  const partnerInquiries = data?.partnerInquiries ?? [];
  const partnerPayments = data?.partnerPayments ?? [];
  const partnerListingCounts = data?.partnerListingCounts ?? {};
  const digestLogs = data?.digestLogs ?? [];
  const eligibleRecipients = data?.eligibleRecipients ?? [];

  const pendingInquiriesCount = partnerInquiries.filter(
    (i) => i.status === 'pending'
  ).length;
  const pendingPartnerReviewsCount = scholarships.filter(
    (s) => s.review_status === 'pending_review'
  ).length;

  const partnerInviteUrl = inviteBanner
    ? `${window.location.origin}/partner?code=${encodeURIComponent(inviteBanner.inviteCode)}`
    : '';

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-violet-brand">
            Protected Administration
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold text-navy sm:text-3xl">
            EduBridge Verification, Partners &amp; Digest Console
          </h1>
        </div>
        <div className="flex flex-wrap gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              setTab('partners');
              setShowForm(false);
              setShowPartnerForm((p) => !p);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-lavender-border bg-white px-4 py-2.5 text-xs font-semibold text-navy hover:bg-lavender-surface"
          >
            <Building2 className="h-4 w-4 text-violet-brand" />
            Onboard Partner
          </button>
          <button
            type="button"
            onClick={() => {
              populateForm(null);
              setShowPartnerForm(false);
              setShowForm((s) => !s);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-brand px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-hover"
          >
            <Plus className="h-4 w-4" />
            Add Scholarship
          </button>
        </div>
      </div>

      {msg && (
        <div className="mt-4 rounded-xl border border-lavender-border bg-lavender-brand px-4 py-3 text-xs font-semibold text-navy">
          {msg}
        </div>
      )}

      {pendingInquiriesCount > 0 && tab !== 'partners' && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-gold-soft px-4 py-3 text-xs text-navy">
          <div className="flex items-center gap-2.5">
            <Inbox className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              <strong>{pendingInquiriesCount}</strong> partner onboarding request
              {pendingInquiriesCount === 1 ? '' : 's'} registered and awaiting review.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setTab('partners')}
            className="rounded-xl bg-navy px-3.5 py-1.5 font-semibold text-white hover:bg-navy-light"
          >
            Review Partner Requests
          </button>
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

      {inviteBanner && (
        <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-xs text-emerald-950">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-heading text-sm font-bold text-emerald-900">
                One-Time Partner Invite Ready · {inviteBanner.organizationName}
              </p>
              <p className="mt-1 text-emerald-800">
                Copy and share this invite code or direct link now. For security, only a
                masked preview is stored once you dismiss this banner.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setInviteBanner(null)}
              aria-label="Dismiss invite banner"
              className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <span className="rounded-xl border border-emerald-300 bg-white px-3.5 py-2 font-mono text-sm font-bold text-navy">
              {inviteBanner.inviteCode}
            </span>
            <button
              type="button"
              onClick={() => void handleCopyInvite('code', inviteBanner.inviteCode)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 font-semibold text-white hover:bg-emerald-800"
            >
              {copiedKey === 'code' ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedKey === 'code' ? 'Copied Code' : 'Copy Code'}
            </button>
            <button
              type="button"
              onClick={() => void handleCopyInvite('link', partnerInviteUrl)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3.5 py-2 font-semibold text-emerald-900 hover:bg-emerald-100"
            >
              {copiedKey === 'link' ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedKey === 'link' ? 'Copied Portal Link' : 'Copy Direct Invite Link'}
            </button>
            <button
              type="button"
              onClick={() =>
                setGmailModalState({
                  contextLabel: 'Send Partner Portal Invite via Gmail',
                  draft: buildPartnerInviteGmailDraft({
                    organizationName: inviteBanner.organizationName,
                    contactName: inviteBanner.contactName,
                    contactEmail: inviteBanner.contactEmail,
                    inviteCode: inviteBanner.inviteCode,
                    inviteUrl: partnerInviteUrl,
                  }),
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-brand px-3.5 py-2 font-semibold text-white hover:bg-violet-hover"
            >
              <Mail className="h-3.5 w-3.5" />
              Send Invite via Free Gmail
            </button>
          </div>
        </div>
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
          {pendingPartnerReviewsCount > 0 && (
            <span className="ml-1.5 rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-navy">
              {pendingPartnerReviewsCount} review
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setTab('partners')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === 'partners'
              ? 'bg-navy text-white'
              : 'border border-lavender-border bg-white text-slate-600'
          }`}
        >
          <Building2 className="h-3.5 w-3.5" />
          Partners &amp; Pricing ({partners.length})
          {pendingInquiriesCount > 0 && (
            <span className="rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-navy">
              {pendingInquiriesCount} new
            </span>
          )}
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
          onClick={() => setTab('sheets')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === 'sheets'
              ? 'bg-navy text-white'
              : 'border border-lavender-border bg-white text-slate-600'
          }`}
        >
          <FileSpreadsheet className="h-3.5 w-3.5" />
          Google Sheets &amp; Gmail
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
          Digest &amp; Free Automation ({eligibleRecipients.length} ready)
        </button>
      </div>

      {tab === 'scholarships' ? (
        <div className="mt-6 space-y-3">
          {scholarships.map((s) => {
            const isPartnerItem = Boolean(s.partner_id);
            const revStatus = s.review_status ?? 'approved';
            const isPub = s.is_published ?? true;

            return (
              <div
                key={s.id}
                className="rounded-2xl border border-lavender-border bg-white p-5 shadow-sm"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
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
                      {isPartnerItem && (
                        <span className="rounded-lg bg-gold-brand/20 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                          Partner Portal
                        </span>
                      )}
                      <span
                        className={`rounded-lg px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          isPub && revStatus === 'approved'
                            ? 'bg-emerald-50 text-emerald-700'
                            : revStatus === 'pending_review'
                              ? 'bg-amber-50 text-amber-800'
                              : revStatus === 'rejected'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {isPub && revStatus === 'approved'
                          ? 'Published'
                          : revStatus.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-500">
                      {s.provider_name} · Apply URL:{' '}
                      {s.official_application_url ?? 'Missing'} · Verified:{' '}
                      {s.last_verified_at ? formatDateEAT(s.last_verified_at) : 'Never'} ·
                      Views: <strong className="tabular-nums">{s.views_count ?? 0}</strong>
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
                    {(!isPub || revStatus !== 'approved') && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void handleReviewScholarship(s.id, 'approve_publish')
                        }
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Approve &amp; Publish
                      </button>
                    )}
                    {isPub && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleReviewScholarship(s.id, 'unpublish')}
                        className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                      >
                        Unpublish
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        setRejectingScholarshipId((prev) =>
                          prev === s.id ? null : s.id
                        )
                      }
                      className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      Reject / Feedback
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
                      className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                    >
                      Mark Expired
                    </button>
                  </div>
                </div>

                {rejectingScholarshipId === s.id && (
                  <div className="mt-3 flex flex-col gap-2 rounded-xl border border-rose-200 bg-rose-50/70 p-3 sm:flex-row sm:items-center">
                    <input
                      value={reviewFeedbackMap[s.id] ?? ''}
                      onChange={(e) =>
                        setReviewFeedbackMap((prev) => ({
                          ...prev,
                          [s.id]: e.target.value,
                        }))
                      }
                      placeholder="Explain what the provider should fix (e.g. broken Apply URL or missing deadline)..."
                      className="flex-1 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs text-navy"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void handleReviewScholarship(
                          s.id,
                          'reject',
                          reviewFeedbackMap[s.id] ?? ''
                        )
                      }
                      className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                    >
                      Send Feedback &amp; Reject
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : tab === 'partners' ? (
        <div className="mt-6 space-y-6">
          {/* KPI Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-lavender-border bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <Users className="h-4 w-4 text-violet-brand" />
                Total Onboarded Partners
              </div>
              <p className="mt-2 font-heading text-2xl font-bold text-navy tabular-nums">
                {partners.length}
              </p>
            </div>
            <div className="rounded-2xl border border-lavender-border bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Active Workspaces
              </div>
              <p className="mt-2 font-heading text-2xl font-bold text-navy tabular-nums">
                {partners.filter((p) => p.onboarding_status === 'active').length}
              </p>
            </div>
            <div className="rounded-2xl border border-lavender-border bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <Inbox className="h-4 w-4 text-amber-600" />
                Pending Inquiries
              </div>
              <p className="mt-2 font-heading text-2xl font-bold text-navy tabular-nums">
                {pendingInquiriesCount}
              </p>
            </div>
            <div className="rounded-2xl border border-lavender-border bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <CreditCard className="h-4 w-4 text-violet-brand" />
                Confirmed Paid Packages
              </div>
              <p className="mt-2 font-heading text-2xl font-bold text-navy tabular-nums">
                {
                  partners.filter(
                    (p) =>
                      p.plan_id !== 'community_free' &&
                      p.billing_status === 'active' &&
                      p.payment_confirmed
                  ).length
                }
              </p>
            </div>
          </div>

          {/* Interested Organizations Queue */}
          <div className="rounded-2xl border border-lavender-border bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-heading text-base font-bold text-navy">
                  Organizations Interested in Listing Scholarships ({partnerInquiries.length})
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  Review partnership requests submitted on the Providers page and onboard
                  approved institutions in one click.
                </p>
              </div>
            </div>

            {partnerInquiries.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                No incoming partner inquiries yet. Organizations can apply via the For
                Providers page.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {partnerInquiries.map((inq) => {
                  const requestedPlan = getPartnerPlan(inq.interested_plan_id);
                  return (
                    <div
                      key={inq.id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-lavender-border bg-lavender-surface/60 p-4 lg:flex-row lg:items-center"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-heading text-sm font-bold text-navy">
                            {inq.organization_name}
                          </span>
                          <span className="rounded-lg bg-lavender-brand px-2 py-0.5 text-[10px] font-bold uppercase text-violet-brand">
                            {inq.organization_type}
                          </span>
                          <span
                            className={`rounded-lg px-2 py-0.5 text-[10px] font-bold uppercase ${
                              inq.status === 'approved'
                                ? 'bg-emerald-50 text-emerald-700'
                                : inq.status === 'rejected'
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-amber-50 text-amber-800'
                            }`}
                          >
                            {inq.status}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          {inq.contact_name} ({inq.contact_email}) ·{' '}
                          <a
                            href={inq.official_website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-violet-brand hover:underline"
                          >
                            {inq.official_website}
                          </a>
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Interested in: <strong>{requestedPlan.name}</strong> (
                          {inq.billing_cycle}) · Volume: {inq.estimated_scholarships} ·
                          Registered: {formatDateEAT(inq.created_at)}
                          {inq.message ? ` · "${inq.message}"` : ''}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold ${
                              inq.email_notification_status === 'sent'
                                ? 'bg-emerald-50 text-emerald-700'
                                : inq.email_notification_status === 'failed'
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-amber-50 text-amber-800'
                            }`}
                          >
                            <Mail className="h-3 w-3" />
                            {inq.email_notification_status === 'sent'
                              ? `Email Sent${
                                  inq.email_notification_recipients?.length
                                    ? ` (${inq.email_notification_recipients.join(', ')})`
                                    : ''
                                }`
                              : inq.email_notification_status === 'failed'
                                ? 'Email Delivery Failed'
                                : 'Awaiting RESEND_API_KEY in Secrets'}
                          </span>
                          {inq.email_notification_error && (
                            <span className="text-slate-500">
                              {inq.email_notification_error}
                            </span>
                          )}
                        </div>
                      </div>

                      {inq.status === 'pending' && (
                        <div className="flex shrink-0 flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              setGmailModalState({
                                contextLabel: 'Send Onboarding Acknowledgement via Gmail',
                                draft: buildInquiryAcknowledgementGmailDraft({
                                  inquiry: inq,
                                  adminDashboardUrl: `${window.location.origin}/admin?tab=partners`,
                                }),
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-xl border border-lavender-border bg-white px-3.5 py-2 text-xs font-semibold text-navy hover:border-violet-brand"
                          >
                            <Mail className="h-3.5 w-3.5 text-violet-brand" />
                            Email Update via Gmail
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleReviewInquiry(inq.id, 'approve')}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve &amp; Onboard
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleReviewInquiry(inq.id, 'reject')}
                            className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Decline
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3-Step Client Onboarding Quick Guide */}
          <div className="grid gap-3 rounded-2xl border border-lavender-border bg-lavender-brand/50 p-4 text-xs text-navy sm:grid-cols-3">
            <div className="rounded-xl bg-white p-3 shadow-xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-violet-brand">
                Step 1 · Create or Approve
              </p>
              <p className="mt-1 font-semibold">Add client or approve inquiry</p>
              <p className="mt-0.5 text-[11px] text-slate-600">
                Click &ldquo;Onboard New Partner&rdquo; below, or approve an inquiry from{' '}
                <code className="font-mono text-[10px]">/providers</code>.
              </p>
            </div>
            <div className="rounded-xl bg-white p-3 shadow-xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-violet-brand">
                Step 2 · Share Invite Link
              </p>
              <p className="mt-1 font-semibold">Send one-time portal code</p>
              <p className="mt-0.5 text-[11px] text-slate-600">
                Copy the generated invite code or <code className="font-mono text-[10px]">/partner?code=...</code>{' '}
                link so the client claims their account.
              </p>
            </div>
            <div className="rounded-xl bg-white p-3 shadow-xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-violet-brand">
                Step 3 · Verify &amp; Publish
              </p>
              <p className="mt-1 font-semibold">Confirm payment &amp; approve listings</p>
              <p className="mt-0.5 text-[11px] text-slate-600">
                Record UGX payment in the partner card, then review &amp; approve their
                submitted scholarships.
              </p>
            </div>
          </div>

          {/* Toggle & Onboarding Form */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-lavender-border bg-white p-5 shadow-sm">
            <div>
              <h2 className="font-heading text-base font-bold text-navy">
                Partner Organization Onboarding, Pricing &amp; Payment Tracking
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Create a partner workspace, assign a package &amp; agreed UGX fee, verify
                payments manually, and manage partner scholarship listings.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPartnerForm((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-brand px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-hover"
            >
              <Plus className="h-4 w-4" />
              {showPartnerForm ? 'Close Partner Form' : 'Onboard New Partner'}
            </button>
          </div>

          {showPartnerForm && (
            <form
              onSubmit={(e) => void handleCreatePartner(e)}
              className="space-y-4 rounded-3xl border border-lavender-border bg-white p-6 shadow-card"
            >
              <h3 className="font-heading text-lg font-bold text-navy">
                New Partner Organization &amp; Package Assignment
              </h3>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Organization Name *
                  </label>
                  <input
                    required
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder="e.g. Makerere Endowment Trust"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Organization Type *
                  </label>
                  <select
                    value={orgType}
                    onChange={(e) => setOrgType(e.target.value as PartnerOrgType)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    {PARTNER_ORG_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Official Website *
                  </label>
                  <input
                    type="url"
                    required
                    value={orgWebsite}
                    onChange={(e) => setOrgWebsite(e.target.value)}
                    placeholder="https://organization.org"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Primary Contact Name *
                  </label>
                  <input
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="e.g. Grace Namukasa"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Contact Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="scholarships@organization.org"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Listing Package *
                  </label>
                  <select
                    value={partnerPlanId}
                    onChange={(e) => {
                      const nextPlan = e.target.value as PartnerPlanId;
                      setPartnerPlanId(nextPlan);
                      syncDefaultPlanPrice(nextPlan, partnerBillingCycle);
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    {PARTNER_PRICING_PLANS.map((plan) => (
                      <option key={plan.id} value={plan.id}>
                        {plan.name} ({formatUgx(plan.monthlyUgx)}/mo)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Billing Cycle
                  </label>
                  <select
                    value={partnerBillingCycle}
                    onChange={(e) => {
                      const nextCycle =
                        e.target.value === 'annual' ? 'annual' : 'monthly';
                      setPartnerBillingCycle(nextCycle);
                      syncDefaultPlanPrice(partnerPlanId, nextCycle);
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="annual">Annual</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Agreed Package Price (UGX)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={partnerAgreedUgx}
                    onChange={(e) => setPartnerAgreedUgx(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Package Expiry Date
                  </label>
                  <input
                    type="date"
                    value={partnerExpiryDate}
                    onChange={(e) => setPartnerExpiryDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Initial Billing State (Paid tiers start pending payment confirmation)
                  </label>
                  <select
                    value={partnerBillingStatus}
                    onChange={(e) =>
                      setPartnerBillingStatus(e.target.value as PartnerBillingStatus)
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    {BILLING_STATUS_OPTIONS.filter(
                      (opt) =>
                        partnerPlanId === 'community_free' || opt.value !== 'active'
                    ).map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Internal Onboarding Notes
                  </label>
                  <input
                    value={partnerNotes}
                    onChange={(e) => setPartnerNotes(e.target.value)}
                    placeholder="MOU reference or intake focus"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-violet-brand px-5 py-2.5 text-xs font-semibold text-white hover:bg-violet-hover disabled:opacity-60"
                >
                  {busy
                    ? 'Creating Workspace...'
                    : 'Create Partner & Generate Invite Code'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowPartnerForm(false)}
                  className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Partner Cards List */}
          {partners.length === 0 ? (
            <div className="rounded-2xl border border-lavender-border bg-white p-8 text-center text-sm text-slate-600">
              No partner organizations onboarded yet. Approve an inquiry above or click{' '}
              <strong>Onboard New Partner</strong> to invite your first university, NGO,
              or scholarship sponsor.
            </div>
          ) : (
            <div className="space-y-4">
              {partners.map((partner) => {
                const plan = getPartnerPlan(partner.plan_id);
                const activeListings = partnerListingCounts[partner.id] ?? 0;
                const price =
                  partner.agreed_amount_ugx ??
                  (partner.billing_cycle === 'annual' ? plan.annualUgx : plan.monthlyUgx);
                const paymentsForPartner = partnerPayments.filter(
                  (p) => p.partner_id === partner.id
                );
                const listingsForPartner = scholarships.filter(
                  (s) => s.partner_id === partner.id
                );
                const isPaymentOpen = paymentDrawerPartnerId === partner.id;
                const isListingsOpen = listingsDrawerPartnerId === partner.id;

                return (
                  <div
                    key={partner.id}
                    className="rounded-2xl border border-lavender-border bg-white p-5 shadow-sm"
                  >
                    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-heading text-base font-bold text-navy">
                            {partner.organization_name}
                          </h3>
                          <span className="rounded-lg bg-lavender-brand px-2.5 py-0.5 text-[10px] font-bold uppercase text-violet-brand">
                            {partner.organization_type}
                          </span>
                          <span
                            className={`rounded-lg px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                              partner.onboarding_status === 'active'
                                ? 'bg-emerald-50 text-emerald-700'
                                : partner.onboarding_status === 'invited'
                                  ? 'bg-amber-50 text-amber-800'
                                  : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {partner.onboarding_status}
                          </span>
                          <span
                            className={`rounded-lg px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                              partner.payment_confirmed ||
                              partner.plan_id === 'community_free'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-800'
                            }`}
                          >
                            {partner.plan_id === 'community_free'
                              ? 'Free Tier'
                              : partner.payment_confirmed
                                ? 'Payment Confirmed'
                                : 'Awaiting Payment'}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          {partner.contact_name} ({partner.contact_email}) ·{' '}
                          <a
                            href={partner.official_website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-violet-brand hover:underline"
                          >
                            {partner.official_website}
                          </a>
                        </p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500 tabular-nums">
                          <span>
                            Package: <strong>{plan.name}</strong> ({formatUgx(price)}/
                            {partner.billing_cycle === 'annual' ? 'yr' : 'mo'})
                          </span>
                          <span>·</span>
                          <span>
                            Active Listings: <strong>{activeListings}</strong> /{' '}
                            {partner.max_active_listings === null
                              ? 'Unlimited'
                              : partner.max_active_listings}
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <CalendarClock className="h-3 w-3 text-slate-400" />
                            Expires:{' '}
                            <strong>
                              {partner.package_expires_at
                                ? formatDateEAT(partner.package_expires_at)
                                : 'None'}
                            </strong>
                          </span>
                          <span>·</span>
                          <span>
                            Code:{' '}
                            <span className="font-mono">{partner.invite_code_preview}</span>
                          </span>
                        </p>
                        {partner.requested_plan_id && (
                          <p className="mt-1.5 inline-block rounded-lg bg-lavender-brand px-2.5 py-1 text-[11px] font-semibold text-violet-brand">
                            Upgrade requested:{' '}
                            {getPartnerPlan(partner.requested_plan_id).name} (
                            {partner.requested_billing_cycle ?? 'monthly'}) — record &amp;
                            confirm payment to activate.
                          </p>
                        )}
                        {partner.notes && (
                          <p className="mt-1.5 text-[11px] text-slate-500">
                            Notes: {partner.notes}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <select
                          aria-label={`Pricing plan for ${partner.organization_name}`}
                          disabled={busy}
                          value={partner.plan_id}
                          onChange={(e) =>
                            void handleUpdatePartner(partner.id, {
                              plan_id: e.target.value as PartnerPlanId,
                            })
                          }
                          className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-navy"
                        >
                          {PARTNER_PRICING_PLANS.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label={`Billing cycle for ${partner.organization_name}`}
                          disabled={busy}
                          value={partner.billing_cycle}
                          onChange={(e) =>
                            void handleUpdatePartner(partner.id, {
                              billing_cycle:
                                e.target.value === 'annual' ? 'annual' : 'monthly',
                            })
                          }
                          className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-navy"
                        >
                          <option value="monthly">Monthly</option>
                          <option value="annual">Annual</option>
                        </select>

                        <select
                          aria-label={`Onboarding status for ${partner.organization_name}`}
                          disabled={busy}
                          value={partner.onboarding_status}
                          onChange={(e) =>
                            void handleUpdatePartner(partner.id, {
                              onboarding_status: e.target
                                .value as PartnerOnboardingStatus,
                            })
                          }
                          className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-navy"
                        >
                          {ONBOARDING_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              Account: {opt.label}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => openPaymentDrawer(partner)}
                          className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold ${
                            isPaymentOpen
                              ? 'border-violet-brand bg-violet-brand text-white'
                              : 'border-lavender-border bg-lavender-surface text-navy hover:border-violet-brand'
                          }`}
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          Payments ({paymentsForPartner.length})
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setListingsDrawerPartnerId((prev) =>
                              prev === partner.id ? null : partner.id
                            )
                          }
                          className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold ${
                            isListingsOpen
                              ? 'border-navy bg-navy text-white'
                              : 'border-lavender-border bg-white text-navy hover:bg-lavender-surface'
                          }`}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Listings ({listingsForPartner.length})
                        </button>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleRegenerateInviteCode(partner.id)}
                          className="inline-flex items-center gap-1 rounded-xl border border-lavender-border bg-white px-3 py-2 text-xs font-semibold text-violet-brand hover:border-violet-brand disabled:opacity-60"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          New Code
                        </button>
                      </div>
                    </div>

                    {/* Payment Recording & Manual Confirmation Drawer */}
                    {isPaymentOpen && (
                      <div className="mt-4 rounded-2xl border border-lavender-border bg-lavender-surface/70 p-4">
                        <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-navy">
                          Record &amp; Confirm Partner Payment ·{' '}
                          {partner.organization_name}
                        </h4>
                        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                          <input
                            type="number"
                            min={1000}
                            value={payAmountUgx}
                            onChange={(e) => setPayAmountUgx(e.target.value)}
                            placeholder="Amount (UGX)"
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                          />
                          <select
                            value={payMethod}
                            onChange={(e) => setPayMethod(e.target.value)}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                          >
                            <option value="Bank Transfer">Bank Transfer</option>
                            <option value="MTN MoMo">MTN MoMo</option>
                            <option value="Airtel Money">Airtel Money</option>
                            <option value="Cheque / Invoice">Cheque / Invoice</option>
                          </select>
                          <input
                            value={payReference}
                            onChange={(e) => setPayReference(e.target.value)}
                            placeholder="Receipt / Transaction Ref *"
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                          />
                          <input
                            type="date"
                            value={payExpiresAt}
                            onChange={(e) => setPayExpiresAt(e.target.value)}
                            title="Package Expiry Date"
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                          />
                          <input
                            value={payNotes}
                            onChange={(e) => setPayNotes(e.target.value)}
                            placeholder="Notes (optional)"
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                          />
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleRecordPayment(partner, false)}
                            className="rounded-xl border border-lavender-border bg-white px-3.5 py-2 text-xs font-semibold text-navy hover:bg-slate-50 disabled:opacity-60"
                          >
                            Record Payment (Unconfirmed)
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleRecordPayment(partner, true)}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Record &amp; Confirm Payment Now
                          </button>
                        </div>

                        {paymentsForPartner.length > 0 && (
                          <div className="mt-4 divide-y divide-lavender-border rounded-xl border border-lavender-border bg-white px-3">
                            {paymentsForPartner.map((pay) => (
                              <div
                                key={pay.id}
                                className="flex flex-col justify-between gap-2 py-2.5 text-xs sm:flex-row sm:items-center"
                              >
                                <div>
                                  <span className="font-semibold text-navy tabular-nums">
                                    {formatUgx(pay.amount_ugx)}
                                  </span>{' '}
                                  · {pay.payment_method} · Ref:{' '}
                                  <span className="font-mono">
                                    {pay.payment_reference}
                                  </span>
                                  {pay.package_expires_at && (
                                    <span className="text-slate-500">
                                      {' '}
                                      · Expires {formatDateEAT(pay.package_expires_at)}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`rounded-lg px-2 py-0.5 text-[10px] font-bold uppercase ${
                                      pay.status === 'confirmed'
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : 'bg-amber-50 text-amber-800'
                                    }`}
                                  >
                                    {pay.status}
                                  </span>
                                  {pay.status !== 'confirmed' && (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() =>
                                        void handleConfirmPayment(partner.id, pay.id)
                                      }
                                      className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                                    >
                                      Confirm &amp; Activate
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Expandable Partner Listings Review Panel */}
                    {isListingsOpen && (
                      <div className="mt-4 rounded-2xl border border-lavender-border bg-lavender-surface/50 p-4">
                        <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-navy">
                          Scholarship Listings by {partner.organization_name}
                        </h4>
                        {listingsForPartner.length === 0 ? (
                          <p className="mt-2 text-xs text-slate-500">
                            This partner has not submitted any scholarships yet.
                          </p>
                        ) : (
                          <div className="mt-3 space-y-2.5">
                            {listingsForPartner.map((item) => {
                              const rev = item.review_status ?? 'approved';
                              const pub = item.is_published ?? true;
                              return (
                                <div
                                  key={item.id}
                                  className="rounded-xl border border-lavender-border bg-white p-3.5 text-xs"
                                >
                                  <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                                    <div>
                                      <p className="font-heading font-bold text-navy">
                                        {item.title}{' '}
                                        <span className="ml-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] uppercase text-slate-700">
                                          {pub && rev === 'approved'
                                            ? 'Published'
                                            : rev.replace('_', ' ')}
                                        </span>
                                      </p>
                                      <p className="mt-0.5 text-[11px] text-slate-500">
                                        Apply URL:{' '}
                                        {item.official_application_url ?? 'Missing'} ·
                                        Views: {item.views_count ?? 0}
                                      </p>
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                      {(!pub || rev !== 'approved') && (
                                        <button
                                          type="button"
                                          disabled={busy}
                                          onClick={() =>
                                            void handleReviewScholarship(
                                              item.id,
                                              'approve_publish'
                                            )
                                          }
                                          className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                                        >
                                          Approve &amp; Publish
                                        </button>
                                      )}
                                      {pub && (
                                        <button
                                          type="button"
                                          disabled={busy}
                                          onClick={() =>
                                            void handleReviewScholarship(
                                              item.id,
                                              'unpublish'
                                            )
                                          }
                                          className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                                        >
                                          Unpublish
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() =>
                                          void handleReviewScholarship(item.id, 'expire')
                                        }
                                        className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                                      >
                                        Expire
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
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
      ) : tab === 'sheets' ? (
        <div className="mt-6 space-y-6">
          <GoogleSheetsPanel
            savedSpreadsheetId={data?.googleSheetId ?? null}
            onSaveSpreadsheetId={async (spreadsheetId) => {
              const res = await authFetch('/api/admin/google-sheet', {
                method: 'PATCH',
                body: JSON.stringify({ spreadsheet_id: spreadsheetId }),
              });
              if (res.ok) {
                await loadAdmin();
              }
            }}
            syncData={{
              partnerInquiries,
              partners,
              scholarships,
              submissions,
            }}
          />
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {/* Free Google Apps Script Bridge (Sheets + Docs + Gmail) */}
          <div className="rounded-2xl border border-lavender-border bg-white p-6 shadow-sm">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="h-5 w-5 text-violet-brand" />
                  <h2 className="font-heading text-base font-bold text-navy">
                    Free Google Sheets, Docs &amp; Gmail Automation (Apps Script)
                  </h2>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Zero-cost replacement for Zapier Premium Webhooks. Automatically appends
                  rows to Google Sheets, creates Google Docs records, sends admin Gmail
                  alerts on partner requests &amp; scholarship submissions, and can sync
                  student alerts.
                </p>
                <p className="mt-2 text-xs text-slate-600">
                  Webhook status:{' '}
                  <strong
                    className={
                      data?.appsScriptConfigured ? 'text-emerald-700' : 'text-amber-800'
                    }
                  >
                    {data?.appsScriptConfigured
                      ? 'Connected (GOOGLE_APPS_SCRIPT_WEBHOOK_URL active)'
                      : 'Awaiting GOOGLE_APPS_SCRIPT_WEBHOOK_URL in Settings → Secrets'}
                  </strong>{' '}
                  · Shared secret:{' '}
                  <strong>
                    {data?.zapierSecretConfigured ? 'Configured' : 'Not set'}
                  </strong>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyInvite('apps_script', GOOGLE_APPS_SCRIPT_CODE)
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-lavender-border bg-lavender-surface px-3.5 py-2.5 text-xs font-semibold text-navy hover:border-violet-brand"
                >
                  {copiedKey === 'apps_script' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-violet-brand" />
                  )}
                  {copiedKey === 'apps_script'
                    ? 'Copied Code.gs'
                    : 'Copy Apps Script (Code.gs)'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAppsScriptCode((prev) => !prev)}
                  className="rounded-xl border border-lavender-border bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 hover:text-navy"
                >
                  {showAppsScriptCode ? 'Hide Script' : 'View Script'}
                </button>
                <button
                  type="button"
                  disabled={testingAppsScript || !data?.appsScriptConfigured}
                  onClick={() => void handleTestAppsScript()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-violet-brand px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-hover disabled:opacity-50"
                >
                  {testingAppsScript ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  Test Sheets + Docs + Gmail
                </button>
              </div>
            </div>

            <ol className="mt-4 grid gap-2 rounded-xl border border-lavender-border bg-lavender-surface p-4 text-xs text-slate-700 sm:grid-cols-2">
              <li>
                <strong>1. Open Apps Script:</strong> In a new Google Sheet, click{' '}
                <em>Extensions → Apps Script</em> and paste <code>Code.gs</code>.
              </li>
              <li>
                <strong>2. Authorize once:</strong> Set your secret/email in{' '}
                <code>setupConfig()</code>, select <code>setupConfig</code>, and click{' '}
                <em>Run</em>.
              </li>
              <li>
                <strong>3. Deploy Web App:</strong> Click <em>Deploy → New deployment →
                Web app</em> (Execute as: <em>Me</em>, Access: <em>Anyone</em>).
              </li>
              <li>
                <strong>4. Save Secret URL:</strong> Paste the Web App URL into AI Studio{' '}
                <em>Settings → Secrets</em> as{' '}
                <code>GOOGLE_APPS_SCRIPT_WEBHOOK_URL</code>.
              </li>
            </ol>

            {showAppsScriptCode && (
              <pre className="mt-4 max-h-80 overflow-auto rounded-xl bg-navy p-4 text-[11px] leading-relaxed text-slate-100">
                <code>{GOOGLE_APPS_SCRIPT_CODE}</code>
              </pre>
            )}
          </div>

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
      <GmailConfirmModal
        draft={gmailModalState?.draft ?? null}
        contextLabel={gmailModalState?.contextLabel}
        onClose={() => setGmailModalState(null)}
        onSent={(toEmail) => {
          setMsg(`Email sent via Free Gmail to ${toEmail}.`);
        }}
      />
    </div>
  );
}
