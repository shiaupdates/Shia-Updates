import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Globe,
  Home,
  Image as ImageIcon,
  ListChecks,
  Lock,
  MapPin,
  MessageCircle,
  Mic,
  Phone,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  AudienceType,
  CityItem,
  CommunityEvent,
  ContactVisibility,
  EventCategory,
  EventPaymentStatus,
  EventStatus,
  EventVisibility,
  InteqalAnnouncement,
  InteqalGender,
  LanguageCode,
  EventParkingAvailability,
  ShabbedariAnjumanGroup,
} from '../types';
import { BLUEPRINT_LIMITS } from '../types';
import { interpolate, TRANSLATIONS } from '../i18n/translations';
import { POSTER_PRESETS, resolveCategorySubcategories } from '../data/seedData';
import { fetchListingPrivateContact } from '../services/firestoreService';
import { normalizeContactVisibility } from '../utils/contactPrivacy';
import { formatReadableDate, getCategoryLabel, getTodayDateStr } from '../utils/formatters';
import {
  extractInteqalDeceasedInfo,
  getDeceasedRequirementMode,
  hasSavedDeceasedDetails,
  normalizeDeceasedGender,
} from '../utils/deceasedPerson';
import {
  clampFatehaDays,
  computeFatehaEndDate,
  FATEHA_DURATION_PACKAGES,
  FATEHA_MAX_DAYS,
  FATEHA_MIN_DAYS,
} from '../utils/fatehaPackages';
import { UniversalImageUploader } from './UniversalImageUploader';
import { ContactPrivacySelector } from './ContactPrivacySelector';
import { DeceasedPersonDetailsSection } from './DeceasedPersonFields';
import { EventCard } from './EventCard';
import { EventDeleteSection } from './EventDeleteSection';
import { GoogleMapsLocationPicker } from './GoogleMapsLocationPicker';
import { RestrictedDatePicker } from './RestrictedDatePicker';
import {
  END_DATE_BEFORE_START_ERROR,
  FATEHA_FUTURE_DATE_ERROR,
  getIstTodayDateStr,
  NON_FATEHA_PAST_DATE_ERROR,
  validateFatehaDateOfDeath,
  validateNonFatehaEndDate,
  validateNonFatehaStartDate,
} from '../utils/eventDateValidation';
import {
  buildPrivateInviteShareText,
  buildPrivateInviteUrl,
  generatePrivateInviteToken,
} from '../utils/privateInvite';
import { buildWhatsAppShareHref, copyShareText } from '../utils/shareListing';
import {
  getEventSubcategoryLabel,
  isEsalESawabCategoryLike,
  normalizeEventAudienceType,
  normalizeEventCategoryFields,
} from '../utils/categoryMigration';
import { Icon } from './ui';

interface EventFormModalProps {
  lang: LanguageCode;
  uid: string;
  isSignedIn?: boolean;
  defaultOrganizerName: string;
  defaultCity: string;
  categories: EventCategory[];
  cities: CityItem[];
  appSettings?: AppSettings | null;
  editingEvent?: CommunityEvent | null;
  repostSourceEvent?: CommunityEvent | null;
  activeInteqalAnnouncements?: InteqalAnnouncement[];
  initialEventDate?: string;
  initialCategoryId?: string;
  initialRawPhoto?: {
    src: string;
    fileName: string;
    isObjectUrl?: boolean;
    ratioChanged?: boolean;
  } | null;
  isPrivilegedManager?: boolean;
  isVerifiedOrganizer?: boolean;
  isBlockedUser?: boolean;
  dailySubmissionCount?: number;
  maxDailySubmissions?: number;
  onClose: () => void;
  onRequireSignIn?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  onRedirectToInteqalForm?: (
    rawPhoto?: {
      src: string;
      fileName: string;
      isObjectUrl?: boolean;
      ratioChanged?: boolean;
    } | null
  ) => void;
  onViewMyListings?: () => void;
  onBackToHome?: () => void;
  onDeleteEvent?: (event: CommunityEvent) => Promise<void>;
  onSave: (
    payload: Omit<
      CommunityEvent,
      'yesCount' | 'noCount' | 'maybeCount' | 'totalResponses' | 'moderationStatus' | 'createdAt' | 'updatedAt'
    >,
    isNew: boolean
  ) => Promise<void>;
}

function isInteqalCategory(cat?: EventCategory): boolean {
  if (!cat) return false;
  if (cat.id === 'cat_intaqal') return true;
  const normalized = cat.name.trim().toLowerCase();
  return normalized === 'inteqal' || normalized === 'intaqal';
}

function isMajlisCategory(cat?: EventCategory): boolean {
  if (!cat) return false;
  if (cat.id === 'cat_majlis') return true;
  return cat.name.trim().toLowerCase() === 'majlis';
}

function isMehfilCategory(cat?: EventCategory): boolean {
  if (!cat) return false;
  if (cat.id === 'cat_jashan' || cat.id === 'cat_mehfil') return true;
  const normalized = cat.name.trim().toLowerCase();
  return normalized === 'mehfil' || normalized === 'jashan' || normalized === 'jashn';
}

function isShabbedariCategory(cat?: EventCategory): boolean {
  if (!cat) return false;
  if (cat.id === 'cat_shab_e_dari') return true;
  const normalized = cat.name.trim().toLowerCase();
  return (
    normalized === 'shabbedari' ||
    normalized === 'shab-e-dari' ||
    normalized === 'shab e dari'
  );
}

function isFatehaCategory(cat?: EventCategory): boolean {
  if (!cat) return false;
  return isEsalESawabCategoryLike(cat.id, cat.name);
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
      'cat_ramzan',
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
    'ramzan',
    'ramadan',
    'sehri',
    'iftar',
    'iftaar',
  ].includes(normalized);
}

function getActiveSubcategoriesForCategory(cat?: EventCategory): string[] {
  return resolveCategorySubcategories(cat)
    .filter((sub) => sub.isActive)
    .map((sub) => sub.name);
}

export function EventFormModal({
  lang,
  uid,
  isSignedIn = true,
  defaultOrganizerName,
  defaultCity,
  categories,
  cities,
  appSettings = null,
  editingEvent,
  repostSourceEvent = null,
  activeInteqalAnnouncements = [],
  initialEventDate,
  initialCategoryId: initialCategoryIdProp,
  initialRawPhoto = null,
  isPrivilegedManager = false,
  isVerifiedOrganizer = false,
  isBlockedUser = false,
  dailySubmissionCount = 0,
  maxDailySubmissions = 3,
  onClose,
  onRequireSignIn,
  onDirtyChange,
  onRedirectToInteqalForm,
  onViewMyListings,
  onBackToHome,
  onDeleteEvent,
  onSave,
}: EventFormModalProps) {
  const t = TRANSLATIONS[lang];
  const initialModeRef = useRef<{ isEditMode: boolean; eventId: string }>({
    isEditMode: Boolean(editingEvent),
    eventId: typeof editingEvent?.id === 'string' ? editingEvent.id.trim() : '',
  });
  const isEditMode = initialModeRef.current.isEditMode;
  const lockedEventId = initialModeRef.current.eventId;

  const seedSourceEvent = editingEvent ?? repostSourceEvent ?? null;
  const normalizedSeedCategory = seedSourceEvent
    ? normalizeEventCategoryFields(seedSourceEvent)
    : null;
  const normalizedEditingCategory = editingEvent ? normalizedSeedCategory : null;

  const activeCategories = categories.filter(
    (c) =>
      c.isActive &&
      c.id !== 'cat_namaz' &&
      c.name.trim().toLowerCase() !== 'namaz' &&
      (!isEditMode || !isInteqalCategory(c) || c.id === normalizedEditingCategory?.categoryId)
  );
  const editingCategoryRecord =
    isEditMode && normalizedEditingCategory?.categoryId
      ? categories.find((c) => c.id === normalizedEditingCategory.categoryId)
      : undefined;
  const selectableCategories =
    editingCategoryRecord && !activeCategories.some((c) => c.id === editingCategoryRecord.id)
      ? [editingCategoryRecord, ...activeCategories]
      : activeCategories;
  const firstNonInteqalCat =
    selectableCategories.find((c) => !isInteqalCategory(c)) || selectableCategories[0];

  const initialCategoryId = isEditMode
    ? normalizedEditingCategory?.categoryId || firstNonInteqalCat?.id || 'cat_majlis'
    : initialCategoryIdProp
    ? initialCategoryIdProp
    : repostSourceEvent
    ? normalizedSeedCategory?.categoryId || firstNonInteqalCat?.id || ''
    : '';
  const initialCatObj = initialCategoryId
    ? selectableCategories.find((c) => c.id === initialCategoryId)
    : undefined;
  const initialSubcategories = getActiveSubcategoriesForCategory(initialCatObj);

  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [subcategory, setSubcategory] = useState<string>(() => {
    if ((isEditMode || repostSourceEvent) && normalizedSeedCategory?.subcategory) {
      return normalizedSeedCategory.subcategory;
    }
    return isEditMode || repostSourceEvent || initialCategoryIdProp ? initialSubcategories[0] || '' : '';
  });
  const [subcategoryCustomName, setSubcategoryCustomName] = useState<string>(
    seedSourceEvent?.subcategoryCustomName || ''
  );

  const initiallyFateha = isFatehaCategory(initialCatObj);
  const [rawSourcePhoto, setRawSourcePhoto] = useState<{
    src: string;
    fileName: string;
    isObjectUrl?: boolean;
  } | null>(() =>
    initialRawPhoto
      ? {
          src: initialRawPhoto.src,
          fileName: initialRawPhoto.fileName,
          isObjectUrl: initialRawPhoto.isObjectUrl,
        }
      : null
  );
  const [cropRequest, setCropRequest] = useState<{
    requestId: number;
    src: string;
    fileName: string;
    notice?: string;
  } | null>(null);
  const [ratioRecropNotice, setRatioRecropNotice] = useState<string | null>(() =>
    initialRawPhoto?.ratioChanged ? t.eventForm.categoryChangedRecrop : null
  );
  const [needsRecropForRatio, setNeedsRecropForRatio] = useState<boolean>(() =>
    Boolean(initialRawPhoto?.ratioChanged)
  );
  const cropReqCounterRef = useRef(0);
  const initialRawCropTriggeredRef = useRef(false);
  const handedOffRawPhotoRef = useRef(false);
  const rawSourcePhotoRef = useRef(rawSourcePhoto);
  rawSourcePhotoRef.current = rawSourcePhoto;

  const [uploadedImageUrl, setUploadedImageUrl] = useState(
    seedSourceEvent?.imageUrl || seedSourceEvent?.posterUrl || ''
  );
  const [uploadedThumbnailUrl, setUploadedThumbnailUrl] = useState(
    seedSourceEvent?.thumbnailUrl || ''
  );
  const [uploadedImageType, setUploadedImageType] = useState<'landscape' | 'portrait'>(
    seedSourceEvent?.imageType || (initiallyFateha ? 'portrait' : 'landscape')
  );
  const [uploadedFileName, setUploadedFileName] = useState(
    seedSourceEvent?.imageUrl || seedSourceEvent?.posterUrl ? 'Current event image' : ''
  );
  const [imageRemoved, setImageRemoved] = useState(false);

  const [title, setTitle] = useState(seedSourceEvent?.title || '');
  const [linkedInteqalId, setLinkedInteqalId] = useState(seedSourceEvent?.linkedInteqalId || '');
  const [linkedInteqalTitle, setLinkedInteqalTitle] = useState(
    seedSourceEvent?.linkedInteqalTitle || ''
  );
  const [deceasedPhoto, setDeceasedPhoto] = useState(
    seedSourceEvent?.deceasedPhoto ||
      (initiallyFateha ? seedSourceEvent?.imageUrl || seedSourceEvent?.posterUrl || '' : '')
  );
  const [deceasedGender, setDeceasedGender] = useState<InteqalGender | ''>(
    normalizeDeceasedGender(
      seedSourceEvent?.deceasedGender ?? (seedSourceEvent as { gender?: unknown } | null)?.gender
    ) || ''
  );
  const [deceasedName, setDeceasedName] = useState(
    seedSourceEvent?.deceasedName || (initiallyFateha ? seedSourceEvent?.title || '' : '')
  );
  const [deceasedFatherName, setDeceasedFatherName] = useState(
    seedSourceEvent?.deceasedFatherName || seedSourceEvent?.fatherName || ''
  );
  const [includeDeceasedForConditional, setIncludeDeceasedForConditional] = useState<boolean>(() =>
    Boolean(seedSourceEvent && hasSavedDeceasedDetails(seedSourceEvent))
  );
  const [deceasedValidationAttempted, setDeceasedValidationAttempted] = useState(false);
  const [audienceType, setAudienceType] = useState<AudienceType>(() =>
    normalizeEventAudienceType(
      seedSourceEvent?.audienceType ?? (seedSourceEvent as { audience?: unknown } | null)?.audience
    )
  );
  const todayIst = getIstTodayDateStr();
  const [eventDate, setEventDate] = useState(() => {
    if (editingEvent?.eventDate) return editingEvent.eventDate;
    if (initialEventDate && initialEventDate >= todayIst) return initialEventDate;
    return todayIst;
  });
  const [expiredDate, setExpiredDate] = useState(() =>
    editingEvent
      ? editingEvent.expiredDate || ''
      : repostSourceEvent?.expiredDate || todayIst
  );
  const [fatehaDays, setFatehaDays] = useState<number>(() =>
    clampFatehaDays(seedSourceEvent?.fatehaDays ?? 3)
  );
  const [customFatehaMode, setCustomFatehaMode] = useState<boolean>(() =>
    Boolean(
      seedSourceEvent?.fatehaDays &&
        !FATEHA_DURATION_PACKAGES.some((p) => p.days === seedSourceEvent.fatehaDays)
    )
  );
  const [endDate, setEndDate] = useState(editingEvent?.endDate || '');
  const [startTime, setStartTime] = useState(
    seedSourceEvent ? seedSourceEvent.startTime || '' : initiallyFateha ? '' : '19:30'
  );
  const [endTime, setEndTime] = useState(seedSourceEvent?.endTime || '');
  const [repeatWeekly, setRepeatWeekly] = useState<boolean>(Boolean(seedSourceEvent?.repeatWeekly));
  const [preacherName, setPreacherName] = useState(seedSourceEvent?.preacherName || '');
  const [madhkhwanList, setMadhkhwanList] = useState<string[]>(() =>
    seedSourceEvent?.madhkhwanNames && seedSourceEvent.madhkhwanNames.length > 0
      ? seedSourceEvent.madhkhwanNames
      : ['']
  );
  const [nauhakhwanList, setNauhakhwanList] = useState<string[]>(() =>
    seedSourceEvent?.nauhakhwanNames && seedSourceEvent.nauhakhwanNames.length > 0
      ? seedSourceEvent.nauhakhwanNames
      : ['']
  );
  const [anjumanGroups, setAnjumanGroups] = useState<ShabbedariAnjumanGroup[]>(() =>
    seedSourceEvent?.anjumanGroups && seedSourceEvent.anjumanGroups.length > 0
      ? seedSourceEvent.anjumanGroups.map((g) => ({
          anjumanName: g.anjumanName || '',
          nauhakhwanNames:
            g.nauhakhwanNames && g.nauhakhwanNames.length > 0 ? g.nauhakhwanNames : [''],
        }))
      : [{ anjumanName: '', nauhakhwanNames: [''] }]
  );
  const [organizerName, setOrganizerName] = useState(
    seedSourceEvent?.organizerName || defaultOrganizerName || ''
  );
  const [contactNumber, setContactNumber] = useState(seedSourceEvent?.contactNumber || '');
  const [contactVisibility, setContactVisibility] = useState<ContactVisibility>(() =>
    seedSourceEvent ? normalizeContactVisibility(seedSourceEvent) : 'hidden'
  );
  const [city, setCity] = useState(seedSourceEvent?.city || defaultCity || 'Mumbai');
  const [venueName, setVenueName] = useState(seedSourceEvent?.venueName || '');
  const lastAutoVenueNameRef = useRef<string>('');
  const [address, setAddress] = useState(seedSourceEvent?.address || '');
  const [mapQuery, setMapQuery] = useState(seedSourceEvent?.mapQuery || '');
  const [latitude, setLatitude] = useState<number | undefined>(seedSourceEvent?.latitude);
  const [longitude, setLongitude] = useState<number | undefined>(seedSourceEvent?.longitude);
  const [niyazOption, setNiyazOption] = useState<'Dine In' | 'Take Away' | ''>(() =>
    seedSourceEvent
      ? seedSourceEvent.foodAvailable
        ? (seedSourceEvent.foodDetails || '').toLowerCase().includes('take away')
          ? 'Take Away'
          : 'Dine In'
        : ''
      : ''
  );
  const [parkingAvailability, setParkingAvailability] = useState<EventParkingAvailability | ''>(
    seedSourceEvent?.parkingAvailability === 'two_wheeler' ||
      seedSourceEvent?.parkingAvailability === 'two_and_four_wheeler' ||
      seedSourceEvent?.parkingAvailability === 'not_available'
      ? seedSourceEvent.parkingAvailability
      : ''
  );
  const [additionalInfo, setAdditionalInfo] = useState(
    seedSourceEvent?.additionalInfo || ''
  );
  const [visibility, setVisibility] = useState<EventVisibility>(
    seedSourceEvent?.visibility === 'private' ? 'private' : 'public'
  );
  const [copiedInviteLink, setCopiedInviteLink] = useState(false);

  const alreadyPaidOrPublished = Boolean(
    editingEvent &&
      (editingEvent.paymentStatus === 'paid' ||
        editingEvent.status === 'published' ||
        editingEvent.status === 'completed' ||
        editingEvent.status === 'cancelled')
  );
  const [step, setStep] = useState<'form' | 'submitted'>('form');
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4 | 5>(() =>
    initialRawPhoto ? 2 : 1
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submittedSummary, setSubmittedSummary] = useState<{
    title: string;
    categoryLabel: string;
    dateLabel: string;
    city: string;
    autoApproved?: boolean;
    isPrivate?: boolean;
    privateToken?: string;
    inviteUrl?: string;
    inviteShareText?: string;
  } | null>(null);
  const [hasLocalDraft, setHasLocalDraft] = useState(false);
  const [draftAutoSavedAt, setDraftAutoSavedAt] = useState<string | null>(null);
  const [draftNotice, setDraftNotice] = useState<string | null>(null);
  const draftRestoredRef = useRef(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const errorBannerRef = useRef<HTMLDivElement | null>(null);
  const savedSuccessfullyRef = useRef(false);

  const draftStorageKey = useMemo(() => {
    if (!uid || repostSourceEvent) return '';
    return isEditMode && lockedEventId
      ? `shia_updates_event_draft_edit_${uid}_${lockedEventId}`
      : `shia_updates_event_draft_${uid}`;
  }, [uid, isEditMode, lockedEventId, repostSourceEvent]);

  const clearFieldError = useCallback((key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const formFingerprint = useMemo(
    () =>
      JSON.stringify({
        categoryId,
        subcategory,
        subcategoryCustomName,
        uploadedImageUrl,
        uploadedThumbnailUrl,
        uploadedImageType,
        imageRemoved,
        title,
        linkedInteqalId,
        deceasedPhoto,
        deceasedGender,
        deceasedName,
        deceasedFatherName,
        includeDeceasedForConditional,
        audienceType,
        eventDate,
        expiredDate,
        fatehaDays,
        endDate,
        startTime,
        endTime,
        repeatWeekly,
        preacherName,
        madhkhwanList,
        nauhakhwanList,
        anjumanGroups,
        organizerName,
        contactNumber,
        contactVisibility,
        city,
        venueName,
        address,
        mapQuery,
        latitude,
        longitude,
        niyazOption,
        parkingAvailability,
        additionalInfo,
        visibility,
        step,
      }),
    [
      categoryId,
      subcategory,
      subcategoryCustomName,
      uploadedImageUrl,
      uploadedThumbnailUrl,
      uploadedImageType,
      imageRemoved,
      title,
      linkedInteqalId,
      deceasedPhoto,
      deceasedGender,
      deceasedName,
      deceasedFatherName,
      includeDeceasedForConditional,
      audienceType,
      eventDate,
      expiredDate,
      fatehaDays,
      endDate,
      startTime,
      endTime,
      repeatWeekly,
      preacherName,
      madhkhwanList,
      nauhakhwanList,
      anjumanGroups,
      organizerName,
      contactNumber,
      contactVisibility,
      city,
      venueName,
      address,
      mapQuery,
      latitude,
      longitude,
      niyazOption,
      parkingAvailability,
      additionalInfo,
      visibility,
      step,
    ]
  );
  const initialFingerprintRef = useRef<string | null>(null);
  if (initialFingerprintRef.current === null) {
    initialFingerprintRef.current = formFingerprint;
  }
  const hydratedContactIdRef = useRef<string | null>(null);
  useEffect(() => {
    const srcId = seedSourceEvent?.id;
    if (!srcId || seedSourceEvent?.contactNumber) return;
    if (hydratedContactIdRef.current === srcId) return;
    hydratedContactIdRef.current = srcId;
    let active = true;
    void fetchListingPrivateContact('event', srcId).then((num) => {
      if (!active || !num) return;
      setContactNumber((prev) => {
        if (prev.trim().length > 0) return prev;
        initialFingerprintRef.current = null;
        return num;
      });
    });
    return () => {
      active = false;
    };
  }, [seedSourceEvent?.id, seedSourceEvent?.contactNumber]);

  const isFormDirty =
    !savedSuccessfullyRef.current && formFingerprint !== initialFingerprintRef.current;

  useEffect(() => {
    onDirtyChange?.(isFormDirty);
  }, [isFormDirty, onDirtyChange]);

  useEffect(() => {
    return () => {
      onDirtyChange?.(false);
      if (
        !handedOffRawPhotoRef.current &&
        rawSourcePhotoRef.current?.isObjectUrl &&
        rawSourcePhotoRef.current.src
      ) {
        URL.revokeObjectURL(rawSourcePhotoRef.current.src);
      }
    };
  }, [onDirtyChange]);

  useEffect(() => {
    if (!isFormDirty || submitting) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isFormDirty, submitting]);

  useEffect(() => {
    if (errorMsg) {
      errorBannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [errorMsg]);

  // Restore saved local draft on mount (create mode or interrupted edit session)
  useEffect(() => {
    if (
      draftRestoredRef.current ||
      !draftStorageKey ||
      !isSignedIn ||
      initialCategoryIdProp ||
      initialRawPhoto
    ) {
      return;
    }
    draftRestoredRef.current = true;
    try {
      const raw = localStorage.getItem(draftStorageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object') return;
      const savedAt = typeof parsed.savedAt === 'number' ? parsed.savedAt : 0;
      if (savedAt > 0 && Date.now() - savedAt > 7 * 24 * 60 * 60 * 1000) {
        localStorage.removeItem(draftStorageKey);
        return;
      }
      if (typeof parsed.categoryId === 'string') setCategoryId(parsed.categoryId);
      if (typeof parsed.subcategory === 'string') setSubcategory(parsed.subcategory);
      if (typeof parsed.subcategoryCustomName === 'string') {
        setSubcategoryCustomName(parsed.subcategoryCustomName);
      }
      if (typeof parsed.title === 'string') setTitle(parsed.title);
      if (typeof parsed.deceasedPhoto === 'string') setDeceasedPhoto(parsed.deceasedPhoto);
      if (parsed.deceasedGender === 'male' || parsed.deceasedGender === 'female') {
        setDeceasedGender(parsed.deceasedGender);
      }
      if (typeof parsed.deceasedName === 'string') setDeceasedName(parsed.deceasedName);
      if (typeof parsed.deceasedFatherName === 'string') {
        setDeceasedFatherName(parsed.deceasedFatherName);
      }
      if (typeof parsed.includeDeceasedForConditional === 'boolean') {
        setIncludeDeceasedForConditional(parsed.includeDeceasedForConditional);
      }
      if (parsed.audienceType !== undefined) {
        setAudienceType(normalizeEventAudienceType(parsed.audienceType));
      }
      if (typeof parsed.eventDate === 'string' && parsed.eventDate >= todayIst) {
        setEventDate(parsed.eventDate);
      }
      if (typeof parsed.endDate === 'string' && (!parsed.endDate || parsed.endDate >= todayIst)) {
        setEndDate(parsed.endDate);
      }
      if (typeof parsed.expiredDate === 'string' && parsed.expiredDate <= todayIst) {
        setExpiredDate(parsed.expiredDate);
      }
      if (typeof parsed.fatehaDays === 'number') setFatehaDays(clampFatehaDays(parsed.fatehaDays));
      if (typeof parsed.customFatehaMode === 'boolean') {
        setCustomFatehaMode(parsed.customFatehaMode);
      }
      if (typeof parsed.startTime === 'string') setStartTime(parsed.startTime);
      if (typeof parsed.endTime === 'string') setEndTime(parsed.endTime);
      if (typeof parsed.repeatWeekly === 'boolean') setRepeatWeekly(parsed.repeatWeekly);
      if (typeof parsed.preacherName === 'string') setPreacherName(parsed.preacherName);
      if (Array.isArray(parsed.madhkhwanList)) {
        setMadhkhwanList(parsed.madhkhwanList.map((v) => String(v || '')));
      }
      if (Array.isArray(parsed.nauhakhwanList)) {
        setNauhakhwanList(parsed.nauhakhwanList.map((v) => String(v || '')));
      }
      if (Array.isArray(parsed.anjumanGroups)) {
        setAnjumanGroups(
          parsed.anjumanGroups.map((g: unknown) => {
            const grp = (g && typeof g === 'object' ? g : {}) as Record<string, unknown>;
            return {
              anjumanName: String(grp.anjumanName || ''),
              nauhakhwanNames: Array.isArray(grp.nauhakhwanNames)
                ? grp.nauhakhwanNames.map((n) => String(n || ''))
                : [''],
            };
          })
        );
      }
      if (typeof parsed.organizerName === 'string') setOrganizerName(parsed.organizerName);
      if (typeof parsed.contactNumber === 'string') setContactNumber(parsed.contactNumber);
      if (
        parsed.contactVisibility === 'public' ||
        parsed.contactVisibility === 'yes_attendees' ||
        parsed.contactVisibility === 'hidden'
      ) {
        setContactVisibility(parsed.contactVisibility);
      }
      if (typeof parsed.city === 'string') setCity(parsed.city);
      if (typeof parsed.venueName === 'string') setVenueName(parsed.venueName);
      if (typeof parsed.address === 'string') setAddress(parsed.address);
      if (typeof parsed.mapQuery === 'string') setMapQuery(parsed.mapQuery);
      if (typeof parsed.latitude === 'number') setLatitude(parsed.latitude);
      if (typeof parsed.longitude === 'number') setLongitude(parsed.longitude);
      if (parsed.niyazOption === 'Dine In' || parsed.niyazOption === 'Take Away' || parsed.niyazOption === '') {
        setNiyazOption(parsed.niyazOption);
      }
      if (
        parsed.parkingAvailability === 'two_wheeler' ||
        parsed.parkingAvailability === 'two_and_four_wheeler' ||
        parsed.parkingAvailability === 'not_available' ||
        parsed.parkingAvailability === ''
      ) {
        setParkingAvailability(parsed.parkingAvailability);
      }
      if (typeof parsed.additionalInfo === 'string') setAdditionalInfo(parsed.additionalInfo);
      if (typeof parsed.uploadedImageUrl === 'string') setUploadedImageUrl(parsed.uploadedImageUrl);
      if (typeof parsed.uploadedThumbnailUrl === 'string') {
        setUploadedThumbnailUrl(parsed.uploadedThumbnailUrl);
      }
      if (parsed.uploadedImageType === 'landscape' || parsed.uploadedImageType === 'portrait') {
        setUploadedImageType(parsed.uploadedImageType);
      }
      if (typeof parsed.linkedInteqalId === 'string') setLinkedInteqalId(parsed.linkedInteqalId);
      if (typeof parsed.linkedInteqalTitle === 'string') {
        setLinkedInteqalTitle(parsed.linkedInteqalTitle);
      }
      if (typeof parsed.uploadedFileName === 'string') setUploadedFileName(parsed.uploadedFileName);
      if (typeof parsed.imageRemoved === 'boolean') setImageRemoved(parsed.imageRemoved);
      if (parsed.visibility === 'private' || parsed.visibility === 'public') {
        setVisibility(parsed.visibility);
      }
      if (
        parsed.wizardStep === 1 ||
        parsed.wizardStep === 2 ||
        parsed.wizardStep === 3 ||
        parsed.wizardStep === 4 ||
        parsed.wizardStep === 5
      ) {
        setWizardStep(parsed.wizardStep);
      }
      setHasLocalDraft(true);
      setDraftNotice(t.eventForm.draftRestored);
    } catch {
      // Ignore malformed draft payload
    }
  }, [draftStorageKey, isSignedIn, todayIst]);

  // Auto-save form progress locally (debounced)
  useEffect(() => {
    if (!draftStorageKey || !isSignedIn || step !== 'form' || savedSuccessfullyRef.current) return;
    const hasMeaningfulInput =
      isFormDirty ||
      title.trim().length > 0 ||
      deceasedName.trim().length > 0 ||
      contactNumber.trim().length > 0 ||
      venueName.trim().length > 0 ||
      address.trim().length > 0 ||
      additionalInfo.trim().length > 0 ||
      uploadedImageUrl.length > 0;
    if (!hasMeaningfulInput) return;

    const timer = window.setTimeout(() => {
      const payload = {
        savedAt: Date.now(),
        wizardStep,
        categoryId,
        subcategory,
        subcategoryCustomName,
        title,
        deceasedPhoto,
        deceasedGender,
        deceasedName,
        deceasedFatherName,
        includeDeceasedForConditional,
        audienceType,
        eventDate,
        endDate,
        expiredDate,
        fatehaDays,
        customFatehaMode,
        startTime,
        endTime,
        repeatWeekly,
        preacherName,
        madhkhwanList,
        nauhakhwanList,
        anjumanGroups,
        organizerName,
        contactNumber,
        contactVisibility,
        city,
        venueName,
        address,
        mapQuery,
        latitude,
        longitude,
        niyazOption,
        parkingAvailability,
        additionalInfo,
        uploadedImageUrl,
        uploadedThumbnailUrl,
        uploadedImageType,
        linkedInteqalId,
        linkedInteqalTitle,
        uploadedFileName,
        imageRemoved,
        visibility,
      };
      try {
        localStorage.setItem(draftStorageKey, JSON.stringify(payload));
        setHasLocalDraft(true);
        setDraftAutoSavedAt(
          new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        );
      } catch {
        // Fallback without large base64 image if quota is tight
        try {
          localStorage.setItem(
            draftStorageKey,
            JSON.stringify({
              ...payload,
              uploadedImageUrl: '',
              uploadedThumbnailUrl: '',
              deceasedPhoto: '',
            })
          );
          setHasLocalDraft(true);
          setDraftAutoSavedAt(
            new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          );
        } catch {
          // Ignore storage quota errors
        }
      }
    }, 450);

    return () => window.clearTimeout(timer);
  }, [
    draftStorageKey,
    isSignedIn,
    step,
    isFormDirty,
    wizardStep,
    categoryId,
    subcategory,
    subcategoryCustomName,
    title,
    deceasedPhoto,
    deceasedGender,
    deceasedName,
    deceasedFatherName,
    includeDeceasedForConditional,
    audienceType,
    eventDate,
    endDate,
    expiredDate,
    fatehaDays,
    customFatehaMode,
    startTime,
    endTime,
    preacherName,
    madhkhwanList,
    nauhakhwanList,
    anjumanGroups,
    organizerName,
    contactNumber,
    contactVisibility,
    city,
    venueName,
    address,
    mapQuery,
    latitude,
    longitude,
    niyazOption,
    parkingAvailability,
    additionalInfo,
    uploadedImageUrl,
    uploadedThumbnailUrl,
    uploadedImageType,
    linkedInteqalId,
    linkedInteqalTitle,
    uploadedFileName,
    imageRemoved,
    visibility,
  ]);

  const selectedCategory = categoryId
    ? selectableCategories.find((c) => c.id === categoryId)
    : undefined;
  const isFateha = isFatehaCategory(selectedCategory);
  const activeSubcategories = getActiveSubcategoriesForCategory(selectedCategory);
  const legacyEventSubcategory =
    normalizedEditingCategory?.categoryId === categoryId &&
    normalizedEditingCategory?.subcategory &&
    !activeSubcategories.includes(normalizedEditingCategory.subcategory)
      ? normalizedEditingCategory.subcategory
      : '';
  const availableSubcategories = legacyEventSubcategory
    ? [legacyEventSubcategory, ...activeSubcategories]
    : activeSubcategories;
  const effectiveSubcategory = availableSubcategories.includes(subcategory)
    ? subcategory
    : legacyEventSubcategory || availableSubcategories[0] || '';
  const isLegacyPublishedFatehaWithoutDuration = Boolean(
    isEditMode &&
      isFateha &&
      alreadyPaidOrPublished &&
      !(typeof editingEvent?.fatehaDays === 'number' && editingEvent.fatehaDays >= 1)
  );
  const canEditFatehaDuration = Boolean(
    isFateha && (!alreadyPaidOrPublished || isPrivilegedManager || editingEvent?.status === 'draft')
  );
  const fatehaStartDate = editingEvent?.eventDate || getTodayDateStr();
  const safeFatehaDays = clampFatehaDays(fatehaDays);
  const fatehaPreviewEndDate = computeFatehaEndDate(fatehaStartDate, safeFatehaDays);
  const listingMode = appSettings?.listingMode === 'paid' ? 'paid' : 'free';
  const isAccountBlocked = Boolean(isBlockedUser && !isPrivilegedManager);
  const BLOCKED_ACCOUNT_ERROR =
    'Your account has been blocked by Admin. You cannot post or edit listings.';
  const requiresQuotaSlot =
    !isPrivilegedManager && (!isEditMode || editingEvent?.status === 'draft');
  const isDailyLimitReached =
    requiresQuotaSlot &&
    !editingEvent?.submissionQuotaCounted &&
    dailySubmissionCount >= maxDailySubmissions;
  const DAILY_LIMIT_ERROR = t.eventForm.dailyLimitReached;
  const showMehfilReciters = !isFateha && isMehfilCategory(selectedCategory);
  const showMajlisReciters = !isFateha && isMajlisCategory(selectedCategory);
  const showShabbedariGroups = !isFateha && isShabbedariCategory(selectedCategory);
  const showParkingAvailability = !isFateha && isParkingVisibleForCategory(selectedCategory);
  const deceasedRequirementMode = getDeceasedRequirementMode({
    category: selectedCategory,
    subcategory: effectiveSubcategory,
  });
  const showDeceasedSection =
    deceasedRequirementMode === 'always' ||
    (deceasedRequirementMode === 'conditional' && includeDeceasedForConditional);

  useEffect(() => {
    if (!initialRawPhoto || initialRawCropTriggeredRef.current || !categoryId) return;
    initialRawCropTriggeredRef.current = true;
    const noticeMsg = initialRawPhoto.ratioChanged
      ? t.eventForm.categoryChangedRecrop
      : undefined;
    cropReqCounterRef.current += 1;
    setCropRequest({
      requestId: cropReqCounterRef.current,
      src: initialRawPhoto.src,
      fileName: initialRawPhoto.fileName,
      notice: noticeMsg,
    });
  }, [initialRawPhoto, categoryId]);

  const handleCategoryChange = (nextId: string) => {
    clearFieldError('categoryId');
    clearFieldError('subcategory');
    clearFieldError('photo');
    if (!nextId) {
      setCategoryId('');
      setSubcategory('');
      setSubcategoryCustomName('');
      setDeceasedValidationAttempted(false);
      return;
    }
    const matchedCat = selectableCategories.find((c) => c.id === nextId);
    const prevCategorySelected = Boolean(categoryId && selectedCategory);
    const prevWasFateha = prevCategorySelected ? isFatehaCategory(selectedCategory) : null;
    const currentCroppedPhoto = uploadedImageUrl || deceasedPhoto;
    const cropSource =
      rawSourcePhoto ||
      (currentCroppedPhoto
        ? { src: currentCroppedPhoto, fileName: uploadedFileName || 'event-photo.jpg' }
        : null);

    if (!editingEvent && isInteqalCategory(matchedCat) && onRedirectToInteqalForm) {
      handedOffRawPhotoRef.current = Boolean(
        cropSource && rawSourcePhotoRef.current && cropSource.src === rawSourcePhotoRef.current.src
      );
      const ratioChangedForInteqal = Boolean(prevCategorySelected && prevWasFateha === false && cropSource);
      onRedirectToInteqalForm(
        cropSource
          ? {
              src: cropSource.src,
              fileName: cropSource.fileName,
              isObjectUrl: Boolean(
                rawSourcePhotoRef.current?.isObjectUrl && cropSource.src === rawSourcePhotoRef.current.src
              ),
              ratioChanged: ratioChangedForInteqal,
            }
          : null
      );
      return;
    }

    const nextIsFateha = isFatehaCategory(matchedCat);
    const ratioChanged = Boolean(prevCategorySelected && prevWasFateha !== nextIsFateha);

    setCategoryId(nextId);
    setDeceasedValidationAttempted(false);
    setSubcategoryCustomName('');

    if (ratioChanged) {
      setUploadedImageUrl('');
      setUploadedThumbnailUrl('');
      setImageRemoved(false);
      setUploadedImageType(nextIsFateha ? 'portrait' : 'landscape');
      if (nextIsFateha) {
        setDeceasedPhoto('');
        setStartTime((prev) => (prev === '19:30' ? '' : prev));
      } else {
        setLinkedInteqalId('');
        setLinkedInteqalTitle('');
        setStartTime((prev) => prev || '19:30');
      }
      if (cropSource) {
        if (!rawSourcePhoto) {
          setRawSourcePhoto({ src: cropSource.src, fileName: cropSource.fileName });
        }
        const recropMsg = t.eventForm.categoryChangedRecrop;
        setRatioRecropNotice(recropMsg);
        setNeedsRecropForRatio(true);
        setWizardStep(2);
        cropReqCounterRef.current += 1;
        setCropRequest({
          requestId: cropReqCounterRef.current,
          src: cropSource.src,
          fileName: cropSource.fileName,
          notice: recropMsg,
        });
      } else {
        setUploadedFileName('');
        setRatioRecropNotice(null);
        setNeedsRecropForRatio(false);
      }
    } else if (!prevCategorySelected && matchedCat) {
      setUploadedImageType(nextIsFateha ? 'portrait' : 'landscape');
      if (nextIsFateha) {
        setStartTime((prev) => (prev === '19:30' ? '' : prev));
      } else {
        setStartTime((prev) => prev || '19:30');
      }
    }
    if (!isParkingVisibleForCategory(matchedCat)) {
      setParkingAvailability('');
    }
    const nextSubs = getActiveSubcategoriesForCategory(matchedCat);
    if (normalizedEditingCategory?.categoryId === nextId && normalizedEditingCategory.subcategory) {
      setSubcategory(normalizedEditingCategory.subcategory);
    } else {
      setSubcategory(nextSubs[0] || '');
    }
  };

  const updateReciterRow = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    index: number,
    value: string
  ) => {
    setter((prev) => prev.map((item, i) => (i === index ? value : item)));
  };

  const addReciterRow = (setter: React.Dispatch<React.SetStateAction<string[]>>) => {
    setter((prev) =>
      prev.length < BLUEPRINT_LIMITS.reciterListMax ? [...prev, ''] : prev
    );
  };

  const removeReciterRow = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    index: number
  ) => {
    setter((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : ['']));
  };

  const updateAnjumanGroupName = (groupIdx: number, value: string) => {
    setAnjumanGroups((prev) =>
      prev.map((g, i) => (i === groupIdx ? { ...g, anjumanName: value } : g))
    );
  };

  const addAnjumanGroup = () => {
    setAnjumanGroups((prev) =>
      prev.length < BLUEPRINT_LIMITS.anjumanGroupMax
        ? [...prev, { anjumanName: '', nauhakhwanNames: [''] }]
        : prev
    );
  };

  const removeAnjumanGroup = (groupIdx: number) => {
    setAnjumanGroups((prev) =>
      prev.length > 1
        ? prev.filter((_, i) => i !== groupIdx)
        : [{ anjumanName: '', nauhakhwanNames: [''] }]
    );
  };

  const updateGroupNauhakhwan = (groupIdx: number, nauIdx: number, value: string) => {
    setAnjumanGroups((prev) =>
      prev.map((g, i) =>
        i === groupIdx
          ? {
              ...g,
              nauhakhwanNames: g.nauhakhwanNames.map((n, ni) => (ni === nauIdx ? value : n)),
            }
          : g
      )
    );
  };

  const addGroupNauhakhwan = (groupIdx: number) => {
    setAnjumanGroups((prev) =>
      prev.map((g, i) =>
        i === groupIdx && g.nauhakhwanNames.length < BLUEPRINT_LIMITS.reciterListMax
          ? { ...g, nauhakhwanNames: [...g.nauhakhwanNames, ''] }
          : g
      )
    );
  };

  const removeGroupNauhakhwan = (groupIdx: number, nauIdx: number) => {
    setAnjumanGroups((prev) =>
      prev.map((g, i) =>
        i === groupIdx
          ? {
              ...g,
              nauhakhwanNames:
                g.nauhakhwanNames.length > 1
                  ? g.nauhakhwanNames.filter((_, ni) => ni !== nauIdx)
                  : [''],
            }
          : g
      )
    );
  };

  interface PreparedEventSubmission {
    basePayload: Omit<
      CommunityEvent,
      | 'yesCount'
      | 'noCount'
      | 'maybeCount'
      | 'totalResponses'
      | 'moderationStatus'
      | 'createdAt'
      | 'updatedAt'
      | 'status'
      | 'paymentAmountInr'
      | 'paymentSubtotalInr'
      | 'paymentTaxInr'
      | 'paymentTaxRatePercent'
      | 'paymentMethod'
      | 'paymentReference'
      | 'paymentGateway'
      | 'paymentFailureReason'
      | 'paymentStatus'
    >;
    subtotalInr: number;
    taxInr: number;
    totalPayableInr: number;
    taxRatePercent: number;
    effectiveTitle: string;
    chosenCatName: string;
    chosenSubcategory?: string;
  }

  const validateAndBuildEventBase = (): PreparedEventSubmission | null => {
    const chosenCat = categoryId
      ? selectableCategories.find((c) => c.id === categoryId) ||
        categories.find((c) => c.id === categoryId)
      : undefined;
    if (!chosenCat) {
      setErrorMsg('Please select an event category.');
      return null;
    }
    if (needsRecropForRatio) {
      setErrorMsg(t.eventForm.categoryChangedRecrop);
      setWizardStep(2);
      return null;
    }
    if (!editingEvent && isInteqalCategory(chosenCat) && onRedirectToInteqalForm) {
      handedOffRawPhotoRef.current = Boolean(rawSourcePhotoRef.current);
      onRedirectToInteqalForm(rawSourcePhotoRef.current);
      return null;
    }

    const isFatehaChosen = isFatehaCategory(chosenCat);
    const activeSubsForChosen = getActiveSubcategoriesForCategory(chosenCat);
    const hasLegacyEditingSub = Boolean(
      normalizedEditingCategory?.subcategory &&
        normalizedEditingCategory.categoryId === chosenCat.id
    );
    const reqSubcategories =
      activeSubsForChosen.length > 0 || hasLegacyEditingSub ? availableSubcategories : [];
    const chosenSubcategory = reqSubcategories.includes(subcategory)
      ? subcategory
      : reqSubcategories[0] || '';
    if (reqSubcategories.length > 0 && !chosenSubcategory) {
      setErrorMsg('Please select an event subcategory.');
      return null;
    }
    const submitDeceasedMode = getDeceasedRequirementMode({
      category: chosenCat,
      subcategory: chosenSubcategory,
    });
    const requiresDeceasedDetails =
      submitDeceasedMode === 'always' ||
      (submitDeceasedMode === 'conditional' && includeDeceasedForConditional);

    if (requiresDeceasedDetails) {
      if (deceasedGender !== 'male' && deceasedGender !== 'female') {
        setDeceasedValidationAttempted(true);
        setErrorMsg(t.deceased.genderRequiredError);
        return null;
      }
      const cleanDecName = deceasedName.trim();
      if (cleanDecName.length < (isFatehaChosen ? 3 : 2)) {
        setDeceasedValidationAttempted(true);
        setErrorMsg(t.deceased.fullNameRequiredError);
        return null;
      }
      if (deceasedFatherName.trim().length < 2) {
        setDeceasedValidationAttempted(true);
        setErrorMsg(t.deceased.fatherNameRequiredError);
        return null;
      }
    }

    const effectiveTitle = isFatehaChosen ? deceasedName.trim() : title.trim();
    if (effectiveTitle.length < 3) {
      setErrorMsg(
        isFatehaChosen
          ? 'Please enter the deceased person’s full name (at least 3 characters).'
          : 'Please enter an event title (at least 3 characters).'
      );
      return null;
    }
    const submitTodayIst = getIstTodayDateStr();
    if (isFatehaChosen) {
      const dodValidation = validateFatehaDateOfDeath(expiredDate, submitTodayIst);
      if (!dodValidation.valid) {
        setErrorMsg(dodValidation.error || FATEHA_FUTURE_DATE_ERROR);
        return null;
      }
      if (contactNumber.trim().length < 6) {
        setErrorMsg('Please enter a valid contact number (at least 6 digits).');
        return null;
      }
    } else {
      const startValidation = validateNonFatehaStartDate(eventDate, submitTodayIst);
      if (!startValidation.valid) {
        setErrorMsg(startValidation.error || NON_FATEHA_PAST_DATE_ERROR);
        return null;
      }
      const endValidation = validateNonFatehaEndDate(endDate, eventDate, submitTodayIst);
      if (!endValidation.valid) {
        setErrorMsg(endValidation.error || END_DATE_BEFORE_START_ERROR);
        return null;
      }
      if (!startTime) {
        setErrorMsg('Please select event start time.');
        return null;
      }
      if (contactNumber.trim().length < 6) {
        setErrorMsg('Please enter a valid contact number (at least 6 digits).');
        return null;
      }
      const hasVenueGpsOrSearch =
        (typeof latitude === 'number' &&
          Number.isFinite(latitude) &&
          typeof longitude === 'number' &&
          Number.isFinite(longitude)) ||
        address.trim().length >= 3 ||
        mapQuery.trim().length >= 3 ||
        (isEditMode && Boolean(editingEvent?.city?.trim()));
      if (!hasVenueGpsOrSearch || city.trim().length < 2) {
        setErrorMsg(
          'Please search and select the Venue GPS Location on Google Maps or tap Auto Locate (GPS).'
        );
        return null;
      }
    }

    const lockPublishedFatehaDuration = Boolean(
      alreadyPaidOrPublished && !isPrivilegedManager && editingEvent && isFatehaChosen
    );
    const resolvedFatehaDays = isFatehaChosen
      ? lockPublishedFatehaDuration
        ? editingEvent?.fatehaDays
        : clampFatehaDays(fatehaDays)
      : undefined;
    const subtotalInr = 0;
    const taxInr = 0;
    const totalPayableInr = 0;

    if (!isFatehaChosen && isShabbedariCategory(chosenCat)) {
      const hasDanglingNauhakhwan = anjumanGroups.some(
        (g) => !g.anjumanName.trim() && g.nauhakhwanNames.some((n) => n.trim().length > 0)
      );
      if (hasDanglingNauhakhwan) {
        setErrorMsg('Please enter the Anjuman / Sangat name for every group with Nauhakhwan.');
        return null;
      }
    }

    const cleanMadhkhwan =
      !isFatehaChosen && isMehfilCategory(chosenCat)
        ? madhkhwanList.map((n) => n.trim()).filter(Boolean).slice(0, BLUEPRINT_LIMITS.reciterListMax)
        : [];
    const cleanNauhakhwan =
      !isFatehaChosen && isMajlisCategory(chosenCat)
        ? nauhakhwanList.map((n) => n.trim()).filter(Boolean).slice(0, BLUEPRINT_LIMITS.reciterListMax)
        : [];
    const cleanAnjumanGroups =
      !isFatehaChosen && isShabbedariCategory(chosenCat)
        ? anjumanGroups
            .map((g) => ({
              anjumanName: g.anjumanName.trim().slice(0, BLUEPRINT_LIMITS.anjumanNameMax),
              nauhakhwanNames: g.nauhakhwanNames
                .map((n) => n.trim().slice(0, BLUEPRINT_LIMITS.reciterNameMax))
                .filter(Boolean)
                .slice(0, BLUEPRINT_LIMITS.reciterListMax),
            }))
            .filter((g) => g.anjumanName.length > 0)
            .slice(0, BLUEPRINT_LIMITS.anjumanGroupMax)
        : [];

    const resolvedSubcategory = reqSubcategories.length > 0 ? chosenSubcategory : undefined;
    const cleanSubcategoryCustomName =
      resolvedSubcategory === 'Other'
        ? subcategoryCustomName.trim().slice(0, BLUEPRINT_LIMITS.subcategoryCustomNameMax)
        : '';
    const effectiveSubDisplay = resolvedSubcategory
      ? getEventSubcategoryLabel({
          subcategory: resolvedSubcategory,
          subcategoryCustomName: cleanSubcategoryCustomName || undefined,
        })
      : '';
    const trimmedAdditional = additionalInfo.trim();
    const locationSummary = [venueName.trim(), city.trim()].filter(Boolean).join(', ');
    const fallbackDescription = isFatehaChosen
      ? locationSummary
        ? `Esal-e-Sawab request for ${effectiveTitle} at ${locationSummary}.`
        : `Esal-e-Sawab request for ${effectiveTitle}.`
      : `${chosenCat?.name || 'Event'}${
          effectiveSubDisplay ? ` (${effectiveSubDisplay})` : ''
        } — ${effectiveTitle}${locationSummary ? ` at ${locationSummary}` : ''}.`;
    const preservedExistingDescription =
      isEditMode && editingEvent?.description && editingEvent.description.trim().length >= 10
        ? editingEvent.description.trim()
        : '';
    const finalDescription =
      trimmedAdditional.length >= 10
        ? trimmedAdditional
        : preservedExistingDescription || fallbackDescription;
    const defaultPosterFallback = isEditMode || isFatehaChosen ? undefined : POSTER_PRESETS[0].url;
    const finalPosterUrl = isFatehaChosen
      ? deceasedPhoto || uploadedImageUrl || (imageRemoved ? undefined : editingEvent?.imageUrl || editingEvent?.posterUrl)
      : uploadedImageUrl
      ? uploadedImageUrl
      : imageRemoved
      ? undefined
      : editingEvent?.imageUrl || editingEvent?.posterUrl || defaultPosterFallback;
    const finalThumbnailUrl =
      uploadedThumbnailUrl ||
      (imageRemoved ? undefined : editingEvent?.thumbnailUrl) ||
      (!isFatehaChosen && finalPosterUrl && finalPosterUrl === defaultPosterFallback
        ? defaultPosterFallback
        : undefined);
    const resolvedImageType: 'landscape' | 'portrait' = isFatehaChosen ? 'portrait' : 'landscape';

    const resolvedEventDate = isFatehaChosen
      ? editingEvent?.eventDate || getTodayDateStr()
      : eventDate;
    const resolvedFatehaEndDate = isFatehaChosen
      ? lockPublishedFatehaDuration
        ? editingEvent?.endDate
        : resolvedFatehaDays
        ? computeFatehaEndDate(resolvedEventDate, resolvedFatehaDays)
        : undefined
      : undefined;

    const cleanDeceasedPayload =
      requiresDeceasedDetails && (deceasedGender === 'male' || deceasedGender === 'female')
        ? {
            ...(deceasedPhoto ? { deceasedPhoto } : {}),
            deceasedGender,
            deceasedName: deceasedName.trim(),
            deceasedFatherName: deceasedFatherName.trim(),
            fatherName: deceasedFatherName.trim(),
          }
        : {};

    return {
      basePayload: {
        id: isEditMode ? lockedEventId : '',
        title: effectiveTitle,
        ...cleanDeceasedPayload,
        categoryId: chosenCat?.id || categoryId,
        categoryName: chosenCat?.name || editingEvent?.categoryName || 'Majlis',
        ...(resolvedSubcategory ? { subcategory: resolvedSubcategory } : {}),
        ...(cleanSubcategoryCustomName ? { subcategoryCustomName: cleanSubcategoryCustomName } : {}),
        description: finalDescription,
        ...(finalPosterUrl ? { posterUrl: finalPosterUrl, imageUrl: finalPosterUrl } : {}),
        ...(finalThumbnailUrl ? { thumbnailUrl: finalThumbnailUrl } : {}),
        imageType: resolvedImageType,
        ...(isFatehaChosen && linkedInteqalId.trim()
          ? {
              linkedInteqalId: linkedInteqalId.trim(),
              ...(linkedInteqalTitle.trim() ? { linkedInteqalTitle: linkedInteqalTitle.trim() } : {}),
            }
          : {}),
        audienceType: isFatehaChosen ? 'both' : audienceType,
        eventDate: resolvedEventDate,
        ...(isFatehaChosen
          ? {
              expiredDate,
              ...(startTime.trim() ? { startTime: startTime.trim() } : {}),
              ...(resolvedFatehaDays ? { fatehaDays: resolvedFatehaDays } : {}),
              ...(resolvedFatehaEndDate ? { endDate: resolvedFatehaEndDate } : {}),
            }
          : {}),
        ...(!isFatehaChosen && endDate && endDate >= eventDate ? { endDate } : {}),
        ...(!isFatehaChosen ? { startTime, ...(endTime ? { endTime } : {}) } : {}),
        ...(!isFatehaChosen && repeatWeekly
          ? { repeatWeekly: true }
          : editingEvent?.repeatWeekly
          ? { repeatWeekly: false }
          : {}),
        ...(!isFatehaChosen && preacherName.trim() ? { preacherName: preacherName.trim() } : {}),
        ...(cleanMadhkhwan.length > 0 ? { madhkhwanNames: cleanMadhkhwan } : {}),
        ...(cleanNauhakhwan.length > 0 ? { nauhakhwanNames: cleanNauhakhwan } : {}),
        ...(cleanAnjumanGroups.length > 0 ? { anjumanGroups: cleanAnjumanGroups } : {}),
        createdBy: editingEvent?.createdBy || editingEvent?.organizerId || uid,
        organizerId: editingEvent?.organizerId || uid,
        ...(organizerName.trim() ? { organizerName: organizerName.trim() } : {}),
        contactNumber: contactNumber.trim(),
        contactVisibility,
        city: city.trim(),
        ...(venueName.trim() ? { venueName: venueName.trim() } : {}),
        ...(address.trim() ? { address: address.trim() } : {}),
        ...(mapQuery.trim() ? { mapQuery: mapQuery.trim() } : {}),
        ...(typeof latitude === 'number' && Number.isFinite(latitude) ? { latitude } : {}),
        ...(typeof longitude === 'number' && Number.isFinite(longitude) ? { longitude } : {}),
        foodAvailable: !isFatehaChosen && Boolean(niyazOption),
        ...(!isFatehaChosen && niyazOption ? { foodDetails: niyazOption } : {}),
        ...(isParkingVisibleForCategory(chosenCat) && !isFatehaChosen && parkingAvailability
          ? { parkingAvailability }
          : {}),
        ...(trimmedAdditional ? { additionalInfo: trimmedAdditional } : {}),
        visibility,
        ...(visibility === 'private'
          ? {
              privateToken:
                editingEvent?.privateToken && editingEvent.privateToken.length >= 16
                  ? editingEvent.privateToken
                  : generatePrivateInviteToken(),
              inviteLinkActive:
                editingEvent?.visibility === 'private'
                  ? editingEvent.inviteLinkActive !== false
                  : true,
            }
          : editingEvent?.privateToken
          ? {
              privateToken: editingEvent.privateToken,
              inviteLinkActive: false,
            }
          : {}),
      },
      subtotalInr,
      taxInr,
      totalPayableInr,
      taxRatePercent: 0,
      effectiveTitle,
      chosenCatName: chosenCat?.name || 'Majlis',
      chosenSubcategory: effectiveSubDisplay || undefined,
    };
  };

  const commitSave = async (
    built: PreparedEventSubmission,
    targetStatus: EventStatus,
    paymentOverride?: {
      paymentStatus?: EventPaymentStatus;
      paymentAmountInr?: number;
      paymentSubtotalInr?: number;
      paymentTaxInr?: number;
      paymentTaxRatePercent?: number;
      paymentReference?: string;
      paymentGateway?: 'manual_exempt';
      paymentFailureReason?: string;
    }
  ) => {
    if (isEditMode && !lockedEventId) {
      setErrorMsg('Cannot update event because its original Firestore document ID is missing.');
      return;
    }

    const existingPaidFields =
      editingEvent?.paymentStatus === 'paid' &&
      editingEvent.paymentAmountInr &&
      editingEvent.paymentMethod &&
      editingEvent.paymentReference
        ? {
            paymentAmountInr: editingEvent.paymentAmountInr,
            ...(typeof editingEvent.paymentSubtotalInr === 'number'
              ? { paymentSubtotalInr: editingEvent.paymentSubtotalInr }
              : {}),
            ...(typeof editingEvent.paymentTaxInr === 'number'
              ? { paymentTaxInr: editingEvent.paymentTaxInr }
              : {}),
            ...(typeof editingEvent.paymentTaxRatePercent === 'number'
              ? { paymentTaxRatePercent: editingEvent.paymentTaxRatePercent }
              : {}),
            paymentMethod: editingEvent.paymentMethod,
            paymentReference: editingEvent.paymentReference,
            ...(editingEvent.paymentGateway ? { paymentGateway: editingEvent.paymentGateway } : {}),
            paymentStatus: 'paid' as const,
          }
        : null;

    const existingExemptFields =
      editingEvent?.paymentStatus === 'exempt'
        ? {
            paymentStatus: 'exempt' as const,
            ...(typeof editingEvent.paymentAmountInr === 'number'
              ? { paymentAmountInr: editingEvent.paymentAmountInr }
              : {}),
            ...(editingEvent.paymentGateway
              ? { paymentGateway: editingEvent.paymentGateway }
              : { paymentGateway: 'manual_exempt' as const }),
          }
        : null;

    const resolvedPaymentFields =
      existingPaidFields ||
      existingExemptFields ||
      paymentOverride ||
      (isPrivilegedManager && targetStatus === 'published'
        ? {
            paymentStatus: 'exempt' as const,
            paymentAmountInr: 0,
            paymentGateway: 'manual_exempt' as const,
          }
        : editingEvent?.paymentStatus
        ? { paymentStatus: editingEvent.paymentStatus }
        : { paymentStatus: 'unpaid' as const });

    setSubmitting(true);
    setErrorMsg(null);
    try {
      savedSuccessfullyRef.current = true;
      onDirtyChange?.(false);
      await onSave(
        {
          ...built.basePayload,
          id: isEditMode ? lockedEventId : '',
          ...resolvedPaymentFields,
          status: targetStatus,
        },
        !isEditMode
      );
      if (draftStorageKey) {
        try {
          localStorage.removeItem(draftStorageKey);
        } catch {
          // Ignore cleanup errors
        }
      }
      setHasLocalDraft(false);
      setDraftAutoSavedAt(null);
      setDraftNotice(null);

      const isPrivateSubmission = built.basePayload.visibility === 'private';
      const switchingPrivateToPublic = Boolean(
        isEditMode && editingEvent?.visibility === 'private' && !isPrivateSubmission
      );
      const staysLiveApprovedEdit = Boolean(
        isEditMode &&
          editingEvent?.status !== 'draft' &&
          !switchingPrivateToPublic &&
          (editingEvent?.moderationStatus === 'approved' ||
            (editingEvent?.moderationStatus === 'private_live' && isPrivateSubmission))
      );
      if (targetStatus === 'published' && !staysLiveApprovedEdit) {
        const inviteUrl =
          isPrivateSubmission && built.basePayload.privateToken
            ? buildPrivateInviteUrl(built.basePayload.privateToken)
            : undefined;
        const locationSummary = [built.basePayload.venueName, built.basePayload.city]
          .filter(Boolean)
          .join(', ');
        const dateLine = isFateha
          ? formatReadableDate(built.basePayload.expiredDate || built.basePayload.eventDate, lang)
          : `${formatReadableDate(built.basePayload.eventDate, lang)}${
              built.basePayload.endDate && built.basePayload.endDate !== built.basePayload.eventDate
                ? ` – ${formatReadableDate(built.basePayload.endDate, lang)}`
                : ''
            }`;
        const inviteShareText =
          isPrivateSubmission && inviteUrl
            ? buildPrivateInviteShareText({
                organizerName: built.basePayload.organizerName || defaultOrganizerName,
                eventTitle: built.effectiveTitle,
                inviteUrl,
                dateLine,
                timeLine: built.basePayload.startTime || undefined,
                locationLine: locationSummary || undefined,
              })
            : undefined;

        setSubmittedSummary({
          title: built.effectiveTitle,
          categoryLabel: [built.chosenCatName, built.chosenSubcategory].filter(Boolean).join(' · '),
          dateLabel: isFateha
            ? formatReadableDate(built.basePayload.expiredDate || built.basePayload.eventDate, lang)
            : `${formatReadableDate(built.basePayload.eventDate, lang)}${
                built.basePayload.startTime ? ` · ${built.basePayload.startTime}` : ''
              }`,
          city: built.basePayload.city,
          autoApproved: Boolean(isPrivilegedManager),
          isPrivate: isPrivateSubmission,
          privateToken: built.basePayload.privateToken,
          inviteUrl,
          inviteShareText,
        });
        setStep('submitted');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (err) {
      savedSuccessfullyRef.current = false;
      onDirtyChange?.(formFingerprint !== initialFingerprintRef.current);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save event.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDiscardLocalDraft = () => {
    if (draftStorageKey) {
      try {
        localStorage.removeItem(draftStorageKey);
      } catch {
        // Ignore storage errors
      }
    }
    const baseCategoryId = isEditMode
      ? normalizedEditingCategory?.categoryId || firstNonInteqalCat?.id || 'cat_majlis'
      : '';
    const baseCatObj = baseCategoryId
      ? selectableCategories.find((c) => c.id === baseCategoryId)
      : undefined;
    const baseSubs = getActiveSubcategoriesForCategory(baseCatObj);
    const resetDate =
      editingEvent?.eventDate ||
      (initialEventDate && initialEventDate >= todayIst ? initialEventDate : todayIst);

    const baseIsFateha = isFatehaCategory(baseCatObj);
    setCategoryId(baseCategoryId);
    setSubcategory(
      isEditMode
        ? normalizedEditingCategory?.subcategory || baseSubs[0] || ''
        : ''
    );
    setSubcategoryCustomName(editingEvent?.subcategoryCustomName || '');
    if (rawSourcePhoto?.isObjectUrl) {
      URL.revokeObjectURL(rawSourcePhoto.src);
    }
    setRawSourcePhoto(null);
    setCropRequest(null);
    setUploadedImageUrl(editingEvent?.imageUrl || editingEvent?.posterUrl || '');
    setUploadedThumbnailUrl(editingEvent?.thumbnailUrl || '');
    setUploadedImageType(editingEvent?.imageType || (baseIsFateha ? 'portrait' : 'landscape'));
    setUploadedFileName(
      editingEvent?.imageUrl || editingEvent?.posterUrl ? 'Current event image' : ''
    );
    setImageRemoved(false);
    setTitle(editingEvent?.title || '');
    setLinkedInteqalId(editingEvent?.linkedInteqalId || '');
    setLinkedInteqalTitle(editingEvent?.linkedInteqalTitle || '');
    setDeceasedPhoto(
      editingEvent?.deceasedPhoto ||
        (baseIsFateha ? editingEvent?.imageUrl || editingEvent?.posterUrl || '' : '')
    );
    setDeceasedGender(
      normalizeDeceasedGender(
        editingEvent?.deceasedGender ?? (editingEvent as { gender?: unknown } | null)?.gender
      ) || ''
    );
    setDeceasedName(
      editingEvent?.deceasedName ||
        (baseIsFateha ? editingEvent?.title || '' : '')
    );
    setDeceasedFatherName(editingEvent?.deceasedFatherName || editingEvent?.fatherName || '');
    setIncludeDeceasedForConditional(Boolean(editingEvent && hasSavedDeceasedDetails(editingEvent)));
    setDeceasedValidationAttempted(false);
    setAudienceType(
      normalizeEventAudienceType(
        editingEvent?.audienceType ?? (editingEvent as { audience?: unknown } | null)?.audience
      )
    );
    setEventDate(resetDate);
    setExpiredDate(editingEvent ? editingEvent.expiredDate || '' : todayIst);
    setFatehaDays(clampFatehaDays(editingEvent?.fatehaDays ?? 3));
    setCustomFatehaMode(false);
    setEndDate(editingEvent?.endDate || '');
    setStartTime(editingEvent ? editingEvent.startTime || '' : baseIsFateha ? '' : '19:30');
    setEndTime(editingEvent?.endTime || '');
    setRepeatWeekly(Boolean(editingEvent?.repeatWeekly));
    setPreacherName(editingEvent?.preacherName || '');
    setMadhkhwanList(
      editingEvent?.madhkhwanNames?.length ? editingEvent.madhkhwanNames : ['']
    );
    setNauhakhwanList(
      editingEvent?.nauhakhwanNames?.length ? editingEvent.nauhakhwanNames : ['']
    );
    setAnjumanGroups(
      editingEvent?.anjumanGroups?.length
        ? editingEvent.anjumanGroups
        : [{ anjumanName: '', nauhakhwanNames: [''] }]
    );
    setOrganizerName(editingEvent?.organizerName || defaultOrganizerName || '');
    setContactNumber(editingEvent?.contactNumber || '');
    setContactVisibility(
      editingEvent ? normalizeContactVisibility(editingEvent) : 'hidden'
    );
    setCity(editingEvent?.city || defaultCity || 'Mumbai');
    setVenueName(editingEvent?.venueName || '');
    setAddress(editingEvent?.address || '');
    setMapQuery(editingEvent?.mapQuery || '');
    setLatitude(editingEvent?.latitude);
    setLongitude(editingEvent?.longitude);
    setNiyazOption(
      editingEvent?.foodAvailable
        ? (editingEvent.foodDetails || '').toLowerCase().includes('take away')
          ? 'Take Away'
          : 'Dine In'
        : ''
    );
    setParkingAvailability(
      editingEvent?.parkingAvailability === 'two_wheeler' ||
        editingEvent?.parkingAvailability === 'two_and_four_wheeler' ||
        editingEvent?.parkingAvailability === 'not_available'
        ? editingEvent.parkingAvailability
        : ''
    );
    setAdditionalInfo(editingEvent?.additionalInfo || '');
    setVisibility(editingEvent?.visibility === 'private' ? 'private' : 'public');
    setWizardStep(1);
    setFieldErrors({});
    setErrorMsg(null);
    setHasLocalDraft(false);
    setDraftAutoSavedAt(null);
    setDraftNotice(t.eventForm.draftDiscarded);
    savedSuccessfullyRef.current = false;
    onDirtyChange?.(false);
  };

  const validateWizardStep = (stepNum: 1 | 2 | 3 | 4 | 5): boolean => {
    const errors: Record<string, string> = {};
    const chosenCat = categoryId
      ? selectableCategories.find((c) => c.id === categoryId) ||
        categories.find((c) => c.id === categoryId)
      : undefined;
    const isFatehaChosen = isFatehaCategory(chosenCat);
    const activeSubs = getActiveSubcategoriesForCategory(chosenCat);
    const hasLegacySub = Boolean(
      normalizedEditingCategory?.subcategory &&
        normalizedEditingCategory.categoryId === (chosenCat?.id || categoryId)
    );
    const reqSubs = activeSubs.length > 0 || hasLegacySub ? availableSubcategories : [];
    const chosenSub = reqSubs.includes(subcategory) ? subcategory : reqSubs[0] || '';

    if (stepNum === 1) {
      if (!chosenCat) {
        errors.categoryId = 'Please select an event category.';
      } else if (reqSubs.length > 0 && !chosenSub) {
        errors.subcategory = 'Please select an event subcategory.';
      }
    } else if (stepNum === 2) {
      if (needsRecropForRatio) {
        errors.photo = t.eventForm.categoryChangedRecrop;
      }
    } else if (stepNum === 3) {
      if (chosenCat) {
        const mode = getDeceasedRequirementMode({ category: chosenCat, subcategory: chosenSub });
        const needsDeceased =
          mode === 'always' || (mode === 'conditional' && includeDeceasedForConditional);
        if (needsDeceased) {
          if (deceasedGender !== 'male' && deceasedGender !== 'female') {
            errors.deceasedGender = t.deceased.genderRequiredError;
          }
          if (deceasedName.trim().length < (isFatehaChosen ? 3 : 2)) {
            errors.deceasedName = t.deceased.fullNameRequiredError;
          }
          if (deceasedFatherName.trim().length < 2) {
            errors.deceasedFatherName = t.deceased.fatherNameRequiredError;
          }
          if (errors.deceasedGender || errors.deceasedName || errors.deceasedFatherName) {
            setDeceasedValidationAttempted(true);
          }
        }
        if (!isFatehaChosen && title.trim().length < 3) {
          errors.title = t.eventForm.errTitleRequired;
        }
      }
      const submitTodayIst = getIstTodayDateStr();
      if (isFatehaChosen) {
        const dodValidation = validateFatehaDateOfDeath(expiredDate, submitTodayIst);
        if (!dodValidation.valid) {
          errors.expiredDate = dodValidation.error || FATEHA_FUTURE_DATE_ERROR;
        }
      } else {
        const startVal = validateNonFatehaStartDate(eventDate, submitTodayIst);
        if (!startVal.valid) {
          errors.eventDate = startVal.error || NON_FATEHA_PAST_DATE_ERROR;
        }
        const endVal = validateNonFatehaEndDate(endDate, eventDate, submitTodayIst);
        if (!endVal.valid) {
          errors.endDate = endVal.error || END_DATE_BEFORE_START_ERROR;
        }
        if (!startTime) {
          errors.startTime = t.eventForm.errStartTimeRequired;
        }
        if (isShabbedariCategory(chosenCat)) {
          const dangling = anjumanGroups.some(
            (g) => !g.anjumanName.trim() && g.nauhakhwanNames.some((n) => n.trim().length > 0)
          );
          if (dangling) {
            errors.anjumanGroups =
              'Please enter the Anjuman / Sangat name for every group with Nauhakhwan.';
          }
        }
      }
    } else if (stepNum === 4) {
      if (contactNumber.trim().length < 6) {
        errors.contactNumber = t.eventForm.errContactRequired;
      }
      if (!isFatehaChosen) {
        const hasVenueGpsOrSearch =
          (typeof latitude === 'number' &&
            Number.isFinite(latitude) &&
            typeof longitude === 'number' &&
            Number.isFinite(longitude)) ||
          address.trim().length >= 3 ||
          mapQuery.trim().length >= 3 ||
          (isEditMode && Boolean(editingEvent?.city?.trim()));
        if (!hasVenueGpsOrSearch || city.trim().length < 2) {
          errors.location = t.eventForm.errLocationRequired;
        }
      }
    }

    setFieldErrors(errors);
    const firstErr = Object.values(errors)[0];
    if (firstErr) {
      setErrorMsg(firstErr);
      return false;
    }
    setErrorMsg(null);
    return true;
  };

  const handleNextStep = () => {
    if (!validateWizardStep(wizardStep)) return;
    if (wizardStep < 5) {
      setWizardStep((prev) => (prev < 5 ? ((prev + 1) as 1 | 2 | 3 | 4 | 5) : prev));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePrevStep = () => {
    setErrorMsg(null);
    setFieldErrors({});
    if (wizardStep > 1) {
      setWizardStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4 | 5) : prev));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      onClose();
    }
  };

  const handleSaveDraftClick = async () => {
    if (isAccountBlocked) {
      setErrorMsg(BLOCKED_ACCOUNT_ERROR);
      return;
    }
    const built = validateAndBuildEventBase();
    if (!built) return;
    const preservedStatus: EventPaymentStatus =
      editingEvent?.paymentStatus === 'paid'
        ? 'paid'
        : editingEvent?.paymentStatus === 'exempt'
        ? 'exempt'
        : editingEvent?.paymentStatus === 'pending' ||
          editingEvent?.paymentStatus === 'failed'
        ? editingEvent.paymentStatus
        : 'unpaid';
    await commitSave(built, 'draft', {
      paymentStatus: preservedStatus,
      ...(typeof editingEvent?.paymentAmountInr === 'number'
        ? { paymentAmountInr: editingEvent.paymentAmountInr }
        : {}),
      ...(editingEvent?.paymentMethod ? { paymentMethod: editingEvent.paymentMethod } : {}),
      ...(editingEvent?.paymentFailureReason
        ? { paymentFailureReason: editingEvent.paymentFailureReason }
        : {}),
    });
  };

  const handlePublishClick = async () => {
    if (isAccountBlocked) {
      setErrorMsg(BLOCKED_ACCOUNT_ERROR);
      return;
    }
    if (isDailyLimitReached) {
      setErrorMsg(DAILY_LIMIT_ERROR);
      return;
    }

    const built = validateAndBuildEventBase();
    if (!built) return;
    setErrorMsg(null);

    const targetStatus: EventStatus =
      alreadyPaidOrPublished && editingEvent && editingEvent.status !== 'draft'
        ? editingEvent.status
        : 'published';

    if (isPrivilegedManager || alreadyPaidOrPublished) {
      await commitSave(built, targetStatus);
      return;
    }

    await commitSave(built, targetStatus, {
      paymentStatus: 'exempt',
      paymentAmountInr: 0,
      paymentGateway: 'manual_exempt',
    });
  };

  const cardBorderCls = isFateha ? 'border-slate-300' : 'border-accent/40';
  const cardDividerCls = isFateha ? 'border-slate-200' : 'border-accent/25';
  const inputBorderCls = isFateha
    ? 'border-slate-300 focus:border-mourning focus:ring-mourning/15'
    : 'border-accent/45 focus:border-primary focus:ring-primary/15';
  const accentIconCls = isFateha ? 'text-mourning' : 'text-accent';

  return (
    <div className="max-w-4xl mx-auto space-y-5 sm:space-y-6 pb-6 sm:pb-4">
      {!isSignedIn ? (
        <div className="bg-surface rounded-2xl border border-accent/50 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)]">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-primary">Sign in required to create an event</h2>
            <p className="text-xs sm:text-sm text-text-secondary">
              Please sign in with a verified account to submit, save drafts, or publish an event on Shia Updates.
            </p>
          </div>
          {onRequireSignIn && (
            <button
              type="button"
              onClick={onRequireSignIn}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              {t.actions.loginOrSignup}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5 sm:space-y-6 text-sm">
          {step !== 'submitted' && (
            <>
              {isAccountBlocked ? (
                <div
                  role="alert"
                  className="p-4 rounded-2xl bg-red-50 border border-red-300 text-red-900 text-xs sm:text-sm font-semibold flex items-start gap-2.5 shadow-xs"
                >
                  <Icon icon={AlertCircle} size="sm" className="mt-0.5 text-red-700" />
                  <span>{BLOCKED_ACCOUNT_ERROR}</span>
                </div>
              ) : isDailyLimitReached ? (
                <div
                  role="alert"
                  className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs sm:text-sm space-y-1 shadow-xs"
                >
                  <div className="font-bold tabular-nums">
                    {interpolate(t.eventForm.dailyLimitBadge, {
                      count: maxDailySubmissions,
                      max: maxDailySubmissions,
                    })}
                  </div>
                  <div className="flex items-start gap-2 font-medium">
                    <Icon icon={AlertCircle} size="sm" className="mt-0.5 text-amber-700" />
                    <span>{DAILY_LIMIT_ERROR}</span>
                  </div>
                </div>
              ) : requiresQuotaSlot && !editingEvent?.submissionQuotaCounted ? (
                <div className={`px-4 py-3 rounded-xl bg-bg border ${cardBorderCls} text-xs sm:text-sm text-text-primary flex flex-wrap items-center justify-between gap-2`}>
                  <strong className="text-primary tabular-nums">
                    {interpolate(t.eventForm.dailyLimitBadge, {
                      count: Math.min(dailySubmissionCount, maxDailySubmissions),
                      max: maxDailySubmissions,
                    })}
                  </strong>
                  <span className="text-xs text-text-secondary">Resets at 12:00 AM</span>
                </div>
              ) : null}

              {step === 'form' && (
                <div className={`px-4 py-2.5 rounded-xl bg-surface border ${cardBorderCls} flex flex-wrap items-center justify-between gap-2 text-xs`}>
                  <div className="flex items-center gap-2 text-text-secondary min-w-0">
                    <Icon icon={CheckCircle2} size="sm" className="text-primary" />
                    <span className="truncate">
                      {draftNotice
                        ? draftNotice
                        : draftAutoSavedAt
                        ? `Auto-saved at ${draftAutoSavedAt}`
                        : t.eventForm.autoSaveOn}
                    </span>
                  </div>
                  {(hasLocalDraft || isFormDirty) && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleDiscardLocalDraft}
                      className="min-h-[34px] px-3 py-1 rounded-lg border border-red-200 bg-red-50/70 text-xs font-semibold text-red-700 hover:bg-red-100 inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                    >
                      <Icon icon={RotateCcw} size="sm" />
                      <span>{t.eventForm.discardDraft}</span>
                    </button>
                  )}
                </div>
              )}

              {editingEvent?.moderationStatus === 'rejected' && editingEvent.rejectionReason && (
                <div
                  role="alert"
                  className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm space-y-1 shadow-xs"
                >
                  <div className="font-semibold">Listing Rejected by Admin</div>
                  <div>Reason: {editingEvent.rejectionReason}</div>
                </div>
              )}

              {errorMsg && (
                <div
                  ref={errorBannerRef}
                  role="alert"
                  className="p-4 rounded-2xl bg-red-50 border border-red-300 text-red-800 text-xs sm:text-sm font-medium flex items-start gap-2.5 shadow-xs"
                >
                  <Icon icon={AlertCircle} size="sm" className="mt-0.5 text-red-700" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </>
          )}

          {step === 'submitted' ? (
            <section className={`bg-surface rounded-3xl border ${cardBorderCls} shadow-[0_4px_20px_-6px_rgba(7,91,69,0.12)] p-6 sm:p-8 text-center space-y-6`}>
              {submittedSummary?.isPrivate ? (
                <>
                  <div className="mx-auto ds-icon-box bg-primary/10 border border-primary/25 text-primary">
                    <Icon icon={Lock} size="md" />
                  </div>

                  <div className="space-y-2 max-w-lg mx-auto">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-primary/10 border border-primary/30 text-xs font-bold uppercase tracking-wider text-primary">
                      <Icon icon={Lock} size="sm" />
                      <span>{t.eventForm.privateLiveBadge}</span>
                    </span>
                    <h2 className="text-xl sm:text-2xl font-bold text-primary">
                      {t.eventForm.privateLiveTitle}
                    </h2>
                    <p className="text-sm text-text-secondary leading-relaxed">
                      {t.eventForm.privateLiveDesc}
                    </p>
                  </div>
                </>
              ) : submittedSummary?.autoApproved ? (
                <>
                  <div className="mx-auto ds-icon-box bg-emerald-50 border border-emerald-300 text-emerald-700">
                    <Icon icon={CheckCircle2} size="md" />
                  </div>

                  <div className="space-y-2 max-w-lg mx-auto">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-300 text-xs font-bold uppercase tracking-wider text-emerald-800">
                      <Icon icon={CheckCircle2} size="sm" />
                      <span>Status: Approved & Live</span>
                    </span>
                    <h2 className="text-xl sm:text-2xl font-bold text-primary">
                      {t.eventForm.publicLiveTitle}
                    </h2>
                    <p className="text-sm text-text-secondary leading-relaxed">
                      {isPrivilegedManager
                        ? t.eventForm.publicLiveAdminDesc
                        : t.eventForm.publicLiveVerifiedDesc}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="mx-auto ds-icon-box bg-amber-50 border border-amber-300 text-amber-700">
                    <Icon icon={Clock} size="md" />
                  </div>

                  <div className="space-y-2 max-w-lg mx-auto">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-50 border border-amber-300 text-xs font-bold uppercase tracking-wider text-amber-800">
                      <Icon icon={Clock} size="sm" />
                      <span>Status: Pending</span>
                    </span>
                    <h2 className="text-xl sm:text-2xl font-bold text-primary">
                      {t.eventForm.pendingTitle}
                    </h2>
                    <p className="text-sm text-text-secondary leading-relaxed">
                      {t.eventForm.pendingDescPrefix}
                      <strong className="text-amber-800">{t.eventForm.pendingWord}</strong>
                      {t.eventForm.pendingDescSuffix}
                    </p>
                  </div>
                </>
              )}

              {submittedSummary && (
                <div className={`max-w-md mx-auto rounded-2xl border ${cardBorderCls} bg-bg p-4 text-left space-y-1.5 text-xs sm:text-sm`}>
                  <div className={`text-xs font-bold uppercase tracking-wider ${isFateha ? 'text-text-secondary' : 'text-accent'}`}>
                    {submittedSummary.categoryLabel}
                  </div>
                  <div className="font-bold text-primary text-base break-words">
                    {submittedSummary.title}
                  </div>
                  <div className="text-text-secondary flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>{submittedSummary.dateLabel}</span>
                    {submittedSummary.city && <span>· {submittedSummary.city}</span>}
                  </div>
                </div>
              )}

              {submittedSummary?.isPrivate && submittedSummary.inviteUrl && (
                <div className="max-w-md mx-auto rounded-2xl border border-primary/25 bg-primary/5 p-4 text-left space-y-3">
                  <div className="text-xs font-semibold text-primary">
                    {interpolate(t.eventForm.privateInviteText, {
                      name: (organizerName || defaultOrganizerName || 'Organizer').trim(),
                    })}
                  </div>
                  <div className="text-xs text-text-secondary break-all bg-white rounded-xl border border-accent/30 px-3 py-2 font-mono">
                    {submittedSummary.inviteUrl}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={buildWhatsAppShareHref(submittedSummary.inviteShareText || submittedSummary.inviteUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-primary text-bg text-xs font-semibold hover:bg-primary-hover inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <Icon icon={MessageCircle} size="sm" />
                      <span>Invite on WhatsApp</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        void copyShareText(
                          submittedSummary.inviteShareText || submittedSummary.inviteUrl || ''
                        ).then((ok) => {
                          if (ok) {
                            setCopiedInviteLink(true);
                            window.setTimeout(() => setCopiedInviteLink(false), 2200);
                          }
                        });
                      }}
                      className="flex-1 min-h-[42px] px-4 py-2 rounded-xl border border-accent/50 bg-white hover:bg-bg text-xs font-semibold text-text-primary inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                    >
                      {copiedInviteLink ? (
                        <Icon icon={Check} size="sm" className="text-primary" />
                      ) : (
                        <Icon icon={Copy} size="sm" className="text-primary" />
                      )}
                      <span>{copiedInviteLink ? 'Invite Copied!' : 'Copy Invite Link'}</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                {onViewMyListings && (
                  <button
                    type="button"
                    onClick={onViewMyListings}
                    className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover inline-flex items-center justify-center gap-2 cursor-pointer shadow-xs transition-colors"
                  >
                    <Icon icon={ListChecks} size="sm" />
                    <span>{t.eventForm.viewMyListings}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onBackToHome || onClose}
                  className={`w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl border ${cardBorderCls} bg-bg text-sm font-semibold text-text-primary hover:bg-surface-subtle inline-flex items-center justify-center gap-2 cursor-pointer transition-colors`}
                >
                  <Icon icon={Home} size="sm" className="text-primary" />
                  <span>Back to Home</span>
                </button>
              </div>
            </section>
          ) : step === 'form' ? (
            <div className="space-y-5 sm:space-y-6">
              {/* 5-Step Wizard Progress Header */}
              <div className={`bg-surface rounded-2xl border ${cardBorderCls} p-3.5 sm:p-4 space-y-3 shadow-xs`}>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-primary">
                  <span>Step {wizardStep} of 5</span>
                  <span className={isFateha ? 'text-text-secondary' : 'text-accent-ink'}>
                    {wizardStep === 1
                      ? 'Category & Subcategory'
                      : wizardStep === 2
                      ? 'Photo Upload'
                      : wizardStep === 3
                      ? 'Details, Date & Time'
                      : wizardStep === 4
                      ? 'Contact & Place'
                      : 'Preview & Submit'}
                  </span>
                </div>
                <div className="flex flex-wrap sm:grid sm:grid-cols-5 gap-1.5 sm:gap-2">
                  {(
                    [
                      { num: 1, label: '1. Category' },
                      { num: 2, label: '2. Photo' },
                      { num: 3, label: '3. Details' },
                      { num: 4, label: '4. Place' },
                      { num: 5, label: '5. Preview' },
                    ] as const
                  ).map((item) => {
                    const active = wizardStep === item.num;
                    const completed = wizardStep > item.num;
                    return (
                      <button
                        key={item.num}
                        type="button"
                        onClick={() => {
                          if (item.num <= wizardStep) {
                            setWizardStep(item.num);
                            setErrorMsg(null);
                            setFieldErrors({});
                          } else {
                            let ok = true;
                            for (let s = wizardStep; s < item.num; s++) {
                              if (!validateWizardStep(s as 1 | 2 | 3 | 4 | 5)) {
                                setWizardStep(s as 1 | 2 | 3 | 4 | 5);
                                ok = false;
                                break;
                              }
                            }
                            if (ok) {
                              setWizardStep(item.num);
                            }
                          }
                        }}
                        className={`flex-1 min-w-[calc(33%-6px)] sm:min-w-0 min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs sm:text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap text-center ${
                          active
                            ? 'bg-primary text-bg border-primary shadow-xs'
                            : completed
                            ? 'bg-primary/10 text-primary border-primary/30'
                            : isFateha
                            ? 'bg-bg text-text-secondary border-slate-300'
                            : 'bg-bg text-text-secondary border-accent/30'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 1: Category & Subcategory Selection ONLY */}
              {wizardStep === 1 && (
                <section className={`bg-surface rounded-2xl border ${cardBorderCls} shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4`}>
                  <div className={`flex items-center gap-2 text-base font-bold ${isFateha ? 'text-mourning-deep' : 'text-primary'} pb-3 border-b ${cardDividerCls}`}>
                    <Icon icon={FileText} size="sm" className={accentIconCls} />
                    <span>{t.eventForm.stepCategoryHeading}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className={categoryId && availableSubcategories.length > 0 ? 'space-y-1.5' : 'sm:col-span-2 space-y-1.5'}>
                      <label className="block text-sm font-semibold text-text-primary">Event Category <span className="ds-required">*</span></label>
                      <select
                        value={categoryId}
                        onChange={(e) => handleCategoryChange(e.target.value)}
                        className={`w-full h-11 px-3.5 rounded-xl border bg-bg text-text-primary focus:outline-none focus:ring-2 ${
                          fieldErrors.categoryId
                            ? 'border-red-500 focus:border-red-600 focus:ring-red-200'
                            : inputBorderCls
                        }`}
                      >
                        <option value="">{t.eventForm.selectCategoryPlaceholder}</option>
                        {selectableCategories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {getCategoryLabel(c, lang)}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.categoryId && (
                        <p className="text-xs font-medium text-red-600">{fieldErrors.categoryId}</p>
                      )}
                    </div>

                    {categoryId && availableSubcategories.length > 0 && (
                      <div className="space-y-1.5">
                        <label className="block text-sm font-semibold text-text-primary">
                          {isFateha ? 'Esal E Sawab Sub-Type *' : 'Subcategory *'}
                        </label>
                        <select
                          value={effectiveSubcategory}
                          onChange={(e) => {
                            const nextSub = e.target.value;
                            setSubcategory(nextSub);
                            clearFieldError('subcategory');
                            if (nextSub !== 'Other') {
                              setSubcategoryCustomName('');
                            }
                            setDeceasedValidationAttempted(false);
                          }}
                          className={`w-full h-11 px-3.5 rounded-xl border bg-bg text-text-primary focus:outline-none focus:ring-2 ${
                            fieldErrors.subcategory
                              ? 'border-red-500 focus:border-red-600 focus:ring-red-200'
                              : inputBorderCls
                          }`}
                        >
                          {availableSubcategories.map((sub) => (
                            <option key={sub} value={sub}>
                              {legacyEventSubcategory === sub ? `${sub} (Saved)` : sub}
                            </option>
                          ))}
                        </select>
                        {fieldErrors.subcategory && (
                          <p className="text-xs font-medium text-red-600">{fieldErrors.subcategory}</p>
                        )}
                      </div>
                    )}

                    {categoryId && effectiveSubcategory === 'Other' && (
                      <div className="sm:col-span-2 space-y-1.5">
                        <label className="block text-sm font-semibold text-text-primary">
                          Custom Name (Optional)
                        </label>
                        <input
                          type="text"
                          maxLength={BLUEPRINT_LIMITS.subcategoryCustomNameMax}
                          value={subcategoryCustomName}
                          onChange={(e) => setSubcategoryCustomName(e.target.value)}
                          placeholder={t.eventForm.customSubcategoryPlaceholder}
                          className={`w-full h-11 px-3.5 rounded-xl border bg-bg text-text-primary focus:outline-none focus:ring-2 ${inputBorderCls}`}
                        />
                      </div>
                    )}

                    {isFateha && activeInteqalAnnouncements.length > 0 && (
                      <div className="sm:col-span-2 space-y-1.5 rounded-xl border border-slate-200 bg-bg p-3.5">
                        <label className="block text-sm font-semibold text-text-primary">
                          Link Active Inteqal Listing (Optional)
                        </label>
                        <select
                          value={linkedInteqalId}
                          onChange={(e) => {
                            const nextId = e.target.value;
                            setLinkedInteqalId(nextId);
                            if (!nextId) {
                              setLinkedInteqalTitle('');
                              return;
                            }
                            const matched = activeInteqalAnnouncements.find((a) => a.id === nextId);
                            if (matched) {
                              const info = extractInteqalDeceasedInfo(matched, lang);
                              const labelName = info.name || matched.deceasedName;
                              setLinkedInteqalTitle(labelName);
                              if (!deceasedName.trim()) {
                                setDeceasedName(labelName);
                                setTitle(labelName);
                              }
                              if (!deceasedFatherName.trim() && info.fatherName) {
                                setDeceasedFatherName(info.fatherName);
                              }
                              if (!deceasedGender && info.gender) {
                                setDeceasedGender(info.gender);
                              }
                              if (!city.trim() && matched.city) {
                                setCity(matched.city);
                              }
                              if (!venueName.trim() && matched.graveyardName) {
                                setVenueName(matched.graveyardName);
                              }
                            }
                          }}
                          className="w-full min-h-12 px-3.5 rounded-xl border border-slate-300 bg-surface text-text-primary text-base sm:text-base focus:outline-none focus:border-mourning"
                        >
                          <option value="">None — Standalone Esal E Sawab Listing</option>
                          {activeInteqalAnnouncements.map((ann) => {
                            const info = extractInteqalDeceasedInfo(ann, lang);
                            const displayName = info.name || ann.deceasedName;
                            return (
                              <option key={ann.id} value={ann.id}>
                                {displayName} — {ann.city} ({ann.graveyardName})
                              </option>
                            );
                          })}
                        </select>
                        <p className="text-xs text-text-secondary">
                          Select an active Inteqal post to link Teeja, Chaliswa, Barsi, or Esal E Sawab directly to it.
                        </p>
                      </div>
                    )}
                  </div>

                  {categoryId && (
                    <div className="rounded-xl bg-bg border border-accent/30 px-3.5 py-2.5 text-xs text-text-secondary leading-relaxed">
                      {t.eventForm.nextStepLabel}{' '}
                      <strong className="text-text-primary">{t.eventForm.photoUploadLabel}</strong>:{' '}
                      {isFateha
                        ? t.eventForm.nextStepFatehaDesc
                        : t.eventForm.nextStepLandscapeDesc}
                    </div>
                  )}
                </section>
              )}

              {/* Step 2: Dedicated Photo Upload Step with Ratio Frame & Auto Re-crop Support */}
              {wizardStep === 2 && (
                <section className={`bg-surface rounded-2xl border ${cardBorderCls} shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                    <div className="flex items-center gap-2 text-base font-bold text-mourning-deep">
                      <Icon icon={ImageIcon} size="sm" className={isFateha ? 'text-mourning' : 'text-accent'} />
                      <span>2. Photo Upload</span>
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-bg border border-accent/35 text-text-secondary">
                      {isFateha ? '3:4 Portrait · Optional' : '16:9 Landscape · Optional'}
                    </span>
                  </div>

                  {/* Category-based Ratio Guide + Small Empty Frame */}
                  <div className={`rounded-2xl border ${cardBorderCls} bg-bg p-3.5 sm:p-4 flex items-center gap-3.5 sm:gap-4`}>
                    <div
                      aria-hidden="true"
                      className={`shrink-0 rounded-lg border-2 border-dashed flex items-center justify-center bg-surface text-xs font-bold ${
                        isFateha
                          ? 'w-11 aspect-[3/4] border-slate-400 text-slate-600'
                          : 'w-20 aspect-video border-primary/50 text-primary'
                      }`}
                    >
                      {isFateha ? '3:4' : '16:9'}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs sm:text-sm font-bold text-mourning-deep">
                        {isFateha
                          ? t.eventForm.photoRatioPortraitNote
                          : t.eventForm.photoRatioLandscapeNote}
                      </div>
                      <p className="text-xs sm:text-xs text-text-secondary leading-snug">
                        {isFateha
                          ? '600 × 800 px · WebP · < 150 KB · Optional'
                          : '1280 × 720 px · WebP · < 200 KB · Optional'}
                      </p>
                    </div>
                  </div>

                  {/* Ratio-change alert when user switched Category between 16:9 and 3:4 */}
                  {ratioRecropNotice && (
                    <div
                      role="alert"
                      className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-3 text-xs sm:text-sm text-amber-950 space-y-2.5"
                    >
                      <div className="flex items-start gap-2 font-semibold">
                        <Icon icon={AlertCircle} size="sm" className="mt-0.5 text-amber-700" />
                        <span>{ratioRecropNotice}</span>
                      </div>
                      {rawSourcePhoto && (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              cropReqCounterRef.current += 1;
                              setCropRequest({
                                requestId: cropReqCounterRef.current,
                                src: rawSourcePhoto.src,
                                fileName: rawSourcePhoto.fileName,
                                notice: ratioRecropNotice,
                              });
                            }}
                            className="min-h-12 px-3.5 py-1.5 rounded-lg bg-primary text-bg text-xs font-semibold hover:bg-primary-hover cursor-pointer transition-colors"
                          >
                            {t.eventForm.recropPhoto}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setUploadedImageUrl('');
                              setUploadedThumbnailUrl('');
                              setUploadedFileName('');
                              setImageRemoved(true);
                              setDeceasedPhoto('');
                              setRatioRecropNotice(null);
                              setNeedsRecropForRatio(false);
                              clearFieldError('photo');
                              if (rawSourcePhoto.isObjectUrl) {
                                URL.revokeObjectURL(rawSourcePhoto.src);
                              }
                              setRawSourcePhoto(null);
                              setCropRequest(null);
                            }}
                            className="min-h-12 px-3.5 py-1.5 rounded-lg border border-red-200 bg-white text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer transition-colors"
                          >
                            {t.actions.delete}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {fieldErrors.photo && !ratioRecropNotice && (
                    <p className="text-xs font-medium text-red-600">{fieldErrors.photo}</p>
                  )}

                  <UniversalImageUploader
                    preset={isFateha ? 'inteqalPortrait' : 'eventBanner'}
                    targetWidth={isFateha ? 600 : 1280}
                    targetHeight={isFateha ? 800 : 720}
                    aspectRatio={isFateha ? 3 / 4 : 16 / 9}
                    minSourceWidth={isFateha ? 280 : 480}
                    previewVariant={isFateha ? 'portrait' : 'banner'}
                    maxDataUrlLength={
                      isFateha ? BLUEPRINT_LIMITS.inteqalPhotoMax : BLUEPRINT_LIMITS.eventPosterMax
                    }
                    maxByteSize={isFateha ? 148 * 1024 : 198 * 1024}
                    maxFileSizeMb={25}
                    acceptedFormats={['image/png', 'image/jpeg', 'image/webp']}
                    outputFormat="image/webp"
                    compressionQuality={0.88}
                    showFaceGuide={isFateha}
                    faceGuideText={isFateha ? t.eventForm.faceGuideCenter : undefined}
                    soberTheme={isFateha}
                    deferCrop={false}
                    externalCropRequest={cropRequest}
                    cropNoticeBanner={ratioRecropNotice}
                    onRawSelected={(src, fileName, isObjectUrl) => {
                      setRawSourcePhoto((prev) => {
                        if (prev?.isObjectUrl && prev.src !== src) {
                          URL.revokeObjectURL(prev.src);
                        }
                        return { src, fileName, isObjectUrl };
                      });
                    }}
                    label={
                      isFateha
                        ? t.eventForm.deceasedPhotoUploadLabel
                        : 'Event Image (16:9 Landscape · WebP · < 200 KB)'
                    }
                    ctaLabel="Upload Photo (Optional)"
                    hint={
                      isFateha
                        ? '3:4 passport portrait (600 × 800 px) · WebP · < 150 KB · Optional'
                        : '16:9 crop to 1280 × 720 px · WebP · < 200 KB · Optional'
                    }
                    value={isFateha ? deceasedPhoto || uploadedImageUrl : uploadedImageUrl}
                    fileName={uploadedFileName || rawSourcePhoto?.fileName || 'Custom event image'}
                    onChange={(croppedUrl, meta) => {
                      setUploadedImageUrl(croppedUrl);
                      setUploadedThumbnailUrl(meta?.thumbnailDataUrl || '');
                      setUploadedImageType(isFateha ? 'portrait' : 'landscape');
                      if (meta?.fileName) setUploadedFileName(meta.fileName);
                      setImageRemoved(false);
                      setRatioRecropNotice(null);
                      setNeedsRecropForRatio(false);
                      clearFieldError('photo');
                      if (isFateha) {
                        setDeceasedPhoto(croppedUrl);
                      }
                    }}
                    onRemove={() => {
                      setUploadedImageUrl('');
                      setUploadedThumbnailUrl('');
                      setUploadedFileName('');
                      setImageRemoved(true);
                      setDeceasedPhoto('');
                      setRatioRecropNotice(null);
                      setNeedsRecropForRatio(false);
                      clearFieldError('photo');
                      if (rawSourcePhoto?.isObjectUrl) {
                        URL.revokeObjectURL(rawSourcePhoto.src);
                      }
                      setRawSourcePhoto(null);
                      setCropRequest(null);
                    }}
                  />
                </section>
              )}

              {/* Step 3: Event Title / Deceased Details, Date & Time, Audience & Reciters */}
              {wizardStep === 3 && (
                <>
                  <section className={`bg-surface rounded-2xl border ${cardBorderCls} shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4`}>
                    <div className={`flex items-center gap-2 text-base font-bold ${isFateha ? 'text-mourning-deep' : 'text-primary'} pb-3 border-b ${cardDividerCls}`}>
                      <Icon icon={FileText} size="sm" className={accentIconCls} />
                      <span>{isFateha ? 'Deceased Person Details' : 'Event Title & Details'}</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {categoryId && deceasedRequirementMode === 'conditional' && (
                        <div className="sm:col-span-2">
                          <label className="flex items-start gap-3 p-3.5 rounded-xl bg-bg border border-accent/40 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={includeDeceasedForConditional}
                              onChange={(e) => {
                                setIncludeDeceasedForConditional(e.target.checked);
                                setDeceasedValidationAttempted(false);
                              }}
                              className="mt-0.5 w-4 h-4 accent-primary cursor-pointer shrink-0"
                            />
                            <div>
                              <div className="text-xs sm:text-sm font-semibold text-primary">
                                {t.deceased.conditionalToggleLabel}
                              </div>
                              <p className="text-xs text-text-secondary mt-0.5">
                                {t.deceased.conditionalToggleHint}
                              </p>
                            </div>
                          </label>
                        </div>
                      )}

                      {categoryId && !isFateha && (
                        <div className="sm:col-span-2 space-y-1.5">
                          <label className="block text-sm font-semibold text-text-primary">Event Title <span className="ds-required">*</span></label>
                          <input
                            type="text"
                            value={title}
                            onChange={(e) => {
                              setTitle(e.target.value);
                              clearFieldError('title');
                            }}
                            placeholder="e.g. Majlis-e-Aza & Dua-e-Kumail"
                            className={`w-full h-11 px-3.5 rounded-xl border bg-bg text-text-primary focus:outline-none focus:ring-2 ${
                              fieldErrors.title
                                ? 'border-red-500 focus:border-red-600 focus:ring-red-200'
                                : 'border-accent/45 focus:border-primary focus:ring-primary/15'
                            }`}
                          />
                          {fieldErrors.title && (
                            <p className="text-xs font-medium text-red-600">{fieldErrors.title}</p>
                          )}
                        </div>
                      )}

                      {categoryId && showDeceasedSection && (
                        <DeceasedPersonDetailsSection
                          lang={lang}
                          hidePhotoUploader={true}
                          photoUrl={deceasedPhoto}
                          gender={deceasedGender}
                          fullName={deceasedName}
                          fatherName={deceasedFatherName}
                          compactRelationship={isFateha}
                          onChangePhoto={(url, fileName, meta) => {
                            setDeceasedPhoto(url);
                            if (isFateha) {
                              setUploadedImageUrl(url);
                              setUploadedThumbnailUrl(meta?.thumbnailDataUrl || '');
                              if (fileName) setUploadedFileName(fileName);
                              setUploadedImageType('portrait');
                              setImageRemoved(!url);
                            }
                          }}
                          onRemovePhoto={() => {
                            setDeceasedPhoto('');
                            if (isFateha) {
                              setUploadedImageUrl('');
                              setUploadedThumbnailUrl('');
                              setUploadedFileName('');
                              setImageRemoved(true);
                            }
                          }}
                          onChangeGender={(nextGender) => {
                            setDeceasedGender(nextGender);
                            clearFieldError('deceasedGender');
                          }}
                          onChangeFullName={(val) => {
                            setDeceasedName(val);
                            clearFieldError('deceasedName');
                            if (isFateha) setTitle(val);
                          }}
                          onChangeFatherName={(val) => {
                            setDeceasedFatherName(val);
                            clearFieldError('deceasedFatherName');
                          }}
                          photoMaxLength={
                            isFateha ? BLUEPRINT_LIMITS.inteqalPhotoMax : BLUEPRINT_LIMITS.deceasedPhotoMax
                          }
                          maxNameLength={BLUEPRINT_LIMITS.deceasedNameMax}
                          showValidationErrors={deceasedValidationAttempted}
                          fullNameRequired
                        />
                      )}
                    </div>
                  </section>

                  <section className={`bg-surface rounded-2xl border ${cardBorderCls} shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4`}>
                    <div className={`flex items-center gap-2 text-base font-bold ${isFateha ? 'text-mourning-deep' : 'text-primary'} pb-3 border-b ${cardDividerCls}`}>
                      <Icon icon={Calendar} size="sm" className={accentIconCls} />
                      <span>{isFateha ? 'Date of Death, Time & Visibility Duration' : 'Event Date & Time'}</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {isFateha ? (
                        <>
                          <div className="space-y-1">
                            <RestrictedDatePicker
                              id="fateha-date-of-death"
                              inputTestId="fateha-date-of-death-input"
                              label="Date of Death *"
                              required
                              value={expiredDate}
                              onChange={(val) => {
                                setExpiredDate(val);
                                clearFieldError('expiredDate');
                              }}
                              maxDate={todayIst}
                              todayDateStr={todayIst}
                              lang={lang}
                              maxDateErrorMessage={FATEHA_FUTURE_DATE_ERROR}
                              helperText="Select today or any earlier date of passing (saved separately from Esal E Sawab request date)."
                            />
                            {fieldErrors.expiredDate && (
                              <p className="text-xs font-medium text-red-600">{fieldErrors.expiredDate}</p>
                            )}
                          </div>

                          <div className="space-y-1.5">
                            <label className="block text-sm font-semibold text-text-primary">
                              Majlis / Esal E Sawab Time (Optional)
                            </label>
                            <input
                              type="time"
                              value={startTime}
                              onChange={(e) => setStartTime(e.target.value)}
                              className="w-full min-h-12 px-3.5 rounded-xl border border-slate-300 bg-bg text-text-primary focus:outline-none focus:border-mourning focus:ring-2 focus:ring-mourning/15"
                            />
                          </div>

                          <div className="sm:col-span-2 rounded-2xl border border-slate-300 bg-bg p-4 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <label className="block text-sm font-semibold text-mourning-deep">
                                  Esal E Sawab Visibility Duration (Days) *
                                </label>
                                <p className="text-xs text-text-secondary mt-0.5">
                                  Viewers will see this Esal E Sawab listing for the selected days (Free).
                                </p>
                              </div>
                              <span className="text-xs font-semibold text-mourning tabular-nums">
                                {isLegacyPublishedFatehaWithoutDuration
                                  ? editingEvent?.endDate
                                    ? `Till ${formatReadableDate(editingEvent.endDate, lang)}`
                                    : 'Standard 30-Day Visibility'
                                  : `Till ${formatReadableDate(
                                      !canEditFatehaDuration && editingEvent?.endDate
                                        ? editingEvent.endDate
                                        : fatehaPreviewEndDate,
                                      lang
                                    )}`}
                              </span>
                            </div>

                            {!canEditFatehaDuration ? (
                              <div className="p-3 rounded-xl bg-surface border border-slate-200 text-xs text-text-primary">
                                {isLegacyPublishedFatehaWithoutDuration ? (
                                  editingEvent?.endDate ? (
                                    <>
                                      Published visibility preserved until{' '}
                                      <strong>{formatReadableDate(editingEvent.endDate, lang)}</strong>.
                                    </>
                                  ) : (
                                    'Legacy published Fateha listing (standard 30-day visibility preserved).'
                                  )
                                ) : (
                                  <>
                                    Published for <strong>{safeFatehaDays} {safeFatehaDays === 1 ? 'Day' : 'Days'}</strong> (visible until{' '}
                                    <strong>{formatReadableDate(editingEvent?.endDate || fatehaPreviewEndDate, lang)}</strong>).
                                  </>
                                )}
                              </div>
                            ) : (
                              <>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                  {FATEHA_DURATION_PACKAGES.map((pkg) => {
                                    const selected = !customFatehaMode && safeFatehaDays === pkg.days;
                                    return (
                                      <button
                                        key={pkg.days}
                                        type="button"
                                        onClick={() => {
                                          setCustomFatehaMode(false);
                                          setFatehaDays(pkg.days);
                                        }}
                                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                                          selected
                                            ? 'bg-primary text-bg border-primary shadow-xs'
                                            : 'bg-surface text-text-primary border-slate-300 hover:border-primary'
                                        }`}
                                      >
                                        <div className="flex items-center justify-between gap-1">
                                          <span className="text-xs sm:text-sm font-bold">{pkg.label}</span>
                                          <span
                                            className={`text-xs sm:text-sm font-bold ${
                                              selected ? 'text-bg' : 'text-primary'
                                            }`}
                                          >
                                            Free
                                          </span>
                                        </div>
                                        {pkg.tag && (
                                          <div
                                            className={`text-xs mt-0.5 ${
                                              selected ? 'text-bg/85' : 'text-text-secondary'
                                            }`}
                                          >
                                            {pkg.tag}
                                          </div>
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>

                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => setCustomFatehaMode((prev) => !prev)}
                                    className={`min-h-12 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer self-start transition-colors ${
                                      customFatehaMode
                                        ? 'bg-primary text-bg border-primary'
                                        : 'bg-surface border-slate-300 text-primary hover:border-primary'
                                    }`}
                                  >
                                    {customFatehaMode ? 'Custom Days Selected' : 'Or Choose Custom Days (1–90)'}
                                  </button>

                                  {customFatehaMode && (
                                    <div className="flex items-center gap-2">
                                      <label className="text-sm font-medium text-text-primary">Days:</label>
                                      <input
                                        type="number"
                                        min={FATEHA_MIN_DAYS}
                                        max={FATEHA_MAX_DAYS}
                                        value={safeFatehaDays}
                                        onChange={(e) => setFatehaDays(clampFatehaDays(Number(e.target.value)))}
                                        className="w-24 min-h-12 px-2.5 rounded-xl border border-slate-300 bg-surface text-base font-semibold text-text-primary tabular-nums focus:outline-none focus:border-primary"
                                      />
                                      <span className="text-xs font-bold text-primary">
                                        · Free
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </>
                            )}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="space-y-1">
                            <RestrictedDatePicker
                              id="event-start-date"
                              inputTestId="event-start-date-input"
                              label="Event Start Date *"
                              required
                              value={eventDate}
                              onChange={(val) => {
                                setEventDate(val);
                                clearFieldError('eventDate');
                              }}
                              minDate={todayIst}
                              todayDateStr={todayIst}
                              lang={lang}
                              minDateErrorMessage={NON_FATEHA_PAST_DATE_ERROR}
                            />
                            {fieldErrors.eventDate && (
                              <p className="text-xs font-medium text-red-600">{fieldErrors.eventDate}</p>
                            )}
                          </div>

                          <div className="space-y-1">
                            <RestrictedDatePicker
                              id="event-end-date"
                              inputTestId="event-end-date-input"
                              label="Event End Date (Optional)"
                              value={endDate}
                              onChange={(val) => {
                                setEndDate(val);
                                clearFieldError('endDate');
                              }}
                              minDate={todayIst}
                              secondaryMinDate={eventDate}
                              todayDateStr={todayIst}
                              lang={lang}
                              allowClear
                              minDateErrorMessage={NON_FATEHA_PAST_DATE_ERROR}
                              secondaryMinDateErrorMessage={END_DATE_BEFORE_START_ERROR}
                            />
                            {fieldErrors.endDate && (
                              <p className="text-xs font-medium text-red-600">{fieldErrors.endDate}</p>
                            )}
                          </div>

                          <div className="space-y-1.5">
                            <label className="block text-sm font-semibold text-text-primary">Event Start Time <span className="ds-required">*</span></label>
                            <input
                              type="time"
                              value={startTime}
                              onChange={(e) => {
                                setStartTime(e.target.value);
                                clearFieldError('startTime');
                              }}
                              className={`w-full h-11 px-3.5 rounded-xl border bg-bg text-text-primary focus:outline-none focus:ring-2 ${
                                fieldErrors.startTime
                                  ? 'border-red-500 focus:border-red-600 focus:ring-red-200'
                                  : 'border-accent/45 focus:border-primary focus:ring-primary/15'
                              }`}
                            />
                            {fieldErrors.startTime && (
                              <p className="text-xs font-medium text-red-600">{fieldErrors.startTime}</p>
                            )}
                          </div>

                          <div className="space-y-1.5">
                            <label className="block text-sm font-semibold text-text-primary">
                              Event End Time (Optional)
                            </label>
                            <input
                              type="time"
                              value={endTime}
                              onChange={(e) => setEndTime(e.target.value)}
                              className="w-full min-h-12 px-3.5 rounded-xl border border-accent/45 bg-bg text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="flex items-start gap-3 p-3.5 rounded-xl border border-accent/40 bg-bg cursor-pointer hover:border-primary/50 transition-colors">
                              <input
                                type="checkbox"
                                checked={repeatWeekly}
                                onChange={(e) => setRepeatWeekly(e.target.checked)}
                                className="mt-0.5 w-4 h-4 accent-primary shrink-0"
                              />
                              <span className="space-y-0.5">
                                <span className="flex items-center gap-1.5 text-xs font-bold text-primary">
                                  <Icon icon={RotateCcw} size="sm" className="text-accent" />
                                  <span>{t.eventForm.repeatWeeklyLabel}</span>
                                </span>
                                <span className="block text-xs text-text-secondary leading-relaxed">
                                  {t.eventForm.repeatWeeklyHint}
                                </span>
                              </span>
                            </label>
                          </div>
                        </>
                      )}
                    </div>
                  </section>

                  {!isFateha && (
                    <>
                      <section className="bg-surface rounded-2xl border border-accent/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4">
                        <div className="flex items-center gap-2 text-base font-bold text-primary pb-3 border-b border-accent/25">
                          <Icon icon={Users} size="sm" className="text-accent" />
                          <span>Audience Information</span>
                        </div>
                        <div className="space-y-1.5">
                          <label className="block text-sm font-semibold text-text-primary">Audience <span className="ds-required">*</span></label>
                          <select
                            value={audienceType}
                            onChange={(e) => setAudienceType(e.target.value as AudienceType)}
                            className="w-full min-h-12 px-3.5 rounded-xl border border-accent/45 bg-bg text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                          >
                            <option value="both">{t.audience.both}</option>
                            <option value="men">{t.audience.men}</option>
                            <option value="women">{t.audience.women}</option>
                          </select>
                        </div>
                      </section>

                      <section className="bg-surface rounded-2xl border border-accent/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4">
                        <div className="flex items-center gap-2 text-base font-bold text-primary pb-3 border-b border-accent/25">
                          <Icon icon={Mic} size="sm" className="text-accent" />
                          <span>Preacher / Lecturer Details</span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="sm:col-span-2 space-y-1.5">
                            <label className="block text-sm font-semibold text-text-primary">
                              Preacher / Lecturer Name (Optional)
                            </label>
                            <input
                              type="text"
                              value={preacherName}
                              onChange={(e) => setPreacherName(e.target.value)}
                              placeholder="Maulana / Zakira..."
                              className="w-full min-h-12 px-3.5 rounded-xl border border-accent/45 bg-bg text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                            />
                          </div>

                          {showMehfilReciters && (
                            <div className="sm:col-span-2 space-y-2 p-3.5 rounded-xl bg-bg border border-accent/35">
                              <div className="flex items-center justify-between gap-2">
                                <label className="text-sm font-semibold text-primary">
                                  Madhkhwan / Shayar Name
                                </label>
                                <span className="text-xs text-text-secondary tabular-nums">
                                  {madhkhwanList.length} / {BLUEPRINT_LIMITS.reciterListMax}
                                </span>
                              </div>
                              <div className="space-y-2">
                                {madhkhwanList.map((name, idx) => (
                                  <div key={`madhkhwan-${idx}`} className="flex items-center gap-2">
                                    <input
                                      type="text"
                                      maxLength={BLUEPRINT_LIMITS.reciterNameMax}
                                      value={name}
                                      onChange={(e) => updateReciterRow(setMadhkhwanList, idx, e.target.value)}
                                      placeholder={`Madhkhwan / Shayar ${idx + 1} name`}
                                      className="flex-1 min-h-12 px-3.5 rounded-xl border border-accent/45 bg-surface text-text-primary focus:outline-none focus:border-primary"
                                    />
                                    {madhkhwanList.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() => removeReciterRow(setMadhkhwanList, idx)}
                                        aria-label="Remove Madhkhwan/Shayar"
                                        className="w-10 h-10 rounded-xl border border-accent/40 bg-surface text-text-secondary hover:text-red-700 hover:bg-red-50 flex items-center justify-center shrink-0 cursor-pointer"
                                      >
                                        <Icon icon={X} size="sm" />
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                              {madhkhwanList.length < BLUEPRINT_LIMITS.reciterListMax && (
                                <button
                                  type="button"
                                  onClick={() => addReciterRow(setMadhkhwanList)}
                                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-primary/35 bg-surface text-xs font-semibold text-primary hover:bg-primary/5 inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                  <Icon icon={Plus} size="sm" />
                                  <span>Add more Madhkhwan/Shayar</span>
                                </button>
                              )}
                            </div>
                          )}

                          {showMajlisReciters && (
                            <div className="sm:col-span-2 space-y-2 p-3.5 rounded-xl bg-bg border border-accent/35">
                              <div className="flex items-center justify-between gap-2">
                                <label className="text-sm font-semibold text-primary">
                                  Nauhakhwan Name
                                </label>
                                <span className="text-xs text-text-secondary tabular-nums">
                                  {nauhakhwanList.length} / {BLUEPRINT_LIMITS.reciterListMax}
                                </span>
                              </div>
                              <div className="space-y-2">
                                {nauhakhwanList.map((name, idx) => (
                                  <div key={`nauhakhwan-${idx}`} className="flex items-center gap-2">
                                    <input
                                      type="text"
                                      maxLength={BLUEPRINT_LIMITS.reciterNameMax}
                                      value={name}
                                      onChange={(e) => updateReciterRow(setNauhakhwanList, idx, e.target.value)}
                                      placeholder={`Nauhakhwan ${idx + 1} name`}
                                      className="flex-1 min-h-12 px-3.5 rounded-xl border border-accent/45 bg-surface text-text-primary focus:outline-none focus:border-primary"
                                    />
                                    {nauhakhwanList.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() => removeReciterRow(setNauhakhwanList, idx)}
                                        aria-label="Remove Nauhakhwan"
                                        className="w-10 h-10 rounded-xl border border-accent/40 bg-surface text-text-secondary hover:text-red-700 hover:bg-red-50 flex items-center justify-center shrink-0 cursor-pointer"
                                      >
                                        <Icon icon={X} size="sm" />
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                              {nauhakhwanList.length < BLUEPRINT_LIMITS.reciterListMax && (
                                <button
                                  type="button"
                                  onClick={() => addReciterRow(setNauhakhwanList)}
                                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-primary/35 bg-surface text-xs font-semibold text-primary hover:bg-primary/5 inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                  <Icon icon={Plus} size="sm" />
                                  <span>Add more Nauhakhwan</span>
                                </button>
                              )}
                            </div>
                          )}

                          {showShabbedariGroups && (
                            <div className="sm:col-span-2 space-y-3 p-3.5 rounded-xl bg-bg border border-accent/35">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <div className="text-xs font-semibold text-primary">
                                    Anjuman / Sangat & Nauhakhwan (Azadari & Pursa)
                                  </div>
                                  <p className="text-xs text-text-secondary mt-0.5">
                                    Add each participating Anjuman / Sangat and their Nauhakhwan reciters.
                                  </p>
                                </div>
                                <span className="text-xs text-text-secondary tabular-nums">
                                  {anjumanGroups.length} / {BLUEPRINT_LIMITS.anjumanGroupMax}
                                </span>
                              </div>

                              <div className="space-y-3">
                                {anjumanGroups.map((group, groupIdx) => (
                                  <div
                                    key={`anjuman-group-${groupIdx}`}
                                    className="p-3.5 rounded-xl bg-surface border border-accent/35 space-y-3"
                                  >
                                    <div className="space-y-1.5">
                                      <div className="flex items-center justify-between gap-2">
                                        <label className="text-sm font-semibold text-text-primary">
                                          Anjuman / Sangat {anjumanGroups.length > 1 ? `#${groupIdx + 1}` : ''}
                                        </label>
                                        {anjumanGroups.length > 1 && (
                                          <button
                                            type="button"
                                            onClick={() => removeAnjumanGroup(groupIdx)}
                                            aria-label={`Remove Anjuman / Sangat ${groupIdx + 1}`}
                                            className="px-2 py-1 rounded-lg text-xs font-medium text-red-700 hover:bg-red-50 inline-flex items-center gap-1 cursor-pointer"
                                          >
                                            <Icon icon={Trash2} size="sm" />
                                            <span>Remove</span>
                                          </button>
                                        )}
                                      </div>
                                      <input
                                        type="text"
                                        maxLength={BLUEPRINT_LIMITS.anjumanNameMax}
                                        value={group.anjumanName}
                                        onChange={(e) => updateAnjumanGroupName(groupIdx, e.target.value)}
                                        placeholder={`Anjuman / Sangat ${groupIdx + 1} name`}
                                        className="w-full min-h-12 px-3.5 rounded-xl border border-accent/45 bg-bg text-text-primary focus:outline-none focus:border-primary"
                                      />
                                    </div>

                                    <div className="space-y-2 pt-2 border-t border-accent/20">
                                      <div className="flex items-center justify-between gap-2">
                                        <label className="text-sm font-semibold text-text-primary">
                                          Nauhakhwan
                                        </label>
                                        <span className="text-xs text-text-secondary tabular-nums">
                                          {group.nauhakhwanNames.length} / {BLUEPRINT_LIMITS.reciterListMax}
                                        </span>
                                      </div>
                                      <div className="space-y-2">
                                        {group.nauhakhwanNames.map((nauName, nauIdx) => (
                                          <div
                                            key={`anjuman-${groupIdx}-nau-${nauIdx}`}
                                            className="flex items-center gap-2"
                                          >
                                            <input
                                              type="text"
                                              maxLength={BLUEPRINT_LIMITS.reciterNameMax}
                                              value={nauName}
                                              onChange={(e) =>
                                                updateGroupNauhakhwan(groupIdx, nauIdx, e.target.value)
                                              }
                                              placeholder={`Nauhakhwan ${nauIdx + 1} name`}
                                              className="flex-1 min-h-12 px-3.5 rounded-xl border border-accent/45 bg-bg text-text-primary focus:outline-none focus:border-primary"
                                            />
                                            {group.nauhakhwanNames.length > 1 && (
                                              <button
                                                type="button"
                                                onClick={() => removeGroupNauhakhwan(groupIdx, nauIdx)}
                                                aria-label="Remove Nauhakhwan"
                                                className="w-10 h-10 rounded-xl border border-accent/40 bg-surface text-text-secondary hover:text-red-700 hover:bg-red-50 flex items-center justify-center shrink-0 cursor-pointer"
                                              >
                                                <Icon icon={X} size="sm" />
                                              </button>
                                            )}
                                          </div>
                                        ))}
                                      </div>
                                      {group.nauhakhwanNames.length < BLUEPRINT_LIMITS.reciterListMax && (
                                        <button
                                          type="button"
                                          onClick={() => addGroupNauhakhwan(groupIdx)}
                                          className="min-h-12 px-3 py-1.5 rounded-lg border border-primary/35 bg-bg text-xs font-semibold text-primary hover:bg-primary/5 inline-flex items-center gap-1.5 cursor-pointer"
                                        >
                                          <Icon icon={Plus} size="sm" />
                                          <span>Nauhakhwan</span>
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>

                              {anjumanGroups.length < BLUEPRINT_LIMITS.anjumanGroupMax && (
                                <button
                                  type="button"
                                  onClick={addAnjumanGroup}
                                  className="min-h-[40px] px-3.5 py-2 rounded-lg border border-primary/35 bg-surface text-xs font-semibold text-primary hover:bg-primary/5 inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                  <Icon icon={Plus} size="sm" />
                                  <span>Add Anjuman/Sangat</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </section>
                    </>
                  )}
                </>
              )}

              {/* Step 4: Contact, Privacy, Venue/GPS, Niyaz/Parking & Additional Notes */}
              {wizardStep === 4 && (
                <>
                  <section className={`bg-surface rounded-2xl border ${cardBorderCls} shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4`}>
                    <div className={`flex items-center gap-2 text-base font-bold text-primary pb-3 border-b ${cardDividerCls}`}>
                      <Icon icon={Phone} size="sm" className={accentIconCls} />
                      <span>{isFateha ? 'Family / Applicant & Contact Information' : 'Organizer & Contact Information'}</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-sm font-semibold text-text-primary">
                          {isFateha ? 'Family / Applicant Name (Optional)' : 'Organizer / Anjuman (Optional)'}
                        </label>
                        <input
                          type="text"
                          value={organizerName}
                          onChange={(e) => setOrganizerName(e.target.value)}
                          placeholder={isFateha ? 'Family member or applicant name' : 'Anjuman / Committee name'}
                          className={`w-full h-11 px-3.5 rounded-xl border bg-bg text-text-primary focus:outline-none ${inputBorderCls}`}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-sm font-semibold text-text-primary">Contact Number <span className="ds-required">*</span></label>
                        <input
                          type="tel"
                          value={contactNumber}
                          onChange={(e) => {
                            setContactNumber(e.target.value);
                            clearFieldError('contactNumber');
                          }}
                          placeholder="+91 98..."
                          className={`w-full h-11 px-3.5 rounded-xl border bg-bg text-text-primary focus:outline-none focus:ring-2 ${
                            fieldErrors.contactNumber
                              ? 'border-red-500 focus:border-red-600 focus:ring-red-200'
                              : inputBorderCls
                          }`}
                        />
                        {fieldErrors.contactNumber && (
                          <p className="text-xs font-medium text-red-600">{fieldErrors.contactNumber}</p>
                        )}
                      </div>

                      <div className="sm:col-span-2">
                        <ContactPrivacySelector
                          value={contactVisibility}
                          onChange={setContactVisibility}
                          audienceType={audienceType}
                          sober={isFateha}
                          lang={lang}
                        />
                      </div>
                    </div>
                  </section>

                  <section className={`bg-surface rounded-2xl border ${cardBorderCls} shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4`}>
                    <div className={`flex items-center gap-2 text-base font-bold text-primary pb-3 border-b ${cardDividerCls}`}>
                      <Icon icon={MapPin} size="sm" className={accentIconCls} />
                      <span>{isFateha ? 'Graveyard & GPS Location' : 'Venue & GPS Location'}</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <GoogleMapsLocationPicker
                          label={
                            isFateha
                              ? 'Graveyard Location (Google Maps Search or GPS) (Optional)'
                              : 'Venue Location (Google Maps Search or GPS) *'
                          }
                          searchPlaceholder={
                            isFateha
                              ? 'Search graveyard on Google Maps or tap Auto Locate (GPS)'
                              : 'Search mosque, imambargah, or venue on Google Maps'
                          }
                          city={city}
                          address={address}
                          mapQuery={mapQuery}
                          latitude={latitude}
                          longitude={longitude}
                          onSelectLocation={(loc) => {
                            clearFieldError('location');
                            if (loc.city) setCity(loc.city);
                            if (loc.formattedAddress) setAddress(loc.formattedAddress.slice(0, BLUEPRINT_LIMITS.addressMax));
                            if (loc.mapQuery) setMapQuery(loc.mapQuery.slice(0, BLUEPRINT_LIMITS.addressMax));
                            if (loc.latitude !== undefined) setLatitude(loc.latitude);
                            if (loc.longitude !== undefined) setLongitude(loc.longitude);
                            if (
                              loc.placeName &&
                              (!venueName.trim() || venueName.trim() === lastAutoVenueNameRef.current)
                            ) {
                              const autoVenue = loc.placeName.slice(0, BLUEPRINT_LIMITS.venueMax);
                              setVenueName(autoVenue);
                              lastAutoVenueNameRef.current = autoVenue;
                            }
                          }}
                          onManualSearchTextChange={(val) => {
                            clearFieldError('location');
                            setMapQuery(val.slice(0, BLUEPRINT_LIMITS.addressMax));
                            if (!val) {
                              setAddress('');
                              setLatitude(undefined);
                              setLongitude(undefined);
                            } else if (!address) {
                              setAddress(val.slice(0, BLUEPRINT_LIMITS.addressMax));
                            }
                          }}
                          onManualCityChange={(val) => {
                            clearFieldError('location');
                            setCity(val.slice(0, BLUEPRINT_LIMITS.cityMax));
                          }}
                        />
                        {fieldErrors.location && (
                          <p className="text-xs font-medium text-red-600 mt-1.5">{fieldErrors.location}</p>
                        )}
                      </div>

                      <div className="sm:col-span-2 space-y-1">
                        <label className="text-sm font-semibold text-text-primary">
                          {isFateha ? `${t.details.graveyardName} (Optional)` : t.commonMisc.venueNameOptionalLabel}
                        </label>
                        <input
                          type="text"
                          value={venueName}
                          onChange={(e) => setVenueName(e.target.value)}
                          placeholder={
                            isFateha
                              ? t.inteqalForm.graveyardPlaceholder
                              : 'e.g. Mughal Masjid & Imambargah'
                          }
                          className={`w-full h-11 px-3.5 rounded-xl border bg-bg text-text-primary focus:outline-none ${inputBorderCls}`}
                        />
                      </div>
                    </div>
                  </section>

                  {(!isFateha || showParkingAvailability) && (
                    <section className="bg-surface rounded-2xl border border-accent/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4">
                      <div className="flex items-center gap-2 text-base font-bold text-primary pb-3 border-b border-accent/25">
                        {!isFateha ? (
                          <Icon icon={UtensilsCrossed} size="sm" className="text-accent" />
                        ) : (
                          <Icon icon={Car} size="sm" className="text-accent" />
                        )}
                        <span>
                          {showParkingAvailability
                            ? 'Nazar / Niyaz & Parking Availability'
                            : 'Nazar / Niyaz (Dining / Takeaway)'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {!isFateha && (
                          <div className="sm:col-span-2 space-y-2 p-3.5 rounded-xl bg-bg border border-accent/35">
                            <label className="block text-sm font-semibold text-primary">
                              {t.details.foodAndNiyaz} (Optional)
                            </label>
                            <div className="grid grid-cols-2 gap-2.5">
                              {(
                                [
                                  { value: 'Dine In', label: t.details.niyazDineIn },
                                  { value: 'Take Away', label: t.details.niyazTakeAway },
                                ] as const
                              ).map((opt) => (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() =>
                                    setNiyazOption((prev) => (prev === opt.value ? '' : opt.value))
                                  }
                                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                                    niyazOption === opt.value
                                      ? 'bg-primary text-bg border-primary shadow-sm'
                                      : 'bg-surface text-text-primary border-accent/40 hover:bg-surface-subtle'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {showParkingAvailability && (
                          <div className="sm:col-span-2 space-y-1.5">
                            <label className="block text-sm font-semibold text-text-primary">
                              {t.details.parkingLabel} (Optional)
                            </label>
                            <select
                              value={parkingAvailability}
                              onChange={(e) =>
                                setParkingAvailability(
                                  e.target.value as EventParkingAvailability | ''
                                )
                              }
                              className="w-full min-h-12 px-3.5 rounded-xl border border-accent/45 bg-bg text-text-primary focus:outline-none focus:border-primary"
                            >
                              <option value="">{t.inteqalForm.parkingSelectOption}</option>
                              <option value="two_wheeler">{t.details.parkingTwoWheeler}</option>
                              <option value="two_and_four_wheeler">{t.details.parkingBoth}</option>
                              <option value="not_available">{t.details.parkingNotAvailable}</option>
                            </select>
                          </div>
                        )}
                      </div>
                    </section>
                  )}

                  <section className={`bg-surface rounded-2xl border ${cardBorderCls} shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4`}>
                    <div className={`flex items-center gap-2 text-base font-bold text-primary pb-3 border-b ${cardDividerCls}`}>
                      <Icon icon={FileText} size="sm" className={accentIconCls} />
                      <span>{t.commonMisc.additionalInfoTitle}</span>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-sm font-semibold text-text-primary">
                        {t.commonMisc.additionalNotesOptionalLabel}
                      </label>
                      <textarea
                        rows={4}
                        maxLength={BLUEPRINT_LIMITS.additionalInfoMax}
                        value={additionalInfo}
                        onChange={(e) => setAdditionalInfo(e.target.value)}
                        placeholder={
                          isFateha
                            ? 'Write the request for Sura-e-Fateha, Esal-e-Sawab details, or condolence message in your own words...'
                            : 'Write any additional information about the event, schedule, seating arrangements, or instructions in your own words...'
                        }
                        className={`w-full p-3.5 rounded-xl border bg-bg text-text-primary focus:outline-none resize-y ${inputBorderCls}`}
                      />
                    </div>
                  </section>
                </>
              )}

              {/* Step 5: Visibility, Live Card Preview & Submit */}
              {wizardStep === 5 && (
                <>
                  <section className={`bg-surface rounded-2xl border ${cardBorderCls} shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4`}>
                    <div className={`flex items-center gap-2 text-base font-bold text-primary pb-3 border-b ${cardDividerCls}`}>
                      {visibility === 'private' ? (
                        <Icon icon={Lock} size="sm" className={accentIconCls} />
                      ) : (
                        <Icon icon={Globe} size="sm" className={accentIconCls} />
                      )}
                      <span>Visibility</span>
                    </div>

                    <div role="radiogroup" aria-label="Event Visibility" className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        role="radio"
                        aria-checked={visibility === 'public'}
                        onClick={() => setVisibility('public')}
                        className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                          visibility === 'public'
                            ? 'border-primary bg-primary/6 ring-2 ring-primary/20'
                            : 'border-accent/35 bg-bg hover:bg-surface-subtle/70'
                        }`}
                      >
                        <span
                          className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            visibility === 'public' ? 'border-primary' : 'border-text-secondary/45'
                          }`}
                        >
                          {visibility === 'public' && (
                            <span className="w-2.5 h-2.5 rounded-full bg-primary" />
                          )}
                        </span>
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-1.5 font-bold text-sm text-text-primary">
                            <Icon icon={Globe} size="sm" className="text-primary" />
                            <span>{t.eventForm.visibilityPublicLabel}</span>
                          </div>
                          <p className="text-xs text-text-secondary leading-snug">
                            {t.eventForm.visibilityPublicDesc}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        role="radio"
                        aria-checked={visibility === 'private'}
                        onClick={() => setVisibility('private')}
                        className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                          visibility === 'private'
                            ? 'border-primary bg-primary/6 ring-2 ring-primary/20'
                            : 'border-accent/35 bg-bg hover:bg-surface-subtle/70'
                        }`}
                      >
                        <span
                          className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            visibility === 'private' ? 'border-primary' : 'border-text-secondary/45'
                          }`}
                        >
                          {visibility === 'private' && (
                            <span className="w-2.5 h-2.5 rounded-full bg-primary" />
                          )}
                        </span>
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-1.5 font-bold text-sm text-text-primary">
                            <Icon icon={Lock} size="sm" className="text-primary" />
                            <span>{t.eventForm.visibilityPrivateLabel}</span>
                          </div>
                          <p className="text-xs text-text-secondary leading-snug">
                            {t.eventForm.visibilityPrivateDesc}
                          </p>
                        </div>
                      </button>
                    </div>

                    {isEditMode && editingEvent?.visibility === 'private' && visibility === 'public' && (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs font-medium text-amber-900">
                        {t.eventForm.privateToPublicNote}
                      </div>
                    )}
                  </section>

                  {/* Live Card Preview */}
                  <section className={`bg-surface rounded-2xl border ${cardBorderCls} shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4`}>
                    <div className={`flex flex-wrap items-center justify-between gap-2 pb-3 border-b ${cardDividerCls}`}>
                      <div className={`flex items-center gap-2 text-base font-bold ${isFateha ? 'text-mourning-deep' : 'text-primary'}`}>
                        <Icon icon={ImageIcon} size="sm" className={accentIconCls} />
                        <span>{t.inteqalForm.cardPreviewTitle}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setWizardStep(2);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="min-h-[34px] px-3 py-1 rounded-lg border border-accent/45 bg-bg text-xs font-semibold text-text-primary hover:bg-surface-subtle cursor-pointer transition-colors"
                      >
                        Change / Re-crop Photo
                      </button>
                    </div>

                    {(() => {
                      const fallbackPoster =
                        isEditMode || isFateha ? undefined : POSTER_PRESETS[0].url;
                      const previewPoster = isFateha
                        ? deceasedPhoto ||
                          uploadedImageUrl ||
                          (imageRemoved ? undefined : editingEvent?.imageUrl || editingEvent?.posterUrl)
                        : uploadedImageUrl ||
                          (imageRemoved ? undefined : editingEvent?.imageUrl || editingEvent?.posterUrl || fallbackPoster);
                      const previewThumb =
                        uploadedThumbnailUrl ||
                        (imageRemoved ? undefined : editingEvent?.thumbnailUrl) ||
                        (!isFateha && previewPoster === fallbackPoster ? fallbackPoster : undefined);
                      const previewEvent: CommunityEvent = {
                        id: lockedEventId || 'preview-event',
                        title: isFateha
                          ? deceasedName.trim() || t.eventForm.deceasedFallback
                          : title.trim() || 'Event Title',
                        categoryId: selectedCategory?.id || categoryId || 'cat_majlis',
                        categoryName: selectedCategory?.name || editingEvent?.categoryName || 'Majlis',
                        ...(effectiveSubcategory ? { subcategory: effectiveSubcategory } : {}),
                        ...(effectiveSubcategory === 'Other' && subcategoryCustomName.trim()
                          ? { subcategoryCustomName: subcategoryCustomName.trim() }
                          : {}),
                        description: additionalInfo.trim(),
                        ...(previewPoster ? { posterUrl: previewPoster, imageUrl: previewPoster } : {}),
                        ...(previewThumb ? { thumbnailUrl: previewThumb } : {}),
                        imageType: isFateha ? 'portrait' : 'landscape',
                        ...(showDeceasedSection &&
                        (deceasedGender === 'male' || deceasedGender === 'female')
                          ? {
                              ...(deceasedPhoto ? { deceasedPhoto } : {}),
                              deceasedGender,
                              deceasedName: deceasedName.trim(),
                              deceasedFatherName: deceasedFatherName.trim(),
                              fatherName: deceasedFatherName.trim(),
                            }
                          : {}),
                        audienceType: isFateha ? 'both' : audienceType,
                        eventDate: isFateha
                          ? editingEvent?.eventDate || todayIst
                          : eventDate || todayIst,
                        ...(isFateha
                          ? {
                              expiredDate: expiredDate || todayIst,
                              fatehaDays: safeFatehaDays,
                              endDate: fatehaPreviewEndDate,
                            }
                          : endDate
                          ? { endDate }
                          : {}),
                        ...(startTime ? { startTime } : {}),
                        ...(!isFateha && endTime ? { endTime } : {}),
                        ...(!isFateha && repeatWeekly ? { repeatWeekly: true } : {}),
                        ...(!isFateha && preacherName.trim()
                          ? { preacherName: preacherName.trim() }
                          : {}),
                        ...(!isFateha && showMehfilReciters
                          ? { madhkhwanNames: madhkhwanList.map((n) => n.trim()).filter(Boolean) }
                          : {}),
                        ...(!isFateha && showMajlisReciters
                          ? { nauhakhwanNames: nauhakhwanList.map((n) => n.trim()).filter(Boolean) }
                          : {}),
                        ...(!isFateha && showShabbedariGroups
                          ? {
                              anjumanGroups: anjumanGroups
                                .filter((g) => g.anjumanName.trim())
                                .map((g) => ({
                                  anjumanName: g.anjumanName.trim(),
                                  nauhakhwanNames: g.nauhakhwanNames
                                    .map((n) => n.trim())
                                    .filter(Boolean),
                                })),
                            }
                          : {}),
                        createdBy: uid || 'preview',
                        organizerId: uid || 'preview',
                        ...(organizerName.trim()
                          ? { organizerName: organizerName.trim() }
                          : defaultOrganizerName
                          ? { organizerName: defaultOrganizerName }
                          : {}),
                        contactNumber: contactNumber.trim(),
                        contactVisibility,
                        city: city.trim() || defaultCity || 'Mumbai',
                        ...(venueName.trim() ? { venueName: venueName.trim() } : {}),
                        ...(address.trim() ? { address: address.trim() } : {}),
                        ...(mapQuery.trim() ? { mapQuery: mapQuery.trim() } : {}),
                        ...(typeof latitude === 'number' ? { latitude } : {}),
                        ...(typeof longitude === 'number' ? { longitude } : {}),
                        foodAvailable: !isFateha && Boolean(niyazOption),
                        ...(!isFateha && niyazOption ? { foodDetails: niyazOption } : {}),
                        ...(showParkingAvailability && parkingAvailability
                          ? { parkingAvailability }
                          : {}),
                        ...(additionalInfo.trim() ? { additionalInfo: additionalInfo.trim() } : {}),
                        visibility,
                        yesCount: editingEvent?.yesCount ?? 0,
                        noCount: editingEvent?.noCount ?? 0,
                        maybeCount: editingEvent?.maybeCount ?? 0,
                        totalResponses: editingEvent?.totalResponses ?? 0,
                        paymentAmountInr: 0,
                        paymentStatus: 'exempt',
                        status: editingEvent?.status || 'published',
                        moderationStatus: visibility === 'private' ? 'private_live' : 'approved',
                        createdAt: editingEvent?.createdAt || Date.now(),
                        updatedAt: Date.now(),
                      };

                      return (
                        <div className="max-w-md mx-auto pointer-events-none select-none">
                          <EventCard
                            event={previewEvent}
                            category={selectedCategory}
                            lang={lang}
                            hijriMonthStarts={[]}
                            canShare={false}
                            onSelect={() => {}}
                          />
                        </div>
                      );
                    })()}
                  </section>

                  {/* Listing Submission & Status */}
                  <section className={`bg-surface rounded-2xl border ${cardBorderCls} shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-5`}>
                    <div className={`flex items-center gap-2 text-base font-bold text-primary pb-3 border-b ${cardDividerCls}`}>
                      <Icon icon={ShieldCheck} size="sm" className={accentIconCls} />
                      <span>{t.commonMisc.listingSubmissionStatusTitle}</span>
                    </div>

                    {alreadyPaidOrPublished ? (
                      <div className="rounded-2xl border border-primary/25 bg-primary/6 p-4 flex items-center justify-between gap-3 text-xs sm:text-sm">
                        <div className="flex items-center gap-2.5 text-primary">
                          <Icon icon={ShieldCheck} size="sm" className={accentIconCls} />
                          <div>
                            <div className="font-semibold">
                              {editingEvent?.status === 'draft'
                                ? 'Saved as Draft'
                                : editingEvent?.visibility === 'private' &&
                                  editingEvent?.moderationStatus === 'private_live'
                                ? t.eventForm.privateLiveBadge
                                : editingEvent?.moderationStatus === 'approved'
                                ? 'Approved & Live'
                                : editingEvent?.moderationStatus === 'rejected'
                                ? 'Listing Rejected'
                                : 'Pending Admin Approval'}
                            </div>
                            <div className="text-xs text-text-secondary mt-0.5 tabular-nums">
                              {editingEvent?.visibility === 'private' && visibility === 'public'
                                ? t.eventForm.visibilitySwitchPendingNote
                                : (editingEvent?.moderationStatus === 'approved' ||
                                    editingEvent?.moderationStatus === 'private_live') &&
                                  editingEvent?.status !== 'draft'
                                ? 'Saved edits go live immediately without re-approval.'
                                : editingEvent?.moderationStatus === 'pending' && editingEvent?.status !== 'draft'
                                ? 'Your updates are saved while this listing awaits Admin approval.'
                                : 'You can update details, submit, or delete this listing anytime.'}
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-primary/25 bg-primary/6 p-4 flex items-center justify-between gap-3 text-xs sm:text-sm">
                        <div className="flex items-start gap-2.5 text-primary">
                          <Icon icon={ShieldCheck} size="sm" className={`${accentIconCls} mt-0.5`} />
                          <div>
                            <div className="font-semibold">
                              {visibility === 'private'
                                ? t.eventForm.privateInstantLiveLabel
                                : isVerifiedOrganizer && !isPrivilegedManager
                                ? 'Verified Organizer · Pending Review'
                                : listingMode === 'paid'
                                ? 'Free Community Listing'
                                : 'Free Listings Mode'}
                            </div>
                            <div className="text-xs text-text-secondary mt-0.5">
                              {visibility === 'private'
                                ? interpolate(t.eventForm.privateInstantLiveNote, {
                                    max: maxDailySubmissions,
                                  })
                                : isPrivilegedManager
                                ? 'Admin listings publish immediately without waiting for approval.'
                                : isVerifiedOrganizer
                                ? interpolate(t.eventForm.verifiedOrganizerNote, {
                                    max: maxDailySubmissions,
                                  })
                                : t.eventForm.freeListingNote}
                            </div>
                          </div>
                        </div>
                        <span className="shrink-0 text-sm font-bold text-primary">Free</span>
                      </div>
                    )}

                    {editingEvent &&
                      onDeleteEvent &&
                      (isPrivilegedManager ||
                        editingEvent.userId === uid ||
                        editingEvent.createdBy === uid ||
                        editingEvent.organizerId === uid) && (
                        <EventDeleteSection
                          itemTitle={editingEvent.title}
                          buttonLabel={t.actions.delete}
                          variant="inline"
                          onConfirmDelete={() => onDeleteEvent(editingEvent)}
                        />
                      )}
                  </section>
                </>
              )}

              {/* Persistent Step Navigation Bar */}
              <div className={`bg-surface rounded-2xl border ${cardBorderCls} p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs`}>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handlePrevStep}
                  className={`min-h-[44px] px-4 py-2 rounded-xl border ${cardBorderCls} bg-bg text-sm font-semibold text-text-primary hover:bg-surface-subtle inline-flex items-center justify-center gap-2 cursor-pointer transition-colors sm:order-1`}
                >
                  <Icon icon={ArrowLeft} size="sm" />
                  <span>Back</span>
                </button>

                {wizardStep < 5 ? (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleNextStep}
                    className="min-h-[46px] px-6 py-2.5 rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs sm:order-2"
                  >
                    <span>Next</span>
                    <Icon icon={ArrowRight} size="sm" />
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center justify-end gap-3 w-full sm:w-auto sm:order-2">
                    {!(
                      isEditMode &&
                      !isPrivilegedManager &&
                      editingEvent?.status !== 'draft' &&
                      (editingEvent?.moderationStatus === 'approved' ||
                        editingEvent?.moderationStatus === 'private_live' ||
                        editingEvent?.moderationStatus === 'live')
                    ) && (
                      <button
                        type="button"
                        disabled={submitting || isAccountBlocked}
                        onClick={handleSaveDraftClick}
                        className="min-h-[46px] px-4 py-2.5 rounded-xl border border-primary/45 bg-surface text-sm font-semibold text-primary hover:bg-primary/5 cursor-pointer disabled:opacity-60 transition-colors"
                      >
                        {t.actions.saveDraft}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={submitting || isDailyLimitReached || isAccountBlocked}
                      onClick={handlePublishClick}
                      className="min-h-[46px] px-6 py-2.5 rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover cursor-pointer disabled:opacity-60 transition-colors shadow-xs"
                    >
                      {submitting
                        ? 'Saving...'
                        : alreadyPaidOrPublished &&
                          editingEvent?.status !== 'draft' &&
                          !(editingEvent?.visibility === 'private' && visibility === 'public') &&
                          (editingEvent?.moderationStatus === 'approved' ||
                            (editingEvent?.moderationStatus === 'private_live' &&
                              visibility === 'private'))
                        ? 'Save Changes'
                        : visibility === 'private' || isPrivilegedManager
                        ? 'Submit & Publish'
                        : 'Submit for Approval'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

export const EventFormPage = EventFormModal;
