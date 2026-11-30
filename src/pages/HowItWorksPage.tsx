import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink, FileText, Search, ShieldCheck } from 'lucide-react';

export default function HowItWorksPage() {
  const steps = [
    {
      num: '01',
      icon: Search,
      title: 'Discover Opportunities',
      detail:
        'Use the Discover Scholarships directory to search by keyword or filter by education level (Secondary, Diploma/Vocational, Undergraduate, Postgraduate), field of study, region in Uganda, funding type, and deadline.',
    },
    {
      num: '02',
      icon: FileText,
      title: 'Explore Scholarship Requirements',
      detail:
        'Open any scholarship detail page to review eligibility criteria, benefits, funding coverage, required documents, and whether the opportunity is currently open, upcoming, or closed.',
    },
    {
      num: '03',
      icon: ShieldCheck,
      title: 'Confirm Eligibility Using Official Information',
      detail:
        'Before applying, cross-check the latest official call notice on the provider’s website—especially deadlines, document formats, and degree classifications—to ensure nothing has changed.',
    },
    {
      num: '04',
      icon: ExternalLink,
      title: 'Apply Through the Official Provider Website',
      detail:
        'Click "Apply on Official Website" to leave EduBridge and go directly to the scholarship provider’s official portal. EduBridge never hosts application forms or processes awards.',
    },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="text-center">
        <p className="text-xs font-bold uppercase tracking-widest text-violet-brand">
          Step-by-Step Guide
        </p>
        <h1 className="mt-2 font-heading text-3xl font-bold text-navy sm:text-4xl">
          How EduBridge Works
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-600">
          EduBridge is built to help Ugandan students discover legitimate scholarships
          faster. Scholarship providers handle all applications, shortlisting, and
          selection independently.
        </p>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {steps.map((step) => {
          const Icon = step.icon;
          return (
            <div
              key={step.num}
              className="rounded-3xl border border-lavender-border bg-white p-6 shadow-card"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-lavender-brand text-violet-brand">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="font-heading text-2xl font-bold tabular-nums text-slate-200">
                  {step.num}
                </span>
              </div>
              <h2 className="mt-4 font-heading text-lg font-bold text-navy">
                {step.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.detail}</p>
            </div>
          );
        })}
      </div>

      <div className="mt-10 rounded-2xl border border-amber-200 bg-gold-soft p-5 text-xs leading-relaxed text-amber-950">
        <strong>Disclaimer:</strong> EduBridge does not guarantee funding, charge listing
        or application fees, or mediate scholarship decisions. Always verify final terms
        on the official provider portal.
      </div>

      <div className="mt-8 text-center">
        <Link
          to="/discover"
          className="inline-flex items-center gap-2 rounded-xl bg-violet-brand px-6 py-3 text-sm font-semibold text-white hover:bg-violet-hover"
        >
          Start Discovering Scholarships
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
