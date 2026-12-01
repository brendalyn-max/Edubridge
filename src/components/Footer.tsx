import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="bg-navy text-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-center">
          <div>
            <Link
              to="/"
              className="inline-flex items-center rounded-2xl bg-white px-3.5 py-2 shadow-sm transition hover:opacity-95"
            >
              <img
                src="/edubridge-logo.jpeg"
                alt="EduBridge — Where Opportunity Meets Potential"
                className="h-11 w-auto object-contain"
              />
            </Link>
            <p className="mt-3 text-sm text-slate-300">
              Verified scholarship pathways for Ugandan students.
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-300"
          >
            <Link to="/" className="transition-colors hover:text-white">
              Home
            </Link>
            <Link to="/discover" className="transition-colors hover:text-white">
              Discover Scholarships
            </Link>
            <Link to="/campus-map" className="transition-colors hover:text-white">
              Campus Map
            </Link>
            <Link to="/how-it-works" className="transition-colors hover:text-white">
              How It Works
            </Link>
            <Link to="/about" className="transition-colors hover:text-white">
              About Us
            </Link>
            <Link to="/providers" className="transition-colors hover:text-white">
              For Providers &amp; Pricing
            </Link>
            <Link to="/partner" className="transition-colors hover:text-white">
              Partner Portal
            </Link>
            <Link to="/admin" className="transition-colors hover:text-white">
              Admin Console
            </Link>
            <Link to="/report" className="transition-colors hover:text-white">
              Report an Opportunity
            </Link>
          </nav>
        </div>

        <div className="mt-10 flex flex-col justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p className="max-w-2xl leading-relaxed">
            EduBridge helps students find opportunities and directs them to official
            application channels. It does not award scholarships or decide who deserves
            funding. Always confirm final eligibility and deadlines on the provider&apos;s
            official website.
          </p>
          <p className="shrink-0">© {new Date().getFullYear()} EduBridge. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
