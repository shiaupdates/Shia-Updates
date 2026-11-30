import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Car,
  CheckCircle2,
  CreditCard,
  FileText,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Mic,
  Phone,
  Plus,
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
  EventCategory,
  EventPaymentStatus,
  EventStatus,
  InteqalGender,
  LanguageCode,
  ParkingAvailability,
  PaymentMethod,
  ShabbedariAnjumanGroup,
} from '../types';
import { BLUEPRINT_LIMITS } from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import { POSTER_PRESETS, resolveCategorySubcategories } from '../data/seedData';
import { formatReadableDate, getCategoryLabel, getTodayDateStr } from '../utils/formatters';
import {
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
  resolveFatehaPackageFeeInr,
} from '../utils/fatehaPackages';
import { UniversalImageUploader } from './UniversalImageUploader';
import { DeceasedPersonDetailsSection } from './DeceasedPersonFields';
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
  initialEventDate?: string;
  isPrivilegedManager?: boolean;
  onClose: () => void;
  onRequireSignIn?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  onRedirectToInteqalForm?: () => void;
  onDeleteEvent?: (event: CommunityEvent) => Promise<void>;
  onSave: (
    payload: Omit<
      CommunityEvent,
      'yesCount' | 'noCount' | 'maybeCount' | 'totalResponses' | 'moderationStatus' | 'createdAt' | 'updatedAt'
    >,
    isNew: boolean
  ) => Promise<void>;
}

const DEFAULT_EVENT_LISTING_FEE_INR = 199;

interface GatewayConfigResponse {
  configured: boolean;
  provider: 'razorpay' | 'stripe' | null;
  publicKey: string | null;
  reason?: string | null;
  requiredEnv?: string[];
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

function isJuloosCategory(cat?: EventCategory): boolean {
  if (!cat) return false;
  if (cat.id === 'cat_juloos') return true;
  return cat.name.trim().toLowerCase() === 'juloos';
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
  initialEventDate,
  isPrivilegedManager = false,
  onClose,
  onRequireSignIn,
  onDirtyChange,
  onRedirectToInteqalForm,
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

  const activeCategories = categories.filter(
    (c) =>
      c.isActive &&
      c.id !== 'cat_namaz' &&
      c.name.trim().toLowerCase() !== 'namaz' &&
      (!isEditMode || !isInteqalCategory(c) || c.id === editingEvent?.categoryId)
  );
  const editingCategoryRecord =
    isEditMode && editingEvent?.categoryId
      ? categories.find((c) => c.id === editingEvent.categoryId)
      : undefined;
  const selectableCategories =
    editingCategoryRecord && !activeCategories.some((c) => c.id === editingCategoryRecord.id)
      ? [editingCategoryRecord, ...activeCategories]
      : activeCategories;
  const firstNonInteqalCat =
    selectableCategories.find((c) => !isInteqalCategory(c)) || selectableCategories[0];

  const initialCategoryId = editingEvent?.categoryId || firstNonInteqalCat?.id || 'cat_majlis';
  const initialCatObj =
    selectableCategories.find((c) => c.id === initialCategoryId) || firstNonInteqalCat;
  const initialSubcategories = getActiveSubcategoriesForCategory(initialCatObj);

  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [subcategory, setSubcategory] = useState<string>(() => {
    if (editingEvent?.subcategory) {
      return editingEvent.subcategory;
    }
    return initialSubcategories[0] || '';
  });

  const [uploadedImageUrl, setUploadedImageUrl] = useState(editingEvent?.posterUrl || '');
  const [uploadedFileName, setUploadedFileName] = useState(
    editingEvent?.posterUrl ? 'Current event image' : ''
  );
  const [imageRemoved, setImageRemoved] = useState(false);

  const initiallyFateha = isFatehaCategory(initialCatObj);
  const [title, setTitle] = useState(editingEvent?.title || '');
  const [deceasedPhoto, setDeceasedPhoto] = useState(
    editingEvent?.deceasedPhoto || (initiallyFateha ? editingEvent?.posterUrl || '' : '')
  );
  const [deceasedGender, setDeceasedGender] = useState<InteqalGender | ''>(
    normalizeDeceasedGender(
      editingEvent?.deceasedGender ?? (editingEvent as { gender?: unknown } | null)?.gender
    ) || ''
  );
  const [deceasedName, setDeceasedName] = useState(
    editingEvent?.deceasedName || (initiallyFateha ? editingEvent?.title || '' : '')
  );
  const [deceasedFatherName, setDeceasedFatherName] = useState(
    editingEvent?.deceasedFatherName || editingEvent?.fatherName || ''
  );
  const [includeDeceasedForConditional, setIncludeDeceasedForConditional] = useState<boolean>(() =>
    Boolean(editingEvent && hasSavedDeceasedDetails(editingEvent))
  );
  const [deceasedValidationAttempted, setDeceasedValidationAttempted] = useState(false);
  const [audienceType, setAudienceType] = useState<AudienceType>(
    editingEvent?.audienceType || 'both'
  );
  const todayIst = getIstTodayDateStr();
  const [eventDate, setEventDate] = useState(() => {
    if (editingEvent?.eventDate) return editingEvent.eventDate;
    if (initialEventDate && initialEventDate >= todayIst) return initialEventDate;
    return todayIst;
  });
  const [expiredDate, setExpiredDate] = useState(() =>
    editingEvent ? editingEvent.expiredDate || '' : todayIst
  );
  const [fatehaDays, setFatehaDays] = useState<number>(() =>
    clampFatehaDays(editingEvent?.fatehaDays ?? 3)
  );
  const [customFatehaMode, setCustomFatehaMode] = useState<boolean>(() =>
    Boolean(
      editingEvent?.fatehaDays &&
        !FATEHA_DURATION_PACKAGES.some((p) => p.days === editingEvent.fatehaDays)
    )
  );
  const [endDate, setEndDate] = useState(editingEvent?.endDate || '');
  const [startTime, setStartTime] = useState(editingEvent?.startTime || '19:30');
  const [endTime, setEndTime] = useState(editingEvent?.endTime || '');
  const [preacherName, setPreacherName] = useState(editingEvent?.preacherName || '');
  const [madhkhwanList, setMadhkhwanList] = useState<string[]>(() =>
    editingEvent?.madhkhwanNames && editingEvent.madhkhwanNames.length > 0
      ? editingEvent.madhkhwanNames
      : ['']
  );
  const [nauhakhwanList, setNauhakhwanList] = useState<string[]>(() =>
    editingEvent?.nauhakhwanNames && editingEvent.nauhakhwanNames.length > 0
      ? editingEvent.nauhakhwanNames
      : ['']
  );
  const [anjumanGroups, setAnjumanGroups] = useState<ShabbedariAnjumanGroup[]>(() =>
    editingEvent?.anjumanGroups && editingEvent.anjumanGroups.length > 0
      ? editingEvent.anjumanGroups.map((g) => ({
          anjumanName: g.anjumanName || '',
          nauhakhwanNames:
            g.nauhakhwanNames && g.nauhakhwanNames.length > 0 ? g.nauhakhwanNames : [''],
        }))
      : [{ anjumanName: '', nauhakhwanNames: [''] }]
  );
  const [organizerName, setOrganizerName] = useState(
    editingEvent?.organizerName || defaultOrganizerName || ''
  );
  const [contactNumber, setContactNumber] = useState(editingEvent?.contactNumber || '');
  const [city, setCity] = useState(editingEvent?.city || '');
  const [venueName, setVenueName] = useState(editingEvent?.venueName || '');
  const lastAutoVenueNameRef = useRef<string>('');
  const [address, setAddress] = useState(editingEvent?.address || '');
  const [mapQuery, setMapQuery] = useState(editingEvent?.mapQuery || '');
  const [latitude, setLatitude] = useState<number | undefined>(editingEvent?.latitude);
  const [longitude, setLongitude] = useState<number | undefined>(editingEvent?.longitude);
  const [niyazOption, setNiyazOption] = useState<'Dine In' | 'Take Away' | ''>(() =>
    editingEvent
      ? editingEvent.foodAvailable
        ? (editingEvent.foodDetails || '').toLowerCase().includes('take away')
          ? 'Take Away'
          : 'Dine In'
        : ''
      : ''
  );
  const [parkingAvailability, setParkingAvailability] = useState<ParkingAvailability | ''>(
    editingEvent?.parkingAvailability || ''
  );
  const [additionalInfo, setAdditionalInfo] = useState(
    editingEvent?.additionalInfo || ''
  );

  const alreadyPaidOrPublished = Boolean(
    editingEvent &&
      (editingEvent.paymentStatus === 'paid' ||
        editingEvent.status === 'published' ||
        editingEvent.status === 'completed' ||
        editingEvent.status === 'cancelled')
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    editingEvent?.paymentMethod || 'upi'
  );
  const [step, setStep] = useState<'form' | 'payment'>('form');
  const [gatewayConfig, setGatewayConfig] = useState<GatewayConfigResponse | null>(null);
  const [loadingGatewayConfig, setLoadingGatewayConfig] = useState(false);
  const [paymentAttemptStatus, setPaymentAttemptStatus] = useState<'idle' | 'processing' | 'failed'>(
    editingEvent?.paymentStatus === 'failed' ? 'failed' : 'idle'
  );
  const [paymentErrorMsg, setPaymentErrorMsg] = useState<string | null>(
    editingEvent?.paymentFailureReason || null
  );

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const errorBannerRef = useRef<HTMLDivElement | null>(null);
  const savedSuccessfullyRef = useRef(false);

  const formFingerprint = useMemo(
    () =>
      JSON.stringify({
        categoryId,
        subcategory,
        uploadedImageUrl,
        imageRemoved,
        title,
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
        preacherName,
        madhkhwanList,
        nauhakhwanList,
        anjumanGroups,
        organizerName,
        contactNumber,
        city,
        venueName,
        address,
        mapQuery,
        latitude,
        longitude,
        niyazOption,
        parkingAvailability,
        additionalInfo,
        step,
      }),
    [
      categoryId,
      subcategory,
      uploadedImageUrl,
      imageRemoved,
      title,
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
      preacherName,
      madhkhwanList,
      nauhakhwanList,
      anjumanGroups,
      organizerName,
      contactNumber,
      city,
      venueName,
      address,
      mapQuery,
      latitude,
      longitude,
      niyazOption,
      parkingAvailability,
      additionalInfo,
      step,
    ]
  );
  const initialFingerprintRef = useRef<string | null>(null);
  if (initialFingerprintRef.current === null) {
    initialFingerprintRef.current = formFingerprint;
  }
  const isFormDirty =
    !savedSuccessfullyRef.current && formFingerprint !== initialFingerprintRef.current;

  useEffect(() => {
    onDirtyChange?.(isFormDirty);
  }, [isFormDirty, onDirtyChange]);

  useEffect(() => {
    return () => {
      onDirtyChange?.(false);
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

  useEffect(() => {
    if (step !== 'payment') return;
    let active = true;
    setLoadingGatewayConfig(true);
    fetch('/api/payments/config')
      .then((res) => res.json())
      .then((data: GatewayConfigResponse) => {
        if (active) setGatewayConfig(data);
      })
      .catch(() => {
        if (active) {
          setGatewayConfig({
            configured: false,
            provider: null,
            publicKey: null,
            reason: 'Unable to reach the payment verification server right now.',
            requiredEnv: ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'],
          });
        }
      })
      .finally(() => {
        if (active) setLoadingGatewayConfig(false);
      });
    return () => {
      active = false;
    };
  }, [step]);

  const selectedCategory =
    activeCategories.find((c) => c.id === categoryId) ||
    categories.find((c) => c.id === categoryId) ||
    firstNonInteqalCat;
  const baseSubcategories = getActiveSubcategoriesForCategory(selectedCategory);
  const legacyEventSubcategory =
    editingEvent?.subcategory &&
    editingEvent.categoryId === categoryId &&
    !baseSubcategories.includes(editingEvent.subcategory)
      ? editingEvent.subcategory
      : null;
  const availableSubcategories = legacyEventSubcategory
    ? [legacyEventSubcategory, ...baseSubcategories]
    : baseSubcategories;
  const effectiveSubcategory = availableSubcategories.includes(subcategory)
    ? subcategory
    : availableSubcategories[0] || '';
  const isFateha = isFatehaCategory(selectedCategory);
  const canEditFatehaDuration = !alreadyPaidOrPublished || isPrivilegedManager;
  const isLegacyPublishedFatehaWithoutDuration = Boolean(
    alreadyPaidOrPublished &&
      !isPrivilegedManager &&
      editingEvent &&
      isFateha &&
      !editingEvent.fatehaDays
  );
  const fatehaStartDate = editingEvent?.eventDate || getTodayDateStr();
  const safeFatehaDays = clampFatehaDays(fatehaDays);
  const fatehaPreviewEndDate = computeFatehaEndDate(fatehaStartDate, safeFatehaDays);
  const configuredEventFeeInr =
    typeof appSettings?.eventPublishingFeeInr === 'number' &&
    Number.isFinite(appSettings.eventPublishingFeeInr) &&
    appSettings.eventPublishingFeeInr >= 1
      ? Math.round(appSettings.eventPublishingFeeInr)
      : DEFAULT_EVENT_LISTING_FEE_INR;
  const configuredTaxRatePercent =
    typeof appSettings?.taxRatePercent === 'number' &&
    Number.isFinite(appSettings.taxRatePercent) &&
    appSettings.taxRatePercent >= 0
      ? Math.min(30, Math.round(appSettings.taxRatePercent * 100) / 100)
      : 0;
  const activeBaseFeeInr = isFateha
    ? resolveFatehaPackageFeeInr(safeFatehaDays)
    : configuredEventFeeInr;
  const activeTaxInr = Math.round((activeBaseFeeInr * configuredTaxRatePercent) / 100);
  const activeTotalPayableInr = activeBaseFeeInr + activeTaxInr;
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

  const handleCategoryChange = (nextId: string) => {
    const matchedCat = activeCategories.find((c) => c.id === nextId);
    if (!editingEvent && isInteqalCategory(matchedCat) && onRedirectToInteqalForm) {
      onRedirectToInteqalForm();
      return;
    }
    setCategoryId(nextId);
    setDeceasedValidationAttempted(false);
    if (!isParkingVisibleForCategory(matchedCat)) {
      setParkingAvailability('');
    }
    const nextSubs = getActiveSubcategoriesForCategory(matchedCat);
    if (editingEvent?.categoryId === nextId && editingEvent.subcategory) {
      setSubcategory(editingEvent.subcategory);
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
    const chosenCat = categories.find((c) => c.id === categoryId) || firstNonInteqalCat;
    if (!editingEvent && isInteqalCategory(chosenCat) && onRedirectToInteqalForm) {
      onRedirectToInteqalForm();
      return null;
    }

    const isFatehaChosen = isFatehaCategory(chosenCat);
    const activeSubsForChosen = getActiveSubcategoriesForCategory(chosenCat);
    const hasLegacyEditingSub = Boolean(
      editingEvent?.subcategory && editingEvent.categoryId === (chosenCat?.id || categoryId)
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
    const subtotalInr =
      isFatehaChosen && resolvedFatehaDays
        ? resolveFatehaPackageFeeInr(resolvedFatehaDays)
        : configuredEventFeeInr;
    const taxInr = Math.round((subtotalInr * configuredTaxRatePercent) / 100);
    const totalPayableInr = subtotalInr + taxInr;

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
    const trimmedAdditional = additionalInfo.trim();
    const locationSummary = [venueName.trim(), city.trim()].filter(Boolean).join(', ');
    const fallbackDescription = isFatehaChosen
      ? locationSummary
        ? `Sura-e-Fateha request for ${effectiveTitle} at ${locationSummary}.`
        : `Sura-e-Fateha request for ${effectiveTitle}.`
      : `${chosenCat?.name || 'Event'}${
          resolvedSubcategory ? ` (${resolvedSubcategory})` : ''
        } — ${effectiveTitle}${locationSummary ? ` at ${locationSummary}` : ''}.`;
    const preservedExistingDescription =
      isEditMode && editingEvent?.description && editingEvent.description.trim().length >= 10
        ? editingEvent.description.trim()
        : '';
    const finalDescription =
      trimmedAdditional.length >= 10
        ? trimmedAdditional
        : preservedExistingDescription || fallbackDescription;
    const defaultPosterFallback = isEditMode ? undefined : POSTER_PRESETS[0].url;
    const finalPosterUrl = isFatehaChosen
      ? deceasedPhoto || (imageRemoved ? undefined : editingEvent?.posterUrl || defaultPosterFallback)
      : uploadedImageUrl
      ? uploadedImageUrl
      : imageRemoved
      ? undefined
      : editingEvent?.posterUrl || defaultPosterFallback;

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
        description: finalDescription,
        ...(finalPosterUrl ? { posterUrl: finalPosterUrl } : {}),
        audienceType: isFatehaChosen ? 'both' : audienceType,
        eventDate: resolvedEventDate,
        ...(isFatehaChosen
          ? {
              expiredDate,
              ...(resolvedFatehaDays ? { fatehaDays: resolvedFatehaDays } : {}),
              ...(resolvedFatehaEndDate ? { endDate: resolvedFatehaEndDate } : {}),
            }
          : {}),
        ...(!isFatehaChosen && endDate && endDate >= eventDate ? { endDate } : {}),
        ...(!isFatehaChosen ? { startTime, ...(endTime ? { endTime } : {}) } : {}),
        ...(!isFatehaChosen && preacherName.trim() ? { preacherName: preacherName.trim() } : {}),
        ...(cleanMadhkhwan.length > 0 ? { madhkhwanNames: cleanMadhkhwan } : {}),
        ...(cleanNauhakhwan.length > 0 ? { nauhakhwanNames: cleanNauhakhwan } : {}),
        ...(cleanAnjumanGroups.length > 0 ? { anjumanGroups: cleanAnjumanGroups } : {}),
        createdBy: editingEvent?.createdBy || editingEvent?.organizerId || uid,
        organizerId: editingEvent?.organizerId || uid,
        ...(organizerName.trim() ? { organizerName: organizerName.trim() } : {}),
        contactNumber: contactNumber.trim(),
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
      },
      subtotalInr,
      taxInr,
      totalPayableInr,
      taxRatePercent: configuredTaxRatePercent,
      effectiveTitle,
      chosenCatName: chosenCat?.name || 'Majlis',
      chosenSubcategory: resolvedSubcategory,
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
      paymentMethod?: PaymentMethod;
      paymentReference?: string;
      paymentGateway?: 'razorpay' | 'stripe' | 'manual_exempt';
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
    } catch (err) {
      savedSuccessfullyRef.current = false;
      onDirtyChange?.(formFingerprint !== initialFingerprintRef.current);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save event.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveDraftClick = async () => {
    const built = validateAndBuildEventBase();
    if (!built) return;
    const preservedStatus: EventPaymentStatus =
      editingEvent?.paymentStatus === 'paid'
        ? 'paid'
        : editingEvent?.paymentStatus === 'pending' ||
          editingEvent?.paymentStatus === 'failed'
        ? editingEvent.paymentStatus
        : 'unpaid';
    await commitSave(built, 'draft', {
      paymentStatus: preservedStatus,
      ...(editingEvent?.paymentAmountInr ? { paymentAmountInr: editingEvent.paymentAmountInr } : {}),
      ...(editingEvent?.paymentMethod ? { paymentMethod: editingEvent.paymentMethod } : {}),
      ...(editingEvent?.paymentFailureReason
        ? { paymentFailureReason: editingEvent.paymentFailureReason }
        : {}),
    });
  };

  const handlePublishClick = async () => {
    const built = validateAndBuildEventBase();
    if (!built) return;
    setErrorMsg(null);

    if (isPrivilegedManager || alreadyPaidOrPublished) {
      const targetStatus: EventStatus =
        alreadyPaidOrPublished && editingEvent && editingEvent.status !== 'draft'
          ? editingEvent.status
          : 'published';
      await commitSave(built, targetStatus);
      return;
    }

    setStep('payment');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const loadRazorpayCheckoutScript = (): Promise<boolean> =>
    new Promise((resolve) => {
      if (typeof window === 'undefined') {
        resolve(false);
        return;
      }
      if ((window as unknown as { Razorpay?: unknown }).Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const handleConfirmAndPay = async () => {
    const built = validateAndBuildEventBase();
    if (!built) {
      setStep('form');
      return;
    }
    setPaymentAttemptStatus('processing');
    setPaymentErrorMsg(null);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountInr: built.totalPayableInr,
          subtotalInr: built.subtotalInr,
          taxInr: built.taxInr,
          taxRatePercent: built.taxRatePercent,
          currency: 'INR',
          method: paymentMethod,
          eventTitle: built.effectiveTitle,
          categoryName: built.chosenCatName,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const message =
          typeof data?.error === 'string' && data.error.trim()
            ? data.error
            : 'Payment gateway integration is not configured in this environment.';
        setPaymentAttemptStatus('failed');
        setPaymentErrorMsg(message);
        return;
      }

      if (data.provider === 'razorpay' && data.orderId && data.keyId) {
        const sdkReady = await loadRazorpayCheckoutScript();
        const RazorpayCtor = (
          window as unknown as {
            Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
          }
        ).Razorpay;
        if (!sdkReady || !RazorpayCtor) {
          setPaymentAttemptStatus('failed');
          setPaymentErrorMsg('Unable to load Razorpay Checkout SDK.');
          return;
        }

        const rzp = new RazorpayCtor({
          key: data.keyId,
          amount: data.amountPaise,
          currency: data.currency || 'INR',
          name: 'Shia Updates',
          description: `Event Publishing Fee — ${built.effectiveTitle}`,
          order_id: data.orderId,
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            try {
              const verifyRes = await fetch('/api/payments/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(response),
              });
              const verifyJson = await verifyRes.json().catch(() => ({}));
              if (!verifyRes.ok || !verifyJson?.verified) {
                setPaymentAttemptStatus('failed');
                setPaymentErrorMsg(
                  verifyJson?.error || 'Payment verification failed. Event was not published.'
                );
                return;
              }
              await commitSave(built, 'published', {
                paymentAmountInr: built.totalPayableInr,
                paymentSubtotalInr: built.subtotalInr,
                paymentTaxInr: built.taxInr,
                paymentTaxRatePercent: built.taxRatePercent,
                paymentMethod,
                paymentReference: String(verifyJson.paymentReference || response.razorpay_payment_id),
                paymentGateway: 'razorpay',
                paymentStatus: 'paid',
              });
            } catch (verifyErr) {
              setPaymentAttemptStatus('failed');
              setPaymentErrorMsg(
                verifyErr instanceof Error
                  ? verifyErr.message
                  : 'Payment verification failed.'
              );
            }
          },
          modal: {
            ondismiss: () => {
              setPaymentAttemptStatus('failed');
              setPaymentErrorMsg('Payment was cancelled before completion. Event was not published.');
            },
          },
        });
        rzp.open();
        return;
      }

      setPaymentAttemptStatus('failed');
      setPaymentErrorMsg('Unsupported or incomplete gateway response. Event was not published.');
    } catch (err) {
      setPaymentAttemptStatus('failed');
      setPaymentErrorMsg(
        err instanceof Error ? err.message : 'Unable to reach payment gateway.'
      );
    }
  };

  const handleSaveDraftWithPaymentState = async (state: 'pending' | 'failed') => {
    const built = validateAndBuildEventBase();
    if (!built) {
      setStep('form');
      return;
    }
    await commitSave(built, 'draft', {
      paymentAmountInr: built.totalPayableInr,
      paymentSubtotalInr: built.subtotalInr,
      paymentTaxInr: built.taxInr,
      paymentTaxRatePercent: built.taxRatePercent,
      paymentMethod,
      paymentStatus: state,
      ...(state === 'failed' && paymentErrorMsg
        ? { paymentFailureReason: paymentErrorMsg.slice(0, 280) }
        : {}),
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5 sm:space-y-6 pb-6 sm:pb-4">
      {!isSignedIn ? (
        <div className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/50 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)]">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[#075B45]">Sign in required to create an event</h2>
            <p className="text-xs sm:text-sm text-[#4E5B61]">
              Please sign in with a verified account to submit, save drafts, or publish an event on Shia Updates.
            </p>
          </div>
          {onRequireSignIn && (
            <button
              type="button"
              onClick={onRequireSignIn}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              {t.actions.loginOrSignup}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5 sm:space-y-6 text-sm">
          {errorMsg && (
            <div
              ref={errorBannerRef}
              role="alert"
              className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm font-medium flex items-start gap-2.5 shadow-xs"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
              <span>{errorMsg}</span>
            </div>
          )}

          {step === 'form' ? (
            <div className="space-y-5 sm:space-y-6">
              {/* Event Title & Category */}
              <section className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-2 text-base font-bold text-[#075B45] pb-3 border-b border-[#BD984B]/25">
                  <FileText className="w-4 h-4 text-[#BD984B]" />
                  <span>Event Title</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className={availableSubcategories.length > 0 ? 'space-y-1.5' : 'sm:col-span-2 space-y-1.5'}>
                    <label className="block text-xs font-semibold text-[#263238]">Event Category *</label>
                    <select
                      value={categoryId}
                      onChange={(e) => handleCategoryChange(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
                    >
                      {selectableCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {getCategoryLabel(c, lang)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {availableSubcategories.length > 0 && (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#263238]">Subcategory *</label>
                      <select
                        value={effectiveSubcategory}
                        onChange={(e) => {
                          setSubcategory(e.target.value);
                          setDeceasedValidationAttempted(false);
                        }}
                        className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
                      >
                        {availableSubcategories.map((sub) => (
                          <option key={sub} value={sub}>
                            {legacyEventSubcategory === sub ? `${sub} (Saved)` : sub}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Conditional Deceased Person Toggle for Shahadat / Wafat */}
                  {deceasedRequirementMode === 'conditional' && (
                    <div className="sm:col-span-2">
                      <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/40 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeDeceasedForConditional}
                          onChange={(e) => {
                            setIncludeDeceasedForConditional(e.target.checked);
                            setDeceasedValidationAttempted(false);
                          }}
                          className="mt-0.5 w-4 h-4 accent-[#075B45] cursor-pointer shrink-0"
                        />
                        <div>
                          <div className="text-xs sm:text-sm font-semibold text-[#075B45]">
                            {t.deceased.conditionalToggleLabel}
                          </div>
                          <p className="text-xs text-[#4E5B61] mt-0.5">
                            {t.deceased.conditionalToggleHint}
                          </p>
                        </div>
                      </label>
                    </div>
                  )}

                  {!isFateha && (
                    <div className="sm:col-span-2 space-y-1.5">
                      <label className="block text-xs font-semibold text-[#263238]">Event Title *</label>
                      <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="e.g. Majlis-e-Aza & Dua-e-Kumail"
                        className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
                      />
                    </div>
                  )}

                  {/* Unified Deceased Person Details Section (Exact Sequence: 1. Photo, 2. Gender, 3. Name, 4. Father's Name) */}
                  {showDeceasedSection && (
                    <DeceasedPersonDetailsSection
                      lang={lang}
                      photoUrl={deceasedPhoto}
                      gender={deceasedGender}
                      fullName={deceasedName}
                      fatherName={deceasedFatherName}
                      compactRelationship={isFateha}
                      onChangePhoto={(url) => {
                        setDeceasedPhoto(url);
                        if (isFateha) {
                          setUploadedImageUrl(url);
                          setImageRemoved(!url);
                        }
                      }}
                      onRemovePhoto={() => {
                        setDeceasedPhoto('');
                        if (isFateha) {
                          setUploadedImageUrl('');
                          setUploadedFileName('');
                          setImageRemoved(true);
                        }
                      }}
                      onChangeGender={(nextGender) => setDeceasedGender(nextGender)}
                      onChangeFullName={(val) => {
                        setDeceasedName(val);
                        if (isFateha) setTitle(val);
                      }}
                      onChangeFatherName={setDeceasedFatherName}
                      photoMaxLength={BLUEPRINT_LIMITS.deceasedPhotoMax}
                      maxNameLength={BLUEPRINT_LIMITS.deceasedNameMax}
                      showValidationErrors={deceasedValidationAttempted}
                      fullNameRequired
                    />
                  )}
                </div>
              </section>

              {/* Event Date & Time */}
              <section className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-2 text-base font-bold text-[#075B45] pb-3 border-b border-[#BD984B]/25">
                  <Calendar className="w-4 h-4 text-[#BD984B]" />
                  <span>{isFateha ? 'Date of Death & Visibility Duration' : 'Event Date & Time'}</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {isFateha ? (
                    <>
                <div className="sm:col-span-2">
                  <RestrictedDatePicker
                    id="fateha-date-of-death"
                    inputTestId="fateha-date-of-death-input"
                    label="Date of Death *"
                    required
                    value={expiredDate}
                    onChange={setExpiredDate}
                    maxDate={todayIst}
                    todayDateStr={todayIst}
                    lang={lang}
                    maxDateErrorMessage={FATEHA_FUTURE_DATE_ERROR}
                    helperText="Select today or any earlier date of passing (saved separately from Fateha request date)."
                  />
                </div>

                {/* Fateha Display Duration / Multi-Day Package */}
                <div className="sm:col-span-2 rounded-2xl border border-[#BD984B]/40 bg-[#FAF7F0] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-[#075B45]">
                        Fateha Visibility Duration (Days) *
                      </label>
                      <p className="text-[11px] text-[#4E5B61] mt-0.5">
                        Viewers will see this Fateha listing for the selected days. Multi-day packages automatically update the listing amount.
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#075B45] tabular-nums">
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
                    <div className="p-3 rounded-xl bg-[#FFFDF8] border border-[#BD984B]/30 text-xs text-[#263238]">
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
                                  ? 'bg-[#075B45] text-[#FAF7F0] border-[#075B45] shadow-xs'
                                  : 'bg-[#FFFDF8] text-[#263238] border-[#BD984B]/40 hover:border-[#075B45]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-xs sm:text-sm font-bold">{pkg.label}</span>
                                <span
                                  className={`text-xs sm:text-sm font-bold tabular-nums ${
                                    selected ? 'text-[#BD984B]' : 'text-[#075B45]'
                                  }`}
                                >
                                  ₹{pkg.amountInr}
                                </span>
                              </div>
                              {pkg.tag && (
                                <div
                                  className={`text-[10px] mt-0.5 ${
                                    selected ? 'text-[#FAF7F0]/85' : 'text-[#755718]'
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
                          className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer self-start transition-colors ${
                            customFatehaMode
                              ? 'bg-[#075B45] text-[#FAF7F0] border-[#075B45]'
                              : 'bg-[#FFFDF8] border-[#BD984B]/40 text-[#075B45] hover:border-[#075B45]'
                          }`}
                        >
                          {customFatehaMode ? 'Custom Days Selected' : 'Or Choose Custom Days (1–90)'}
                        </button>

                        {customFatehaMode && (
                          <div className="flex items-center gap-2">
                            <label className="text-xs font-medium text-[#263238]">Days:</label>
                            <input
                              type="number"
                              min={FATEHA_MIN_DAYS}
                              max={FATEHA_MAX_DAYS}
                              value={safeFatehaDays}
                              onChange={(e) => setFatehaDays(clampFatehaDays(Number(e.target.value)))}
                              className="w-24 h-9 px-2.5 rounded-xl border border-[#BD984B]/45 bg-[#FFFDF8] text-sm font-semibold text-[#263238] tabular-nums focus:outline-none focus:border-[#075B45]"
                            />
                            <span className="text-xs font-bold text-[#075B45] tabular-nums">
                              = ₹{activeBaseFeeInr}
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
                      <RestrictedDatePicker
                        id="event-start-date"
                        inputTestId="event-start-date-input"
                        label="Event Start Date *"
                        required
                        value={eventDate}
                        onChange={setEventDate}
                        minDate={todayIst}
                        todayDateStr={todayIst}
                        lang={lang}
                        minDateErrorMessage={NON_FATEHA_PAST_DATE_ERROR}
                      />

                      <RestrictedDatePicker
                        id="event-end-date"
                        inputTestId="event-end-date-input"
                        label="Event End Date (Optional)"
                        value={endDate}
                        onChange={setEndDate}
                        minDate={todayIst}
                        secondaryMinDate={eventDate}
                        todayDateStr={todayIst}
                        lang={lang}
                        allowClear
                        minDateErrorMessage={NON_FATEHA_PAST_DATE_ERROR}
                        secondaryMinDateErrorMessage={END_DATE_BEFORE_START_ERROR}
                      />

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-[#263238]">Event Start Time *</label>
                        <input
                          type="time"
                          value={startTime}
                          onChange={(e) => setStartTime(e.target.value)}
                          className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-[#263238]">
                          Event End Time (Optional)
                        </label>
                        <input
                          type="time"
                          value={endTime}
                          onChange={(e) => setEndTime(e.target.value)}
                          className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
                        />
                      </div>
                    </>
                  )}
                </div>
              </section>

              {/* Audience Information & Preacher / Lecturer Details (Non-Fateha) */}
              {!isFateha && (
                <>
                  <section className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4">
                    <div className="flex items-center gap-2 text-base font-bold text-[#075B45] pb-3 border-b border-[#BD984B]/25">
                      <Users className="w-4 h-4 text-[#BD984B]" />
                      <span>Audience Information</span>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#263238]">Audience *</label>
                      <select
                        value={audienceType}
                        onChange={(e) => setAudienceType(e.target.value as AudienceType)}
                        className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
                      >
                        <option value="both">{t.audience.forBoth} (Both)</option>
                        <option value="men">{t.audience.menOnly}</option>
                        <option value="women">{t.audience.womenOnly}</option>
                      </select>
                    </div>
                  </section>

                  <section className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4">
                    <div className="flex items-center gap-2 text-base font-bold text-[#075B45] pb-3 border-b border-[#BD984B]/25">
                      <Mic className="w-4 h-4 text-[#BD984B]" />
                      <span>Preacher / Lecturer Details</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2 space-y-1.5">
                        <label className="block text-xs font-semibold text-[#263238]">
                          Preacher / Lecturer Name (Optional)
                        </label>
                        <input
                          type="text"
                          value={preacherName}
                          onChange={(e) => setPreacherName(e.target.value)}
                          placeholder="Maulana / Zakira..."
                          className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
                        />
                      </div>

            {/* 8b. Madhkhwan / Shayar (Only for Mehfil) */}
            {showMehfilReciters && (
              <div className="sm:col-span-2 space-y-2 p-3.5 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/35">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-[#075B45]">
                    Madhkhwan / Shayar Name
                  </label>
                  <span className="text-[11px] text-[#4E5B61] tabular-nums">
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
                        className="flex-1 h-10 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FFFDF8] text-[#263238] focus:outline-none focus:border-[#075B45]"
                      />
                      {madhkhwanList.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeReciterRow(setMadhkhwanList, idx)}
                          aria-label="Remove Madhkhwan/Shayar"
                          className="w-10 h-10 rounded-xl border border-[#BD984B]/40 bg-[#FFFDF8] text-[#4E5B61] hover:text-red-700 hover:bg-red-50 flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {madhkhwanList.length < BLUEPRINT_LIMITS.reciterListMax && (
                  <button
                    type="button"
                    onClick={() => addReciterRow(setMadhkhwanList)}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#075B45]/35 bg-[#FFFDF8] text-xs font-semibold text-[#075B45] hover:bg-[#075B45]/5 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add more Madhkhwan/Shayar</span>
                  </button>
                )}
              </div>
            )}

            {/* 8c. Nauhakhwan (Only for Majlis) */}
            {showMajlisReciters && (
              <div className="sm:col-span-2 space-y-2 p-3.5 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/35">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-[#075B45]">
                    Nauhakhwan Name
                  </label>
                  <span className="text-[11px] text-[#4E5B61] tabular-nums">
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
                        className="flex-1 h-10 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FFFDF8] text-[#263238] focus:outline-none focus:border-[#075B45]"
                      />
                      {nauhakhwanList.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeReciterRow(setNauhakhwanList, idx)}
                          aria-label="Remove Nauhakhwan"
                          className="w-10 h-10 rounded-xl border border-[#BD984B]/40 bg-[#FFFDF8] text-[#4E5B61] hover:text-red-700 hover:bg-red-50 flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {nauhakhwanList.length < BLUEPRINT_LIMITS.reciterListMax && (
                  <button
                    type="button"
                    onClick={() => addReciterRow(setNauhakhwanList)}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#075B45]/35 bg-[#FFFDF8] text-xs font-semibold text-[#075B45] hover:bg-[#075B45]/5 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add more Nauhakhwan</span>
                  </button>
                )}
              </div>
            )}

            {/* 8d. Anjuman / Sangat & Nauhakhwan (Only for Shabbedari) */}
            {showShabbedariGroups && (
              <div className="sm:col-span-2 space-y-3 p-3.5 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/35">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-[#075B45]">
                      Anjuman / Sangat & Nauhakhwan (Azadari & Pursa)
                    </div>
                    <p className="text-[11px] text-[#4E5B61] mt-0.5">
                      Add each participating Anjuman / Sangat and their Nauhakhwan reciters.
                    </p>
                  </div>
                  <span className="text-[11px] text-[#4E5B61] tabular-nums">
                    {anjumanGroups.length} / {BLUEPRINT_LIMITS.anjumanGroupMax}
                  </span>
                </div>

                <div className="space-y-3">
                  {anjumanGroups.map((group, groupIdx) => (
                    <div
                      key={`anjuman-group-${groupIdx}`}
                      className="p-3.5 rounded-xl bg-[#FFFDF8] border border-[#BD984B]/35 space-y-3"
                    >
                      {/* Sub-section 1: Anjuman / Sangat */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-semibold text-[#263238]">
                            Anjuman / Sangat {anjumanGroups.length > 1 ? `#${groupIdx + 1}` : ''}
                          </label>
                          {anjumanGroups.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeAnjumanGroup(groupIdx)}
                              aria-label={`Remove Anjuman / Sangat ${groupIdx + 1}`}
                              className="px-2 py-1 rounded-lg text-[11px] font-medium text-red-700 hover:bg-red-50 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
                          className="w-full h-10 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45]"
                        />
                      </div>

                      {/* Sub-section 2: Nauhakhwan for this Anjuman / Sangat */}
                      <div className="space-y-2 pt-2 border-t border-[#BD984B]/20">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-semibold text-[#263238]">
                            Nauhakhwan
                          </label>
                          <span className="text-[11px] text-[#4E5B61] tabular-nums">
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
                                className="flex-1 h-10 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45]"
                              />
                              {group.nauhakhwanNames.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => removeGroupNauhakhwan(groupIdx, nauIdx)}
                                  aria-label="Remove Nauhakhwan"
                                  className="w-10 h-10 rounded-xl border border-[#BD984B]/40 bg-[#FFFDF8] text-[#4E5B61] hover:text-red-700 hover:bg-red-50 flex items-center justify-center shrink-0 cursor-pointer"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                        {group.nauhakhwanNames.length < BLUEPRINT_LIMITS.reciterListMax && (
                          <button
                            type="button"
                            onClick={() => addGroupNauhakhwan(groupIdx)}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#075B45]/35 bg-[#FAF7F0] text-xs font-semibold text-[#075B45] hover:bg-[#075B45]/5 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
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
                    className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#075B45]/35 bg-[#FFFDF8] text-xs font-semibold text-[#075B45] hover:bg-[#075B45]/5 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Anjuman/Sangat</span>
                  </button>
                )}
              </div>
            )}
                    </div>
                  </section>
                </>
              )}

              {/* Organizer & Contact Information */}
              <section className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-2 text-base font-bold text-[#075B45] pb-3 border-b border-[#BD984B]/25">
                  <Phone className="w-4 h-4 text-[#BD984B]" />
                  <span>{isFateha ? 'Family / Applicant & Contact Information' : 'Organizer & Contact Information'}</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#263238]">
                      {isFateha ? 'Family / Applicant Name (Optional)' : 'Organizer / Anjuman (Optional)'}
                    </label>
                    <input
                      type="text"
                      value={organizerName}
                      onChange={(e) => setOrganizerName(e.target.value)}
                      placeholder={isFateha ? 'Family member or applicant name' : 'Anjuman / Committee name'}
                      className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#263238]">Contact Number *</label>
                    <input
                      type="tel"
                      value={contactNumber}
                      onChange={(e) => setContactNumber(e.target.value)}
                      placeholder="+91 98..."
                      className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45]"
                    />
                  </div>
                </div>
              </section>

              {/* Venue & GPS Location */}
              <section className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-2 text-base font-bold text-[#075B45] pb-3 border-b border-[#BD984B]/25">
                  <MapPin className="w-4 h-4 text-[#BD984B]" />
                  <span>{isFateha ? 'Graveyard & GPS Location' : 'Venue & GPS Location'}</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

            {/* 11. Google Maps Location Search & Auto Locate (GPS) — Auto-fetches City */}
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
                  setMapQuery(val.slice(0, BLUEPRINT_LIMITS.addressMax));
                  if (!val) {
                    setAddress('');
                    setLatitude(undefined);
                    setLongitude(undefined);
                  } else if (!address) {
                    setAddress(val.slice(0, BLUEPRINT_LIMITS.addressMax));
                  }
                }}
                onManualCityChange={(val) => setCity(val.slice(0, BLUEPRINT_LIMITS.cityMax))}
              />
            </div>

            {/* 12. Venue Name or Graveyard Name */}
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold text-[#263238]">
                {isFateha ? `${t.details.graveyardName} (Optional)` : 'Venue Name (Optional)'}
              </label>
              <input
                type="text"
                value={venueName}
                onChange={(e) => setVenueName(e.target.value)}
                placeholder={
                  isFateha
                    ? 'e.g. Rahmatabad Kabrastan / Khoja Kabrastan'
                    : 'e.g. Mughal Masjid & Imambargah'
                }
                className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45]"
              />
            </div>
                </div>
              </section>

              {/* Nazar / Niyaz & Parking Availability */}
              {(!isFateha || showParkingAvailability) && (
                <section className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4">
                  <div className="flex items-center gap-2 text-base font-bold text-[#075B45] pb-3 border-b border-[#BD984B]/25">
                    {!isFateha ? (
                      <UtensilsCrossed className="w-4 h-4 text-[#BD984B]" />
                    ) : (
                      <Car className="w-4 h-4 text-[#BD984B]" />
                    )}
                    <span>
                      {showParkingAvailability
                        ? 'Nazar / Niyaz & Parking Availability'
                        : 'Nazar / Niyaz (Dining / Takeaway)'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {!isFateha && (
                      <div className="sm:col-span-2 space-y-2 p-3.5 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/35">
                        <label className="block text-xs font-semibold text-[#075B45]">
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
                                  ? 'bg-[#075B45] text-[#FAF7F0] border-[#075B45] shadow-sm'
                                  : 'bg-[#FFFDF8] text-[#263238] border-[#BD984B]/40 hover:bg-[#F2ECE0]'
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
                        <label className="block text-xs font-semibold text-[#263238]">
                          {t.details.parkingLabel} (Optional)
                        </label>
                        <select
                          value={parkingAvailability}
                          onChange={(e) =>
                            setParkingAvailability(e.target.value as ParkingAvailability | '')
                          }
                          className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45]"
                        >
                          <option value="">Select Parking Availability (Optional)</option>
                          <option value="two_wheeler">{t.details.parkingTwoWheeler}</option>
                          <option value="two_and_four_wheeler">{t.details.parkingBoth}</option>
                          <option value="not_available">{t.details.parkingNotAvailable}</option>
                        </select>
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* Additional Information */}
              <section className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-2 text-base font-bold text-[#075B45] pb-3 border-b border-[#BD984B]/25">
                  <FileText className="w-4 h-4 text-[#BD984B]" />
                  <span>Additional Information</span>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#263238]">
                    Additional Notes (Optional)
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
                    className="w-full p-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] resize-y"
                  />
                </div>
              </section>

              {/* Event Photograph Upload */}
              {!isFateha && (
                <section className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4">
                  <div className="flex items-center gap-2 text-base font-bold text-[#075B45] pb-3 border-b border-[#BD984B]/25">
                    <ImageIcon className="w-4 h-4 text-[#BD984B]" />
                    <span>Event Photograph Upload</span>
                  </div>
                  <UniversalImageUploader
                    preset="eventBanner"
                    targetWidth={1200}
                    targetHeight={675}
                    aspectRatio={16 / 9}
                    previewVariant="banner"
                    maxDataUrlLength={BLUEPRINT_LIMITS.eventPosterMax}
                    maxFileSizeMb={25}
                    acceptedFormats={['image/png', 'image/jpeg', 'image/webp']}
                    outputFormat="image/jpeg"
                    compressionQuality={0.9}
                    label="Event Image (1200 × 675 px)"
                    ctaLabel="Upload Event Image"
                    hint="Any dimension accepted · Built-in 16:9 crop to 1200 × 675 px · Optional"
                    value={uploadedImageUrl}
                    fileName={uploadedFileName || 'Custom event image'}
                    onChange={(croppedUrl, meta) => {
                      setUploadedImageUrl(croppedUrl);
                      if (meta?.fileName) setUploadedFileName(meta.fileName);
                      setImageRemoved(false);
                    }}
                    onRemove={() => {
                      setUploadedImageUrl('');
                      setUploadedFileName('');
                      setImageRemoved(true);
                    }}
                  />
                </section>
              )}

              {/* Listing Payment & Publishing */}
              <section className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-5">
                <div className="flex items-center gap-2 text-base font-bold text-[#075B45] pb-3 border-b border-[#BD984B]/25">
                  <CreditCard className="w-4 h-4 text-[#BD984B]" />
                  <span>Listing Payment & Publishing</span>
                </div>

                {alreadyPaidOrPublished ? (
                  <div className="rounded-2xl border border-[#075B45]/25 bg-[#075B45]/6 p-4 flex items-center justify-between gap-3 text-xs sm:text-sm">
                    <div className="flex items-center gap-2.5 text-[#075B45]">
                      <ShieldCheck className="w-4 h-4 shrink-0 text-[#BD984B]" />
                      <div>
                        <div className="font-semibold">
                          {editingEvent?.status === 'draft'
                            ? 'Listing Payment Completed · Saved as Draft'
                            : 'Event Listing Published'}
                        </div>
                        <div className="text-xs text-[#4E5B61] mt-0.5 tabular-nums">
                          {editingEvent?.paymentReference
                            ? `Paid ₹${editingEvent.paymentAmountInr} · Ref: ${editingEvent.paymentReference} · `
                            : ''}
                          You can edit details, save as draft, publish, or delete without any extra charges.
                        </div>
                      </div>
                    </div>
                  </div>
                ) : isPrivilegedManager ? (
                  <div className="rounded-2xl border border-[#075B45]/25 bg-[#075B45]/6 p-4 flex items-center gap-2.5 text-xs sm:text-sm text-[#075B45]">
                    <ShieldCheck className="w-4 h-4 shrink-0 text-[#BD984B]" />
                    <div>
                      <div className="font-semibold">Admin / Owner Publishing Access</div>
                      <div className="text-xs text-[#4E5B61] mt-0.5">
                        You can publish directly or save as a draft without a listing fee.
                        {isFateha && (
                          <>
                            {' '}Selected Fateha duration:{' '}
                            <strong>
                              {safeFatehaDays} {safeFatehaDays === 1 ? 'day' : 'days'}
                            </strong>{' '}
                            (visible till {formatReadableDate(fatehaPreviewEndDate, lang)}).
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-[#BD984B]/40 bg-[#FAF7F0] p-4 flex items-center justify-between gap-3 text-xs sm:text-sm">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <CreditCard className="w-4 h-4 shrink-0 text-[#BD984B] mt-0.5" />
                      <div className="min-w-0">
                        <div className="font-semibold text-[#075B45]">
                          {isFateha
                            ? `Fateha Publishing Fee (${safeFatehaDays} ${safeFatehaDays === 1 ? 'Day' : 'Days'})`
                            : 'Event Publishing Fee'}
                        </div>
                        <div className="text-xs text-[#4E5B61] mt-0.5">
                          {editingEvent?.paymentStatus === 'failed'
                            ? 'Previous payment attempt failed. Save as Draft anytime or proceed to Publish Event to retry payment.'
                            : editingEvent?.paymentStatus === 'pending'
                            ? 'Saved as Draft with Payment Pending. Tap Publish Event to complete payment.'
                            : 'Save as Draft free anytime, or tap Publish Event to review fees & proceed to payment.'}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <div className="text-base sm:text-lg font-bold text-[#075B45]">₹{activeTotalPayableInr}</div>
                      {activeTaxInr > 0 && (
                        <div className="text-[11px] text-[#4E5B61]">
                          Incl. {configuredTaxRatePercent}% tax
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {editingEvent &&
                  onDeleteEvent &&
                  (isPrivilegedManager ||
                    editingEvent.createdBy === uid ||
                    editingEvent.organizerId === uid) && (
                    <EventDeleteSection
                      itemTitle={editingEvent.title}
                      buttonLabel={t.actions.delete}
                      variant="inline"
                      onConfirmDelete={() => onDeleteEvent(editingEvent)}
                    />
                  )}

                <div className="pt-4 border-t border-[#BD984B]/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="grid grid-cols-2 sm:flex sm:items-center gap-3 w-full sm:w-auto sm:order-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleSaveDraftClick}
                      className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#075B45]/45 bg-[#FFFDF8] text-sm font-semibold text-[#075B45] hover:bg-[#075B45]/5 cursor-pointer disabled:opacity-60 transition-colors"
                    >
                      {t.actions.saveDraft}
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handlePublishClick}
                      className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] cursor-pointer disabled:opacity-60 transition-colors shadow-xs"
                    >
                      {submitting
                        ? 'Saving...'
                        : alreadyPaidOrPublished && editingEvent?.status !== 'draft'
                        ? 'Save Changes'
                        : 'Publish Event'}
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={onClose}
                    className="min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-medium text-[#4E5B61] hover:text-[#263238] hover:bg-[#F2ECE0] cursor-pointer transition-colors sm:order-1 self-center sm:self-auto"
                  >
                    {t.actions.cancel}
                  </button>
                </div>
              </section>
            </div>
          ) : (
            <section className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-5">
              <div className="flex items-center gap-2 text-base font-bold text-[#075B45] pb-3 border-b border-[#BD984B]/25">
                <CreditCard className="w-4 h-4 text-[#BD984B]" />
                <span>Event Publishing Payment</span>
              </div>
              {/* Payment Screen Summary Card */}
              <div className="rounded-2xl border border-[#BD984B]/45 bg-[#FAF7F0] p-4 sm:p-5 space-y-3">
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#BD984B]/30">
                  <div className="min-w-0 space-y-1">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#BD984B]">
                      {getCategoryLabel(selectedCategory, lang)}
                      {effectiveSubcategory ? ` · ${effectiveSubcategory}` : ''}
                    </div>
                    <h3 className="text-base sm:text-lg font-bold text-[#075B45] break-words">
                      {isFateha ? deceasedName.trim() : title.trim()}
                    </h3>
                    {organizerName.trim() && (
                      <div className="text-xs text-[#4E5B61]">
                        Organizer: <span className="font-medium text-[#263238]">{organizerName.trim()}</span>
                      </div>
                    )}
                  </div>
                  <span
                    className={`shrink-0 px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                      paymentAttemptStatus === 'failed'
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : 'bg-[#FFFDF8] text-[#075B45] border-[#BD984B]/45'
                    }`}
                  >
                    {paymentAttemptStatus === 'failed'
                      ? t.statusLabels.paymentFailed
                      : t.statusLabels.paymentPending}
                  </span>
                </div>

                <div className="space-y-2 text-xs sm:text-sm">
                  <div className="flex items-center justify-between text-[#263238]">
                    <span>Event Publishing Fee</span>
                    <span className="font-semibold tabular-nums">₹{activeBaseFeeInr}</span>
                  </div>
                  <div className="flex items-center justify-between text-[#4E5B61]">
                    <span>
                      Applicable Taxes
                      {configuredTaxRatePercent > 0 ? ` (${configuredTaxRatePercent}%)` : ''}
                    </span>
                    <span className="font-medium tabular-nums">
                      {activeTaxInr > 0 ? `₹${activeTaxInr}` : '₹0 (No tax configured)'}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-[#BD984B]/30 flex items-center justify-between text-base font-bold text-[#075B45]">
                    <span>Total Payable Amount</span>
                    <span className="tabular-nums">₹{activeTotalPayableInr}</span>
                  </div>
                </div>
              </div>

              {/* Payment Method Selector */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#263238]">
                  Payment Method
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      { id: 'upi', label: 'UPI' },
                      { id: 'card', label: 'Card' },
                      { id: 'netbanking', label: 'NetBanking' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      disabled={paymentAttemptStatus === 'processing' || submitting}
                      onClick={() => setPaymentMethod(m.id)}
                      className={`min-h-[44px] rounded-xl border text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                        paymentMethod === m.id
                          ? 'bg-[#075B45] text-[#FAF7F0] border-[#075B45]'
                          : 'bg-[#FFFDF8] border-[#BD984B]/40 text-[#263238] hover:border-[#075B45]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Payment Gateway Verification Notice */}
              {loadingGatewayConfig ? (
                <div className="rounded-xl border border-[#BD984B]/35 bg-[#FAF7F0] p-3.5 flex items-center gap-2.5 text-xs text-[#4E5B61]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#075B45] shrink-0" />
                  <span>Checking payment gateway configuration...</span>
                </div>
              ) : gatewayConfig?.configured ? (
                <div className="rounded-xl border border-[#075B45]/30 bg-[#075B45]/6 p-3.5 flex items-start gap-2.5 text-xs text-[#075B45]">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">
                      Connected Gateway: {gatewayConfig.provider?.toUpperCase()}
                    </div>
                    <div className="text-[#4E5B61] mt-0.5">
                      Your event will be published automatically as soon as payment verification succeeds.
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 flex items-start gap-2.5 text-xs text-amber-900">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-semibold">Payment Gateway Not Configured</div>
                    <p className="leading-relaxed">
                      {gatewayConfig?.reason ||
                        'No payment gateway credentials are configured on the server yet. Real payments cannot be processed until Razorpay or Stripe API keys are set.'}
                    </p>
                    <p className="text-[11px] text-amber-800">
                      You can save this event as a Draft (Payment Pending) without losing any uploaded photos or entered details.
                    </p>
                  </div>
                </div>
              )}

              {paymentAttemptStatus === 'failed' && paymentErrorMsg && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 flex items-start gap-2.5 text-xs text-red-800">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-700 mt-0.5" />
                  <div>
                    <div className="font-semibold">Payment Failed — Event Not Published</div>
                    <div className="mt-0.5">{paymentErrorMsg}</div>
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-[#BD984B]/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2 sm:order-2">
                  <button
                    type="button"
                    disabled={paymentAttemptStatus === 'processing' || submitting}
                    onClick={() =>
                      handleSaveDraftWithPaymentState(
                        paymentAttemptStatus === 'failed' ? 'failed' : 'pending'
                      )
                    }
                    className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#075B45]/45 bg-[#FFFDF8] text-xs sm:text-sm font-semibold text-[#075B45] hover:bg-[#075B45]/5 cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    {paymentAttemptStatus === 'failed'
                      ? 'Save Draft (Payment Failed)'
                      : 'Save as Draft (Payment Pending)'}
                  </button>
                  <button
                    type="button"
                    disabled={paymentAttemptStatus === 'processing' || submitting}
                    onClick={handleConfirmAndPay}
                    className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] cursor-pointer disabled:opacity-60 inline-flex items-center gap-2 transition-colors shadow-xs"
                  >
                    {paymentAttemptStatus === 'processing' ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Processing...</span>
                      </>
                    ) : (
                      <span>Confirm & Pay ₹{activeTotalPayableInr}</span>
                    )}
                  </button>
                </div>
                <button
                  type="button"
                  disabled={paymentAttemptStatus === 'processing' || submitting}
                  onClick={() => {
                    setStep('form');
                    setErrorMsg(null);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-medium text-[#4E5B61] hover:text-[#263238] hover:bg-[#F2ECE0] cursor-pointer transition-colors sm:order-1 self-start sm:self-auto"
                >
                  Back to Edit
                </button>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

export const EventFormPage = EventFormModal;
