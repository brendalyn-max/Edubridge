import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Edit3,
  Eye,
  ExternalLink,
  KeyRound,
  MessageSquareWarning,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../lib/auth-context.tsx';
import { formatUgx, getPartnerPlan, PARTNER_PRICING_PLANS } from '../lib/pricing.ts';
import type {
  PartnerOrganization,
  PartnerPaymentRecord,
  PartnerPlanId,
  Scholarship,
  UserProfile,
} from '../lib/types.ts';
import {
  EDUCATION_LEVELS,
  FUNDING_TYPES,
  formatDateEAT,
} from '../lib/validation.ts';

interface PartnerOverviewResponse {
  partner: PartnerOrganization;
  scholarships: Scholarship[];
  payments: PartnerPaymentRecord[];
  packageActive: boolean;
  usage: {
    activeCount: number;
    featuredCount: number;
    totalCount: number;
    publishedCount: number;
    pendingReviewCount: number;
    rejectedCount: number;
    draftCount: number;
    totalViews: number;
  };
}

type ListingFilter = 'all' | 'published' | 'pending_review' | 'rejected' | 'draft';

export default function PartnerPortalPage() {
  const { user, authFetch, setSession } = useAuth();
  const [searchParams] = useSearchParams();
  const codeFromUrl = searchParams.get('code') ?? '';

  const [inviteCode, setInviteCode] = useState(codeFromUrl);
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);

  const [overview, setOverview] = useState<PartnerOverviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<'scholarships' | 'pricing'>('scholarships');
  const [listingFilter, setListingFilter] = useState<ListingFilter>('all');
  const [billingToggle, setBillingToggle] = useState<'monthly' | 'annual'>('monthly');

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Scholarship | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [title, setTitle] = useState('');
  const [providerWebsite, setProviderWebsite] = useState('');
  const [officialApplicationUrl, setOfficialApplicationUrl] = useState('');
  const [educationLevel, setEducationLevel] = useState<string>('Undergraduate');
  const [fieldOfStudy, setFieldOfStudy] = useState('STEM & Engineering');
  const [fundingType, setFundingType] = useState<string>('Full Tuition');
  const [location, setLocation] = useState('All Uganda');
  const [schStatus, setSchStatus] = useState<'open' | 'upcoming' | 'expired'>('open');
  const [deadline, setDeadline] = useState('');
  const [isRolling, setIsRolling] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [description, setDescription] = useState('');
  const [eligibility, setEligibility] = useState('');
  const [benefits, setBenefits] = useState('');
  const [requiredDocs, setRequiredDocs] = useState('');

  useEffect(() => {
    if (codeFromUrl) {
      setInviteCode(codeFromUrl.toUpperCase());
    }
  }, [codeFromUrl]);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await authFetch('/api/partner/overview');
      if (res.ok) {
        const data = (await res.json()) as PartnerOverviewResponse;
        setOverview(data);
        setBillingToggle(data.partner.billing_cycle);
        setProviderWebsite((prev) => prev || data.partner.official_website);
      } else {
        const err = (await res.json()) as { error?: string };
        setOverview(null);
        setLoadError(err.error || null);
      }
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    if (user && (user.partner_id || user.role === 'partner')) {
      void loadOverview();
    }
  }, [user, loadOverview]);

  const populateForm = (item: Scholarship | null) => {
    setEditing(item);
    setTitle(item?.title ?? '');
    setProviderWebsite(
      item?.provider_website ?? overview?.partner.official_website ?? ''
    );
    setOfficialApplicationUrl(item?.official_application_url ?? '');
    setEducationLevel(item?.education_level ?? 'Undergraduate');
    setFieldOfStudy(item?.field_of_study ?? 'STEM & Engineering');
    setFundingType(item?.funding_type ?? 'Full Tuition');
    setLocation(item?.location ?? 'All Uganda');
    setSchStatus(item?.status ?? 'open');
    setDeadline(item?.application_deadline ?? '');
    setIsRolling(item?.is_rolling ?? false);
    setIsFeatured(item?.is_featured ?? false);
    setDescription(item?.description ?? '');
    setEligibility((item?.eligibility ?? []).join('\n'));
    setBenefits((item?.benefits ?? []).join('\n'));
    setRequiredDocs((item?.required_documents ?? []).join('\n'));
  };

  const handleClaimWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaimError(null);
    setClaiming(true);
    try {
      const res = await authFetch('/api/partner/claim', {
        method: 'POST',
        body: JSON.stringify({ invite_code: inviteCode }),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: UserProfile;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        setClaimError(data.error || 'Could not claim partner workspace.');
        return;
      }
      setSession(data.token, data.user);
      setInviteCode('');
      await loadOverview();
    } finally {
      setClaiming(false);
    }
  };

  const handleSaveScholarship = async (
    e: React.FormEvent,
    action: 'submit' | 'draft' = 'submit'
  ) => {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      const endpoint = editing
        ? `/api/partner/scholarships/${encodeURIComponent(editing.id)}`
        : '/api/partner/scholarships';
      const res = await authFetch(endpoint, {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify({
          action,
          title,
          provider_website: providerWebsite,
          official_application_url: officialApplicationUrl,
          education_level: educationLevel,
          field_of_study: fieldOfStudy,
          funding_type: fundingType,
          location,
          status: schStatus,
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
        setFeedback({
          type: 'error',
          text: resData.error || 'Could not save scholarship listing.',
        });
        return;
      }
      setFeedback({
        type: 'success',
        text:
          action === 'draft'
            ? 'Scholarship saved as draft. Submit it for EduBridge Admin review when ready.'
            : editing
              ? 'Scholarship updated and submitted for EduBridge Admin review before going live.'
              : 'Scholarship submitted for EduBridge Admin review. It will appear on EduBridge once verified and approved.',
      });
      setShowForm(false);
      populateForm(null);
      await loadOverview();
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitExisting = async (scholarshipId: string) => {
    setFeedback(null);
    setBusy(true);
    try {
      const res = await authFetch(
        `/api/partner/scholarships/${encodeURIComponent(scholarshipId)}/submit`,
        { method: 'POST' }
      );
      const resData = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: resData.error || 'Could not submit scholarship for approval.',
        });
        return;
      }
      setFeedback({
        type: 'success',
        text: 'Listing submitted for EduBridge Admin approval.',
      });
      await loadOverview();
    } finally {
      setBusy(false);
    }
  };

  const handleRequestPlan = async (planId: PartnerPlanId) => {
    setFeedback(null);
    setBusy(true);
    try {
      const res = await authFetch('/api/partner/plan', {
        method: 'PATCH',
        body: JSON.stringify({ plan_id: planId, billing_cycle: billingToggle }),
      });
      const resData = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: resData.error || 'Could not request package change.',
        });
        return;
      }
      const chosen = getPartnerPlan(planId);
      setFeedback({
        type: 'success',
        text:
          resData.message ||
          `Request for ${chosen.name} (${billingToggle}) sent to EduBridge administration.`,
      });
      await loadOverview();
    } finally {
      setBusy(false);
    }
  };

  if (!user) {
    const loginNext = inviteCode
      ? `/login?message=${encodeURIComponent(`Sign in to claim partner code ${inviteCode}`)}`
      : '/login?message=Sign+in+to+open+the+Partner+Portal';
    return (
      <div className="mx-auto max-w-lg px-4 py-14">
        <div className="rounded-3xl border border-lavender-border bg-white p-8 shadow-card">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-lavender-brand text-violet-brand">
            <Building2 className="h-5 w-5" />
          </span>
          <h1 className="mt-4 font-heading text-2xl font-bold text-navy">
            EduBridge Partner Portal
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Universities, foundations, and sponsor organizations use the Partner Portal
            to submit verified scholarships to Ugandan students, track listing views, and
            manage packages.
          </p>
          {inviteCode && (
            <div className="mt-4 rounded-xl border border-lavender-border bg-lavender-surface px-4 py-3 text-xs font-semibold text-navy">
              Invite code detected:{' '}
              <span className="font-mono text-violet-brand">{inviteCode}</span>
            </div>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to={loginNext}
              className="inline-flex items-center justify-center rounded-xl bg-violet-brand px-5 py-3 text-xs font-semibold text-white hover:bg-violet-hover"
            >
              Sign In to Continue
            </Link>
            <Link
              to="/signup"
              className="inline-flex items-center justify-center rounded-xl border border-lavender-border px-5 py-3 text-xs font-semibold text-navy hover:bg-lavender-surface"
            >
              Create Partner Account
            </Link>
          </div>
          <p className="mt-5 text-xs text-slate-500">
            Need a partner invite code or pricing details?{' '}
            <Link to="/providers" className="font-semibold text-violet-brand underline">
              Apply &amp; View Partner Plans
            </Link>
          </p>
        </div>
      </div>
    );
  }

  if (!overview && !loading) {
    return (
      <div className="mx-auto max-w-lg px-4 py-14">
        <div className="rounded-3xl border border-lavender-border bg-white p-8 shadow-card">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-lavender-brand text-violet-brand">
            <KeyRound className="h-5 w-5" />
          </span>
          <h1 className="mt-4 font-heading text-2xl font-bold text-navy">
            Claim Your Partner Organization Workspace
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            Enter the one-time invite code issued by the EduBridge onboarding team (for
            example, <span className="font-mono font-semibold">EB-A1B2C3D4</span>) to
            unlock scholarship management for your organization.
          </p>

          {(claimError || loadError) && (
            <div className="mt-4 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {claimError || loadError}
            </div>
          )}

          <form onSubmit={(e) => void handleClaimWorkspace(e)} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="partner-invite-code"
                className="block text-xs font-bold text-navy"
              >
                Partner Invite Code
              </label>
              <input
                id="partner-invite-code"
                required
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="EB-XXXXXXXX"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 font-mono text-sm uppercase text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={claiming}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-brand px-4 py-3 text-sm font-semibold text-white hover:bg-violet-hover disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" />
              {claiming ? 'Activating Workspace...' : 'Claim Partner Workspace'}
            </button>
          </form>

          <div className="mt-5 border-t border-lavender-border pt-4 text-xs text-slate-500">
            Looking for EduBridge pricing tiers or partner onboarding?{' '}
            <Link to="/providers" className="font-semibold text-violet-brand underline">
              Compare Partner Plans &amp; Apply
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (loading || !overview) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-14 text-center text-sm text-slate-600">
        Loading partner workspace...
      </div>
    );
  }

  const { partner, scholarships, payments, packageActive, usage } = overview;
  const activePlan = getPartnerPlan(partner.plan_id);
  const atListingLimit =
    partner.max_active_listings !== null &&
    usage.activeCount >= partner.max_active_listings;
  const featuredSlotsRemaining = Math.max(0, partner.featured_slots - usage.featuredCount);

  const filteredScholarships = scholarships.filter((item) => {
    const rev = item.review_status ?? 'approved';
    const pub = item.is_published ?? true;
    if (listingFilter === 'published') return pub && rev === 'approved';
    if (listingFilter === 'pending_review') return rev === 'pending_review';
    if (listingFilter === 'rejected') return rev === 'rejected';
    if (listingFilter === 'draft') return rev === 'draft';
    return true;
  });

  const getReviewBadge = (item: Scholarship) => {
    const rev = item.review_status ?? 'approved';
    const pub = item.is_published ?? true;
    if (pub && rev === 'approved') {
      return {
        label: 'Published Live',
        className: 'bg-emerald-50 text-emerald-700',
      };
    }
    if (rev === 'approved' && !pub) {
      return {
        label: 'Approved · Unpublished',
        className: 'bg-slate-100 text-slate-700',
      };
    }
    if (rev === 'pending_review') {
      return {
        label: 'Pending Approval',
        className: 'bg-amber-50 text-amber-800',
      };
    }
    if (rev === 'rejected') {
      return {
        label: 'Changes Requested',
        className: 'bg-rose-50 text-rose-700',
      };
    }
    return {
      label: 'Draft',
      className: 'bg-slate-100 text-slate-600',
    };
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header Banner & Organization Profile */}
      <div className="rounded-3xl bg-navy p-6 text-white sm:p-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-violet-brand/30 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-lavender-brand">
                {partner.organization_type}
              </span>
              <span className="rounded-lg bg-gold-brand/20 px-2.5 py-1 text-[11px] font-bold text-gold-brand">
                {activePlan.name} ({partner.billing_cycle})
              </span>
              <span
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize ${
                  packageActive
                    ? 'bg-emerald-500/20 text-emerald-200'
                    : 'bg-amber-500/25 text-amber-100'
                }`}
              >
                {packageActive
                  ? 'Package Active'
                  : partner.onboarding_status === 'suspended'
                    ? 'Account Suspended'
                    : partner.payment_confirmed === false
                      ? 'Payment Pending Confirmation'
                      : 'Package Inactive / Expired'}
              </span>
            </div>
            <h1 className="mt-3 font-heading text-2xl font-bold sm:text-3xl">
              {partner.organization_name}
            </h1>
            <p className="mt-1 text-xs text-slate-300">
              {partner.contact_name} ({partner.contact_email}) ·{' '}
              <a
                href={partner.official_website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 underline hover:text-white"
              >
                {partner.official_website}
                <ExternalLink className="h-3 w-3" />
              </a>
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              populateForm(null);
              setTab('scholarships');
              setShowForm((prev) => !prev);
            }}
            className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl bg-violet-brand px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-hover md:self-auto"
          >
            <Plus className="h-4 w-4" />
            Add Scholarship
          </button>
        </div>

        {/* Plan Quotas, Expiry & Performance */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Active Listings Used
            </p>
            <p className="mt-1 font-heading text-2xl font-bold tabular-nums">
              {usage.activeCount}{' '}
              <span className="text-sm font-normal text-slate-300">
                /{' '}
                {partner.max_active_listings === null
                  ? 'Unlimited'
                  : partner.max_active_listings}
              </span>
            </p>
            <p className="mt-1 text-[11px] text-slate-300">
              {usage.publishedCount} live on EduBridge
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Featured Homepage Slots
            </p>
            <p className="mt-1 font-heading text-2xl font-bold tabular-nums">
              {usage.featuredCount}{' '}
              <span className="text-sm font-normal text-slate-300">
                / {partner.featured_slots}
              </span>
            </p>
            <p className="mt-1 text-[11px] text-slate-300">{activePlan.verificationSla}</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              <CalendarClock className="h-3.5 w-3.5 text-gold-brand" />
              Package Expiry &amp; Payment
            </p>
            <p className="mt-1 font-heading text-lg font-bold text-gold-brand tabular-nums">
              {partner.package_expires_at
                ? formatDateEAT(partner.package_expires_at)
                : 'No Expiry (Free Tier)'}
            </p>
            <p className="mt-1 text-[11px] text-slate-300">
              {partner.plan_id === 'community_free'
                ? 'Community Free Tier'
                : partner.payment_confirmed
                  ? `Confirmed · ${formatUgx(partner.agreed_amount_ugx ?? 0)}`
                  : `Awaiting confirmation · ${formatUgx(partner.agreed_amount_ugx ?? activePlan.monthlyUgx)}`}
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              <Eye className="h-3.5 w-3.5 text-lavender-brand" />
              Total Listing Views
            </p>
            <p className="mt-1 font-heading text-2xl font-bold tabular-nums">
              {usage.totalViews.toLocaleString()}
            </p>
            <p className="mt-1 text-[11px] text-slate-300">
              Student visits across published listings
            </p>
          </div>
        </div>
      </div>

      {!packageActive && (
        <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <strong>Package Inactive:</strong>{' '}
            {partner.onboarding_status === 'suspended'
              ? 'Your organization workspace is currently suspended. Contact EduBridge administration.'
              : partner.payment_confirmed === false
                ? 'Your paid listing package is awaiting manual payment confirmation by EduBridge administration. You can save drafts now, and submit scholarships for approval once payment is confirmed.'
                : 'Your package period has expired or billing is inactive. Contact EduBridge administration to renew your package.'}
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`mt-5 flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-lavender-border pb-3">
        <button
          type="button"
          onClick={() => setTab('scholarships')}
          className={`rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === 'scholarships'
              ? 'bg-navy text-white'
              : 'border border-lavender-border bg-white text-slate-600'
          }`}
        >
          My Scholarships ({scholarships.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('pricing')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === 'pricing'
              ? 'bg-navy text-white'
              : 'border border-lavender-border bg-white text-slate-600'
          }`}
        >
          <CreditCard className="h-3.5 w-3.5" />
          Package, Payment &amp; Expiry
        </button>
      </div>

      {tab === 'scholarships' ? (
        <div className="mt-6 space-y-6">
          {showForm && (
            <form
              onSubmit={(e) => void handleSaveScholarship(e, 'submit')}
              className="space-y-4 rounded-3xl border border-lavender-border bg-white p-6 shadow-card"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-heading text-lg font-bold text-navy">
                  {editing
                    ? `Edit Listing: ${editing.title}`
                    : `Submit Scholarship for ${partner.organization_name}`}
                </h2>
                <span className="rounded-lg bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-800">
                  {editing?.is_published
                    ? 'Saving edits sends changes back for EduBridge Admin review'
                    : 'EduBridge Admin verifies the official Apply URL before publishing'}
                </span>
              </div>

              {atListingLimit && !editing && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                  You have reached your {activePlan.maxActiveListings}-listing active quota.
                  Save this opportunity as <strong>expired</strong> or request a tier upgrade under{' '}
                  <button
                    type="button"
                    onClick={() => setTab('pricing')}
                    className="font-bold underline"
                  >
                    Package, Payment &amp; Expiry
                  </button>
                  .
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Scholarship Title *
                  </label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Uganda Engineering Merit Award 2027"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Official Provider Website *
                  </label>
                  <input
                    type="url"
                    required
                    value={providerWebsite}
                    onChange={(e) => setProviderWebsite(e.target.value)}
                    placeholder="https://..."
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600">
                    Official Application Website URL * (Students are directed here on Apply Now)
                  </label>
                  <input
                    type="url"
                    required
                    value={officialApplicationUrl}
                    onChange={(e) => setOfficialApplicationUrl(e.target.value)}
                    placeholder="https://apply.yourinstitution.ac.ug/..."
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <select
                  value={educationLevel}
                  onChange={(e) => setEducationLevel(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  {EDUCATION_LEVELS.map((level) => (
                    <option key={level} value={level}>
                      {level}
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
                  {FUNDING_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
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
                  <option value="open">Open</option>
                  <option value="upcoming">Upcoming</option>
                  <option value="expired">Expired / Closed</option>
                </select>
              </div>

              <div className="grid items-center gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Application Deadline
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
                <label
                  className={`flex items-center gap-2 text-xs font-semibold ${
                    partner.featured_slots === 0 ? 'text-slate-400' : 'text-navy'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    disabled={
                      partner.featured_slots === 0 ||
                      (!editing?.is_featured && featuredSlotsRemaining <= 0)
                    }
                    onChange={(e) => setIsFeatured(e.target.checked)}
                  />
                  Featured on Homepage ({featuredSlotsRemaining} left)
                </label>
              </div>

              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Scholarship overview, target applicants, and selection focus *"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />

              <div className="grid gap-4 sm:grid-cols-3">
                <textarea
                  rows={3}
                  value={eligibility}
                  onChange={(e) => setEligibility(e.target.value)}
                  placeholder="Eligibility criteria (one per line)"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <textarea
                  rows={3}
                  value={benefits}
                  onChange={(e) => setBenefits(e.target.value)}
                  placeholder="Benefits covered (one per line)"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <textarea
                  rows={3}
                  value={requiredDocs}
                  onChange={(e) => setRequiredDocs(e.target.value)}
                  placeholder="Required documents (one per line)"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={busy || !packageActive}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-violet-brand px-5 py-2.5 text-xs font-semibold text-white hover:bg-violet-hover disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  {busy ? 'Submitting...' : 'Submit for Approval'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={(e) => void handleSaveScholarship(e, 'draft')}
                  className="rounded-xl border border-lavender-border bg-lavender-surface px-5 py-2.5 text-xs font-semibold text-navy hover:bg-lavender-brand disabled:opacity-60"
                >
                  Save as Draft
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

          {/* Status Filter Bar */}
          {scholarships.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'all', label: `All (${usage.totalCount})` },
                  { id: 'published', label: `Published (${usage.publishedCount})` },
                  {
                    id: 'pending_review',
                    label: `Pending Review (${usage.pendingReviewCount})`,
                  },
                  { id: 'rejected', label: `Rejected (${usage.rejectedCount})` },
                  { id: 'draft', label: `Drafts (${usage.draftCount})` },
                ] as Array<{ id: ListingFilter; label: string }>
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setListingFilter(pill.id)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
                    listingFilter === pill.id
                      ? 'bg-violet-brand text-white'
                      : 'border border-lavender-border bg-white text-slate-600 hover:bg-lavender-surface'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          )}

          {scholarships.length === 0 ? (
            <div className="rounded-3xl border border-lavender-border bg-white p-10 text-center shadow-card">
              <Sparkles className="mx-auto h-8 w-8 text-violet-brand" />
              <h2 className="mt-3 font-heading text-lg font-bold text-navy">
                Submit Your First Opportunity
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-600">
                Your partner workspace is linked to the <strong>{activePlan.name}</strong>{' '}
                package. Add your scholarship details and official application URL so
                EduBridge admins can verify and publish it to students.
              </p>
              <button
                type="button"
                onClick={() => {
                  populateForm(null);
                  setShowForm(true);
                }}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-violet-brand px-5 py-2.5 text-xs font-semibold text-white hover:bg-violet-hover"
              >
                <Plus className="h-4 w-4" />
                Add First Scholarship
              </button>
            </div>
          ) : filteredScholarships.length === 0 ? (
            <div className="rounded-2xl border border-lavender-border bg-white p-8 text-center text-xs text-slate-500">
              No scholarships match this status filter.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredScholarships.map((item) => {
                const badge = getReviewBadge(item);
                const canSubmitNow =
                  item.review_status === 'draft' || item.review_status === 'rejected';

                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-lavender-border bg-white p-5 shadow-sm"
                  >
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/scholarships/${item.slug}`}
                            className="font-heading text-sm font-bold text-navy hover:text-violet-brand"
                          >
                            {item.title}
                          </Link>
                          <span
                            className={`rounded-lg px-2.5 py-0.5 text-[10px] font-bold uppercase ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                          <span className="rounded-lg bg-lavender-brand px-2.5 py-0.5 text-[10px] font-bold uppercase text-violet-brand">
                            {item.status}
                          </span>
                          {item.is_featured && (
                            <span className="rounded-lg bg-gold-brand/20 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                              Featured
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {item.education_level} · {item.funding_type} · Deadline:{' '}
                          {item.is_rolling
                            ? 'Rolling'
                            : item.application_deadline
                              ? formatDateEAT(item.application_deadline)
                              : 'Not set'}{' '}
                          · Views:{' '}
                          <strong className="tabular-nums text-navy">
                            {(item.views_count ?? 0).toLocaleString()}
                          </strong>
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500">
                          Official Apply URL: {item.official_application_url ?? 'Missing'}
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {canSubmitNow && (
                          <button
                            type="button"
                            disabled={busy || !packageActive}
                            onClick={() => void handleSubmitExisting(item.id)}
                            className="inline-flex items-center gap-1 rounded-xl bg-violet-brand px-3 py-2 text-xs font-semibold text-white hover:bg-violet-hover disabled:opacity-60"
                          >
                            <Send className="h-3.5 w-3.5" />
                            Submit for Approval
                          </button>
                        )}
                        <Link
                          to={`/scholarships/${item.slug}`}
                          className="inline-flex items-center gap-1 rounded-xl border border-lavender-border px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-lavender-surface"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Preview
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            populateForm(item);
                            setShowForm(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-lavender-border px-3 py-2 text-xs font-semibold text-navy hover:bg-lavender-surface"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                      </div>
                    </div>

                    {item.admin_feedback && (
                      <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
                        <MessageSquareWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                        <div>
                          <span className="font-bold">EduBridge Admin Feedback:</span>{' '}
                          {item.admin_feedback}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-lavender-border bg-white p-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-heading text-base font-bold text-navy">
                Active Package, Billing &amp; Upgrade Requests
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Current package: <strong>{activePlan.name}</strong> ({partner.billing_cycle}{' '}
                · {partner.billing_status.replace('_', ' ')}) · Agreed Fee:{' '}
                <strong>{formatUgx(partner.agreed_amount_ugx ?? 0)}</strong> · Payment:{' '}
                <strong>
                  {partner.payment_confirmed ? 'Confirmed' : 'Pending Confirmation'}
                </strong>
                {partner.package_expires_at
                  ? ` · Expires: ${formatDateEAT(partner.package_expires_at)}`
                  : ''}
              </p>
              {partner.requested_plan_id && (
                <p className="mt-1 text-xs font-semibold text-violet-brand">
                  Pending upgrade request:{' '}
                  {getPartnerPlan(partner.requested_plan_id).name} (
                  {partner.requested_billing_cycle ?? 'monthly'}) — awaiting EduBridge
                  payment confirmation.
                </p>
              )}
            </div>
            <div className="inline-flex shrink-0 rounded-xl border border-lavender-border bg-lavender-surface p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setBillingToggle('monthly')}
                className={`rounded-lg px-3 py-1.5 ${
                  billingToggle === 'monthly'
                    ? 'bg-white text-navy shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBillingToggle('annual')}
                className={`rounded-lg px-3 py-1.5 ${
                  billingToggle === 'annual'
                    ? 'bg-white text-navy shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Annual (Save 17%)
              </button>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {PARTNER_PRICING_PLANS.map((plan) => {
              const isCurrent =
                partner.plan_id === plan.id && partner.billing_cycle === billingToggle;
              const isRequested =
                partner.requested_plan_id === plan.id &&
                partner.requested_billing_cycle === billingToggle;
              const priceUgx =
                billingToggle === 'annual' ? plan.annualUgx : plan.monthlyUgx;
              const priceUsd =
                billingToggle === 'annual' ? plan.annualUsd : plan.monthlyUsd;
              return (
                <div
                  key={plan.id}
                  className={`flex flex-col justify-between rounded-3xl border p-6 shadow-card ${
                    isCurrent
                      ? 'border-violet-brand bg-lavender-surface/60'
                      : 'border-lavender-border bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-heading text-base font-bold text-navy">
                        {plan.name}
                      </h3>
                      {plan.badge && (
                        <span className="rounded-lg bg-lavender-brand px-2.5 py-0.5 text-[10px] font-bold uppercase text-violet-brand">
                          {plan.badge}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600">{plan.tagline}</p>

                    <div className="mt-4">
                      <p className="font-heading text-2xl font-bold text-navy tabular-nums">
                        {formatUgx(priceUgx)}
                        {priceUgx > 0 && (
                          <span className="text-xs font-normal text-slate-500">
                            /{billingToggle === 'annual' ? 'year' : 'month'}
                          </span>
                        )}
                      </p>
                      {priceUsd > 0 && (
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          Approx. ${priceUsd}/{billingToggle === 'annual' ? 'year' : 'month'} USD
                        </p>
                      )}
                    </div>

                    <ul className="mt-4 space-y-2 text-xs text-slate-700">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-brand" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    disabled={busy || isCurrent || isRequested}
                    onClick={() => void handleRequestPlan(plan.id)}
                    className={`mt-6 w-full rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                      isCurrent
                        ? 'bg-emerald-100 text-emerald-800'
                        : isRequested
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-violet-brand text-white hover:bg-violet-hover disabled:opacity-60'
                    }`}
                  >
                    {isCurrent
                      ? 'Current Assigned Plan'
                      : isRequested
                        ? 'Upgrade Requested (Pending Admin)'
                        : `Request ${plan.name}`}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Payment History */}
          <div className="rounded-2xl border border-lavender-border bg-white p-6 shadow-sm">
            <h3 className="font-heading text-sm font-bold text-navy">
              Recorded Payments &amp; Verification History
            </h3>
            {payments.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                No payment records logged for this account yet.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100 text-xs">
                {payments.map((pay) => (
                  <div
                    key={pay.id}
                    className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="font-semibold text-navy tabular-nums">
                        {formatUgx(pay.amount_ugx)} · {getPartnerPlan(pay.plan_id).name} (
                        {pay.billing_cycle})
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {pay.payment_method} · Ref: {pay.payment_reference}
                        {pay.package_expires_at
                          ? ` · Valid until ${formatDateEAT(pay.package_expires_at)}`
                          : ''}
                      </p>
                    </div>
                    <span
                      className={`w-fit rounded-lg px-2.5 py-1 text-[10px] font-bold uppercase ${
                        pay.status === 'confirmed'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {pay.status === 'confirmed'
                        ? 'Confirmed'
                        : 'Recorded · Awaiting Confirmation'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
