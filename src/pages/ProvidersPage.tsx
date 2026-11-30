import { Link } from 'react-router-dom';
import { ArrowRight, Building2, RefreshCw, ShieldCheck } from 'lucide-react';

export default function ProvidersPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl bg-navy p-8 text-white sm:p-10">
        <p className="text-xs font-bold uppercase tracking-widest text-gold-brand">
          For Universities, Foundations &amp; Sponsors
        </p>
        <h1 className="mt-2 font-heading text-3xl font-bold sm:text-4xl">
          Share Verified Opportunities with Ugandan Students
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300">
          Scholarship providers can submit official announcements or request updates to
          existing listings so students always receive accurate deadlines and direct links
          to your official portal.
        </p>
        <div className="mt-6">
          <Link
            to="/report?type=new_opportunity"
            className="inline-flex items-center gap-2 rounded-xl bg-violet-brand px-5 py-3 text-xs font-semibold text-white hover:bg-violet-hover"
          >
            Submit an Opportunity for Review
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {[
          {
            icon: Building2,
            title: '1. Submit Official Details',
            text: 'Provide your scholarship title, official organization website, direct application portal URL, eligibility criteria, and closing date.',
          },
          {
            icon: ShieldCheck,
            title: '2. Source Verification',
            text: 'Our editorial team reviews every submission and verifies official domain URLs before publishing. Unverified submissions are never auto-published.',
          },
          {
            icon: RefreshCw,
            title: '3. Request Updates Anytime',
            text: 'Need to extend a deadline, mark a cohort closed, or update application links? Use our reporting form with your institutional contact email.',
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
        available opportunity on EduBridge does not imply a formal endorsement or official
        partnership unless explicitly stated by the provider.
      </div>
    </div>
  );
}
