import { useCallback, useEffect, useRef, useState } from 'react';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Building2,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Search,
  Star,
} from 'lucide-react';

interface PlaceAttribution {
  provider: string | null;
  providerURI: string | null;
}

interface PlaceResultItem {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: google.maps.LatLngLiteral;
  businessStatus: string | null;
  primaryTypeDisplayName: string | null;
  websiteURI: string | null;
  nationalPhoneNumber: string | null;
  rating: number | null;
  userRatingCount: number | null;
  attributions: PlaceAttribution[];
}

const DEFAULT_UGANDA_CENTER: google.maps.LatLngLiteral = {
  lat: 0.3476,
  lng: 32.5825,
};

const QUICK_SEARCH_PRESETS = [
  { label: 'Kampala Universities', query: 'Universities in Kampala Uganda' },
  { label: 'Mbarara & Western', query: 'Universities in Mbarara Uganda' },
  { label: 'Gulu & Northern', query: 'Universities in Gulu Uganda' },
  { label: 'Education Ministries & Offices', query: 'Ministry of Education Uganda Kampala' },
  { label: 'Study Libraries & Centres', query: 'Public libraries in Kampala Uganda' },
  { label: 'Embassies & Cultural Hubs', query: 'Embassies and cultural centers in Kampala Uganda' },
];

function isQuotaError(err: unknown): boolean {
  if (!err) return false;
  const text =
    err instanceof Error
      ? `${err.name} ${err.message}`
      : typeof err === 'object'
        ? JSON.stringify(err)
        : String(err);
  return (
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('429') ||
    text.includes('QuotaExceeded') ||
    text.includes('quota')
  );
}

function formatBusinessStatus(status: string | null): string | null {
  if (!status) return null;
  if (status === 'OPERATIONAL') return 'Operational';
  if (status === 'CLOSED_TEMPORARILY') return 'Temporarily Closed';
  if (status === 'CLOSED_PERMANENTLY') return 'Permanently Closed';
  return status.replace(/_/g, ' ');
}

function CampusMapExplorerInner() {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const coreLib = useMapsLibrary('core');
  const apiStatus = useApiLoadingStatus();

  const [searchInput, setSearchInput] = useState('Universities in Kampala Uganda');
  const [activeQuery, setActiveQuery] = useState('Universities in Kampala Uganda');
  const [places, setPlaces] = useState<PlaceResultItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const markerElementsRef = useRef<
    Record<string, google.maps.marker.AdvancedMarkerElement | null>
  >({});
  const initialSearchDoneRef = useRef(false);

  const runTextSearch = useCallback(
    async (queryText: string) => {
      const trimmed = queryText.trim();
      if (!trimmed || !placesLib) return;

      setSearching(true);
      setSearchError(null);
      setActiveQuery(trimmed);

      try {
        const request: google.maps.places.SearchByTextRequest = {
          textQuery: trimmed,
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'businessStatus',
            'primaryTypeDisplayName',
            'websiteURI',
            'nationalPhoneNumber',
            'rating',
            'userRatingCount',
          ],
          region: 'ug',
          language: 'en',
          maxResultCount: 10,
        };

        const { places: rawPlaces } = await placesLib.Place.searchByText(request);
        const mapped: PlaceResultItem[] = [];

        for (const p of rawPlaces ?? []) {
          if (!p.location) continue;
          const locJson = p.location.toJSON();
          mapped.push({
            id: p.id,
            displayName: p.displayName ?? 'Verified Location',
            formattedAddress: p.formattedAddress ?? 'Address unavailable',
            location: { lat: locJson.lat, lng: locJson.lng },
            businessStatus: p.businessStatus ?? null,
            primaryTypeDisplayName: p.primaryTypeDisplayName ?? null,
            websiteURI: p.websiteURI ?? null,
            nationalPhoneNumber: p.nationalPhoneNumber ?? null,
            rating: typeof p.rating === 'number' ? p.rating : null,
            userRatingCount:
              typeof p.userRatingCount === 'number' ? p.userRatingCount : null,
            attributions: Array.isArray(p.attributions)
              ? p.attributions.map((a: google.maps.places.Attribution) => ({
                  provider: a.provider ?? null,
                  providerURI: a.providerURI ?? null,
                }))
              : [],
          });
        }

        setPlaces(mapped);
        setSelectedId(mapped[0]?.id ?? null);

        if (map && coreLib && mapped.length > 0) {
          const bounds = new coreLib.LatLngBounds();
          for (const item of mapped) {
            bounds.extend(item.location);
          }
          map.fitBounds(bounds, 56);
        }
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setSearchError(
          'Unable to fetch location results right now. Please try another search or retry shortly.'
        );
      } finally {
        setSearching(false);
      }
    },
    [placesLib, map, coreLib]
  );

  useEffect(() => {
    if (placesLib && map && !initialSearchDoneRef.current) {
      initialSearchDoneRef.current = true;
      void runTextSearch('Universities in Kampala Uganda');
    }
  }, [placesLib, map, runTextSearch]);

  const selectedPlace = places.find((p) => p.id === selectedId) ?? null;

  const focusPlace = (place: PlaceResultItem) => {
    setSelectedId(place.id);
    if (map) {
      map.panTo(place.location);
      const currentZoom = map.getZoom() ?? 12;
      if (currentZoom < 14) {
        map.setZoom(14);
      }
    }
  };

  if (
    apiStatus === APILoadingStatus.FAILED ||
    apiStatus === APILoadingStatus.AUTH_FAILURE
  ) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
        <AlertTriangle className="mx-auto h-8 w-8 text-amber-700" />
        <h2 className="mt-3 font-heading text-lg font-bold text-navy">
          Map service could not be loaded
        </h2>
        <p className="mt-1.5 text-xs text-slate-700 sm:text-sm">
          Please check your network connection or API key permissions and reload the page.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Search & Preset Controls */}
      <div className="rounded-2xl border border-lavender-border bg-white p-4 shadow-card sm:p-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runTextSearch(searchInput);
          }}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <div className="flex flex-1 items-center gap-2.5 rounded-xl border border-lavender-border bg-lavender-surface px-3.5 py-2.5 focus-within:border-violet-brand focus-within:bg-white">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              aria-label="Search Ugandan universities, scholarship offices, and study hubs"
              placeholder="Search Ugandan universities, libraries, exam centres, or scholarship offices..."
              className="w-full bg-transparent text-xs text-navy placeholder:text-slate-400 focus:outline-none sm:text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={searching || !placesLib}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-violet-brand px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-violet-hover disabled:opacity-60"
          >
            {searching ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Searching...
              </>
            ) : (
              <>
                <Navigation className="h-4 w-4" />
                Find Locations
              </>
            )}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK_SEARCH_PRESETS.map((preset) => (
            <button
              key={preset.query}
              type="button"
              onClick={() => {
                setSearchInput(preset.query);
                void runTextSearch(preset.query);
              }}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                activeQuery === preset.query
                  ? 'border-violet-brand bg-lavender-brand text-violet-brand'
                  : 'border-lavender-border bg-lavender-surface text-slate-700 hover:border-violet-brand/50 hover:text-navy'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {searchError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700"
        >
          {searchError}
        </div>
      )}

      {/* Map + Live Results Panel */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="overflow-hidden rounded-3xl border border-lavender-border bg-white shadow-card lg:col-span-8">
          <div className="h-[460px] w-full lg:h-[540px]">
            <GoogleMap
              defaultCenter={DEFAULT_UGANDA_CENTER}
              defaultZoom={12}
              mapId="DEMO_MAP_ID"
              gestureHandling="greedy"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              onClick={() => setSelectedId(null)}
              style={{ width: '100%', height: '100%' }}
            >
              {places.map((place, index) => {
                const isSelected = place.id === selectedId;
                return (
                  <AdvancedMarker
                    key={place.id}
                    ref={(el) => {
                      markerElementsRef.current[place.id] = el;
                    }}
                    position={place.location}
                    title={place.displayName}
                    onClick={() => focusPlace(place)}
                  >
                    <Pin
                      background={isSelected ? '#081648' : '#5414DF'}
                      borderColor={isSelected ? '#F59E0B' : '#420EB5'}
                      glyphColor="#FFFFFF"
                      scale={isSelected ? 1.2 : 1}
                    >
                      <span className="text-[11px] font-bold">{index + 1}</span>
                    </Pin>
                  </AdvancedMarker>
                );
              })}

              {selectedPlace && markerElementsRef.current[selectedPlace.id] && (
                <InfoWindow
                  anchor={markerElementsRef.current[selectedPlace.id]}
                  maxWidth={280}
                  onCloseClick={() => setSelectedId(null)}
                >
                  <div className="p-1 text-left">
                    <p className="font-heading text-sm font-bold text-navy">
                      {selectedPlace.displayName}
                    </p>
                    {selectedPlace.primaryTypeDisplayName && (
                      <p className="mt-0.5 text-[11px] font-semibold text-violet-brand">
                        {selectedPlace.primaryTypeDisplayName}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-slate-600">
                      {selectedPlace.formattedAddress}
                    </p>
                    {selectedPlace.rating !== null && (
                      <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        {selectedPlace.rating.toFixed(1)}
                        {selectedPlace.userRatingCount !== null &&
                          ` (${selectedPlace.userRatingCount.toLocaleString()})`}
                      </p>
                    )}
                    {selectedPlace.websiteURI && (
                      <div className="mt-2">
                        <a
                          href={selectedPlace.websiteURI}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-violet-brand hover:underline"
                        >
                          Official Website
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>
          </div>
        </div>

        {/* Results Sidebar */}
        <aside className="flex flex-col rounded-3xl border border-lavender-border bg-white p-5 shadow-card lg:col-span-4 lg:h-[540px]">
          <div className="flex items-center justify-between gap-2 border-b border-lavender-border pb-3">
            <div>
              <h2 className="font-heading text-sm font-bold text-navy">
                Locations Found
              </h2>
              <p className="text-[11px] text-slate-500">
                Live results for &ldquo;{activeQuery}&rdquo;
              </p>
            </div>
            <span className="rounded-lg bg-lavender-brand px-2.5 py-1 text-xs font-bold tabular-nums text-violet-brand">
              {places.length}
            </span>
          </div>

          <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto pr-1">
            {searching ? (
              <div className="flex h-40 items-center justify-center text-xs text-slate-500">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-violet-brand" />
                Loading locations via Google Places...
              </div>
            ) : places.length === 0 ? (
              <div className="rounded-2xl border border-lavender-border bg-lavender-surface p-5 text-center">
                <MapPin className="mx-auto h-6 w-6 text-slate-400" />
                <p className="mt-2 text-xs font-semibold text-navy">
                  No locations matched this search
                </p>
                <p className="mt-1 text-[11px] text-slate-600">
                  Try another city or pick one of the quick hub filters above.
                </p>
              </div>
            ) : (
              places.map((place, index) => {
                const isSelected = place.id === selectedId;
                const statusLabel = formatBusinessStatus(place.businessStatus);
                return (
                  <div
                    key={place.id}
                    className={`rounded-2xl border p-3.5 transition ${
                      isSelected
                        ? 'border-violet-brand bg-lavender-brand/40 shadow-xs'
                        : 'border-lavender-border bg-lavender-surface/60 hover:border-violet-brand/50 hover:bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => focusPlace(place)}
                      className="w-full text-left"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-navy text-[11px] font-bold text-white">
                            {index + 1}
                          </span>
                          <div>
                            <h3 className="font-heading text-xs font-bold text-navy sm:text-sm">
                              {place.displayName}
                            </h3>
                            {place.primaryTypeDisplayName && (
                              <p className="text-[11px] font-medium text-violet-brand">
                                {place.primaryTypeDisplayName}
                              </p>
                            )}
                          </div>
                        </div>
                        {statusLabel && (
                          <span className="shrink-0 rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            {statusLabel}
                          </span>
                        )}
                      </div>

                      <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-600">
                        <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>{place.formattedAddress}</span>
                      </p>
                    </button>

                    <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px]">
                      {place.rating !== null && (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                          {place.rating.toFixed(1)}
                          {place.userRatingCount !== null &&
                            ` (${place.userRatingCount.toLocaleString()})`}
                        </span>
                      )}

                      {place.nationalPhoneNumber && (
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          <Phone className="h-3 w-3 text-slate-400" />
                          {place.nationalPhoneNumber}
                        </span>
                      )}

                      {place.websiteURI && (
                        <a
                          href={place.websiteURI}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-violet-brand hover:underline"
                        >
                          Website
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>

                    {place.attributions.length > 0 && (
                      <div className="mt-2 border-t border-lavender-border/80 pt-1.5 text-[10px] text-slate-500">
                        Attribution:{' '}
                        {place.attributions.map((attr, idx) => (
                          <span key={idx}>
                            {idx > 0 ? ', ' : ''}
                            {attr.providerURI ? (
                              <a
                                href={attr.providerURI}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="underline hover:text-navy"
                              >
                                {attr.provider ?? 'Source'}
                              </a>
                            ) : (
                              attr.provider
                            )}
                          </span>
                        ))}
                      </div>
                    )}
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

export default function CampusHubsMap() {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ?? '';

  if (!apiKey) {
    return (
      <div className="rounded-3xl border border-lavender-border bg-white p-8 text-center shadow-card">
        <MapPin className="mx-auto h-10 w-10 text-violet-brand" />
        <h2 className="mt-3 font-heading text-lg font-bold text-navy">
          Google Maps Platform Setup Required
        </h2>
        <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate-600 sm:text-sm">
          Add <code className="rounded bg-lavender-surface px-1.5 py-0.5">VITE_GOOGLE_MAPS_API_KEY</code>{' '}
          to activate the live Uganda campus and scholarship resource map.
        </p>
      </div>
    );
  }

  return (
    <APIProvider
      apiKey={apiKey}
      libraries={['places', 'marker', 'maps', 'core']}
      language="en"
      region="UG"
    >
      <CampusMapExplorerInner />
    </APIProvider>
  );
}
