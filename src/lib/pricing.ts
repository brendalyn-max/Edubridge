import type { PartnerPlanId } from './types.ts';

export interface PartnerPricingPlan {
  id: PartnerPlanId;
  name: string;
  tagline: string;
  badge?: string;
  monthlyUgx: number;
  annualUgx: number;
  monthlyUsd: number;
  annualUsd: number;
  maxActiveListings: number | null;
  featuredSlots: number;
  verificationSla: string;
  features: string[];
}

export const PARTNER_PRICING_PLANS: PartnerPricingPlan[] = [
  {
    id: 'community_free',
    name: 'Community Starter',
    tagline: 'For public ministries, local NGOs & community scholarship trusts',
    monthlyUgx: 0,
    annualUgx: 0,
    monthlyUsd: 0,
    annualUsd: 0,
    maxActiveListings: 3,
    featuredSlots: 0,
    verificationSla: '48-hour editorial review',
    features: [
      'Up to 3 active scholarship listings per cycle',
      'Direct verified links to your official application portal',
      'Included in Discover search & 30-day student deadline digests',
      'Partner self-service dashboard for deadline updates',
    ],
  },
  {
    id: 'growth_monthly',
    name: 'Institutional Growth',
    tagline: 'For universities, corporate foundations & regional fellowship teams',
    badge: 'Most Popular',
    monthlyUgx: 350000,
    annualUgx: 3500000,
    monthlyUsd: 95,
    annualUsd: 950,
    maxActiveListings: 15,
    featuredSlots: 2,
    verificationSla: '24-hour priority review',
    features: [
      'Up to 15 active scholarship & grant listings',
      '2 Featured Homepage & category spotlight slots',
      'Priority 24-hour editorial verification & link checks',
      'Inclusion in AI Student Profile Recommendations',
    ],
  },
  {
    id: 'enterprise_annual',
    name: 'Enterprise & Donor Network',
    tagline: 'For multi-campus institutions, embassies & international agencies',
    badge: 'Full Access',
    monthlyUgx: 950000,
    annualUgx: 9500000,
    monthlyUsd: 260,
    annualUsd: 2600,
    maxActiveListings: null,
    featuredSlots: 5,
    verificationSla: 'Same-day priority review',
    features: [
      'Unlimited active scholarship & fellowship listings',
      '5 Featured Homepage spotlight slots across intakes',
      'Same-day verification + live Google Search cycle checks',
      'Dedicated onboarding support & multi-intake scheduling',
    ],
  },
];

export function getPartnerPlan(planId: PartnerPlanId): PartnerPricingPlan {
  return (
    PARTNER_PRICING_PLANS.find((p) => p.id === planId) ?? PARTNER_PRICING_PLANS[0]
  );
}

export function formatUgx(amount: number): string {
  if (amount === 0) return 'UGX 0';
  return `UGX ${amount.toLocaleString('en-UG')}`;
}
