import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  KeyRound,
  RefreshCw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { formatUgx, PARTNER_PRICING_PLANS } from '../lib/pricing.ts';
import type { PartnerOrgType, PartnerPlanId } from '../lib/types.ts';

const ORG_TYPES: PartnerOrgType[] = [
  'University',
  'Foundation / NGO',
  'Government / Ministry',
  'Corporate Sponsor',
  'International Agency',
];

export default function ProvidersPage() {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');

  const [orgName, setOrgName] = useState('');
  const [orgType, setOrgType] = useState<PartnerOrgType>('University');
  const [officialWebsite, setOfficialWebsite] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [interestedPlanId, setInterestedPlanId] =
    useState<PartnerPlanId>('growth_monthly');
  const [estimatedScholarships, setEstimatedScholarships] =
    useState('1–3 cycles per year');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [inquiryFeedback, setInquiryFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInquiryFeedback(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/partner-inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organization_name: orgName,
          organization_type: orgType,
          official_website: officialWebsite,
          contact_name: contactName,
          contact_email: contactEmail,
          interested_plan_id: interestedPlanId,
          billing_cycle: billingCycle,
          estimated_scholarships: estimatedScholarships,
          message,
        }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setInquiryFeedback({
          type: 'error',
          text: data.error || 'Could not submit partner onboarding inquiry.',
        });
        return;
      }
      setInquiryFeedback({
        type: 'success',
        text:
          data.message ||
          'Organization inquiry submitted! EduBridge administrators will review and send your invite code.',
      });
      setOrgName('');
      setOfficialWebsite('');
      setContactName('');
      setContactEmail('');
      setMessage('');
    } catch {
      setInquiryFeedback({
        type: 'error',
        text: 'Network error while submitting your partner inquiry.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl bg-navy p-8 text-white sm:p-10">
        <p className="text-xs font-bold uppercase tracking-widest text-gold-brand">
          For Universities, Foundations &amp; Sponsors
        </p>
        <h1 className="mt-2 font-heading text-3xl font-bold sm:text-4xl">
          Share Verified Opportunities with Ugandan Students
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300">
          Onboarded EduBridge partners receive a dedicated publishing portal to post
          scholarships directly, track featured slots, and keep deadlines accurate, while
          individual sponsors can submit single announcements for editorial review.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/partner"
            className="inline-flex items-center gap-2 rounded-xl bg-violet-brand px-5 py-3 text-xs font-semibold text-white hover:bg-violet-hover"
          >
            <KeyRound className="h-4 w-4" />
            Open Partner Portal
          </Link>
          <a
            href="#apply-partner"
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-xs font-semibold text-white hover:bg-white/15"
          >
            Apply for Partner Onboarding
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </div>

      {/* Partner Pricing Plans */}
      <section className="mt-12">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-violet-brand">
              Transparent Partner Pricing
            </p>
            <h2 className="mt-1 font-heading text-2xl font-bold text-navy sm:text-3xl">
              Plans for Every Scholarship Provider
            </h2>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm">
              Students always use EduBridge 100% free. Partner tiers support editorial link
              verification, featured homepage placements, and priority SLA reviews.
            </p>
          </div>

          <div className="inline-flex shrink-0 self-start rounded-xl border border-lavender-border bg-white p-1 text-xs font-semibold shadow-sm sm:self-auto">
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`rounded-lg px-3.5 py-2 ${
                billingCycle === 'monthly'
                  ? 'bg-navy text-white'
                  : 'text-slate-600 hover:text-navy'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('annual')}
              className={`rounded-lg px-3.5 py-2 ${
                billingCycle === 'annual'
                  ? 'bg-navy text-white'
                  : 'text-slate-600 hover:text-navy'
              }`}
            >
              Annual (2 Months Free)
            </button>
          </div>
        </div>

        <div className="mt-7 grid gap-6 md:grid-cols-3">
          {PARTNER_PRICING_PLANS.map((plan) => {
            const ugx = billingCycle === 'annual' ? plan.annualUgx : plan.monthlyUgx;
            const usd = billingCycle === 'annual' ? plan.annualUsd : plan.monthlyUsd;
            const highlighted = plan.id === 'growth_monthly';

            return (
              <div
                key={plan.id}
                className={`flex flex-col justify-between rounded-3xl border p-7 shadow-card ${
                  highlighted
                    ? 'border-violet-brand bg-lavender-surface/70'
                    : 'border-lavender-border bg-white'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-heading text-lg font-bold text-navy">
                      {plan.name}
                    </h3>
                    {plan.badge && (
                      <span className="rounded-lg bg-violet-brand px-2.5 py-1 text-[10px] font-bold uppercase text-white">
                        {plan.badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {plan.tagline}
                  </p>

                  <div className="mt-5 border-y border-lavender-border py-4">
                    <p className="font-heading text-3xl font-bold text-navy tabular-nums">
                      {formatUgx(ugx)}
                      {ugx > 0 && (
                        <span className="text-xs font-normal text-slate-500">
                          /{billingCycle === 'annual' ? 'year' : 'month'}
                        </span>
                      )}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 tabular-nums">
                      {usd === 0
                        ? 'Always free for qualifying community trusts'
                        : `Approx. $${usd}/${billingCycle === 'annual' ? 'year' : 'month'} USD · ${plan.verificationSla}`}
                    </p>
                  </div>

                  <ul className="mt-5 space-y-2.5 text-xs text-slate-700">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-violet-brand" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 flex flex-col gap-2">
                  <Link
                    to="/partner"
                    className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold ${
                      highlighted
                        ? 'bg-violet-brand text-white hover:bg-violet-hover'
                        : 'bg-navy text-white hover:bg-navy-light'
                    }`}
                  >
                    Claim Invite Code
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <a
                    href="#apply-partner"
                    onClick={() => setInterestedPlanId(plan.id)}
                    className="inline-flex items-center justify-center rounded-xl border border-lavender-border px-4 py-2.5 text-xs font-semibold text-navy hover:bg-lavender-surface"
                  >
                    Request Partner Onboarding
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {[
          {
            icon: Building2,
            title: '1. Onboard & Confirm Plan',
            text: 'Submit your organization interest below. EduBridge reviews your institution, confirms payment for paid tiers, and issues an EB-... invite code.',
          },
          {
            icon: ShieldCheck,
            title: '2. Source Verification',
            text: 'Every scholarship submitted through the Partner Portal is screened by EduBridge admins before going live with verified official Apply links.',
          },
          {
            icon: RefreshCw,
            title: '3. Manage Deadlines & Views',
            text: 'Log in to your Partner Portal to submit new intakes, read admin feedback, track listing views, and keep closing dates accurate.',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="rounded-2xl border border-lavender-border bg-white p-6 shadow-card"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-lavender-brand text-violet-brand">
                <Icon className="h-5 w-5" />
              </span>
              <h2 className="mt-4 font-heading text-base font-bold text-navy">
                {card.title}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{card.text}</p>
            </div>
          );
        })}
      </div>

      {/* Partner Onboarding Application Form */}
      <section
        id="apply-partner"
        className="mt-12 rounded-3xl border border-lavender-border bg-white p-6 shadow-card sm:p-8"
      >
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-widest text-violet-brand">
            Partner Onboarding Application
          </p>
          <h2 className="mt-1 font-heading text-2xl font-bold text-navy">
            Interested in Listing Scholarships on EduBridge?
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
            Tell our onboarding team about your organization and preferred package. Once
            approved and verified, we will issue your private Partner Portal access code.
          </p>
        </div>

        {inquiryFeedback && (
          <div
            className={`mt-5 rounded-2xl border px-4 py-3 text-xs font-semibold ${
              inquiryFeedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {inquiryFeedback.text}
          </div>
        )}

        <form onSubmit={(e) => void handleInquirySubmit(e)} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600">
                Organization Name *
              </label>
              <input
                required
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="e.g. Kampala Science Foundation"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600">
                Organization Type *
              </label>
              <select
                value={orgType}
                onChange={(e) => setOrgType(e.target.value as PartnerOrgType)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
              >
                {ORG_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600">
                Official Organization Website *
              </label>
              <input
                type="url"
                required
                value={officialWebsite}
                onChange={(e) => setOfficialWebsite(e.target.value)}
                placeholder="https://organization.org"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600">
                Contact Person Name *
              </label>
              <input
                required
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="e.g. Sarah Mugisha"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600">
                Official Contact Email *
              </label>
              <input
                type="email"
                required
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="grants@organization.org"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600">
                Preferred Package *
              </label>
              <select
                value={interestedPlanId}
                onChange={(e) => setInterestedPlanId(e.target.value as PartnerPlanId)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
              >
                {PARTNER_PRICING_PLANS.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name} (
                    {formatUgx(
                      billingCycle === 'annual' ? plan.annualUgx : plan.monthlyUgx
                    )}
                    )
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600">
                Estimated Scholarship Cycles
              </label>
              <input
                value={estimatedScholarships}
                onChange={(e) => setEstimatedScholarships(e.target.value)}
                placeholder="e.g. 4 scholarships/year"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600">
                Programme Overview / Notes
              </label>
              <input
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Brief details on your scholarships, target education levels, and billing preference"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-[11px] text-slate-500">
              Need to report a single public scholarship instead?{' '}
              <Link
                to="/report?type=new_opportunity"
                className="font-semibold text-violet-brand hover:underline"
              >
                Submit a one-off opportunity
              </Link>
              .
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-brand px-5 py-3 text-xs font-semibold text-white hover:bg-violet-hover disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              {submitting ? 'Submitting Application...' : 'Submit Partner Inquiry'}
            </button>
          </div>
        </form>
      </section>

      <div className="mt-8 rounded-2xl border border-lavender-border bg-white p-5 text-xs leading-relaxed text-slate-600">
        <strong className="text-navy">Independence Notice:</strong> Listing a publicly
        available opportunity or onboarding as a provider on EduBridge ensures accurate
        official links and deadlines; EduBridge never charges students to apply.
      </div>
    </div>
  );
}
