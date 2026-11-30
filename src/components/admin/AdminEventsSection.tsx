import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  MapPin,
  Mic,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  Users,
  Utensils,
} from 'lucide-react';
import type {
  AudienceType,
  CityItem,
  CommunityEvent,
  EventCategory,
  EventPaymentStatus,
  EventStatus,
  OrganizerProfile,
  ParkingAvailability,
  PreacherProfile,
  PricingRuleRecord,
} from '../../types';
import { POSTER_PRESETS, resolveCategorySubcategories } from '../../data/seedData';
import { WORLDWIDE_COUNTRIES } from '../../data/adminSeedData';
import {
  addDaysToDateStr,
  buildGoogleMapsDirectionsUrl,
  exportRowsToCsv,
  formatReadableDate,
  formatTime12h,
  getTodayDateStr,
  isPastEvent,
} from '../../utils/formatters';
import { UniversalImageUploader } from '../UniversalImageUploader';
import { GoogleMapsLocationPicker } from '../GoogleMapsLocationPicker';
import { DeleteConfirmationDialog } from '../DeleteConfirmationDialog';
import { RestrictedDatePicker } from '../RestrictedDatePicker';
import {
  END_DATE_BEFORE_START_ERROR,
  FATEHA_FUTURE_DATE_ERROR,
  getIstTodayDateStr,
  isFatehaCategoryLike,
  NON_FATEHA_PAST_DATE_ERROR,
  validateFatehaDateOfDeath,
  validateNonFatehaEndDate,
  validateNonFatehaStartDate,
} from '../../utils/eventDateValidation';
import {
  AdminPaginationBar,
  formatAdminTimestamp,
  formatCurrencyAmount,
  PrintPdfButton,
  printReportDocument,
  StatusIndicator,
} from './AdminShared';

interface AdminEventsSectionProps {
  events: CommunityEvent[];
  categories: EventCategory[];
  cities: CityItem[];
  organizers: OrganizerProfile[];
  preachers: PreacherProfile[];
  pricingRules: PricingRuleRecord[];
  adminUid: string;
  canViewFinancials: boolean;
  initialViewMode?: 'list' | 'create';
  selectedEventForDetails?: CommunityEvent | null;
  onClearSelectedDetails?: () => void;
  onSaveFullEvent: (
    payload: Omit<CommunityEvent, 'yesCount' | 'noCount' | 'maybeCount' | 'totalResponses' | 'createdAt' | 'updatedAt'>,
    isNew: boolean
  ) => Promise<void>;
  onUpdateModeration: (
    eventId: string,
    updates: Partial<Pick<CommunityEvent, 'status' | 'moderationStatus'>>
  ) => Promise<void>;
  onExtendListing: (ev: CommunityEvent, extraDays: number) => Promise<void>;
  onDeleteEvent: (eventId: string) => Promise<void>;
  onOpenLegacyForm?: (ev?: CommunityEvent) => void;
}

type EventFilterTab =
  | 'all'
  | 'published'
  | 'upcoming'
  | 'active'
  | 'expired'
  | 'draft'
  | 'cancelled'
  | 'paid'
  | 'unpaid';

type DurationPreset = '1' | '3' | '5' | '10' | '40' | '45' | 'custom';

function isFatehaCategory(cat?: EventCategory): boolean {
  if (!cat) return false;
  if (cat.id === 'cat_fateha') return true;
  return /\b(fateha|fatiha|fatihah)\b/i.test(cat.name.trim());
}

function isParkingVisibleForCategory(cat?: EventCategory): boolean {
  if (!cat || isFatehaCategory(cat)) return false;
  const id = (cat.id || '').trim().toLowerCase();
  const normalized = (cat.name || '').trim().toLowerCase();
  if (
    [
      'cat_majlis',
      'cat_juloos',
      'cat_shab_e_dari',
      'cat_amaal',
      'cat_jashan',
      'cat_mehfil',
      'cat_intaqal',
      'cat_inteqal',
      'cat_dastarkhwan',
      'cat_sehri',
      'cat_iftar',
    ].includes(id)
  ) {
    return true;
  }
  return [
    'majlis',
    'juloos',
    'shabedari',
    'shabbedari',
    'shab-e-dari',
    'shab e dari',
    'aamal',
    'amaal',
    'mahfil',
    'mehfil',
    'jashan',
    'jashn',
    'inteqal',
    'intaqal',
    'dastarkhan',
    'dastarkhwan',
    'sehri',
    'iftar',
  ].includes(normalized);
}

function formatParkingLabelForAdmin(val?: ParkingAvailability): string {
  if (val === 'two_wheeler') return 'Two-Wheeler';
  if (val === 'two_and_four_wheeler') return 'Both Two and Four-Wheeler';
  if (val === 'not_available') return 'Parking Not Available';
  return 'Not specified';
}

export function AdminEventsSection({
  events,
  categories,
  cities,
  organizers,
  preachers,
  pricingRules,
  adminUid,
  canViewFinancials,
  initialViewMode = 'list',
  selectedEventForDetails = null,
  onClearSelectedDetails,
  onSaveFullEvent,
  onUpdateModeration,
  onExtendListing,
  onDeleteEvent,
}: AdminEventsSectionProps) {
  const today = getIstTodayDateStr();

  const [viewMode, setViewMode] = useState<'list' | 'create' | 'edit' | 'details' | 'preview'>(
    selectedEventForDetails ? 'details' : initialViewMode
  );
  const [activeEvent, setActiveEvent] = useState<CommunityEvent | null>(selectedEventForDetails);
  const [deleteTarget, setDeleteTarget] = useState<CommunityEvent | null>(null);
  const [extendingEvent, setExtendingEvent] = useState<CommunityEvent | null>(null);
  const [extendDays, setExtendDays] = useState<number>(3);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Filters & Sorting & Pagination
  const [statusTab, setStatusTab] = useState<EventFilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [countryFilter, setCountryFilter] = useState('all');
  const [cityFilter, setCityFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<'eventDate' | 'title' | 'totalResponses'>('eventDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 8;

  // Create / Edit Form State
  const [formId, setFormId] = useState('');
  const [title, setTitle] = useState('');
  const [purpose, setPurpose] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || 'cat_majlis');
  const [subcategory, setSubcategory] = useState('');
  const [description, setDescription] = useState('');
  const [posterUrl, setPosterUrl] = useState('');
  const [durationPreset, setDurationPreset] = useState<DurationPreset>('1');
  const [durationDays, setDurationDays] = useState<number>(1);
  const [eventDate, setEventDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [expiredDate, setExpiredDate] = useState(today);
  const [startTime, setStartTime] = useState('19:30');
  const [endTime, setEndTime] = useState('');
  const [audienceType, setAudienceType] = useState<AudienceType>('both');
  const [organizerId, setOrganizerId] = useState(adminUid);
  const [organizerName, setOrganizerName] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [selectedPreacherIds, setSelectedPreacherIds] = useState<string[]>([]);
  const [preacherSearch, setPreacherSearch] = useState('');
  const [customPreacherName, setCustomPreacherName] = useState('');
  const [country, setCountry] = useState('India');
  const [stateName, setStateName] = useState('Maharashtra');
  const [city, setCity] = useState(cities[0]?.name || 'Mumbai');
  const [area, setArea] = useState('');
  const [venueName, setVenueName] = useState('');
  const lastAutoVenueNameRef = useRef<string>('');
  const [address, setAddress] = useState('');
  const [mapQuery, setMapQuery] = useState('');
  const [latitude, setLatitude] = useState<number | undefined>(undefined);
  const [longitude, setLongitude] = useState<number | undefined>(undefined);
  const [foodAvailable, setFoodAvailable] = useState(false);
  const [foodServiceType, setFoodServiceType] = useState<'Dine In' | 'Take Away' | 'Dine In & Take Away'>('Dine In');
  const [foodDetails, setFoodDetails] = useState('');
  const [parkingAvailability, setParkingAvailability] = useState<ParkingAvailability | ''>('');
  const [seatingDetails, setSeatingDetails] = useState('');
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [attendanceEnabled, setAttendanceEnabled] = useState(true);
  const [eventStatus, setEventStatus] = useState<EventStatus>('published');
  const [paymentStatus, setPaymentStatus] = useState<EventPaymentStatus>('exempt');

  const selectedCategoryObj = useMemo(
    () => categories.find((c) => c.id === categoryId) || categories[0],
    [categories, categoryId]
  );

  const isFatehaSelected = isFatehaCategory(selectedCategoryObj);
  const showParkingField = !isFatehaSelected && isParkingVisibleForCategory(selectedCategoryObj);

  const availableSubcategories = useMemo(
    () => resolveCategorySubcategories(selectedCategoryObj).filter((s) => s.isActive),
    [selectedCategoryObj]
  );

  const computedListingFee = useMemo(() => {
    const rule =
      pricingRules.find((r) => r.categoryId === categoryId) || pricingRules[0];
    if (!rule) return durationDays * 199;
    let base = rule.pricePerDayInr * durationDays;
    if (durationDays === 3 && rule.tier3DaysInr) base = rule.tier3DaysInr;
    else if (durationDays === 5 && rule.tier5DaysInr) base = rule.tier5DaysInr;
    else if (durationDays === 10 && rule.tier10DaysInr) base = rule.tier10DaysInr;
    else if (durationDays >= 40 && rule.tier40DaysInr) base = rule.tier40DaysInr;
    const mult = rule.countryMultipliers?.[country] ?? 1;
    const discount = rule.discountPercent ? 1 - rule.discountPercent / 100 : 1;
    return Math.round(base * mult * discount);
  }, [pricingRules, categoryId, durationDays, country]);

  const openCreateScreen = () => {
    setFormId('');
    setTitle('');
    setPurpose('');
    setCategoryId(categories[0]?.id || 'cat_majlis');
    setSubcategory('');
    setDescription('');
    setPosterUrl('');
    setDurationPreset('1');
    setDurationDays(1);
    setEventDate(today);
    setEndDate(today);
    setExpiredDate(today);
    setStartTime('19:30');
    setEndTime('');
    setAudienceType('both');
    setOrganizerId(adminUid);
    setOrganizerName('');
    setContactNumber('');
    setSelectedPreacherIds([]);
    setPreacherSearch('');
    setCustomPreacherName('');
    setCountry('India');
    setStateName('Maharashtra');
    setCity(cities[0]?.name || 'Mumbai');
    setArea('');
    setVenueName('');
    lastAutoVenueNameRef.current = '';
    setAddress('');
    setMapQuery('');
    setLatitude(undefined);
    setLongitude(undefined);
    setFoodAvailable(false);
    setFoodServiceType('Dine In');
    setFoodDetails('');
    setParkingAvailability('');
    setSeatingDetails('');
    setAdditionalInfo('');
    setAttendanceEnabled(true);
    setEventStatus('published');
    setPaymentStatus('exempt');
    setFormError(null);
    setActiveEvent(null);
    setViewMode('create');
  };

  const openEditScreen = (ev: CommunityEvent, duplicate = false) => {
    setFormId(duplicate ? '' : ev.id);
    setTitle(duplicate ? `${ev.title} (Copy)` : ev.title);
    setPurpose(ev.purpose || '');
    setCategoryId(ev.categoryId);
    setSubcategory(ev.subcategory || '');
    setDescription(ev.description);
    setPosterUrl(ev.posterUrl || '');
    const dDays = ev.durationDays || ev.fatehaDays || 1;
    setDurationDays(dDays);
    setDurationPreset(
      ['1', '3', '5', '10', '40'].includes(String(dDays))
        ? (String(dDays) as DurationPreset)
        : dDays > 40
        ? '45'
        : 'custom'
    );
    setEventDate(ev.eventDate);
    setEndDate(ev.endDate || '');
    setExpiredDate(ev.expiredDate || '');
    setStartTime(ev.startTime || '19:30');
    setEndTime(ev.endTime || '');
    setAudienceType(ev.audienceType);
    setOrganizerId(ev.organizerId || adminUid);
    setOrganizerName(ev.organizerName || '');
    setContactNumber(ev.contactNumber);
    setSelectedPreacherIds(ev.preacherIds || []);
    setCustomPreacherName(ev.preacherName || '');
    setCountry(ev.country || 'India');
    setStateName(ev.state || '');
    setCity(ev.city || '');
    setArea(ev.area || '');
    setVenueName(ev.venueName || '');
    lastAutoVenueNameRef.current = '';
    setAddress(ev.address || '');
    setMapQuery(ev.mapQuery || ev.address || [ev.venueName, ev.city].filter(Boolean).join(', '));
    setLatitude(ev.latitude);
    setLongitude(ev.longitude);
    setFoodAvailable(ev.foodAvailable);
    const fdLower = (ev.foodDetails || '').toLowerCase();
    setFoodServiceType(
      fdLower.includes('dine in') && fdLower.includes('take away')
        ? 'Dine In & Take Away'
        : fdLower.includes('take away')
        ? 'Take Away'
        : 'Dine In'
    );
    setFoodDetails(ev.foodDetails || '');
    setParkingAvailability(ev.parkingAvailability || '');
    setSeatingDetails(ev.seatingDetails || '');
    setAdditionalInfo(ev.additionalInfo || '');
    setAttendanceEnabled(ev.attendanceEnabled !== false);
    setEventStatus(duplicate ? 'draft' : ev.status);
    setPaymentStatus(duplicate ? 'exempt' : ev.paymentStatus || 'exempt');
    setFormError(null);
    setActiveEvent(duplicate ? null : ev);
    setViewMode(duplicate ? 'create' : 'edit');
  };

  const handleDurationPresetChange = (preset: DurationPreset) => {
    setDurationPreset(preset);
    if (preset === 'custom') return;
    const days = Number(preset);
    setDurationDays(days);
    setEndDate(addDaysToDateStr(eventDate, Math.max(0, days - 1)));
  };

  const buildPayloadFromForm = (
    overrideStatus?: EventStatus
  ): Omit<CommunityEvent, 'yesCount' | 'noCount' | 'maybeCount' | 'totalResponses' | 'createdAt' | 'updatedAt'> => {
    const selectedPreacherNames = preachers
      .filter((p) => selectedPreacherIds.includes(p.id))
      .map((p) => p.name);
    const mergedPreacherName = [
      ...selectedPreacherNames,
      ...(customPreacherName.trim() ? [customPreacherName.trim()] : []),
    ]
      .filter((v, idx, arr) => arr.indexOf(v) === idx)
      .join(', ');

    const combinedFoodDetails =
      !isFatehaSelected && foodAvailable
        ? [foodServiceType, foodDetails.trim()].filter(Boolean).join(' · ')
        : '';

    return {
      id: formId,
      title: title.trim(),
      purpose: purpose.trim(),
      categoryId,
      categoryName: selectedCategoryObj?.name || 'Majlis',
      subcategory: subcategory.trim() || undefined,
      description: description.trim(),
      posterUrl: posterUrl.trim() || undefined,
      audienceType: isFatehaSelected ? 'both' : audienceType,
      eventDate,
      endDate: isFatehaSelected ? endDate || eventDate : endDate.trim() || undefined,
      ...(isFatehaSelected ? { expiredDate: expiredDate.trim() } : {}),
      durationDays,
      listingExpiresAt: endDate.trim() || eventDate,
      startTime: isFatehaSelected ? undefined : startTime,
      endTime: isFatehaSelected ? undefined : endTime || undefined,
      preacherName: isFatehaSelected ? undefined : mergedPreacherName || undefined,
      preacherIds: isFatehaSelected ? [] : selectedPreacherIds,
      organizerId: organizerId || adminUid,
      ...(organizerName.trim() ? { organizerName: organizerName.trim() } : {}),
      contactNumber: contactNumber.trim(),
      country: country.trim() || 'India',
      state: stateName.trim(),
      city: city.trim(),
      area: area.trim(),
      ...(venueName.trim() ? { venueName: venueName.trim() } : {}),
      address: address.trim(),
      mapQuery: mapQuery.trim() || [venueName, address, city, country].filter(Boolean).join(', '),
      latitude,
      longitude,
      foodAvailable: !isFatehaSelected && foodAvailable,
      foodDetails: combinedFoodDetails || undefined,
      parkingAvailability:
        showParkingField && parkingAvailability ? parkingAvailability : undefined,
      seatingDetails: seatingDetails.trim() || undefined,
      additionalInfo: additionalInfo.trim() || undefined,
      attendanceEnabled: !isFatehaSelected && attendanceEnabled,
      paymentAmountInr: paymentStatus === 'paid' ? computedListingFee : 0,
      paymentStatus,
      status: overrideStatus || eventStatus,
      moderationStatus: 'approved',
    };
  };

  const handleSubmitForm = async (overrideStatus?: EventStatus) => {
    setFormError(null);
    if (viewMode === 'edit' && !formId) {
      setFormError('Cannot update event because its original Firestore document ID is missing.');
      return;
    }
    if (title.trim().length < 3) {
      setFormError('Event title must be at least 3 characters.');
      return;
    }
    if (description.trim().length < 10) {
      setFormError('Event description must be at least 10 characters.');
      return;
    }
    if (contactNumber.trim().length < 6) {
      setFormError('Contact number must be at least 6 digits.');
      return;
    }
    const submitTodayIst = getIstTodayDateStr();
    if (isFatehaSelected) {
      const dodCheck = validateFatehaDateOfDeath(expiredDate, submitTodayIst);
      if (!dodCheck.valid) {
        setFormError(dodCheck.error || FATEHA_FUTURE_DATE_ERROR);
        return;
      }
    } else {
      const startCheck = validateNonFatehaStartDate(eventDate, submitTodayIst);
      if (!startCheck.valid) {
        setFormError(startCheck.error || NON_FATEHA_PAST_DATE_ERROR);
        return;
      }
      const endCheck = validateNonFatehaEndDate(endDate, eventDate, submitTodayIst);
      if (!endCheck.valid) {
        setFormError(endCheck.error || END_DATE_BEFORE_START_ERROR);
        return;
      }
      if (!startTime) {
        setFormError('Start date and start time are required.');
        return;
      }
      if (city.trim().length < 2) {
        setFormError('Please select a Venue Location (Google Maps/GPS) or enter a City.');
        return;
      }
    }
    setSaving(true);
    try {
      const payload = buildPayloadFromForm(overrideStatus);
      await onSaveFullEvent(payload, !formId);
      setViewMode('list');
      setActiveEvent(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save event.');
    } finally {
      setSaving(false);
    }
  };

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = events.filter((ev) => {
      const expired = isPastEvent(ev, today) && ev.status !== 'draft' && ev.status !== 'cancelled';
      if (statusTab === 'published' && ev.status !== 'published') return false;
      if (statusTab === 'upcoming' && !(ev.status === 'published' && ev.eventDate > today)) return false;
      if (statusTab === 'active' && !(ev.status === 'published' && !isPastEvent(ev, today))) return false;
      if (statusTab === 'expired' && !expired) return false;
      if (statusTab === 'draft' && ev.status !== 'draft') return false;
      if (statusTab === 'cancelled' && ev.status !== 'cancelled') return false;
      if (statusTab === 'paid' && ev.paymentStatus !== 'paid') return false;
      if (statusTab === 'unpaid' && ev.paymentStatus === 'paid') return false;

      if (categoryFilter !== 'all' && ev.categoryId !== categoryFilter) return false;
      if (countryFilter !== 'all' && (ev.country || 'India') !== countryFilter) return false;
      if (cityFilter !== 'all' && ev.city !== cityFilter) return false;
      if (dateFrom && ev.eventDate < dateFrom) return false;
      if (dateTo && ev.eventDate > dateTo) return false;

      if (q) {
        const hay = [
          ev.title,
          ev.categoryName,
          ev.organizerName,
          ev.city,
          ev.country || 'India',
          ev.venueName,
          ev.preacherName || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const dir = sortDir === 'asc' ? 1 : -1;
      if (sortBy === 'title') return a.title.localeCompare(b.title) * dir;
      if (sortBy === 'totalResponses') return ((a.totalResponses || 0) - (b.totalResponses || 0)) * dir;
      return a.eventDate.localeCompare(b.eventDate) * dir;
    });
  }, [
    events,
    statusTab,
    categoryFilter,
    countryFilter,
    cityFilter,
    dateFrom,
    dateTo,
    searchQuery,
    sortBy,
    sortDir,
    today,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredEvents.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedEvents = filteredEvents.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  // EVENT PREVIEW SCREEN (Screen 7)
  if (viewMode === 'preview') {
    const builtPreview = buildPayloadFromForm();
    const previewData =
      activeEvent ||
      ({ ...builtPreview, id: builtPreview.id || 'ev_preview_admin' } as CommunityEvent);
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-[#E5DFCF] p-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setViewMode(activeEvent ? 'details' : formId ? 'edit' : 'create')}
              className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs font-semibold text-[#252525] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Editor</span>
            </button>
            <div>
              <h2 className="text-sm font-bold text-[#252525]">Live Event Listing Preview</h2>
              <p className="text-xs text-[#5B666B]">How attendees view this gathering on Shia Updates</p>
            </div>
          </div>
          {!activeEvent && (
            <button
              type="button"
              onClick={() => void handleSubmitForm('published')}
              disabled={saving}
              className="h-9 px-4 rounded-xl bg-[#075C43] text-white text-xs font-semibold cursor-pointer"
            >
              {saving ? 'Publishing...' : 'Publish Event Now'}
            </button>
          )}
        </div>

        <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-[#E5DFCF] overflow-hidden">
          {previewData.posterUrl ? (
            <img src={previewData.posterUrl} alt={previewData.title} className="w-full h-56 object-cover" />
          ) : (
            <div className="w-full h-40 bg-[#075C43] islamic-lattice-bg flex items-center justify-center text-[#FAF8F1] font-serif text-lg">
              {[previewData.categoryName, previewData.city].filter(Boolean).join(' · ')}
            </div>
          )}
          <div className="p-6 space-y-4">
            <div className="text-xs font-semibold text-[#075C43]">
              {previewData.categoryName}
              {previewData.subcategory ? ` · ${previewData.subcategory}` : ''} · Audience: {previewData.audienceType}
            </div>
            <h1 className="text-xl font-bold text-[#252525]">{previewData.title || 'Untitled Event'}</h1>
            <p className="text-sm text-[#4E5B61] leading-relaxed whitespace-pre-line">
              {previewData.description}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs text-[#252525]">
              <div className="p-3 rounded-xl bg-[#FAF8F1] border border-[#E5DFCF]">
                <div className="text-[#5B666B] font-medium">Date & Time</div>
                <div className="font-semibold mt-0.5">
                  {formatReadableDate(previewData.eventDate)}
                  {previewData.endDate && previewData.endDate !== previewData.eventDate
                    ? ` → ${formatReadableDate(previewData.endDate)}`
                    : ''}
                </div>
                {previewData.startTime && (
                  <div className="text-[#075C43] mt-0.5">
                    {previewData.endTime
                      ? `${formatTime12h(previewData.startTime)} – ${formatTime12h(previewData.endTime)}`
                      : formatTime12h(previewData.startTime)}
                  </div>
                )}
              </div>
              {(previewData.venueName || previewData.area || previewData.city) && (
                <div className="p-3 rounded-xl bg-[#FAF8F1] border border-[#E5DFCF]">
                  <div className="text-[#5B666B] font-medium">Location & Venue</div>
                  {previewData.venueName && (
                    <div className="font-semibold mt-0.5">{previewData.venueName}</div>
                  )}
                  <div className="text-[#5B666B] mt-0.5">
                    {[previewData.area, previewData.city, previewData.country].filter(Boolean).join(', ')}
                  </div>
                </div>
              )}
              {previewData.preacherName && (
                <div className="p-3 rounded-xl bg-[#FAF8F1] border border-[#E5DFCF]">
                  <div className="text-[#5B666B] font-medium">Preacher / Scholar</div>
                  <div className="font-semibold mt-0.5">{previewData.preacherName}</div>
                </div>
              )}
              <div className="p-3 rounded-xl bg-[#FAF8F1] border border-[#E5DFCF]">
                <div className="text-[#5B666B] font-medium">Organizer & Hospitality</div>
                <div className="font-semibold mt-0.5">
                  {previewData.organizerName || 'Organizer not specified'}
                </div>
                <div className="text-[#5B666B] mt-0.5">
                  Niyaz/Tabarruk: {previewData.foodAvailable ? previewData.foodDetails || 'Yes' : 'No'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // EVENT DETAILS SCREEN (Screen 4)
  if (viewMode === 'details' && activeEvent) {
    const isExpired = isPastEvent(activeEvent, today) && activeEvent.status !== 'draft';
    return (
      <div className="space-y-5">
        <div className="bg-white rounded-2xl border border-[#E5DFCF] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setViewMode('list');
                setActiveEvent(null);
                onClearSelectedDetails?.();
              }}
              className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs font-semibold text-[#252525] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Events</span>
            </button>
            <div>
              <h2 className="text-base font-bold text-[#252525]">{activeEvent.title}</h2>
              <p className="text-xs text-[#5B666B]">
                {activeEvent.categoryName} · {activeEvent.city}, {activeEvent.country || 'India'} · ID {activeEvent.id}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-white text-xs font-semibold text-[#252525] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#075C43]" />
              <span>Preview</span>
            </button>
            <button
              type="button"
              onClick={() => openEditScreen(activeEvent, false)}
              className="h-9 px-3 rounded-xl bg-[#075C43] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit Event</span>
            </button>
            <button
              type="button"
              onClick={() => setExtendingEvent(activeEvent)}
              className="h-9 px-3 rounded-xl border border-[#C5A04A]/50 bg-[#FAF8F1] text-xs font-semibold text-[#252525] cursor-pointer"
            >
              Extend Listing
            </button>
            {activeEvent.status === 'published' ? (
              <button
                type="button"
                onClick={() => void onUpdateModeration(activeEvent.id, { status: 'cancelled' })}
                className="h-9 px-3 rounded-xl border border-amber-300 bg-amber-50 text-xs font-semibold text-amber-800 cursor-pointer"
              >
                Suspend
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  void onUpdateModeration(activeEvent.id, {
                    status: 'published',
                    moderationStatus: 'approved',
                  })
                }
                className="h-9 px-3 rounded-xl border border-[#075C43]/30 bg-[#075C43]/10 text-xs font-semibold text-[#075C43] cursor-pointer"
              >
                Publish & Approve
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-[#E5DFCF] p-5 space-y-4">
            {activeEvent.posterUrl && (
              <img
                src={activeEvent.posterUrl}
                alt={activeEvent.title}
                className="w-full h-56 object-cover rounded-xl border border-[#E5DFCF]"
              />
            )}
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#5B666B]">
              <StatusIndicator
                label={isExpired ? 'Expired' : activeEvent.status}
                tone={activeEvent.status === 'published' && !isExpired ? 'emerald' : 'gold'}
              />
              <span>Moderation: {activeEvent.moderationStatus}</span>
              {canViewFinancials && (
                <span>
                  Payment: {activeEvent.paymentStatus || 'exempt'} ({formatCurrencyAmount(activeEvent.paymentAmountInr || 0)})
                </span>
              )}
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5B666B]">Description</h3>
              <p className="mt-1.5 text-sm text-[#252525] leading-relaxed whitespace-pre-line">
                {activeEvent.description}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#F1ECE0] text-xs">
              <div className="space-y-1">
                <div className="text-[#5B666B]">Schedule & Duration</div>
                {(isFatehaCategoryLike(activeEvent.categoryId, activeEvent.categoryName) || activeEvent.expiredDate) && (
                  <div className="font-semibold text-[#075C43] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#BD984B]" />
                    <span>
                      Date of Death: {activeEvent.expiredDate ? formatReadableDate(activeEvent.expiredDate, 'en') : 'Not specified'}
                    </span>
                  </div>
                )}
                <div className="font-semibold text-[#252525] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#075C43]" />
                  <span>
                    {activeEvent.eventDate} → {activeEvent.endDate || activeEvent.eventDate} ({activeEvent.durationDays || 1} days)
                  </span>
                </div>
                <div className="text-[#5B666B] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#C5A04A]" />
                  <span>
                    {activeEvent.startTime
                      ? activeEvent.endTime
                        ? `${activeEvent.startTime} – ${activeEvent.endTime}`
                        : activeEvent.startTime
                      : '—'}
                  </span>
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-[#5B666B]">Venue & Maps</div>
                <div className="font-semibold text-[#252525] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#075C43]" />
                  <span>{activeEvent.venueName || activeEvent.city || 'Location not specified'}</span>
                </div>
                <div className="text-[#5B666B]">
                  {[activeEvent.address, activeEvent.area, activeEvent.city, activeEvent.country]
                    .filter(Boolean)
                    .join(', ')}
                </div>
                {(activeEvent.venueName || activeEvent.address || activeEvent.city || activeEvent.mapQuery) && (
                  <a
                    href={buildGoogleMapsDirectionsUrl(activeEvent)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#075C43] font-semibold hover:underline mt-0.5"
                  >
                    <span>Open in Google Maps</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-[#E5DFCF] p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-[#252525]">Organizer & Scholar</h3>
              <div className="space-y-1.5">
                <div className="text-[#5B666B]">Organizer</div>
                <div className="font-semibold text-[#252525]">
                  {activeEvent.organizerName || '—'}
                </div>
                <div className="text-[#5B666B]">{activeEvent.contactNumber}</div>
              </div>
              <div className="pt-2 border-t border-[#F1ECE0] space-y-1.5">
                <div className="text-[#5B666B]">Preacher / Lecturer</div>
                <div className="font-semibold text-[#252525] flex items-center gap-1.5">
                  <Mic className="w-3.5 h-3.5 text-[#C5A04A]" />
                  <span>{activeEvent.preacherName || 'Not specified'}</span>
                </div>
              </div>
              <div className="pt-2 border-t border-[#F1ECE0] space-y-1.5">
                <div className="text-[#5B666B]">Hospitality & Parking</div>
                <div className="font-semibold text-[#252525] flex items-center gap-1.5">
                  <Utensils className="w-3.5 h-3.5 text-[#075C43]" />
                  <span>{activeEvent.foodAvailable ? activeEvent.foodDetails || 'Tabarruk Available' : 'No Niyaz Listed'}</span>
                </div>
                <div className="text-[#5B666B]">
                  Parking: {formatParkingLabelForAdmin(activeEvent.parkingAvailability)}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E5DFCF] p-5 space-y-2.5 text-xs">
              <h3 className="text-sm font-bold text-[#252525] flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#075C43]" />
                <span>Event Engagement</span>
              </h3>
              <div className="grid grid-cols-3 gap-2 text-center pt-1">
                <div className="p-2.5 rounded-xl bg-[#FAF8F1]">
                  <div className="text-lg font-bold text-[#075C43] tabular-nums">{activeEvent.yesCount}</div>
                  <div className="text-[11px] text-[#5B666B]">Yes</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#FAF8F1]">
                  <div className="text-lg font-bold text-[#C5A04A] tabular-nums">{activeEvent.maybeCount}</div>
                  <div className="text-[11px] text-[#5B666B]">Maybe</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#FAF8F1]">
                  <div className="text-lg font-bold text-[#252525] tabular-nums">{activeEvent.totalResponses}</div>
                  <div className="text-[11px] text-[#5B666B]">Total</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // CREATE / EDIT EVENT SCREEN (Screens 5 & 6)
  if (viewMode === 'create' || viewMode === 'edit') {
    const matchingPreachers = preachers.filter((p) => {
      if (!preacherSearch.trim()) return true;
      const q = preacherSearch.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.country.toLowerCase().includes(q)
      );
    });

    return (
      <div className="space-y-5">
        <div className="bg-white rounded-2xl border border-[#E5DFCF] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs font-semibold text-[#252525] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Events</span>
            </button>
            <div>
              <h2 className="text-base font-bold text-[#252525]">
                {viewMode === 'create' ? 'Create New Community Event' : `Edit Event: ${title}`}
              </h2>
              <p className="text-xs text-[#5B666B]">
                Complete worldwide listing studio · Dynamic category pricing & scholar database linked
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className="h-9 px-3.5 rounded-xl border border-[#E5DFCF] bg-white hover:bg-[#FAF8F1] text-xs font-semibold text-[#252525] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#075C43]" />
              <span>Preview Event</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSubmitForm('draft')}
              className="h-9 px-3.5 rounded-xl border border-[#C5A04A]/60 bg-[#FAF8F1] hover:bg-[#F2ECE0] text-xs font-semibold text-[#252525] cursor-pointer"
            >
              Save as Draft
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSubmitForm('published')}
              className="h-9 px-4 rounded-xl bg-[#075C43] hover:bg-[#054635] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Publish Event'}</span>
            </button>
          </div>
        </div>

        {formError && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 font-medium">
            {formError}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left 2 Columns: Main Details */}
          <div className="lg:col-span-2 space-y-5">
            {/* Basic Info */}
            <div className="bg-white rounded-2xl border border-[#E5DFCF] p-5 space-y-4">
              <h3 className="text-sm font-bold text-[#252525]">1. Basic Information</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-semibold text-[#252525]">Event Title *</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Ashra-e-Muharram Majlis-e-Aza"
                    className="w-full h-10 px-3.5 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm focus:outline-none focus:border-[#075C43]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#252525]">Event Category *</label>
                  <select
                    value={categoryId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      const nextCat = categories.find((c) => c.id === nextId);
                      setCategoryId(nextId);
                      setSubcategory('');
                      if (!isParkingVisibleForCategory(nextCat)) {
                        setParkingAvailability('');
                      }
                    }}
                    className="w-full h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm focus:outline-none focus:border-[#075C43]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#252525]">Subcategory</label>
                  <select
                    value={subcategory}
                    onChange={(e) => setSubcategory(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm focus:outline-none focus:border-[#075C43]"
                  >
                    <option value="">General / None</option>
                    {availableSubcategories.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-semibold text-[#252525]">Event Purpose / Occasion</label>
                  <input
                    type="text"
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                    placeholder="e.g. Wiladat of Imam Ali (a.s.), Esal-e-Sawab, Weekly Dua Program"
                    className="w-full h-10 px-3.5 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm focus:outline-none focus:border-[#075C43]"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-semibold text-[#252525]">Event Description *</label>
                  <textarea
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Full program details, reciters schedule, and community notes..."
                    className="w-full p-3.5 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm focus:outline-none focus:border-[#075C43]"
                  />
                </div>
                <div className="sm:col-span-2 space-y-2">
                  <UniversalImageUploader
                    preset="eventBanner"
                    value={posterUrl}
                    onChange={(url) => setPosterUrl(url)}
                    onRemove={() => setPosterUrl('')}
                    label="Event Image / Banner"
                    maxDataUrlLength={350000}
                    quickPresets={POSTER_PRESETS}
                  />
                </div>
              </div>
            </div>

            {/* Duration, Date & Audience */}
            <div className="bg-white rounded-2xl border border-[#E5DFCF] p-5 space-y-4">
              <h3 className="text-sm font-bold text-[#252525]">2. Event Duration, Schedule & Audience</h3>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { key: '1', label: '1 Day' },
                    { key: '3', label: '3 Days' },
                    { key: '5', label: '5 Days' },
                    { key: '10', label: '10 Days' },
                    { key: '40', label: '40 Days' },
                    { key: '45', label: '> 40 Days (45)' },
                    { key: 'custom', label: 'Custom Range' },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => handleDurationPresetChange(d.key)}
                    className={`h-8 px-3 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                      durationPreset === d.key
                        ? 'bg-[#075C43] text-white border-[#075C43]'
                        : 'bg-[#FAF8F1] text-[#252525] border-[#E5DFCF] hover:border-[#075C43]/40'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                {isFatehaSelected ? (
                  <>
                    <div className="sm:col-span-2">
                      <RestrictedDatePicker
                        id="admin-fateha-date-of-death"
                        label="Date of Death *"
                        required
                        value={expiredDate}
                        onChange={setExpiredDate}
                        maxDate={today}
                        todayDateStr={today}
                        maxDateErrorMessage={FATEHA_FUTURE_DATE_ERROR}
                      />
                    </div>
                    <RestrictedDatePicker
                      id="admin-fateha-publish-date"
                      label="Publish / Request Date"
                      value={eventDate}
                      onChange={(nextVal) => {
                        setEventDate(nextVal);
                        if (durationPreset !== 'custom' && /^\d{4}-\d{2}-\d{2}$/.test(nextVal)) {
                          setEndDate(addDaysToDateStr(nextVal, Math.max(0, durationDays - 1)));
                        }
                      }}
                      todayDateStr={today}
                    />
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#252525]">Listing Days</label>
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={durationDays}
                        onChange={(e) => {
                          const d = Math.max(1, Math.min(365, Number(e.target.value) || 1));
                          setDurationDays(d);
                          setEndDate(addDaysToDateStr(eventDate, d - 1));
                        }}
                        className="w-full h-11 px-3 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-sm tabular-nums"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <RestrictedDatePicker
                      id="admin-event-start-date"
                      label="Start Date *"
                      required
                      value={eventDate}
                      onChange={(nextVal) => {
                        setEventDate(nextVal);
                        if (durationPreset !== 'custom' && /^\d{4}-\d{2}-\d{2}$/.test(nextVal)) {
                          setEndDate(addDaysToDateStr(nextVal, Math.max(0, durationDays - 1)));
                        }
                      }}
                      minDate={today}
                      todayDateStr={today}
                      minDateErrorMessage={NON_FATEHA_PAST_DATE_ERROR}
                    />
                    <RestrictedDatePicker
                      id="admin-event-end-date"
                      label="End Date (Optional)"
                      value={endDate}
                      onChange={(nextVal) => {
                        setEndDate(nextVal);
                        setDurationPreset('custom');
                      }}
                      minDate={today}
                      secondaryMinDate={eventDate}
                      todayDateStr={today}
                      allowClear
                      minDateErrorMessage={NON_FATEHA_PAST_DATE_ERROR}
                      secondaryMinDateErrorMessage={END_DATE_BEFORE_START_ERROR}
                    />
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#252525]">Listing Days</label>
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={durationDays}
                        onChange={(e) => {
                          const d = Math.max(1, Math.min(365, Number(e.target.value) || 1));
                          setDurationDays(d);
                          setEndDate(addDaysToDateStr(eventDate, d - 1));
                        }}
                        className="w-full h-11 px-3 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-sm tabular-nums"
                      />
                    </div>
                  </>
                )}
                {isFatehaSelected ? null : (
                  <>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#252525]">From Time *</label>
                      <input
                        type="time"
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#252525]">Till Time (Optional)</label>
                      <input
                        type="time"
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#252525]">Event Audience *</label>
                      <select
                        value={audienceType}
                        onChange={(e) => setAudienceType(e.target.value as AudienceType)}
                        className="w-full h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
                      >
                        <option value="both">Both (Men & Women)</option>
                        <option value="men">Men Only</option>
                        <option value="women">Women Only</option>
                      </select>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Worldwide Location & Google Maps Picker */}
            <div className="bg-white rounded-2xl border border-[#E5DFCF] p-5 space-y-4">
              <h3 className="text-sm font-bold text-[#252525]">3. Worldwide Location & Google Maps</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#252525]">Country *</label>
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
                  >
                    {WORLDWIDE_COUNTRIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#252525]">State / Province</label>
                  <input
                    type="text"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    placeholder="e.g. Maharashtra / Greater London / Michigan"
                    className="w-full h-10 px-3.5 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#252525]">
                    {isFatehaSelected ? 'City (Optional)' : 'City *'}
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Mumbai, Karbala, London, Dearborn..."
                    className="w-full h-10 px-3.5 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#252525]">Area / Locality</label>
                  <input
                    type="text"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder="e.g. Dongri / Stanmore / Hussainabad"
                    className="w-full h-10 px-3.5 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-semibold text-[#252525]">
                    {isFatehaSelected
                      ? 'Graveyard / Kabrastan Name (Optional)'
                      : 'Venue / Imambargah / Mosque (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={venueName}
                    onChange={(e) => setVenueName(e.target.value)}
                    placeholder="Full hall, Imambargah, or Kabrastan name"
                    className="w-full h-10 px-3.5 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-semibold text-[#252525]">Street Address</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Full venue address"
                    className="w-full h-10 px-3.5 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
                  />
                </div>
              </div>
              <GoogleMapsLocationPicker
                label={
                  isFatehaSelected
                    ? 'Search & Pin Graveyard on Google Maps (Optional)'
                    : 'Venue GPS Location (Google Maps Search or GPS) *'
                }
                searchPlaceholder="Search Imambargah, Mosque, or address worldwide..."
                city={city}
                address={address}
                mapQuery={mapQuery}
                latitude={latitude}
                longitude={longitude}
                onManualSearchTextChange={setMapQuery}
                onManualCityChange={setCity}
                onSelectLocation={(loc) => {
                  if (
                    loc.placeName &&
                    (!venueName.trim() || venueName.trim() === lastAutoVenueNameRef.current)
                  ) {
                    setVenueName(loc.placeName);
                    lastAutoVenueNameRef.current = loc.placeName;
                  }
                  setAddress(loc.formattedAddress);
                  if (loc.city) setCity(loc.city);
                  setMapQuery(loc.mapQuery);
                  setLatitude(loc.latitude);
                  setLongitude(loc.longitude);
                }}
              />
            </div>

            {/* Hospitality, Parking & Additional Info */}
            <div className="bg-white rounded-2xl border border-[#E5DFCF] p-5 space-y-4">
              <h3 className="text-sm font-bold text-[#252525]">
                {isFatehaSelected ? '4. Additional Details' : '4. Food, Parking & Additional Details'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {!isFatehaSelected && (
                  <>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#252525]">
                        Food / Tabarruk Available (Optional)
                      </label>
                      <select
                        value={foodAvailable ? 'yes' : 'no'}
                        onChange={(e) => setFoodAvailable(e.target.value === 'yes')}
                        className="w-full h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
                      >
                        <option value="no">No / Not Specified</option>
                        <option value="yes">Yes — Tabarruk / Niyaz Provided</option>
                      </select>
                    </div>
                    {foodAvailable && (
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[#252525]">Food Service Format</label>
                        <select
                          value={foodServiceType}
                          onChange={(e) =>
                            setFoodServiceType(
                              e.target.value as 'Dine In' | 'Take Away' | 'Dine In & Take Away'
                            )
                          }
                          className="w-full h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
                        >
                          <option value="Dine In">Dine In</option>
                          <option value="Take Away">Take Away</option>
                          <option value="Dine In & Take Away">Dine In & Take Away</option>
                        </select>
                      </div>
                    )}
                    {foodAvailable && (
                      <div className="sm:col-span-2 space-y-1">
                        <label className="text-xs font-semibold text-[#252525]">Food & Niyaz Notes</label>
                        <input
                          type="text"
                          value={foodDetails}
                          onChange={(e) => setFoodDetails(e.target.value)}
                          placeholder="e.g. Niyaz served after Dua-e-Kumail in Basement Dining Hall"
                          className="w-full h-10 px-3.5 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
                        />
                      </div>
                    )}
                  </>
                )}
                {showParkingField && (
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#252525]">
                      Parking Availability (Optional)
                    </label>
                    <select
                      value={parkingAvailability}
                      onChange={(e) =>
                        setParkingAvailability(e.target.value as ParkingAvailability | '')
                      }
                      className="w-full h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
                    >
                      <option value="">Select Parking Availability (Optional)</option>
                      <option value="two_wheeler">Two-Wheeler</option>
                      <option value="two_and_four_wheeler">Both Two and Four-Wheeler</option>
                      <option value="not_available">Parking Not Available</option>
                    </select>
                  </div>
                )}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#252525]">Seating Details</label>
                  <input
                    type="text"
                    value={seatingDetails}
                    onChange={(e) => setSeatingDetails(e.target.value)}
                    placeholder="e.g. Separate Parda hall for Ladies, Chairs for Elders"
                    className="w-full h-10 px-3.5 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-semibold text-[#252525]">Special Instructions</label>
                  <textarea
                    rows={2}
                    value={additionalInfo}
                    onChange={(e) => setAdditionalInfo(e.target.value)}
                    placeholder="Entry gate instructions, livestream link, or volunteer notes..."
                    className="w-full p-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Organizer, Preachers & Publishing */}
          <div className="space-y-5">
            {/* Organizer */}
            <div className="bg-white rounded-2xl border border-[#E5DFCF] p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#252525]">Organizer Details</h3>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#5B666B]">Link Registered Organizer</label>
                <select
                  value={organizerId}
                  onChange={(e) => {
                    const org = organizers.find((o) => o.id === e.target.value);
                    setOrganizerId(e.target.value);
                    if (org) {
                      setOrganizerName(org.organizationName);
                      setContactNumber(org.mobile);
                    }
                  }}
                  className="w-full h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs"
                >
                  <option value={adminUid}>Admin Direct Publishing</option>
                  {organizers.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.organizationName} ({o.city})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#252525]">Organizer Name (Optional)</label>
                <input
                  type="text"
                  value={organizerName}
                  onChange={(e) => setOrganizerName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#252525]">Contact Mobile *</label>
                <input
                  type="text"
                  value={contactNumber}
                  onChange={(e) => setContactNumber(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
                />
              </div>
            </div>

            {/* Preacher Searchable Picker */}
            <div className="bg-white rounded-2xl border border-[#E5DFCF] p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#252525]">Preacher / Scholar Selection</h3>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#5B666B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={preacherSearch}
                  onChange={(e) => setPreacherSearch(e.target.value)}
                  placeholder="Search Preacher database..."
                  className="w-full h-9 pl-8 pr-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs"
                />
              </div>
              <div className="max-h-44 overflow-y-auto divide-y divide-[#F1ECE0] border border-[#E5DFCF] rounded-xl">
                {matchingPreachers.map((pr) => {
                  const checked = selectedPreacherIds.includes(pr.id);
                  return (
                    <label
                      key={pr.id}
                      className="flex items-center gap-2.5 p-2.5 hover:bg-[#FAF8F1] cursor-pointer text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedPreacherIds((prev) => [...prev, pr.id]);
                          } else {
                            setSelectedPreacherIds((prev) => prev.filter((x) => x !== pr.id));
                          }
                        }}
                        className="accent-[#075C43]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-[#252525] truncate">{pr.name}</div>
                        <div className="text-[11px] text-[#5B666B] truncate">
                          {pr.city}, {pr.country} · {pr.languages.join(', ')}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#5B666B]">Additional / Custom Preacher Name</label>
                <input
                  type="text"
                  value={customPreacherName}
                  onChange={(e) => setCustomPreacherName(e.target.value)}
                  placeholder="Maulana / Zakira..."
                  className="w-full h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs"
                />
              </div>
            </div>

            {/* Publishing & Pricing Summary */}
            <div className="bg-white rounded-2xl border border-[#E5DFCF] p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-[#252525]">Publishing & Attendance Options</h3>
              <label className="flex items-center justify-between gap-2 py-1.5 cursor-pointer">
                <span className="font-medium text-[#252525]">Enable Attendance (Yes/No/Maybe)</span>
                <input
                  type="checkbox"
                  checked={attendanceEnabled}
                  onChange={(e) => setAttendanceEnabled(e.target.checked)}
                  className="accent-[#075C43] w-4 h-4"
                />
              </label>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#252525]">Event Status</label>
                <select
                  value={eventStatus}
                  onChange={(e) => setEventStatus(e.target.value as EventStatus)}
                  className="w-full h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs"
                >
                  <option value="published">Published (Live)</option>
                  <option value="draft">Draft</option>
                  <option value="cancelled">Cancelled / Suspended</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
              {canViewFinancials && (
                <>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#252525]">Listing Payment Status</label>
                    <select
                      value={paymentStatus}
                      onChange={(e) => setPaymentStatus(e.target.value as EventPaymentStatus)}
                      className="w-full h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs"
                    >
                      <option value="exempt">Admin Exempt (Free)</option>
                      <option value="paid">Paid Listing</option>
                      <option value="pending">Payment Pending</option>
                      <option value="unpaid">Unpaid</option>
                    </select>
                  </div>
                  <div className="p-3 rounded-xl bg-[#FAF8F1] border border-[#E5DFCF] flex items-center justify-between">
                    <span className="text-[#5B666B]">Calculated Tier Fee ({durationDays}d)</span>
                    <span className="font-bold text-[#075C43] tabular-nums">
                      {paymentStatus === 'exempt' ? '₹0 (Exempt)' : formatCurrencyAmount(computedListingFee)}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // EVENT LISTING SCREEN (Screen 3)
  return (
    <div className="space-y-5">
      {/* Header & Actions */}
      <div className="bg-white rounded-2xl border border-[#E5DFCF] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#252525]">Event Management Directory</h2>
          <p className="text-xs text-[#5B666B] tabular-nums">
            {filteredEvents.length} matching events across {events.length} total listings
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PrintPdfButton
            onClick={() =>
              printReportDocument(
                'Shia Updates — Events Directory Report',
                `Filtered ${filteredEvents.length} event records`,
                ['Title', 'Category', 'Organizer', 'Location', 'Start Date', 'End Date', 'Status'],
                filteredEvents.map((e) => [
                  e.title,
                  e.categoryName,
                  e.organizerName || '—',
                  [e.city, e.country || 'India'].filter(Boolean).join(', ') || '—',
                  e.eventDate,
                  e.endDate || e.eventDate,
                  e.status,
                ])
              )
            }
          />
          <button
            type="button"
            onClick={() =>
              exportRowsToCsv(
                `shia-updates-events-${today}.csv`,
                ['ID', 'Title', 'Category', 'Organizer', 'Country', 'City', 'Venue', 'StartDate', 'EndDate', 'Status', 'PaymentStatus'],
                filteredEvents.map((e) => [
                  e.id,
                  e.title,
                  e.categoryName,
                  e.organizerName || '',
                  e.country || 'India',
                  e.city || '',
                  e.venueName || '',
                  e.eventDate,
                  e.endDate || e.eventDate,
                  e.status,
                  e.paymentStatus || 'exempt',
                ])
              )
            }
            className="h-9 px-3 rounded-lg border border-[#E5DFCF] bg-white hover:bg-[#FAF8F1] text-xs font-semibold text-[#252525] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#075C43]" />
            <span>CSV Export</span>
          </button>
          <button
            type="button"
            onClick={openCreateScreen}
            className="h-9 px-4 rounded-xl bg-[#075C43] hover:bg-[#054635] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Event</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-[#E5DFCF] p-4 space-y-3">
        <div className="flex flex-wrap gap-1.5 border-b border-[#F1ECE0] pb-3">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'published', label: 'Published' },
              { id: 'upcoming', label: 'Upcoming' },
              { id: 'active', label: 'Active' },
              { id: 'expired', label: 'Expired' },
              { id: 'draft', label: 'Draft' },
              { id: 'cancelled', label: 'Cancelled' },
              ...(canViewFinancials
                ? [
                    { id: 'paid' as const, label: 'Paid' },
                    { id: 'unpaid' as const, label: 'Unpaid / Free' },
                  ]
                : []),
            ] as Array<{ id: EventFilterTab; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setStatusTab(tab.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                statusTab === tab.id
                  ? 'bg-[#075C43] text-white'
                  : 'bg-[#FAF8F1] text-[#4E5B61] hover:text-[#252525]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="lg:col-span-2 relative">
            <Search className="w-3.5 h-3.5 text-[#5B666B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search title, organizer, preacher, venue..."
              className="w-full h-9 pl-8 pr-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs focus:outline-none focus:border-[#075C43]"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 px-2.5 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={countryFilter}
            onChange={(e) => {
              setCountryFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 px-2.5 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs"
          >
            <option value="all">All Countries</option>
            {WORLDWIDE_COUNTRIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={cityFilter}
            onChange={(e) => {
              setCityFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 px-2.5 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs"
          >
            <option value="all">All Cities</option>
            {cities.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              title="Start Date From"
              className="w-full h-9 px-2 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-[11px]"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              title="Start Date To"
              className="w-full h-9 px-2 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-[11px]"
            />
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white rounded-2xl border border-[#E5DFCF] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF8F1] border-b border-[#E5DFCF] text-[#5B666B] font-semibold">
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => {
                      setSortBy('title');
                      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
                    }}
                    className="hover:text-[#252525] cursor-pointer"
                  >
                    Event & Category ↕
                  </button>
                </th>
                <th className="py-3 px-3">Organizer</th>
                <th className="py-3 px-3">Location & Venue</th>
                <th className="py-3 px-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSortBy('eventDate');
                      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
                    }}
                    className="hover:text-[#252525] cursor-pointer"
                  >
                    Schedule & Expiry ↕
                  </button>
                </th>
                <th className="py-3 px-3">Status</th>
                {canViewFinancials && <th className="py-3 px-3">Payment</th>}
                <th className="py-3 px-3">Published</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1ECE0]">
              {pagedEvents.map((ev) => {
                const expired = isPastEvent(ev, today) && ev.status !== 'draft' && ev.status !== 'cancelled';
                return (
                  <tr key={ev.id} className="hover:bg-[#FAF8F1]/60 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3 min-w-[210px]">
                        {ev.posterUrl ? (
                          <img
                            src={ev.posterUrl}
                            alt={ev.title}
                            className="w-11 h-11 rounded-lg object-cover border border-[#E5DFCF] shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-lg bg-[#075C43]/10 text-[#075C43] font-bold flex items-center justify-center shrink-0">
                            {ev.categoryName.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveEvent(ev);
                              setViewMode('details');
                            }}
                            className="font-semibold text-[#252525] hover:text-[#075C43] text-left truncate block max-w-[200px] cursor-pointer"
                          >
                            {ev.title}
                          </button>
                          <div className="text-[11px] text-[#5B666B] truncate">
                            {ev.categoryName}
                            {ev.subcategory ? ` · ${ev.subcategory}` : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-[#252525] max-w-[140px] truncate">
                        {ev.organizerName || '—'}
                      </div>
                      <div className="text-[11px] text-[#5B666B] tabular-nums">{ev.contactNumber}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-[#252525]">
                        {[ev.city, ev.country || 'India'].filter(Boolean).join(', ') || '—'}
                      </div>
                      <div className="text-[11px] text-[#5B666B] max-w-[160px] truncate">
                        {ev.venueName || '—'}
                      </div>
                    </td>
                    <td className="py-3 px-3 tabular-nums">
                      <div className="font-medium text-[#252525]">
                        {ev.eventDate} → {ev.endDate || ev.eventDate}
                      </div>
                      <div className="text-[11px] text-[#5B666B]">
                        Expires {ev.listingExpiresAt || ev.endDate || ev.eventDate}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <StatusIndicator
                        label={expired ? 'Expired' : ev.status}
                        tone={
                          ev.status === 'published' && !expired
                            ? 'emerald'
                            : ev.status === 'draft'
                            ? 'gold'
                            : 'red'
                        }
                      />
                    </td>
                    {canViewFinancials && (
                      <td className="py-3 px-3 tabular-nums">
                        <div className="font-semibold text-[#252525]">
                          {ev.paymentStatus === 'paid'
                            ? formatCurrencyAmount(ev.paymentAmountInr || 0)
                            : ev.paymentStatus || 'exempt'}
                        </div>
                      </td>
                    )}
                    <td className="py-3 px-3 text-[11px] text-[#5B666B] tabular-nums">
                      {formatAdminTimestamp(ev.createdAt, ev.eventDate)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          title="View Details"
                          onClick={() => {
                            setActiveEvent(ev);
                            setViewMode('details');
                          }}
                          className="p-1.5 rounded-lg hover:bg-[#FAF8F1] text-[#075C43] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Edit Event"
                          onClick={() => openEditScreen(ev, false)}
                          className="p-1.5 rounded-lg hover:bg-[#FAF8F1] text-[#252525] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Duplicate Event"
                          onClick={() => openEditScreen(ev, true)}
                          className="p-1.5 rounded-lg hover:bg-[#FAF8F1] text-[#5B666B] cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Extend Listing"
                          onClick={() => setExtendingEvent(ev)}
                          className="p-1.5 rounded-lg hover:bg-[#FAF8F1] text-[#C5A04A] cursor-pointer"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title={ev.status === 'published' ? 'Suspend' : 'Publish'}
                          onClick={() =>
                            void onUpdateModeration(ev.id, {
                              status: ev.status === 'published' ? 'cancelled' : 'published',
                              moderationStatus: 'approved',
                            })
                          }
                          className="p-1.5 rounded-lg hover:bg-amber-50 text-amber-700 cursor-pointer"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete Event"
                          onClick={() => setDeleteTarget(ev)}
                          className="p-1.5 rounded-lg hover:bg-red-50 text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {pagedEvents.length === 0 && (
                <tr>
                  <td colSpan={canViewFinancials ? 8 : 7} className="py-10 text-center text-[#5B666B]">
                    No events match your current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <AdminPaginationBar
          page={safePage}
          totalPages={totalPages}
          totalItems={filteredEvents.length}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>

      {/* Extend Listing Modal */}
      {extendingEvent && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E5DFCF] w-full max-w-sm p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#252525]">Extend Event Listing Duration</h3>
            <p className="text-xs text-[#5B666B]">
              Extend <strong>{extendingEvent.title}</strong> beyond {extendingEvent.endDate || extendingEvent.eventDate}.
            </p>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#252525]">Additional Days</label>
              <input
                type="number"
                min={1}
                max={90}
                value={extendDays}
                onChange={(e) => setExtendDays(Math.max(1, Number(e.target.value) || 1))}
                className="w-full h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm tabular-nums"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setExtendingEvent(null)}
                className="h-9 px-3.5 rounded-xl border border-[#E5DFCF] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onExtendListing(extendingEvent, extendDays);
                  setExtendingEvent(null);
                }}
                className="h-9 px-4 rounded-xl bg-[#075C43] text-white text-xs font-semibold cursor-pointer"
              >
                Extend +{extendDays} Days
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteTarget && (
        <DeleteConfirmationDialog
          isOpen={true}
          title="Delete Event Listing"
          itemTitle={deleteTarget.title}
          description={`${deleteTarget.categoryName} · ${deleteTarget.city}. This permanently removes the event document from Shia Updates.`}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={async () => {
            await onDeleteEvent(deleteTarget.id);
            setDeleteTarget(null);
          }}
        />
      )}
    </div>
  );
}
