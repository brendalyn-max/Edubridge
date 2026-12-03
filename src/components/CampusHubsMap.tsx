import { useMemo, useState } from 'react';
import {
  Building2,
  ExternalLink,
  MapPin,
  Navigation,
  Phone,
  Search,
} from 'lucide-react';

type HubCategory = 'all' | 'university' | 'government' | 'study_hub';

interface CampusHubItem {
  id: string;
  name: string;
  category: Exclude<HubCategory, 'all'>;
  categoryLabel: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  website: string;
  phone?: string;
  notes: string;
}

const UGANDA_HUBS: CampusHubItem[] = [
  {
    id: 'mak',
    name: 'Makerere University (Main Campus)',
    category: 'university',
    categoryLabel: 'Public University',
    city: 'Kampala',
    address: 'University Rd, Makerere Hill, Kampala, Uganda',
    lat: 0.3349,
    lng: 32.5675,
    website: 'https://www.mak.ac.ug/',
    phone: '+256 414 532631',
    notes: 'Academic Registrar, Senate Building & Mastercard Foundation Scholars office.',
  },
  {
    id: 'kyu',
    name: 'Kyambogo University',
    category: 'university',
    categoryLabel: 'Public University',
    city: 'Kampala',
    address: 'Kyambogo Hill, Jinja Rd, Kampala, Uganda',
    lat: 0.3504,
    lng: 32.6285,
    website: 'https://kyu.ac.ug/',
    phone: '+256 414 285001',
    notes: 'Engineering, Education, Vocational Studies & Student Admissions Office.',
  },
  {
    id: 'mubs',
    name: 'Makerere University Business School (MUBS)',
    category: 'university',
    categoryLabel: 'Public Tertiary Institution',
    city: 'Kampala',
    address: 'Plot M118 Port Bell Rd, Nakawa, Kampala, Uganda',
    lat: 0.3282,
    lng: 32.6164,
    website: 'https://mubs.ac.ug/',
    notes: 'Business, Economics, Entrepreneurship & Undergraduate Admissions.',
  },
  {
    id: 'must',
    name: 'Mbarara University of Science & Technology (MUST)',
    category: 'university',
    categoryLabel: 'Public University',
    city: 'Mbarara',
    address: 'Mbarara-Kabale Rd, Mbarara, Western Uganda',
    lat: -0.6164,
    lng: 30.6565,
    website: 'https://www.must.ac.ug/',
    notes: 'Medicine, Health Sciences, Applied Sciences & DAAD partner campus.',
  },
  {
    id: 'gulu',
    name: 'Gulu University',
    category: 'university',
    categoryLabel: 'Public University',
    city: 'Gulu',
    address: 'Laroo Division, Gulu City, Northern Uganda',
    lat: 2.7878,
    lng: 32.3168,
    website: 'https://gu.ac.ug/',
    notes: 'RUFORUM TAGDev 2.0 partner campus, Agriculture & Medicine.',
  },
  {
    id: 'busitema',
    name: 'Busitema University',
    category: 'university',
    categoryLabel: 'Public University',
    city: 'Tororo / Eastern',
    address: 'Jinja-Malaba Rd, Busitema, Eastern Uganda',
    lat: 0.5458,
    lng: 34.0189,
    website: 'https://busitema.ac.ug/',
    notes: 'Agricultural Mechanisation, Engineering & Science programmes.',
  },
  {
    id: 'ucu',
    name: 'Uganda Christian University (UCU)',
    category: 'university',
    categoryLabel: 'Chartered Private University',
    city: 'Mukono',
    address: 'Bishop Tucker Rd, Mukono, Central Uganda',
    lat: 0.3563,
    lng: 32.7406,
    website: 'https://ucu.ac.ug/',
    notes: 'Law, Journalism, Engineering & Merit/Financial Aid Office.',
  },
  {
    id: 'moes',
    name: 'Ministry of Education & Sports (MoES) — Scholarships Desk',
    category: 'government',
    categoryLabel: 'Government Ministry',
    city: 'Kampala',
    address: 'Embassy House, King George VI Way, Kampala, Uganda',
    lat: 0.3143,
    lng: 32.5825,
    website: 'https://www.education.go.ug/scholarships/',
    notes: 'Central Scholarships Committee & Bilateral Government Scholarship inquiries.',
  },
  {
    id: 'hesfb',
    name: "Higher Education Students' Financing Board (HESFB)",
    category: 'government',
    categoryLabel: 'Student Financing Secretariat',
    city: 'Kampala',
    address: 'Plot 1 Lourdel Rd, Nakasero, Kampala, Uganda',
    lat: 0.3247,
    lng: 32.5787,
    website: 'https://www.hesfb.go.ug/',
    notes: 'Government student loan scheme & STEM/Health tuition financing desk.',
  },
  {
    id: 'uneb',
    name: 'Uganda National Examinations Board (UNEB)',
    category: 'study_hub',
    categoryLabel: 'Certification & Equivalence',
    city: 'Kampala',
    address: 'Ntinda, Kampala, Uganda',
    lat: 0.3519,
    lng: 32.6132,
    website: 'https://uneb.ac.ug/',
    notes: 'UCE / UACE results verification & academic certificate certification.',
  },
  {
    id: 'kccalib',
    name: 'National Library of Uganda',
    category: 'study_hub',
    categoryLabel: 'Public Study & Research Hub',
    city: 'Kampala',
    address: 'Plot 36 Buganda Rd, Kampala, Uganda',
    lat: 0.3195,
    lng: 32.5748,
    website: 'https://www.nlu.go.ug/',
    notes: 'Free study reading space, research access & academic reference library.',
  },
];

const CATEGORY_FILTERS: Array<{ id: HubCategory; label: string }> = [
  { id: 'all', label: 'All Hubs' },
  { id: 'university', label: 'Universities' },
  { id: 'government', label: 'MoES & Loans' },
  { id: 'study_hub', label: 'Certification & Libraries' },
];

export default function CampusHubsMap() {
  const [searchInput, setSearchInput] = useState('');
  const [category, setCategory] = useState<HubCategory>('all');
  const [selectedId, setSelectedId] = useState<string>(UGANDA_HUBS[0].id);

  const filteredHubs = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    return UGANDA_HUBS.filter((hub) => {
      if (category !== 'all' && hub.category !== category) return false;
      if (!q) return true;
      return (
        hub.name.toLowerCase().includes(q) ||
        hub.city.toLowerCase().includes(q) ||
        hub.address.toLowerCase().includes(q) ||
        hub.notes.toLowerCase().includes(q)
      );
    });
  }, [searchInput, category]);

  const selectedHub =
    filteredHubs.find((h) => h.id === selectedId) ?? filteredHubs[0] ?? UGANDA_HUBS[0];

  const bboxDelta = 0.035;
  const osmEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${(
    selectedHub.lng - bboxDelta
  ).toFixed(4)}%2C${(selectedHub.lat - bboxDelta).toFixed(4)}%2C${(
    selectedHub.lng + bboxDelta
  ).toFixed(4)}%2C${(selectedHub.lat + bboxDelta).toFixed(4)}&layer=mapnik&marker=${selectedHub.lat.toFixed(4)}%2C${selectedHub.lng.toFixed(4)}`;

  const osmDirectionsUrl = `https://www.openstreetmap.org/?mlat=${selectedHub.lat}&mlon=${selectedHub.lng}#map=15/${selectedHub.lat}/${selectedHub.lng}`;

  return (
    <div className="space-y-5">
      {/* Search & Category Controls */}
      <div className="rounded-3xl border border-lavender-border bg-white p-5 shadow-card">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search Ugandan universities, Kampala, Mbarara, Gulu, MoES, HESFB, UNEB..."
              aria-label="Search Ugandan universities and education hubs"
              className="w-full rounded-xl border border-lavender-border bg-lavender-surface py-2.5 pl-10 pr-4 text-xs text-navy placeholder:text-slate-400 focus:border-violet-brand focus:bg-white focus:outline-none sm:text-sm"
            />
          </div>
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              className="rounded-xl border border-lavender-border bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:border-violet-brand"
            >
              Clear
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {CATEGORY_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setCategory(f.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                category === f.id
                  ? 'bg-navy text-white'
                  : 'border border-lavender-border bg-lavender-surface text-slate-700 hover:border-violet-brand hover:text-violet-brand'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Map + Directory Split */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 overflow-hidden rounded-3xl border border-lavender-border bg-white shadow-card lg:col-span-7">
          <div className="h-[380px] w-full sm:h-[460px]">
            <iframe
              title={`Map of ${selectedHub.name}`}
              src={osmEmbedUrl}
              className="h-full w-full border-0"
              loading="lazy"
            />
          </div>
          <div className="flex flex-col justify-between gap-3 border-t border-lavender-border bg-lavender-surface p-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-bold text-navy">{selectedHub.name}</p>
              <p className="text-[11px] text-slate-600">{selectedHub.address}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={osmDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-xl border border-lavender-border bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:border-violet-brand"
              >
                <Navigation className="h-3.5 w-3.5 text-violet-brand" />
                Open Map
              </a>
              <a
                href={selectedHub.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-xl bg-violet-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-hover"
              >
                Official Site
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>

        <aside className="flex max-h-[540px] min-w-0 flex-col rounded-3xl border border-lavender-border bg-white p-5 shadow-card lg:col-span-5">
          <div className="flex items-center justify-between gap-2 border-b border-lavender-border pb-3">
            <div>
              <h2 className="font-heading text-sm font-bold text-navy">
                Uganda Campus &amp; Education Hubs
              </h2>
              <p className="text-[11px] text-slate-500">
                Free OpenStreetMap Directory · No API fees
              </p>
            </div>
            <span className="rounded-lg bg-lavender-brand px-2.5 py-1 text-[11px] font-bold tabular-nums text-violet-brand">
              {filteredHubs.length} hub{filteredHubs.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto pr-1">
            {filteredHubs.length === 0 ? (
              <div className="rounded-2xl border border-lavender-border bg-lavender-surface p-6 text-center text-xs text-slate-600">
                No locations matched your search. Clear filters to view all Uganda hubs.
              </div>
            ) : (
              filteredHubs.map((hub) => {
                const isSelected = hub.id === selectedHub.id;
                return (
                  <div
                    key={hub.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedId(hub.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(hub.id);
                      }
                    }}
                    className={`cursor-pointer rounded-2xl border p-3.5 transition ${
                      isSelected
                        ? 'border-violet-brand bg-lavender-brand/50 shadow-sm'
                        : 'border-lavender-border bg-white hover:border-violet-brand/40 hover:bg-lavender-surface/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-heading text-xs font-bold text-navy sm:text-sm">
                          {hub.name}
                        </p>
                        <p className="mt-0.5 text-[11px] font-medium text-violet-brand">
                          {hub.categoryLabel} · {hub.city}
                        </p>
                      </div>
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-violet-brand" />
                    </div>

                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">
                      {hub.notes}
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px]">
                      <a
                        href={hub.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 font-semibold text-violet-brand hover:underline"
                      >
                        <Building2 className="h-3 w-3" />
                        Website
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                      {hub.phone && (
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          <Phone className="h-3 w-3 text-slate-400" />
                          {hub.phone}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
