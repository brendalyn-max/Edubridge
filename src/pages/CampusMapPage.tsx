import { Link } from 'react-router-dom';
import { Compass, MapPin, ShieldCheck } from 'lucide-react';
import CampusHubsMap from '../components/CampusHubsMap.tsx';

export default function CampusMapPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-violet-brand">
            <MapPin className="h-3.5 w-3.5" />
            Google Maps Platform · Uganda &amp; Regional Hubs
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold text-navy sm:text-3xl">
            Universities, Study Centres &amp; Scholarship Offices
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Locate Ugandan universities, public libraries, exam certification centres, and
            education ministry offices powered by live Google Places data.
          </p>
        </div>

        <Link
          to="/discover"
          className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-lavender-border bg-white px-4 py-2.5 text-xs font-semibold text-navy shadow-sm transition hover:bg-lavender-surface"
        >
          <Compass className="h-4 w-4 text-violet-brand" />
          Browse Scholarships
        </Link>
      </div>

      <div className="mt-6">
        <CampusHubsMap />
      </div>

      <div className="mt-6 flex items-start gap-3 rounded-2xl border border-lavender-border bg-white p-4 text-xs text-slate-600 shadow-card">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
        <p className="leading-relaxed">
          Always confirm in-person document verification hours and scholarship submission
          procedures on each institution&apos;s official website before travelling.
        </p>
      </div>
    </div>
  );
}
