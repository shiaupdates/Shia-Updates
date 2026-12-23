import { useMemo, useState } from 'react';
import { THEME_COLORS } from '../../theme/designTokens';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiIsLoaded,
} from '@vis.gl/react-google-maps';
import { Globe2, MapPin, Plus, Search, Trash2 } from 'lucide-react';
import type {
  CityItem,
  CommunityEvent,
  EventCategory,
  WorldwideLocationNode,
} from '../../types';
import { WORLDWIDE_COUNTRIES } from '../../data/adminSeedData';
import { getEventCoordinates } from '../../utils/formatters';
import { useMapsApiAvailable } from '../GoogleMapsLocationPicker';
import { StatusIndicator } from './AdminShared';
import { Icon } from '../ui';

function EventMapPinMarker({
  ev,
  position,
  isSelected,
  onSelect,
  onOpenDetails,
}: {
  ev: CommunityEvent;
  position: { lat: number; lng: number };
  isSelected: boolean;
  onSelect: () => void;
  onOpenDetails: (ev: CommunityEvent) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={position}
        title={`${ev.title} (${ev.city})`}
        onClick={onSelect}
      >
        <Pin
          background={isSelected ? THEME_COLORS.gold : THEME_COLORS.emerald}
          borderColor={isSelected ? THEME_COLORS.emerald : THEME_COLORS.gold}
          glyphColor={THEME_COLORS.ivory}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={260} onCloseClick={onSelect}>
          <div className="p-1 space-y-1.5 text-xs text-text-primary">
            <div className="font-bold text-primary">{ev.categoryName}</div>
            <div className="font-semibold text-sm leading-snug">{ev.title}</div>
            <div className="text-text-secondary">
              {ev.venueName} · {ev.city}, {ev.country || 'India'}
            </div>
            <div className="text-text-secondary tabular-nums">
              {ev.eventDate} {ev.startTime ? `· ${ev.startTime}` : ''}
            </div>
            <button
              type="button"
              onClick={() => onOpenDetails(ev)}
              className="mt-1 w-full h-8 rounded-lg bg-primary text-white font-semibold cursor-pointer"
            >
              Open Event Details
            </button>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function LiveGoogleEventsMap({
  eventsWithCoords,
  selectedEventId,
  onSelectEventId,
  onOpenEventDetails,
}: {
  eventsWithCoords: Array<{ ev: CommunityEvent; coords: { lat: number; lng: number } }>;
  selectedEventId: string | null;
  onSelectEventId: (id: string | null) => void;
  onOpenEventDetails: (ev: CommunityEvent) => void;
}) {
  const isApiLoaded = useApiIsLoaded();
  if (!isApiLoaded) {
    return (
      <div className="h-[460px] rounded-2xl border border-border bg-bg flex items-center justify-center text-xs text-text-secondary">
        Loading interactive worldwide Google Map...
      </div>
    );
  }

  const center =
    eventsWithCoords[0]?.coords || { lat: 24.5, lng: 48.0 };

  return (
    <div className="h-[480px] w-full rounded-2xl overflow-hidden border border-border bg-bg">
      <GoogleMap
        defaultCenter={center}
        defaultZoom={eventsWithCoords.length === 1 ? 11 : 3}
        mapId="DEMO_MAP_ID"
        gestureHandling="greedy"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        {eventsWithCoords.map(({ ev, coords }) => (
          <EventMapPinMarker
            key={ev.id}
            ev={ev}
            position={coords}
            isSelected={selectedEventId === ev.id}
            onSelect={() => onSelectEventId(selectedEventId === ev.id ? null : ev.id)}
            onOpenDetails={onOpenEventDetails}
          />
        ))}
      </GoogleMap>
    </div>
  );
}

export function AdminLocationsMapSection({
  locations,
  cities,
  events,
  categories,
  onSaveLocation,
  onDeleteLocation,
  onSaveCity,
  onOpenEventDetails,
}: {
  locations: WorldwideLocationNode[];
  cities: CityItem[];
  events: CommunityEvent[];
  categories: EventCategory[];
  onSaveLocation: (input: Omit<WorldwideLocationNode, 'id' | 'createdAt'> & { id?: string }) => Promise<void>;
  onDeleteLocation: (id: string) => Promise<void>;
  onSaveCity: (city: Omit<CityItem, 'createdAt'>, isNew: boolean) => Promise<void>;
  onOpenEventDetails: (ev: CommunityEvent) => void;
}) {
  const hasMapsKey = useMapsApiAvailable();
  const [activeSubView, setActiveSubView] = useState<'map' | 'directory'>('map');

  // Map filters
  const [mapCountry, setMapCountry] = useState('all');
  const [mapCity, setMapCity] = useState('all');
  const [mapCategory, setMapCategory] = useState('all');
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);

  // Location editor state
  const [editingLoc, setEditingLoc] = useState<Partial<WorldwideLocationNode> | null>(null);
  const [locSearch, setLocSearch] = useState('');
  const [locCountryFilter, setLocCountryFilter] = useState('all');
  const [saving, setSaving] = useState(false);

  const filteredMapEvents = useMemo(() => {
    return events
      .filter((ev) => {
        if (mapCountry !== 'all' && (ev.country || 'India') !== mapCountry) return false;
        if (mapCity !== 'all' && ev.city !== mapCity) return false;
        if (mapCategory !== 'all' && ev.categoryId !== mapCategory) return false;
        return true;
      })
      .map((ev) => {
        const coords = getEventCoordinates(ev);
        return coords ? { ev, coords } : null;
      })
      .filter((x): x is { ev: CommunityEvent; coords: { lat: number; lng: number } } => Boolean(x));
  }, [events, mapCountry, mapCity, mapCategory]);

  const filteredLocations = useMemo(() => {
    const q = locSearch.trim().toLowerCase();
    return locations.filter((l) => {
      if (locCountryFilter !== 'all' && l.country !== locCountryFilter) return false;
      if (q) {
        const hay = `${l.country} ${l.state} ${l.city} ${l.area} ${l.venueName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [locations, locSearch, locCountryFilter]);

  const mapCitiesOptions = useMemo(
    () => Array.from(new Set(events.map((e) => e.city).filter(Boolean))).sort(),
    [events]
  );

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-border p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-text-primary">
            Worldwide Locations & Interactive Event Map
          </h2>
          <p className="text-xs text-text-secondary">
            Manage Country / State / City / Area / Mosque & Imambargah hubs and inspect pinned events globally
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-border bg-bg p-1 text-xs">
          <button
            type="button"
            onClick={() => setActiveSubView('map')}
            className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
              activeSubView === 'map' ? 'bg-primary text-white' : 'text-text-secondary'
            }`}
          >
            Interactive Event Map ({filteredMapEvents.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubView('directory')}
            className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
              activeSubView === 'directory' ? 'bg-primary text-white' : 'text-text-secondary'
            }`}
          >
            Locations Hierarchy ({locations.length})
          </button>
        </div>
      </div>

      {activeSubView === 'map' ? (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-border p-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              value={mapCountry}
              onChange={(e) => setMapCountry(e.target.value)}
              className="min-h-12 px-3 rounded-xl border border-border bg-bg text-base"
            >
              <option value="all">All Countries</option>
              {WORLDWIDE_COUNTRIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              value={mapCity}
              onChange={(e) => setMapCity(e.target.value)}
              className="min-h-12 px-3 rounded-xl border border-border bg-bg text-base"
            >
              <option value="all">All Cities</option>
              {mapCitiesOptions.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              value={mapCategory}
              onChange={(e) => setMapCategory(e.target.value)}
              className="min-h-12 px-3 rounded-xl border border-border bg-bg text-base"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2">
              {hasMapsKey ? (
                <LiveGoogleEventsMap
                  eventsWithCoords={filteredMapEvents}
                  selectedEventId={selectedPinId}
                  onSelectEventId={setSelectedPinId}
                  onOpenEventDetails={onOpenEventDetails}
                />
              ) : (
                <div className="h-[480px] rounded-2xl border border-border bg-white p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between border-b border-surface-subtle pb-3">
                    <div className="flex items-center gap-2">
                      <Icon icon={Globe2} size="sm" className="text-primary" />
                      <span className="text-sm font-bold text-text-primary">
                        Global Pin Coordinates Grid ({filteredMapEvents.length} Pins)
                      </span>
                    </div>
                    <span className="text-xs text-text-secondary">
                      Click any pin card to inspect Event Details
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 overflow-y-auto py-3">
                    {filteredMapEvents.map(({ ev, coords }) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => onOpenEventDetails(ev)}
                        className="text-left p-3 rounded-xl border border-border bg-bg hover:border-primary transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-primary">
                          <span>{ev.categoryName}</span>
                          <span className="tabular-nums text-text-secondary">
                            {coords.lat.toFixed(2)}, {coords.lng.toFixed(2)}
                          </span>
                        </div>
                        <div className="font-bold text-xs text-text-primary mt-1 truncate">{ev.title}</div>
                        <div className="text-xs text-text-secondary mt-0.5 truncate">
                          {ev.venueName} · {ev.city}, {ev.country || 'India'}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-border p-4 flex flex-col max-h-[480px]">
              <h3 className="text-sm font-bold text-text-primary pb-2.5 border-b border-surface-subtle">
                Pinned Events ({filteredMapEvents.length})
              </h3>
              <div className="flex-1 overflow-y-auto divide-y divide-surface-subtle text-xs">
                {filteredMapEvents.map(({ ev }) => (
                  <div key={ev.id} className="py-2.5 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => setSelectedPinId(ev.id)}
                        className="font-semibold text-text-primary hover:text-primary text-left truncate block max-w-[200px] cursor-pointer"
                      >
                        {ev.title}
                      </button>
                      <div className="text-xs text-text-secondary truncate">
                        {ev.venueName} · {ev.city}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenEventDetails(ev)}
                      className="text-xs font-semibold text-primary hover:underline shrink-0 cursor-pointer"
                    >
                      Details →
                    </button>
                  </div>
                ))}
                {filteredMapEvents.length === 0 && (
                  <p className="py-8 text-center text-text-secondary">No geolocated events match filter.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px]">
                <Icon icon={Search} size="sm" className="text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={locSearch}
                  onChange={(e) => setLocSearch(e.target.value)}
                  placeholder="Search country, city, area, Imambargah..."
                  className="w-full min-h-12 pl-8 pr-3 rounded-xl border border-border bg-white text-base"
                />
              </div>
              <select
                value={locCountryFilter}
                onChange={(e) => setLocCountryFilter(e.target.value)}
                className="min-h-12 px-3 rounded-xl border border-border bg-white text-base"
              >
                <option value="all">All Countries</option>
                {WORLDWIDE_COUNTRIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() =>
                setEditingLoc({
                  country: 'India',
                  state: '',
                  city: '',
                  area: '',
                  venueName: '',
                  address: '',
                  isActive: true,
                })
              }
              className="h-9 px-4 rounded-xl bg-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Icon icon={Plus} size="sm" />
              <span>Add Venue / Hub</span>
            </button>
          </div>

          {editingLoc && (
            <div className="bg-white rounded-2xl border border-primary/35 p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-text-primary">Add / Edit Worldwide Location Hub</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={editingLoc.country || 'India'}
                  onChange={(e) => setEditingLoc({ ...editingLoc, country: e.target.value })}
                  className="min-h-12 px-3 rounded-xl border border-border bg-bg"
                >
                  {WORLDWIDE_COUNTRIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="State / Governorate / Province *"
                  value={editingLoc.state || ''}
                  onChange={(e) => setEditingLoc({ ...editingLoc, state: e.target.value })}
                  className="min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
                <input
                  type="text"
                  placeholder="City *"
                  value={editingLoc.city || ''}
                  onChange={(e) => setEditingLoc({ ...editingLoc, city: e.target.value })}
                  className="min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
                <input
                  type="text"
                  placeholder="Area / Locality *"
                  value={editingLoc.area || ''}
                  onChange={(e) => setEditingLoc({ ...editingLoc, area: e.target.value })}
                  className="min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
                <input
                  type="text"
                  placeholder="Mosque / Imambargah Name *"
                  value={editingLoc.venueName || ''}
                  onChange={(e) => setEditingLoc({ ...editingLoc, venueName: e.target.value })}
                  className="min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
                <input
                  type="text"
                  placeholder="Full Address"
                  value={editingLoc.address || ''}
                  onChange={(e) => setEditingLoc({ ...editingLoc, address: e.target.value })}
                  className="min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setEditingLoc(null)} className="h-9 px-3 rounded-xl border border-border cursor-pointer">
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={async () => {
                    if (!editingLoc.city?.trim() || !editingLoc.venueName?.trim()) return;
                    setSaving(true);
                    try {
                      await onSaveLocation({
                        id: editingLoc.id,
                        country: editingLoc.country || 'India',
                        state: editingLoc.state || 'Primary Region',
                        city: editingLoc.city.trim(),
                        area: editingLoc.area || editingLoc.city.trim(),
                        venueName: editingLoc.venueName.trim(),
                        address: editingLoc.address?.trim() || '',
                        isActive: editingLoc.isActive !== false,
                      });
                      if (!cities.some((c) => c.name.toLowerCase() === editingLoc.city!.trim().toLowerCase())) {
                        await onSaveCity(
                          {
                            id: '',
                            name: editingLoc.city.trim(),
                            state: editingLoc.state?.trim() || 'Region',
                            country: editingLoc.country || 'India',
                            isActive: true,
                            sortOrder: cities.length + 1,
                          },
                          true
                        );
                      }
                      setEditingLoc(null);
                    } finally {
                      setSaving(false);
                    }
                  }}
                  className="h-9 px-4 rounded-xl bg-primary text-white font-semibold cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Location'}
                </button>
              </div>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-bg border-b border-border text-text-secondary font-semibold">
                    <th className="py-3 px-4">Country & State</th>
                    <th className="py-3 px-3">City & Area</th>
                    <th className="py-3 px-3">Mosque / Imambargah</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-subtle">
                  {filteredLocations.map((l) => (
                    <tr key={l.id} className="hover:bg-bg/60">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-text-primary">{l.country}</div>
                        <div className="text-xs text-text-secondary">{l.state}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-text-primary">{l.city}</div>
                        <div className="text-xs text-text-secondary">{l.area}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-text-primary flex items-center gap-1.5">
                          <Icon icon={MapPin} size="sm" className="text-primary" />
                          <span>{l.venueName}</span>
                        </div>
                        <div className="text-xs text-text-secondary">{l.address}</div>
                      </td>
                      <td className="py-3 px-3">
                        <StatusIndicator
                          label={l.isActive ? 'Active' : 'Inactive'}
                          tone={l.isActive ? 'emerald' : 'slate'}
                        />
                      </td>
                      <td className="py-3 px-4 text-right space-x-1">
                        <button
                          type="button"
                          onClick={() => setEditingLoc({ ...l })}
                          className="h-8 px-2.5 rounded-lg border border-border hover:bg-bg font-semibold cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteLocation(l.id)}
                          className="p-1.5 rounded-lg hover:bg-red-50 text-red-700 cursor-pointer"
                        >
                          <Icon icon={Trash2} size="sm" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
