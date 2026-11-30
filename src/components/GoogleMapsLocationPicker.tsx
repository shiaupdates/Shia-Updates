/// <reference types="google.maps" />
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useApiIsLoaded,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  CheckCircle2,
  Loader2,
  LocateFixed,
  MapPin,
  Pencil,
  Search,
  X,
} from 'lucide-react';
import { BLUEPRINT_LIMITS } from '../types';
import { useAutocompleteSuggestions } from '../hooks/useAutocompleteSuggestions';
import { matchNearestIndianCity } from '../utils/formatters';

export const MapsApiAvailabilityContext = createContext<boolean>(false);

export function useMapsApiAvailable(): boolean {
  return useContext(MapsApiAvailabilityContext);
}

export interface AddressComponentLike {
  longText?: string | null;
  shortText?: string | null;
  types?: string[];
}

export interface LocationSelectionPayload {
  placeName: string;
  formattedAddress: string;
  city: string;
  mapQuery: string;
  latitude?: number;
  longitude?: number;
}

export function extractCityFromAddressComponents(
  components?: AddressComponentLike[] | null
): string {
  if (!components || components.length === 0) return '';
  const priorityTypes = [
    'locality',
    'postal_town',
    'administrative_area_level_3',
    'administrative_area_level_2',
    'sublocality_level_1',
    'administrative_area_level_1',
  ];

  for (const targetType of priorityTypes) {
    const match = components.find((comp) => comp.types?.includes(targetType));
    const text = (match?.longText || match?.shortText || '').trim();
    if (text) {
      return text.replace(/\s+District$/i, '').slice(0, BLUEPRINT_LIMITS.cityMax);
    }
  }
  return '';
}

function inferCityFromFormattedAddress(formattedAddress: string): string {
  const parts = formattedAddress
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 3) {
    const candidate = parts[parts.length - 3].replace(/\d+/g, '').trim();
    if (candidate.length >= 2) return candidate.slice(0, BLUEPRINT_LIMITS.cityMax);
  }
  if (parts.length >= 2) {
    const candidate = parts[parts.length - 2].replace(/\d+/g, '').trim();
    if (candidate.length >= 2) return candidate.slice(0, BLUEPRINT_LIMITS.cityMax);
  }
  return '';
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return (
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('Quota') ||
    msg.includes('429')
  );
}

interface GoogleMapsLocationPickerProps {
  label: string;
  searchPlaceholder: string;
  city: string;
  address: string;
  mapQuery: string;
  latitude?: number;
  longitude?: number;
  onSelectLocation: (payload: LocationSelectionPayload) => void;
  onManualSearchTextChange: (text: string) => void;
  onManualCityChange: (city: string) => void;
}

interface SdkPoweredControlsProps {
  searchQuery: string;
  dropdownOpen: boolean;
  locatingGps: boolean;
  onSearchQueryChange: (val: string) => void;
  onDropdownOpenChange: (open: boolean) => void;
  onSelectLocation: (payload: LocationSelectionPayload) => void;
  onGpsLocateStart: () => void;
  onGpsLocateEnd: (errorMsg?: string) => void;
  placeholder: string;
  fallbackCities: string[];
}

const KNOWN_CITIES_FALLBACK = [
  'Mumbai',
  'Pune',
  'Ahmedabad',
  'Hyderabad',
  'Delhi',
  'Lucknow',
  'Bengaluru',
  'Chennai',
];

async function reverseGeocodeViaProxy(
  lat: number,
  lng: number
): Promise<{ formattedAddress: string; city: string; placeName: string } | null> {
  try {
    const res = await fetch(
      `/api/maps/reverse-geocode?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`
    );
    if (res.status === 429) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      return null;
    }
    if (!res.ok) return null;
    const data = (await res.json()) as {
      formattedAddress?: string;
      city?: string;
      area?: string;
      status?: string;
    };
    if (data.status === 'RESOURCE_EXHAUSTED') {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      return null;
    }
    const formattedAddress = (data.formattedAddress || '').trim();
    const city =
      (data.city || '').trim() || inferCityFromFormattedAddress(formattedAddress);
    if (!formattedAddress && !city) return null;
    return {
      formattedAddress,
      city,
      placeName: (data.area || '').trim(),
    };
  } catch {
    return null;
  }
}

function SdkPoweredLocationControls({
  searchQuery,
  dropdownOpen,
  locatingGps,
  onSearchQueryChange,
  onDropdownOpenChange,
  onSelectLocation,
  onGpsLocateStart,
  onGpsLocateEnd,
  placeholder,
  fallbackCities,
}: SdkPoweredControlsProps) {
  const placesLib = useMapsLibrary('places');
  const isApiLoaded = useApiIsLoaded();
  const containerRef = useRef<HTMLDivElement>(null);
  const [attributions, setAttributions] = useState<string[]>([]);

  const {
    suggestions,
    isLoading: suggestionsLoading,
    errorMessage: autocompleteError,
    resetSession,
  } = useAutocompleteSuggestions(searchQuery, dropdownOpen);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        onDropdownOpenChange(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [onDropdownOpenChange]);

  const handleSuggestionSelect = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      const prediction = suggestion.placePrediction;
      if (!prediction) return;

      const predictionText = prediction.text?.text || '';
      const mainText = prediction.mainText?.text || predictionText;

      try {
        const place = prediction.toPlace();
        await place.fetchFields({
          fields: [
            'displayName',
            'formattedAddress',
            'location',
            'addressComponents',
            'id',
          ],
        });

        const formattedAddress = (place.formattedAddress || predictionText).trim();
        const placeName = (place.displayName || mainText || '').trim();
        const extractedCity =
          extractCityFromAddressComponents(
            place.addressComponents as AddressComponentLike[] | undefined
          ) || inferCityFromFormattedAddress(formattedAddress);

        const lat = place.location?.lat();
        const lng = place.location?.lng();

        const attrList = (place.attributions || [])
          .map((a) => a.provider || '')
          .filter(Boolean);
        setAttributions(attrList);

        const combinedQuery =
          placeName && formattedAddress && !formattedAddress.toLowerCase().startsWith(placeName.toLowerCase())
            ? `${placeName}, ${formattedAddress}`
            : formattedAddress || placeName;

        onSearchQueryChange(combinedQuery);
        onDropdownOpenChange(false);
        resetSession();

        onSelectLocation({
          placeName,
          formattedAddress,
          city: extractedCity,
          mapQuery: combinedQuery.slice(0, BLUEPRINT_LIMITS.addressMax),
          ...(typeof lat === 'number' && Number.isFinite(lat) ? { latitude: lat } : {}),
          ...(typeof lng === 'number' && Number.isFinite(lng) ? { longitude: lng } : {}),
        });
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onSearchQueryChange(predictionText);
        onDropdownOpenChange(false);
        resetSession();
        onSelectLocation({
          placeName: mainText,
          formattedAddress: predictionText,
          city: inferCityFromFormattedAddress(predictionText),
          mapQuery: predictionText.slice(0, BLUEPRINT_LIMITS.addressMax),
        });
      }
    },
    [onDropdownOpenChange, onSearchQueryChange, onSelectLocation, resetSession]
  );

  const handleUseCurrentGps = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      onGpsLocateEnd('GPS location is not supported on this device/browser.');
      return;
    }

    onGpsLocateStart();
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));

        let resolvedAddress = '';
        let resolvedCity = '';
        let resolvedPlaceName = '';

        // 1. Primary: Server proxy to Google Geocoding API v4
        const proxyResult = await reverseGeocodeViaProxy(lat, lng);
        if (proxyResult) {
          resolvedAddress = proxyResult.formattedAddress;
          resolvedCity = proxyResult.city;
          resolvedPlaceName = proxyResult.placeName;
        }

        // 2. Fallback: Places API (New) Place.searchNearby in Maps JS SDK
        if ((!resolvedCity || !resolvedAddress) && placesLib) {
          try {
            const { Place, SearchNearbyRankPreference } = placesLib;
            const { places } = await Place.searchNearby({
              fields: ['displayName', 'formattedAddress', 'addressComponents', 'location'],
              locationRestriction: {
                center: { lat, lng },
                radius: 350,
              },
              maxResultCount: 3,
              rankPreference: SearchNearbyRankPreference.DISTANCE,
              language: 'en',
              region: 'in',
            });

            const nearest = places?.[0];
            if (nearest) {
              if (!resolvedAddress && nearest.formattedAddress) {
                resolvedAddress = nearest.formattedAddress;
              }
              if (!resolvedCity) {
                resolvedCity =
                  extractCityFromAddressComponents(
                    nearest.addressComponents as AddressComponentLike[] | undefined
                  ) || inferCityFromFormattedAddress(nearest.formattedAddress || '');
              }
              if (!resolvedPlaceName && nearest.displayName) {
                resolvedPlaceName = nearest.displayName;
              }
            }
          } catch (err) {
            if (isQuotaError(err)) {
              window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
            }
          }
        }

        // 3. Offline / Last-resort fallback
        if (!resolvedCity) {
          resolvedCity = matchNearestIndianCity(lat, lng, fallbackCities);
        }
        const finalAddress = resolvedAddress || `${resolvedCity} (${lat.toFixed(4)}, ${lng.toFixed(4)})`;

        onSearchQueryChange(finalAddress);
        onDropdownOpenChange(false);
        onSelectLocation({
          placeName: resolvedPlaceName,
          formattedAddress: finalAddress,
          city: resolvedCity,
          mapQuery: finalAddress.slice(0, BLUEPRINT_LIMITS.addressMax),
          latitude: lat,
          longitude: lng,
        });
        onGpsLocateEnd();
      },
      () => {
        onGpsLocateEnd(
          'Unable to access GPS. Please allow location permission or search Google Maps below.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, [
    fallbackCities,
    onDropdownOpenChange,
    onGpsLocateEnd,
    onGpsLocateStart,
    onSearchQueryChange,
    onSelectLocation,
    placesLib,
  ]);

  return (
    <div ref={containerRef} className="space-y-2.5">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-[#075B45] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => onDropdownOpenChange(true)}
            onChange={(e) => {
              onSearchQueryChange(e.target.value);
              onDropdownOpenChange(true);
            }}
            placeholder={placeholder}
            autoComplete="off"
            className="w-full h-11 pl-10 pr-9 rounded-xl border border-[#BD984B]/50 bg-[#FFFDF8] text-[#263238] text-sm focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                onSearchQueryChange('');
                resetSession();
              }}
              aria-label="Clear location search"
              className="w-8 h-8 rounded-lg text-[#4E5B61] hover:text-[#263238] hover:bg-[#F2ECE0] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <button
          type="button"
          disabled={locatingGps}
          onClick={handleUseCurrentGps}
          className="min-h-[44px] px-4 py-2 rounded-xl border border-[#075B45]/45 bg-[#075B45] text-[#FAF7F0] hover:bg-[#054635] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-65 transition-colors shadow-xs"
        >
          {locatingGps ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <LocateFixed className="w-4 h-4 text-[#BD984B]" />
          )}
          <span>{locatingGps ? 'Locating...' : 'Auto Locate (GPS)'}</span>
        </button>
      </div>

      {autocompleteError && (
        <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
          {autocompleteError}
        </div>
      )}

      {/* Autocomplete Suggestions List */}
      {dropdownOpen && searchQuery.trim().length >= 2 && isApiLoaded && (
        <div className="rounded-xl border border-[#BD984B]/45 bg-[#FFFDF8] shadow-lg overflow-hidden divide-y divide-[#BD984B]/20 max-h-64 overflow-y-auto">
          {suggestionsLoading && suggestions.length === 0 ? (
            <div className="px-3.5 py-3 text-xs text-[#4E5B61] flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#075B45]" />
              <span>Searching Google Maps locations...</span>
            </div>
          ) : suggestions.length > 0 ? (
            suggestions.slice(0, 6).map((suggestion, idx) => {
              const prediction = suggestion.placePrediction;
              if (!prediction) return null;
              const mainText = prediction.mainText?.text || prediction.text?.text || '';
              const secondaryText = prediction.secondaryText?.text || '';

              return (
                <button
                  key={prediction.placeId || `suggestion-${idx}`}
                  type="button"
                  onClick={() => void handleSuggestionSelect(suggestion)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-left hover:bg-[#FAF7F0] flex items-start gap-2.5 transition-colors cursor-pointer"
                >
                  <MapPin className="w-4 h-4 text-[#BD984B] shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-sm font-semibold text-[#263238] truncate">
                      {mainText}
                    </div>
                    {secondaryText && (
                      <div className="text-[11px] text-[#4E5B61] truncate mt-0.5">
                        {secondaryText}
                      </div>
                    )}
                  </div>
                </button>
              );
            })
          ) : !suggestionsLoading ? (
            <div className="px-3.5 py-2.5 text-xs text-[#4E5B61]">
              No matching Google Maps places found. Try typing an area, landmark, or city.
            </div>
          ) : null}
        </div>
      )}

      {attributions.length > 0 && (
        <div className="text-[11px] text-[#4E5B61]">
          Location data: {attributions.join(', ')}
        </div>
      )}
    </div>
  );
}

function FallbackLocationControls({
  searchQuery,
  locatingGps,
  onSearchQueryChange,
  onSelectLocation,
  onGpsLocateStart,
  onGpsLocateEnd,
  placeholder,
  fallbackCities,
}: {
  searchQuery: string;
  locatingGps: boolean;
  onSearchQueryChange: (val: string) => void;
  onSelectLocation: (payload: LocationSelectionPayload) => void;
  onGpsLocateStart: () => void;
  onGpsLocateEnd: (errorMsg?: string) => void;
  placeholder: string;
  fallbackCities: string[];
}) {
  const handleFallbackGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      onGpsLocateEnd('GPS location is not supported on this device/browser.');
      return;
    }

    onGpsLocateStart();
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        const proxyResult = await reverseGeocodeViaProxy(lat, lng);
        const city = proxyResult?.city || matchNearestIndianCity(lat, lng, fallbackCities);
        const formattedAddress =
          proxyResult?.formattedAddress || `${city} (${lat.toFixed(4)}, ${lng.toFixed(4)})`;

        onSearchQueryChange(formattedAddress);
        onSelectLocation({
          placeName: proxyResult?.placeName || '',
          formattedAddress,
          city,
          mapQuery: formattedAddress.slice(0, BLUEPRINT_LIMITS.addressMax),
          latitude: lat,
          longitude: lng,
        });
        onGpsLocateEnd();
      },
      () => {
        onGpsLocateEnd('Unable to access GPS. Please allow location permission.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  return (
    <div className="flex flex-col sm:flex-row gap-2">
      <div className="relative flex-1">
        <Search
          className="w-4 h-4 text-[#075B45] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchQueryChange(e.target.value)}
          placeholder={placeholder}
          className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[#BD984B]/50 bg-[#FFFDF8] text-[#263238] text-sm focus:outline-none focus:border-[#075B45]"
        />
      </div>

      <button
        type="button"
        disabled={locatingGps}
        onClick={handleFallbackGps}
        className="min-h-[44px] px-4 py-2 rounded-xl border border-[#075B45]/45 bg-[#075B45] text-[#FAF7F0] hover:bg-[#054635] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-65 transition-colors"
      >
        {locatingGps ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <LocateFixed className="w-4 h-4 text-[#BD984B]" />
        )}
        <span>{locatingGps ? 'Locating...' : 'Auto Locate (GPS)'}</span>
      </button>
    </div>
  );
}

function SdkMapPreview({
  latitude,
  longitude,
  title,
}: {
  latitude: number;
  longitude: number;
  title: string;
}) {
  const isApiLoaded = useApiIsLoaded();
  if (!isApiLoaded) return null;

  const position = { lat: latitude, lng: longitude };

  return (
    <div className="rounded-xl overflow-hidden border border-[#BD984B]/40 h-44 w-full bg-[#FAF7F0]">
      <GoogleMap
        center={position}
        zoom={15}
        mapId="DEMO_MAP_ID"
        gestureHandling="cooperative"
        disableDefaultUI={true}
        zoomControl={true}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        <AdvancedMarker position={position} title={title}>
          <Pin background="#075B45" glyphColor="#FAF7F0" borderColor="#BD984B" />
        </AdvancedMarker>
      </GoogleMap>
    </div>
  );
}

export function GoogleMapsLocationPicker({
  label,
  searchPlaceholder,
  city,
  address,
  mapQuery,
  latitude,
  longitude,
  onSelectLocation,
  onManualSearchTextChange,
  onManualCityChange,
}: GoogleMapsLocationPickerProps) {
  const mapsApiAvailable = useMapsApiAvailable();
  const [searchQuery, setSearchQuery] = useState(() => mapQuery || address || '');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [editingCityManually, setEditingCityManually] = useState(false);
  const isUserEditingRef = useRef(false);

  useEffect(() => {
    if (isUserEditingRef.current) {
      isUserEditingRef.current = false;
      return;
    }
    const incoming = mapQuery || address || '';
    setSearchQuery(incoming);
  }, [mapQuery, address]);

  const handleQueryInput = (val: string) => {
    isUserEditingRef.current = true;
    setSearchQuery(val);
    onManualSearchTextChange(val);
  };

  const hasCoords =
    typeof latitude === 'number' &&
    Number.isFinite(latitude) &&
    typeof longitude === 'number' &&
    Number.isFinite(longitude);

  return (
    <div className="rounded-2xl border border-[#BD984B]/45 bg-[#FAF7F0] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-[#075B45] flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-[#BD984B]" />
          <span>{label}</span>
        </label>
        {hasCoords && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#075B45] bg-[#075B45]/10 px-2.5 py-0.5 rounded-full">
            <CheckCircle2 className="w-3 h-3 text-[#075B45]" />
            <span>GPS Pinned</span>
          </span>
        )}
      </div>

      {mapsApiAvailable ? (
        <SdkPoweredLocationControls
          searchQuery={searchQuery}
          dropdownOpen={dropdownOpen}
          locatingGps={locatingGps}
          onSearchQueryChange={handleQueryInput}
          onDropdownOpenChange={setDropdownOpen}
          onSelectLocation={(payload) => {
            setGpsError(null);
            setEditingCityManually(false);
            onSelectLocation(payload);
          }}
          onGpsLocateStart={() => {
            setGpsError(null);
            setLocatingGps(true);
          }}
          onGpsLocateEnd={(err) => {
            setLocatingGps(false);
            if (err) setGpsError(err);
          }}
          placeholder={searchPlaceholder}
          fallbackCities={KNOWN_CITIES_FALLBACK}
        />
      ) : (
        <FallbackLocationControls
          searchQuery={searchQuery}
          locatingGps={locatingGps}
          onSearchQueryChange={handleQueryInput}
          onSelectLocation={(payload) => {
            setGpsError(null);
            setEditingCityManually(false);
            onSelectLocation(payload);
          }}
          onGpsLocateStart={() => {
            setGpsError(null);
            setLocatingGps(true);
          }}
          onGpsLocateEnd={(err) => {
            setLocatingGps(false);
            if (err) setGpsError(err);
          }}
          placeholder={searchPlaceholder}
          fallbackCities={KNOWN_CITIES_FALLBACK}
        />
      )}

      {gpsError && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
          {gpsError}
        </div>
      )}

      {/* Auto-fetched City & Selected Address Readout (No Separate City Dropdown) */}
      <div className="rounded-xl border border-[#BD984B]/35 bg-[#FFFDF8] p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-[#4E5B61] flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-[#263238]">City (Auto-fetched):</span>
            {city.trim() ? (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-[#075B45]/10 text-[#075B45] font-semibold">
                {city}
              </span>
            ) : (
              <span className="text-[#4E5B61]">
                Search Google Maps or tap Auto Locate (GPS) above
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setEditingCityManually((prev) => !prev)}
            className="text-[11px] font-semibold text-[#075B45] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <Pencil className="w-3 h-3" />
            <span>{editingCityManually ? 'Done' : city ? 'Adjust city' : 'Enter manually'}</span>
          </button>
        </div>

        {editingCityManually && (
          <input
            type="text"
            maxLength={BLUEPRINT_LIMITS.cityMax}
            value={city}
            onChange={(e) => onManualCityChange(e.target.value)}
            placeholder="City name (auto-fetched when you select a Google Maps location)"
            className="w-full h-10 px-3 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] text-xs sm:text-sm focus:outline-none focus:border-[#075B45]"
          />
        )}

        {address && (
          <p className="text-xs text-[#4E5B61] leading-relaxed">
            <span className="font-semibold text-[#263238]">Selected Address:</span> {address}
          </p>
        )}
      </div>

      {/* Live Google Map Pin Preview */}
      {mapsApiAvailable && hasCoords && (
        <SdkMapPreview
          latitude={latitude!}
          longitude={longitude!}
          title={address || city || 'Selected Event Location'}
        />
      )}
    </div>
  );
}
