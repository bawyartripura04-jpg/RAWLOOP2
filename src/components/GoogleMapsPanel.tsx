import React, { useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { ExternalLink, LocateFixed, MapPin, Search } from 'lucide-react';
import { DISTRICT_COORDS, type Listing } from '../types';
import { formatPriceLabel } from '../lib/validation';

const DEFAULT_TRIPURA_CENTER = { lat: 23.8315, lng: 91.2868 };
const ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

export const MAPS_API_KEY: string =
  (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

function isQuotaError(err: unknown): boolean {
  const msg = String(err ?? '');
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('429') ||
    msg.includes('Quota')
  );
}

interface LocationPickerProps {
  lat?: number;
  lng?: number;
  district?: string;
  address?: string;
  onChange: (value: { lat: number; lng: number; address?: string }) => void;
  heightClass?: string;
}

interface PlaceLike {
  fetchFields: (opts: { fields: string[] }) => Promise<void>;
  location?: { lat: () => number; lng: () => number } | null;
  formattedAddress?: string | null;
}

interface AutocompleteSuggestionItem {
  placeId: string;
  text: string;
  toPlace: () => PlaceLike;
}

interface AutocompletePredictionLike {
  placePrediction?: {
    placeId: string;
    text: { text: string };
    toPlace: () => PlaceLike;
  };
}

export const LocationPickerMap: React.FC<LocationPickerProps> = ({
  lat,
  lng,
  district,
  address,
  onChange,
  heightClass = 'h-[280px]',
}) => {
  const placesLib = useMapsLibrary('places');
  const [searchText, setSearchText] = useState(address || '');
  const [suggestions, setSuggestions] = useState<AutocompleteSuggestionItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [geoError, setGeoError] = useState('');
  const sessionTokenRef = useRef<unknown>(null);
  const lastQueryRef = useRef('');

  const fallbackCenter = (district && DISTRICT_COORDS[district]) || DEFAULT_TRIPURA_CENTER;
  const selectedPos =
    typeof lat === 'number' && typeof lng === 'number' ? { lat, lng } : fallbackCenter;

  useEffect(() => {
    const trimmed = searchText.trim();
    if (!placesLib || trimmed.length < 3 || trimmed === lastQueryRef.current) {
      if (trimmed.length < 3) setSuggestions([]);
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        setSearching(true);
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        }
        const response = await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: trimmed,
          sessionToken: sessionTokenRef.current as never,
          includedRegionCodes: ['in'],
          locationBias: {
            center: fallbackCenter,
            radius: 50000,
          },
        });
        const results = (response.suggestions || []) as AutocompletePredictionLike[];
        lastQueryRef.current = trimmed;
        setSuggestions(
          results
            .filter((s) => Boolean(s.placePrediction))
            .slice(0, 5)
            .map((s) => {
              const pred = s.placePrediction!;
              return {
                placeId: pred.placeId,
                text: pred.text.text,
                toPlace: () => pred.toPlace(),
              };
            })
        );
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        lastQueryRef.current = trimmed;
        setSuggestions([]);
      } finally {
        setSearching(false);
      }
    }, 350);

    return () => window.clearTimeout(timer);
  }, [placesLib, searchText, fallbackCenter.lat, fallbackCenter.lng]);

  const handleSelectSuggestion = async (item: AutocompleteSuggestionItem) => {
    setSuggestions([]);
    setSearchText(item.text);
    lastQueryRef.current = item.text;
    try {
      const place = item.toPlace();
      await place.fetchFields({ fields: ['location', 'formattedAddress', 'displayName'] });
      sessionTokenRef.current = null;
      const loc = place.location;
      if (loc) {
        onChange({
          lat: Number(loc.lat().toFixed(6)),
          lng: Number(loc.lng().toFixed(6)),
          address: place.formattedAddress || item.text,
        });
      }
    } catch (err) {
      if (isQuotaError(err)) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      setGeoError('Could not fetch place coordinates. Click directly on the map to pin.');
    }
  };

  const handleUseMyLocation = () => {
    setGeoError('');
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          address: searchText || 'Current GPS Collection Point',
        });
      },
      () => {
        setGeoError('Location permission denied. Click on the map or search an area instead.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  if (!MAPS_API_KEY) {
    return (
      <div className="rounded-lg border border-[#D8E2D4] bg-[#E9F0E5]/50 p-4 text-sm text-[#20372A]">
        <p className="font-semibold text-[#174C32] mb-1">Google Maps key not configured</p>
        <p className="text-xs text-[#20372A]/75">
          Add <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> to enable interactive
          pin selection. Collection coordinates default to {district || 'West Tripura'}.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#20372A]/45" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search village, market, or collection point in Tripura"
            className="w-full rounded-lg border border-[#D8E2D4] bg-white pl-9 pr-3 py-2 text-sm text-[#20372A] focus:outline-none focus:ring-2 focus:ring-[#174C32]"
          />
          {searching && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#20372A]/50">
              Searching…
            </span>
          )}
          {suggestions.length > 0 && (
            <ul className="absolute z-30 mt-1 w-full rounded-lg border border-[#D8E2D4] bg-white shadow-lg max-h-48 overflow-y-auto">
              {suggestions.map((s) => (
                <li key={s.placeId}>
                  <button
                    type="button"
                    onClick={() => handleSelectSuggestion(s)}
                    className="w-full px-3 py-2 text-left text-xs text-[#20372A] hover:bg-[#E9F0E5] flex items-start gap-2 cursor-pointer"
                  >
                    <MapPin className="h-3.5 w-3.5 text-[#174C32] shrink-0 mt-0.5" />
                    <span>{s.text}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button
          type="button"
          onClick={handleUseMyLocation}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#174C32]/25 bg-[#E9F0E5] px-3 py-2 text-xs font-semibold text-[#174C32] hover:bg-[#dce6d7] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LocateFixed className="h-3.5 w-3.5" />
          Use GPS
        </button>
      </div>

      {geoError && <p className="text-xs text-amber-800">{geoError}</p>}

      <div className={`${heightClass} w-full rounded-xl overflow-hidden border border-[#D8E2D4]`}>
        <GoogleMap
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={ATTRIBUTION_IDS}
          defaultCenter={selectedPos}
          center={selectedPos}
          defaultZoom={11}
          gestureHandling="greedy"
          disableDefaultUI={false}
          streetViewControl={false}
          mapTypeControl={false}
          onClick={(ev) => {
            const clicked = ev.detail.latLng;
            if (clicked) {
              onChange({
                lat: Number(clicked.lat.toFixed(6)),
                lng: Number(clicked.lng.toFixed(6)),
                address: searchText || undefined,
              });
            }
          }}
        >
          <AdvancedMarker position={selectedPos} title="Collection point">
            <Pin background="#174C32" glyphColor="#FAF9F3" borderColor="#064B2F" />
          </AdvancedMarker>
        </GoogleMap>
      </div>
      <p className="text-xs text-[#20372A]/65 tabular-nums">
        Click anywhere on the map to pin a public collection point ({selectedPos.lat.toFixed(5)},{' '}
        {selectedPos.lng.toFixed(5)}). Avoid pinning your private home address.
      </p>
    </div>
  );
};

interface MarketplaceMapProps {
  listings: Listing[];
  onSelectListing: (listing: Listing) => void;
  selectedDistrict?: string;
}

export const MarketplaceOverviewMap: React.FC<MarketplaceMapProps> = ({
  listings,
  onSelectListing,
  selectedDistrict,
}) => {
  const [activeId, setActiveId] = useState<string | null>(null);

  const mappable = listings
    .map((l) => {
      const coords =
        typeof l.latitude === 'number' && typeof l.longitude === 'number'
          ? { lat: l.latitude, lng: l.longitude }
          : DISTRICT_COORDS[l.district] || DEFAULT_TRIPURA_CENTER;
      return { listing: l, position: coords };
    });

  const center =
    (selectedDistrict && selectedDistrict !== 'All' && DISTRICT_COORDS[selectedDistrict]) ||
    mappable[0]?.position ||
    DEFAULT_TRIPURA_CENTER;

  const activeEntry = mappable.find((m) => m.listing.id === activeId);

  if (!MAPS_API_KEY) {
    return (
      <div className="h-[360px] rounded-xl border border-[#D8E2D4] bg-[#E9F0E5]/50 flex items-center justify-center p-6 text-center">
        <div>
          <MapPin className="h-8 w-8 text-[#174C32] mx-auto mb-2" />
          <p className="text-sm font-semibold text-[#174C32]">Map view requires Google Maps API key</p>
          <p className="text-xs text-[#20372A]/70 mt-1">
            Configure <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> to browse listings
            on the Tripura map.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[460px] w-full rounded-xl overflow-hidden border border-[#D8E2D4]">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        defaultCenter={center}
        defaultZoom={selectedDistrict && selectedDistrict !== 'All' ? 11 : 9}
        gestureHandling="greedy"
        streetViewControl={false}
        mapTypeControl={false}
      >
        {mappable.map(({ listing, position }) => (
          <AdvancedMarker
            key={listing.id}
            position={position}
            title={listing.title}
            onClick={() => setActiveId(listing.id)}
          >
            <Pin
              background={listing.category === 'produce' ? '#C6A45B' : '#174C32'}
              glyphColor="#FAF9F3"
              borderColor="#064B2F"
            />
          </AdvancedMarker>
        ))}

        {activeEntry && (
          <InfoWindow
            position={activeEntry.position}
            onCloseClick={() => setActiveId(null)}
          >
            <div className="p-1 max-w-[220px] text-[#20372A]">
              <p className="text-xs font-medium text-[#174C32]">
                {activeEntry.listing.category === 'produce'
                  ? 'Fresh Produce'
                  : 'Agricultural Waste / Raw'}
              </p>
              <p className="text-sm font-bold text-[#064B2F] mt-0.5">
                {activeEntry.listing.title}
              </p>
              <p className="text-xs text-[#20372A]/75 mt-1 tabular-nums">
                {activeEntry.listing.quantity} {activeEntry.listing.unit} &middot;{' '}
                {formatPriceLabel(activeEntry.listing)}
              </p>
              <p className="text-xs text-[#20372A]/65">{activeEntry.listing.district}</p>
              <button
                type="button"
                onClick={() => onSelectListing(activeEntry.listing)}
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#174C32] underline cursor-pointer"
              >
                View details
              </button>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>
    </div>
  );
};

interface SingleLocationMapProps {
  lat?: number;
  lng?: number;
  district: string;
  label: string;
  heightClass?: string;
}

export const SingleLocationMap: React.FC<SingleLocationMapProps> = ({
  lat,
  lng,
  district,
  label,
  heightClass = 'h-[260px]',
}) => {
  const position =
    typeof lat === 'number' && typeof lng === 'number'
      ? { lat, lng }
      : DISTRICT_COORDS[district] || DEFAULT_TRIPURA_CENTER;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${position.lat},${position.lng}`;

  return (
    <div className="space-y-2">
      {MAPS_API_KEY ? (
        <div className={`${heightClass} w-full rounded-xl overflow-hidden border border-[#D8E2D4]`}>
          <GoogleMap
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={ATTRIBUTION_IDS}
            defaultCenter={position}
            defaultZoom={typeof lat === 'number' ? 13 : 10}
            gestureHandling="cooperative"
            streetViewControl={false}
            mapTypeControl={false}
          >
            <AdvancedMarker position={position} title={label}>
              <Pin background="#174C32" glyphColor="#FAF9F3" borderColor="#064B2F" />
            </AdvancedMarker>
          </GoogleMap>
        </div>
      ) : (
        <div className={`${heightClass} w-full rounded-xl border border-[#D8E2D4] bg-[#E9F0E5]/50 flex items-center justify-center p-4 text-center text-xs text-[#20372A]/75`}>
          Collection area: {label} ({district})
        </div>
      )}
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="text-[#20372A]/70 truncate">
          {label} &middot; {district}
        </span>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-[#174C32] hover:underline whitespace-nowrap shrink-0"
        >
          Open in Google Maps
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
};
