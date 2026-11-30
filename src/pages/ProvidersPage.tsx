import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  KeyRound,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { formatUgx, PARTNER_PRICING_PLANS } from '../lib/pricing.ts';

export default function ProvidersPage() {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');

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
          <Link
            to="/report?type=new_opportunity"
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-xs font-semibold text-white hover:bg-white/15"
          >
            Submit One-Off Opportunity
            <ArrowRight className="h-4 w-4" />
          </Link>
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
                  <Link
                    to={`/report?type=new_opportunity`}
                    className="inline-flex items-center justify-center rounded-xl border border-lavender-border px-4 py-2.5 text-xs font-semibold text-navy hover:bg-lavender-surface"
                  >
                    Request Partner Onboarding
                  </Link>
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
            title: '1. Onboard & Claim Code',
            text: 'EduBridge admins issue your organization an EB-... invite code linked to your chosen pricing plan and listing quota.',
          },
          {
            icon: ShieldCheck,
            title: '2. Source Verification',
            text: 'Every scholarship added through the Partner Portal is screened by our editorial team before its official Apply link unlocks for students.',
          },
          {
            icon: RefreshCw,
            title: '3. Update Deadlines Anytime',
            text: 'Log in to your Partner Portal to extend intake closing dates, mark past cycles expired, or upgrade featured homepage slots.',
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

      <div className="mt-8 rounded-2xl border border-lavender-border bg-white p-5 text-xs leading-relaxed text-slate-600">
        <strong className="text-navy">Independence Notice:</strong> Listing a publicly
        available opportunity or onboarding as a provider on EduBridge ensures accurate
        official links and deadlines; EduBridge never charges students to apply.
      </div>
    </div>
  );
}
