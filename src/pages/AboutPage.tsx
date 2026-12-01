import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  FileCheck2,
  Flag,
  Search,
  ShieldCheck,
  Target,
  XCircle,
} from 'lucide-react';

export default function AboutPage() {
  return (
    <div>
      {/* Dark Navy Story Hero */}
      <section className="bg-navy text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-7">
            <div className="flex items-center gap-3.5">
              <img
                src="/edubridge-mark.jpeg"
                alt="EduBridge logo"
                className="h-14 w-14 rounded-2xl bg-white object-contain p-1.5 shadow-sm"
              />
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-gold-brand">
                  Our Story &amp; Purpose
                </p>
                <h1 className="mt-1 font-heading text-3xl font-bold sm:text-4xl">
                  About EduBridge
                </h1>
              </div>
            </div>
            <p className="mt-3 text-sm font-semibold text-lavender-brand">
              Where Opportunity Meets Potential.
            </p>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300">
              We exist to bridge the information gap for Ugandan students—transforming
              scattered, hard-to-find scholarship announcements into clear, verified
              pathways toward higher education.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/discover"
                className="rounded-xl bg-violet-brand px-5 py-2.5 text-xs font-semibold text-white hover:bg-violet-hover"
              >
                Explore Opportunities
              </Link>
              <Link
                to="/how-it-works"
                className="rounded-xl border border-white/25 px-5 py-2.5 text-xs font-semibold text-white hover:bg-white/10"
              >
                How It Works
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-white/15 bg-white/5 p-6 backdrop-blur">
              <p className="text-xs font-bold uppercase tracking-wider text-gold-brand">
                Who We Serve
              </p>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">
                Secondary, vocational, undergraduate, and postgraduate learners across
                Kampala, Central, Western, Eastern, and Northern Uganda—plus Ugandan
                applicants pursuing international awards.
              </p>
              <div className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white">
                <ShieldCheck className="h-4 w-4 text-gold-brand" />
                100% Verified Official Channels
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 01. FOUNDATION - Mission & Vision */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-violet-brand">
              01. Foundation
            </p>
            <h2 className="mt-1 font-heading text-2xl font-bold text-navy sm:text-3xl">
              Mission &amp; Vision
            </h2>
          </div>
          <p className="max-w-md text-xs text-slate-500">
            Talent is universal, but access to reliable scholarship information is not.
            We are building the missing link for students across Uganda.
          </p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-lavender-border bg-white p-6 shadow-card">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-lavender-brand text-violet-brand">
              <Target className="h-5 w-5" />
            </span>
            <p className="mt-4 text-[10px] font-bold uppercase tracking-widest text-violet-brand">
              Our Mission
            </p>
            <h3 className="mt-1 font-heading text-lg font-bold text-navy">
              Bridging the Information Gap
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
              To empower Ugandan students by centralizing verified scholarships,
              educational grants, and bursaries in one accessible platform—eliminating
              confusion, broken links, and predatory misinformation.
            </p>
          </div>

          <div className="rounded-2xl border border-lavender-border bg-white p-6 shadow-card">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold-soft text-amber-700">
              <Eye className="h-5 w-5" />
            </span>
            <p className="mt-4 text-[10px] font-bold uppercase tracking-widest text-amber-700">
              Our Vision
            </p>
            <h3 className="mt-1 font-heading text-lg font-bold text-navy">
              Equal Access to Academic Futures
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
              A Uganda where no deserving student misses a life-changing educational
              opportunity simply because they did not know it existed or could not verify
              official requirements.
            </p>
          </div>
        </div>
      </section>

      {/* 02. RADICAL TRANSPARENCY */}
      <section className="border-y border-lavender-border bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-widest text-violet-brand">
            02. Radical Transparency
          </p>
          <h2 className="mt-1 font-heading text-2xl font-bold text-navy sm:text-3xl">
            What EduBridge Does — and Doesn&apos;t Do
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Trust is the cornerstone of our platform. Every student, parent, and educator
            should understand our exact role in the scholarship journey.
          </p>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="rounded-3xl border border-lavender-border bg-lavender-surface p-6 sm:p-8">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 font-heading text-base font-bold text-navy">
                  <CheckCircle2 className="h-5 w-5 text-violet-brand" />
                  What EduBridge Does
                </span>
                <span className="rounded-lg bg-white px-2.5 py-1 text-[10px] font-bold uppercase text-violet-brand">
                  Our Role
                </span>
              </div>
              <div className="mt-5 space-y-3">
                {[
                  {
                    title: 'Curates Verified Opportunities',
                    desc: 'We research and list scholarships, bursaries, and grants from reputable universities, foundations, and government bodies.',
                  },
                  {
                    title: 'Simplifies Eligibility',
                    desc: 'We summarize dense requirements into clear, scannable criteria and document checklists.',
                  },
                  {
                    title: 'Directs Students to Official Channels',
                    desc: 'Every active listing links directly to the official scholarship provider portal so you apply safely.',
                  },
                ].map((item) => (
                  <div key={item.title} className="rounded-2xl bg-white p-4 shadow-sm">
                    <h3 className="text-xs font-bold text-navy">{item.title}</h3>
                    <p className="mt-1 text-xs text-slate-600">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl bg-navy p-6 text-white sm:p-8">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 font-heading text-base font-bold">
                  <XCircle className="h-5 w-5 text-gold-brand" />
                  What EduBridge Doesn&apos;t Do
                </span>
                <span className="rounded-lg bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase text-gold-brand">
                  Clear Boundaries
                </span>
              </div>
              <div className="mt-5 space-y-3">
                {[
                  {
                    title: 'Does NOT Award Scholarships',
                    desc: 'EduBridge is an information bridge, not a funding body. We do not issue grants or sponsor students directly.',
                  },
                  {
                    title: 'Does NOT Charge Application Fees',
                    desc: 'Browsing EduBridge is 100% free. Never pay mobile money or processing fees to access listings.',
                  },
                  {
                    title: 'Does NOT Decide Who Receives Funding',
                    desc: 'All selection decisions, interviews, and award criteria are managed exclusively by official scholarship providers.',
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-white/10 bg-white/5 p-4"
                  >
                    <h3 className="text-xs font-bold text-white">{item.title}</h3>
                    <p className="mt-1 text-xs text-slate-300">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 03. THE PROCESS */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <p className="text-xs font-bold uppercase tracking-widest text-violet-brand">
          03. The Process
        </p>
        <h2 className="mt-1 font-heading text-2xl font-bold text-navy sm:text-3xl">
          How EduBridge Works
        </h2>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              num: '01',
              icon: Search,
              title: 'Discover',
              text: 'Browse curated scholarships filtered by study level, field, and location.',
            },
            {
              num: '02',
              icon: ShieldCheck,
              title: 'Verify',
              text: 'Review official eligibility criteria, deadlines, and verification dates.',
            },
            {
              num: '03',
              icon: FileCheck2,
              title: 'Prepare',
              text: 'Use document checklists to ready transcripts, IDs, and references.',
            },
            {
              num: '04',
              icon: ExternalLink,
              title: 'Apply Officially',
              text: 'Click through directly to the official provider website to apply.',
            },
          ].map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.num}
                className="rounded-2xl border border-lavender-border bg-white p-5 shadow-card"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-lavender-brand text-violet-brand">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="font-heading text-xl font-bold tabular-nums text-slate-200">
                    {s.num}
                  </span>
                </div>
                <h3 className="mt-4 font-heading text-sm font-bold text-navy">{s.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{s.text}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-12 flex flex-col justify-between gap-6 rounded-3xl bg-navy p-8 text-white sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-gold-brand">
              Take the Next Step
            </p>
            <h2 className="mt-1 font-heading text-2xl font-bold">
              Ready to find your next opportunity?
            </h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/discover"
              className="rounded-xl bg-violet-brand px-5 py-3 text-xs font-semibold text-white hover:bg-violet-hover"
            >
              Browse Scholarships
            </Link>
            <Link
              to="/report"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 px-5 py-3 text-xs font-semibold text-white hover:bg-white/10"
            >
              <Flag className="h-3.5 w-3.5" />
              Report Outdated Listing
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
