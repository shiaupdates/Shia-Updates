import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Home,
  Image as ImageIcon,
  ListChecks,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  type AppSettings,
  type CityItem,
  type ContactVisibility,
  type EventCategory,
  type InteqalAnnouncement,
  type InteqalGender,
  type LanguageCode,
  type ParkingAvailability,
} from '../types';
import { interpolate, TRANSLATIONS } from '../i18n/translations';
import {
  fetchListingPrivateContact,
  type InteqalEditableFields,
} from '../services/firestoreService';
import { normalizeContactVisibility } from '../utils/contactPrivacy';
import {
  computeInteqalExpiryMs,
  normalizeTimeForInput,
} from '../utils/inteqalExpiry';
import { isEsalESawabCategoryLike } from '../utils/categoryMigration';
import { getCategoryLabel } from '../utils/formatters';
import { CategoryIcon } from './CategoryIcon';
import { ContactPrivacySelector } from './ContactPrivacySelector';
import { DeceasedPersonDetailsSection } from './DeceasedPersonFields';
import { EventDeleteSection } from './EventDeleteSection';
import { GoogleMapsLocationPicker } from './GoogleMapsLocationPicker';
import { InteqalCard } from './InteqalViews';
import { RestrictedDatePicker } from './RestrictedDatePicker';
import { UniversalImageUploader } from './UniversalImageUploader';
import {
  FATEHA_FUTURE_DATE_ERROR,
  getIstTodayDateStr,
  NON_FATEHA_PAST_DATE_ERROR,
  validateFatehaDateOfDeath,
  validateInteqalBurialDate,
} from '../utils/eventDateValidation';
import { Icon } from './ui';

const RELATION_OPTIONS = [
  'Son',
  'Daughter',
  'Father',
  'Mother',
  'Husband',
  'Wife',
  'Brother',
  'Sister',
  'Grandson',
  'Granddaughter',
  'Nephew',
  'Niece',
  'Relative',
  'Family Representative',
  'Other',
] as const;

export interface RawPhotoHandoff {
  src: string;
  fileName: string;
  isObjectUrl?: boolean;
  ratioChanged?: boolean;
}

interface InteqalAnnouncementFormProps {
  lang: LanguageCode;
  isSignedIn: boolean;
  uid: string;
  cities: CityItem[];
  categories?: EventCategory[];
  defaultCity: string;
  appSettings?: AppSettings | null;
  defaultApplicantName?: string;
  defaultApplicantContact?: string;
  editingAnnouncement?: InteqalAnnouncement | null;
  initialStartStep?: 1 | 2;
  initialRawPhoto?: RawPhotoHandoff | null;
  canManageAll?: boolean;
  isVerifiedOrganizer?: boolean;
  dailySubmissionCount?: number;
  maxDailySubmissions?: number;
  onBack: () => void;
  onBrowseInteqalSection: () => void;
  onViewMyListings?: () => void;
  onRequireSignIn: () => void;
  onSwitchToEventForm?: (categoryId: string, rawPhoto?: RawPhotoHandoff | null) => void;
  onSubmitInteqal: (
    input: Omit<
      InteqalAnnouncement,
      'id' | 'paymentReference' | 'paymentStatus' | 'status' | 'expiresAt' | 'createdAt' | 'updatedAt'
    >
  ) => Promise<InteqalAnnouncement>;
  onUpdateInteqal?: (
    announcementId: string,
    input: InteqalEditableFields
  ) => Promise<InteqalAnnouncement>;
  onDeleteInteqal?: (item: InteqalAnnouncement) => Promise<void>;
  onPublished: (record: InteqalAnnouncement) => void;
}

function computeAgeLabelFromBirthDate(birthDateStr: string): string {
  if (!birthDateStr || birthDateStr.length !== 10) return '';
  const dob = new Date(`${birthDateStr}T00:00:00`);
  if (Number.isNaN(dob.getTime())) return '';
  const now = new Date();
  let years = now.getFullYear() - dob.getFullYear();
  const monthDiff = now.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < dob.getDate())) {
    years -= 1;
  }
  if (years < 0 || years > 130) return '';
  return years === 1 ? '1 Year' : `${years} Years`;
}

function resolveInitialRelationState(relation?: string): { select: string; custom: string } {
  if (!relation) return { select: 'Son', custom: '' };
  const exact = RELATION_OPTIONS.find((opt) => opt !== 'Other' && opt === relation);
  if (exact) return { select: exact, custom: '' };
  return { select: 'Other', custom: relation };
}

function isInteqalCat(cat?: EventCategory): boolean {
  if (!cat) return false;
  if (cat.id === 'cat_intaqal' || cat.id === 'cat_inteqal') return true;
  const normalized = cat.name.trim().toLowerCase();
  return normalized === 'inteqal' || normalized === 'intaqal';
}

export function InteqalAnnouncementForm({
  lang,
  isSignedIn,
  uid,
  categories = [],
  defaultCity,
  appSettings = null,
  defaultApplicantName = '',
  defaultApplicantContact = '',
  editingAnnouncement = null,
  initialStartStep,
  initialRawPhoto = null,
  canManageAll = false,
  isVerifiedOrganizer = false,
  dailySubmissionCount = 0,
  maxDailySubmissions = 3,
  onBack,
  onBrowseInteqalSection,
  onViewMyListings,
  onRequireSignIn,
  onSwitchToEventForm,
  onSubmitInteqal,
  onUpdateInteqal,
  onDeleteInteqal,
  onPublished,
}: InteqalAnnouncementFormProps) {
  const t = TRANSLATIONS[lang];
  const today = getIstTodayDateStr();
  const isEditing = Boolean(editingAnnouncement);
  const listingMode = appSettings?.listingMode === 'paid' ? 'paid' : 'free';
  const requiresDailyLimit = !canManageAll && Boolean(isVerifiedOrganizer) && !isEditing;
  const isDailyLimitReached = requiresDailyLimit && dailySubmissionCount >= maxDailySubmissions;
  const DAILY_LIMIT_ERROR = t.inteqalForm.dailyLimitReached;

  const initialRel = resolveInitialRelationState(editingAnnouncement?.applicantRelation);

  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4 | 5>(() =>
    !isEditing && (initialStartStep === 2 || initialRawPhoto) ? 2 : 1
  );
  const [photoUrl, setPhotoUrl] = useState(
    editingAnnouncement?.imageUrl || editingAnnouncement?.photoUrl || ''
  );
  const [thumbnailUrl, setThumbnailUrl] = useState(editingAnnouncement?.thumbnailUrl || '');
  const [photoFileName, setPhotoFileName] = useState(
    editingAnnouncement?.imageUrl || editingAnnouncement?.photoUrl
      ? t.inteqalForm.deceasedPhotoLabel
      : ''
  );
  const [rawSourcePhoto, setRawSourcePhoto] = useState<RawPhotoHandoff | null>(() =>
    initialRawPhoto || null
  );
  const [ratioRecropNotice, setRatioRecropNotice] = useState<string | null>(() =>
    initialRawPhoto?.ratioChanged ? t.inteqalForm.categoryChangedRecrop : null
  );
  const handedOffToEventRef = useRef(false);
  const rawSourcePhotoRef = useRef(rawSourcePhoto);
  rawSourcePhotoRef.current = rawSourcePhoto;

  const [deceasedName, setDeceasedName] = useState(editingAnnouncement?.deceasedName || '');
  const [fatherName, setFatherName] = useState(
    editingAnnouncement?.motherOrFatherName || editingAnnouncement?.fatherName || ''
  );
  const [age, setAge] = useState(editingAnnouncement?.age || '');
  const [birthDate, setBirthDate] = useState(editingAnnouncement?.birthDate || '');
  const [inteqalDate, setInteqalDate] = useState(editingAnnouncement?.inteqalDate || today);
  const [gender, setGender] = useState<InteqalGender | ''>(editingAnnouncement?.gender || '');
  const [burialDate, setBurialDate] = useState(editingAnnouncement?.burialDate || today);
  const [burialTime, setBurialTime] = useState(
    editingAnnouncement?.burialTime ? normalizeTimeForInput(editingAnnouncement.burialTime) : '14:00'
  );
  const [janazaPlace, setJanazaPlace] = useState(editingAnnouncement?.janazaPlace || '');
  const [applicantName, setApplicantName] = useState(
    editingAnnouncement?.applicantName || defaultApplicantName
  );
  const [applicantContact, setApplicantContact] = useState(
    editingAnnouncement?.applicantContact || defaultApplicantContact
  );
  const [contactVisibility, setContactVisibility] = useState<ContactVisibility>(() =>
    editingAnnouncement ? normalizeContactVisibility(editingAnnouncement) : 'hidden'
  );
  const [relationSelect, setRelationSelect] = useState<string>(initialRel.select);
  const [customRelation, setCustomRelation] = useState(initialRel.custom);
  const [graveyardName, setGraveyardName] = useState(editingAnnouncement?.graveyardName || '');
  const lastAutoGraveyardRef = useRef<string>('');
  const [city, setCity] = useState(editingAnnouncement?.city || defaultCity || 'Mumbai');
  const [graveyardLocation, setGraveyardLocation] = useState(
    editingAnnouncement?.graveyardLocation || ''
  );
  const [previewLat, setPreviewLat] = useState<number | undefined>(undefined);
  const [previewLng, setPreviewLng] = useState<number | undefined>(undefined);
  const [parkingAvailability, setParkingAvailability] = useState<ParkingAvailability | ''>(
    editingAnnouncement?.parkingAvailability || ''
  );
  const [parkingNote, setParkingNote] = useState(editingAnnouncement?.parkingNote || '');
  const [condolenceNotice, setCondolenceNotice] = useState(
    editingAnnouncement?.condolenceNotice || ''
  );

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deceasedValidationAttempted, setDeceasedValidationAttempted] = useState(false);
  const [submittedPendingRecord, setSubmittedPendingRecord] =
    useState<InteqalAnnouncement | null>(null);
  const [submittedApprovedRecord, setSubmittedApprovedRecord] =
    useState<InteqalAnnouncement | null>(null);
  const [initialCropRequest, setInitialCropRequest] = useState<{
    requestId: number;
    src: string;
    fileName: string;
    notice?: string;
  } | null>(null);
  const handedOffCropTriggeredRef = useRef(false);
  const cropReqCounterRef = useRef(0);

  const selectableCategories = useMemo(
    () =>
      categories.filter(
        (c) =>
          c.isActive &&
          c.id !== 'cat_namaz' &&
          c.name.trim().toLowerCase() !== 'namaz'
      ),
    [categories]
  );
  const inteqalCategoryId = useMemo(
    () => selectableCategories.find((c) => isInteqalCat(c))?.id || 'cat_intaqal',
    [selectableCategories]
  );

  useEffect(() => {
    if (!initialRawPhoto || isEditing || photoUrl || handedOffCropTriggeredRef.current) return;
    handedOffCropTriggeredRef.current = true;
    const noticeMsg = initialRawPhoto.ratioChanged
      ? t.inteqalForm.categoryChangedRecrop
      : undefined;
    cropReqCounterRef.current += 1;
    setInitialCropRequest({
      requestId: Date.now() + cropReqCounterRef.current,
      src: initialRawPhoto.src,
      fileName: initialRawPhoto.fileName,
      notice: noticeMsg,
    });
  }, [initialRawPhoto, isEditing, photoUrl]);

  useEffect(() => {
    return () => {
      if (
        !handedOffToEventRef.current &&
        rawSourcePhotoRef.current?.isObjectUrl &&
        rawSourcePhotoRef.current.src
      ) {
        URL.revokeObjectURL(rawSourcePhotoRef.current.src);
      }
    };
  }, []);

  useEffect(() => {
    if (!editingAnnouncement) return;
    const rel = resolveInitialRelationState(editingAnnouncement.applicantRelation);
    setPhotoUrl(editingAnnouncement.imageUrl || editingAnnouncement.photoUrl || '');
    setThumbnailUrl(editingAnnouncement.thumbnailUrl || '');
    setPhotoFileName(
      editingAnnouncement.imageUrl || editingAnnouncement.photoUrl
        ? t.inteqalForm.deceasedPhotoLabel
        : ''
    );
    setDeceasedName(editingAnnouncement.deceasedName || '');
    setFatherName(editingAnnouncement.motherOrFatherName || editingAnnouncement.fatherName || '');
    setAge(editingAnnouncement.age || '');
    setBirthDate(editingAnnouncement.birthDate || '');
    setInteqalDate(editingAnnouncement.inteqalDate || today);
    setGender(editingAnnouncement.gender || '');
    setBurialDate(editingAnnouncement.burialDate || today);
    setBurialTime(normalizeTimeForInput(editingAnnouncement.burialTime || '14:00'));
    setJanazaPlace(editingAnnouncement.janazaPlace || '');
    setApplicantName(editingAnnouncement.applicantName || defaultApplicantName);
    setApplicantContact(editingAnnouncement.applicantContact || defaultApplicantContact);
    setContactVisibility(normalizeContactVisibility(editingAnnouncement));
    setRelationSelect(rel.select);
    setCustomRelation(rel.custom);
    setGraveyardName(editingAnnouncement.graveyardName || '');
    lastAutoGraveyardRef.current = '';
    setCity(editingAnnouncement.city || '');
    setGraveyardLocation(editingAnnouncement.graveyardLocation || '');
    setPreviewLat(undefined);
    setPreviewLng(undefined);
    setParkingAvailability(editingAnnouncement.parkingAvailability || '');
    setParkingNote(editingAnnouncement.parkingNote || '');
    setCondolenceNotice(editingAnnouncement.condolenceNotice || '');
    setErrorMsg(null);
    setDeceasedValidationAttempted(false);
    setSubmittedPendingRecord(null);
    setSubmittedApprovedRecord(null);
    setWizardStep(1);

    if (!editingAnnouncement.applicantContact) {
      let active = true;
      void fetchListingPrivateContact('inteqal', editingAnnouncement.id).then((num) => {
        if (active && num) {
          setApplicantContact(num);
        }
      });
      return () => {
        active = false;
      };
    }
  }, [editingAnnouncement, today, defaultApplicantName, defaultApplicantContact, defaultCity]);

  const previewExpiryMs = useMemo(
    () => computeInteqalExpiryMs(burialDate, burialTime),
    [burialDate, burialTime]
  );

  const handleBirthDateChange = (val: string) => {
    setBirthDate(val);
    if (val && !age.trim()) {
      const computed = computeAgeLabelFromBirthDate(val);
      if (computed) setAge(computed);
    }
  };

  const handleCategoryChangeInStep1 = (nextCatId: string) => {
    if (!nextCatId || isEditing || !onSwitchToEventForm) return;
    const matched = selectableCategories.find((c) => c.id === nextCatId);
    if (!matched || isInteqalCat(matched)) return;

    const currentPhoto = photoUrl.trim();
    const cropSource =
      rawSourcePhoto ||
      (currentPhoto ? { src: currentPhoto, fileName: photoFileName || 'event-photo.jpg' } : null);
    const ratioChanged = Boolean(cropSource && !isEsalESawabCategoryLike(matched.id, matched.name));

    if (
      cropSource &&
      rawSourcePhotoRef.current?.isObjectUrl &&
      cropSource.src === rawSourcePhotoRef.current.src
    ) {
      handedOffToEventRef.current = true;
    }

    onSwitchToEventForm(
      nextCatId,
      cropSource
        ? {
            src: cropSource.src,
            fileName: cropSource.fileName,
            isObjectUrl: Boolean(
              rawSourcePhotoRef.current?.isObjectUrl && cropSource.src === rawSourcePhotoRef.current.src
            ),
            ratioChanged,
          }
        : null
    );
  };

  const validateStep = (stepNum: 1 | 2 | 3 | 4 | 5): boolean => {
    if (stepNum === 2) {
      if (!photoUrl.trim()) {
        setDeceasedValidationAttempted(true);
        setErrorMsg(t.inteqalForm.photoRequiredError);
        return false;
      }
    } else if (stepNum === 3) {
      if (gender !== 'male' && gender !== 'female') {
        setDeceasedValidationAttempted(true);
        setErrorMsg(t.deceased.genderRequiredError);
        return false;
      }
      if (deceasedName.trim().length < 2) {
        setDeceasedValidationAttempted(true);
        setErrorMsg(t.deceased.fullNameRequiredError);
        return false;
      }
      if (fatherName.trim().length < 2) {
        setDeceasedValidationAttempted(true);
        setErrorMsg(t.deceased.fatherNameRequiredError);
        return false;
      }
      const inteqalDateCheck = validateFatehaDateOfDeath(inteqalDate, getIstTodayDateStr());
      if (!inteqalDateCheck.valid) {
        setErrorMsg(inteqalDateCheck.error || FATEHA_FUTURE_DATE_ERROR);
        return false;
      }
      const burialDateCheck = validateInteqalBurialDate(burialDate, getIstTodayDateStr());
      if (!burialDateCheck.valid) {
        setErrorMsg(burialDateCheck.error || NON_FATEHA_PAST_DATE_ERROR);
        return false;
      }
      if (!burialTime.trim()) {
        setErrorMsg(t.inteqalForm.janazaTimeRequiredError);
        return false;
      }
      if (previewExpiryMs === null) {
        setErrorMsg(t.inteqalForm.invalidBurialScheduleError);
        return false;
      }
    } else if (stepNum === 4) {
      const resolvedRelation =
        relationSelect === 'Other' ? customRelation.trim() : relationSelect;
      if (
        graveyardName.trim().length < 2 ||
        graveyardLocation.trim().length < 3 ||
        city.trim().length < 2
      ) {
        setErrorMsg(t.inteqalForm.graveyardLocationRequiredError);
        return false;
      }
      if (applicantName.trim().length < 2 || applicantContact.trim().length < 6) {
        setErrorMsg(t.inteqalForm.applicantDetailsRequiredError);
        return false;
      }
      if (resolvedRelation.length < 2) {
        setErrorMsg(t.inteqalForm.applicantRelationRequiredError);
        return false;
      }
    }

    setErrorMsg(null);
    return true;
  };

  const handleNextStep = () => {
    if (!validateStep(wizardStep)) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (wizardStep < 5) {
      setWizardStep((prev) => (prev < 5 ? ((prev + 1) as 1 | 2 | 3 | 4 | 5) : prev));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePrevStep = () => {
    setErrorMsg(null);
    if (wizardStep > 1) {
      setWizardStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4 | 5) : prev));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      onBack();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }

    if (isDailyLimitReached) {
      setErrorMsg(DAILY_LIMIT_ERROR);
      return;
    }

    for (const stepToCheck of [2, 3, 4] as const) {
      if (!validateStep(stepToCheck)) {
        setWizardStep(stepToCheck);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
    }

    const resolvedRelation =
      relationSelect === 'Other' ? customRelation.trim() : relationSelect;

    setSubmitting(true);
    try {
      const resolvedThumbnail = thumbnailUrl.trim() || photoUrl.trim();
      const sharedEditablePayload: InteqalEditableFields = {
        deceasedName: deceasedName.trim(),
        fatherName: fatherName.trim(),
        motherOrFatherName: fatherName.trim(),
        photoUrl: photoUrl.trim(),
        imageUrl: photoUrl.trim(),
        thumbnailUrl: resolvedThumbnail,
        imageType: 'portrait',
        ...(age.trim() ? { age: age.trim() } : {}),
        ...(birthDate ? { birthDate } : {}),
        inteqalDate,
        gender: gender as InteqalGender,
        burialDate,
        burialTime: burialTime.trim(),
        ...(janazaPlace.trim() ? { janazaPlace: janazaPlace.trim() } : {}),
        applicantName: applicantName.trim(),
        applicantContact: applicantContact.trim(),
        contactVisibility,
        applicantRelation: resolvedRelation,
        requestNamazEWehshat: editingAnnouncement?.requestNamazEWehshat ?? true,
        graveyardName: graveyardName.trim(),
        graveyardLocation: graveyardLocation.trim(),
        city: city.trim() || 'Mumbai',
        ...(parkingAvailability ? { parkingAvailability } : {}),
        ...(parkingNote.trim() ? { parkingNote: parkingNote.trim() } : {}),
        ...(condolenceNotice.trim() ? { condolenceNotice: condolenceNotice.trim() } : {}),
      };

      if (editingAnnouncement && onUpdateInteqal) {
        const updated = await onUpdateInteqal(editingAnnouncement.id, sharedEditablePayload);
        onPublished(updated);
      } else {
        const created = await onSubmitInteqal({
          ...sharedEditablePayload,
          paymentAmountInr: 0,
          submittedByUid: uid,
          isUrgent: canManageAll,
        });
        if (created.status === 'pending' || created.moderationStatus === 'pending') {
          setSubmittedPendingRecord(created);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else if (isVerifiedOrganizer && !canManageAll && created.moderationStatus === 'approved') {
          setSubmittedApprovedRecord(created);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          onPublished(created);
        }
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEditing
          ? 'Unable to update Inteqal listing.'
          : 'Unable to submit Inteqal listing.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedApprovedRecord) {
    return (
      <div className="max-w-2xl mx-auto">
        <section className="bg-surface rounded-3xl border border-slate-300 shadow-xs p-6 sm:p-8 text-center space-y-6">
          <div className="mx-auto ds-icon-box bg-emerald-50 border border-emerald-300 text-emerald-700">
            <Icon icon={CheckCircle2} size="md" />
          </div>

          <div className="space-y-2 max-w-lg mx-auto">
            <div
              className="font-arabic text-base sm:text-lg font-medium text-slate-600 leading-[1.8] py-0.5"
              dir="rtl"
              lang="ar"
            >
              إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-300 text-xs font-bold uppercase tracking-wider text-emerald-800">
              <Icon icon={CheckCircle2} size="sm" className="text-emerald-700" />
              <span>Approved & Live · Verified Organizer</span>
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-mourning-deep">
              {t.inteqalForm.liveTitle}
            </h2>
            <p className="text-sm text-text-secondary leading-relaxed">
              {t.inteqalForm.liveDesc}
            </p>
          </div>

          <div className="max-w-md mx-auto rounded-2xl border border-slate-200 bg-bg p-4 text-left space-y-1.5 text-xs sm:text-sm">
            <div className="font-bold text-mourning-deep text-base">
              {submittedApprovedRecord.deceasedName}
            </div>
            <div className="text-text-secondary">
              Namaz-e-Janaza: {submittedApprovedRecord.burialDate} · {submittedApprovedRecord.burialTime}
            </div>
            <div className="text-text-secondary">
              Qabristan: {submittedApprovedRecord.graveyardName}, {submittedApprovedRecord.city}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                onPublished(submittedApprovedRecord);
                onBrowseInteqalSection();
              }}
              className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl bg-mourning text-white text-sm font-semibold hover:bg-mourning-deep inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Icon icon={ListChecks} size="sm" />
              <span>{t.inteqalForm.viewInteqalSection}</span>
            </button>
            <button
              type="button"
              onClick={onBack}
              className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl border border-slate-300 bg-bg text-sm font-semibold text-mourning-deep hover:bg-surface-subtle inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Icon icon={Home} size="sm" className="text-mourning" />
              <span>{t.privateInvite.backToHome}</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (submittedPendingRecord) {
    return (
      <div className="max-w-2xl mx-auto">
        <section className="bg-surface rounded-3xl border border-slate-300 shadow-xs p-6 sm:p-8 text-center space-y-6">
          <div className="mx-auto ds-icon-box bg-mourning-tint border border-mourning-border text-mourning">
            <Icon icon={Clock} size="md" />
          </div>

          <div className="space-y-2 max-w-lg mx-auto">
            <div
              className="font-arabic text-base sm:text-lg font-medium text-slate-600 leading-[1.8] py-0.5"
              dir="rtl"
              lang="ar"
            >
              إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-100 border border-slate-300 text-xs font-bold uppercase tracking-wider text-mourning">
              <Icon icon={Clock} size="sm" className="text-mourning" />
              <span>Pending Approval · Urgent</span>
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-mourning-deep">
              {t.inteqalForm.submittedTitle}
            </h2>
            <p className="text-sm text-text-secondary leading-relaxed">
              {t.inteqalForm.submittedDescPrefix}
              <strong className="text-mourning-deep">{t.inteqalForm.urgentPendingQueue}</strong>
              {t.inteqalForm.submittedDescSuffix}
            </p>
          </div>

          <div className="max-w-md mx-auto rounded-2xl border border-slate-200 bg-bg p-4 text-left space-y-1.5 text-xs sm:text-sm">
            <div className="font-bold text-mourning-deep text-base">
              {submittedPendingRecord.deceasedName}
            </div>
            <div className="text-text-secondary">
              Namaz-e-Janaza: {submittedPendingRecord.burialDate} · {submittedPendingRecord.burialTime}
            </div>
            <div className="text-text-secondary">
              Qabristan: {submittedPendingRecord.graveyardName}, {submittedPendingRecord.city}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            {onViewMyListings && (
              <button
                type="button"
                onClick={onViewMyListings}
                className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl bg-mourning text-white text-sm font-semibold hover:bg-mourning-deep inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Icon icon={ListChecks} size="sm" />
                <span>{t.inteqalForm.viewMyListings}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onBack}
              className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl border border-slate-300 bg-bg text-sm font-semibold text-mourning-deep hover:bg-surface-subtle inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Icon icon={Home} size="sm" className="text-mourning" />
              <span>{t.privateInvite.backToHome}</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5 sm:space-y-6 pb-6 sm:pb-4">
      {/* Sober Bereavement Header */}
      <div className="bg-mourning text-slate-100 rounded-2xl border border-slate-700 px-5 py-4 shadow-xs space-y-1">
        <div
          className="font-arabic text-base sm:text-lg font-medium text-slate-200 text-center leading-[1.8] py-0.5"
          dir="rtl"
          lang="ar"
        >
          إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ
        </div>
        <div className="flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold text-white">
          <CategoryIcon iconName="grave" className="w-4 h-4 shrink-0 text-slate-200" />
          <span>{t.inteqal.menuTitle}</span>
        </div>
      </div>

      {!isSignedIn && (
        <div className="bg-surface rounded-2xl border border-slate-300 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="text-xs sm:text-sm text-text-primary">
            Please sign in with your account to submit an Inteqal announcement.
          </div>
          <button
            type="button"
            onClick={onRequireSignIn}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-mourning text-white text-xs sm:text-sm font-semibold hover:bg-mourning-deep cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            {t.actions.loginOrSignup}
          </button>
        </div>
      )}

      {isSignedIn && isDailyLimitReached && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs sm:text-sm space-y-1 shadow-xs"
        >
          <div className="font-bold tabular-nums">
            {interpolate(t.inteqalForm.dailyLimitBadge, {
              count: maxDailySubmissions,
              max: maxDailySubmissions,
            })}
          </div>
          <div className="flex items-start gap-2 font-medium">
            <Icon icon={AlertCircle} size="sm" className="mt-0.5 text-amber-700" />
            <span>{DAILY_LIMIT_ERROR}</span>
          </div>
        </div>
      )}

      {isSignedIn && requiresDailyLimit && !isDailyLimitReached && (
        <div className="px-4 py-3 rounded-xl bg-bg border border-slate-300 text-xs sm:text-sm text-text-primary flex flex-wrap items-center justify-between gap-2">
          <strong className="text-mourning-deep tabular-nums">
            {interpolate(t.inteqalForm.dailyLimitBadge, {
              count: Math.min(dailySubmissionCount, maxDailySubmissions),
              max: maxDailySubmissions,
            })}
          </strong>
          <span className="text-xs text-text-secondary">Resets at 12:00 AM</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800 font-medium flex items-start gap-2"
        >
          <Icon icon={AlertCircle} size="sm" className="mt-0.5 text-red-700" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 5-Step Wizard Progress Bar */}
      <div className="bg-surface rounded-2xl border border-slate-300 p-3.5 sm:p-4 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-mourning-deep">
          <span>Step {wizardStep} of 5</span>
          <span className="text-text-secondary">
            {wizardStep === 1
              ? 'Category'
              : wizardStep === 2
              ? 'Photo Upload (3:4)'
              : wizardStep === 3
              ? 'Details, Inteqal & Janaza'
              : wizardStep === 4
              ? 'Qabristan & Contact'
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
                  } else {
                    let ok = true;
                    for (let s = wizardStep; s < item.num; s++) {
                      if (!validateStep(s as 1 | 2 | 3 | 4 | 5)) {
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
                    ? 'bg-mourning text-bg border-mourning shadow-xs'
                    : completed
                    ? 'bg-primary/10 text-primary border-primary/30'
                    : 'bg-bg text-text-secondary border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-6">
        {/* Step 1: Category */}
        {wizardStep === 1 && (
          <section className="bg-surface rounded-2xl border border-slate-300 shadow-xs p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 text-base font-bold text-mourning-deep pb-3 border-b border-slate-200">
              <Icon icon={FileText} size="sm" className="text-mourning" />
              <span>{t.inteqalForm.stepCategoryHeading}</span>
            </div>

            {!isEditing && selectableCategories.length > 0 && onSwitchToEventForm ? (
              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-text-primary">Event Category <span className="ds-required">*</span></label>
                <select
                  value={inteqalCategoryId}
                  onChange={(e) => handleCategoryChangeInStep1(e.target.value)}
                  className="w-full min-h-12 px-3.5 rounded-xl border border-slate-300 bg-bg text-text-primary focus:outline-none focus:border-mourning"
                >
                  {selectableCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {getCategoryLabel(c, lang)}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="rounded-xl bg-bg border border-slate-200 px-4 py-3 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-text-secondary">Category</div>
                  <div className="text-sm font-bold text-mourning-deep mt-0.5">{t.inteqal.menuTitle}</div>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-200 text-mourning">
                  3:4 Portrait
                </span>
              </div>
            )}

            <div className="rounded-xl bg-bg border border-slate-200 px-3.5 py-2.5 text-xs text-text-secondary leading-relaxed">
              {t.inteqalForm.nextStepDescPrefix}
              <strong className="text-mourning-deep">{t.inteqalForm.photoRatioBold}</strong>{' '}
              {t.inteqalForm.requiredParen}.
            </div>
          </section>
        )}

        {/* Step 2: Mandatory 3:4 Portrait Photo Upload */}
        {wizardStep === 2 && (
          <section className="bg-surface rounded-2xl border border-slate-300 shadow-xs p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2 text-base font-bold text-mourning-deep">
                <Icon icon={ImageIcon} size="sm" className="text-mourning" />
                <span>2. {t.eventForm.photoUploadLabel}</span>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-300 text-mourning">
                {t.inteqalForm.portraitRequiredTag}
              </span>
            </div>

            {/* 3:4 Ratio Guide + Small Empty Frame */}
            <div className="rounded-2xl border border-slate-300 bg-bg p-3.5 sm:p-4 flex items-center gap-3.5 sm:gap-4">
              <div
                aria-hidden="true"
                className="w-11 aspect-[3/4] shrink-0 rounded-lg border-2 border-dashed border-slate-400 bg-surface flex items-center justify-center text-xs font-bold text-slate-600"
              >
                3:4
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs sm:text-sm font-bold text-mourning-deep">
                  {t.inteqalForm.photoRatioTitle}
                </div>
                <p className="text-xs sm:text-xs text-text-secondary leading-snug">
                  {t.inteqalForm.photoSpecsHint}
                </p>
              </div>
            </div>

            {ratioRecropNotice && (
              <div
                role="alert"
                className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-3 text-xs sm:text-sm text-amber-950 space-y-2.5"
              >
                <div className="flex items-start gap-2 font-semibold">
                  <Icon icon={AlertCircle} size="sm" className="mt-0.5 text-amber-700" />
                  <span>{ratioRecropNotice}</span>
                </div>
                {rawSourcePhoto && !photoUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      cropReqCounterRef.current += 1;
                      setInitialCropRequest({
                        requestId: Date.now() + cropReqCounterRef.current,
                        src: rawSourcePhoto.src,
                        fileName: rawSourcePhoto.fileName,
                        notice: ratioRecropNotice,
                      });
                    }}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-mourning text-white text-xs font-semibold hover:bg-mourning-deep cursor-pointer transition-colors"
                  >
                    {t.inteqalForm.recropPhoto}
                  </button>
                )}
              </div>
            )}

            <UniversalImageUploader
              preset="inteqalPortrait"
              targetWidth={600}
              targetHeight={800}
              aspectRatio={3 / 4}
              previewVariant="portrait"
              maxDataUrlLength={BLUEPRINT_LIMITS.inteqalPhotoMax}
              maxByteSize={148 * 1024}
              minSourceWidth={300}
              maxFileSizeMb={25}
              acceptedFormats={['image/png', 'image/jpeg', 'image/webp']}
              outputFormat="image/webp"
              compressionQuality={0.85}
              showFaceGuide
              faceGuideText={t.inteqalForm.faceGuideCenter}
              soberTheme
              required
              value={photoUrl}
              fileName={photoFileName}
              externalCropRequest={initialCropRequest}
              cropNoticeBanner={ratioRecropNotice}
              onRawSelected={(src, fileName, isObjectUrl) => {
                setRawSourcePhoto((prev) => {
                  if (prev?.isObjectUrl && prev.src !== src) {
                    URL.revokeObjectURL(prev.src);
                  }
                  return { src, fileName, isObjectUrl };
                });
              }}
              onChange={(croppedUrl, meta) => {
                setPhotoUrl(croppedUrl);
                setThumbnailUrl(meta?.thumbnailDataUrl || croppedUrl);
                if (meta?.fileName) setPhotoFileName(meta.fileName);
                setRatioRecropNotice(null);
                setErrorMsg(null);
              }}
              onRemove={() => {
                setPhotoUrl('');
                setThumbnailUrl('');
                setPhotoFileName('');
                setRatioRecropNotice(null);
                if (rawSourcePhoto?.isObjectUrl) {
                  URL.revokeObjectURL(rawSourcePhoto.src);
                }
                setRawSourcePhoto(null);
                setInitialCropRequest(null);
              }}
              label={t.deceased.photoLabel}
              ctaLabel={t.deceased.photoCta}
              changeLabel={t.deceased.photoChange}
              hint={t.inteqalForm.photoSpecsShortHint}
            />
          </section>
        )}

        {/* Step 3: Deceased Details, Age, Inteqal Date & Namaz-e-Janaza */}
        {wizardStep === 3 && (
          <>
            <DeceasedPersonDetailsSection
              lang={lang}
              hidePhotoUploader={true}
              photoUrl={photoUrl}
              gender={gender}
              fullName={deceasedName}
              fatherName={fatherName}
              onChangePhoto={(url, fileName, meta) => {
                setPhotoUrl(url);
                setThumbnailUrl(meta?.thumbnailDataUrl || url);
                if (fileName) setPhotoFileName(fileName);
              }}
              onRemovePhoto={() => {
                setPhotoUrl('');
                setThumbnailUrl('');
              }}
              onChangeGender={(nextGender) => setGender(nextGender)}
              onChangeFullName={setDeceasedName}
              onChangeFatherName={setFatherName}
              photoMaxLength={BLUEPRINT_LIMITS.inteqalPhotoMax}
              maxNameLength={BLUEPRINT_LIMITS.inteqalNameMax}
              showValidationErrors={deceasedValidationAttempted}
              fullNameRequired
              compactRelationship
              fatherOrMotherLabel={t.inteqalForm.parentFullNameLabel}
              fatherOrMotherPlaceholder={t.inteqalForm.parentPlaceholder}
            />

            <section className="bg-surface rounded-2xl border border-slate-300 shadow-xs p-5 sm:p-6 space-y-5">
              <div className="flex items-center gap-2 text-base font-bold text-mourning-deep pb-3 border-b border-slate-200">
                <Icon icon={Calendar} size="sm" className="text-mourning" />
                <span>Age, Inteqal Date & Namaz-e-Janaza</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-text-primary">
                    {t.inteqal.ageOptional}
                  </label>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.inteqalAgeMax}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder={t.inteqal.agePlaceholder}
                    className="w-full min-h-12 px-3.5 rounded-xl border border-slate-300 bg-bg text-text-primary focus:outline-none focus:border-mourning"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-text-primary">
                    {t.inteqal.birthDateOptional}
                  </label>
                  <input
                    type="date"
                    max={today}
                    value={birthDate}
                    onChange={(e) => handleBirthDateChange(e.target.value)}
                    className="w-full min-h-12 px-3.5 rounded-xl border border-slate-300 bg-bg text-text-primary focus:outline-none focus:border-mourning"
                  />
                </div>

                <div className="sm:col-span-2">
                  <RestrictedDatePicker
                    id="inteqal-date"
                    inputTestId="inteqal-date-input"
                    label="Inteqal Date *"
                    required
                    value={inteqalDate}
                    onChange={setInteqalDate}
                    maxDate={today}
                    todayDateStr={today}
                    lang={lang}
                    maxDateErrorMessage={FATEHA_FUTURE_DATE_ERROR}
                    helperText="Date of passing (automatically displays with Indian Shia Hijri date)."
                  />
                </div>

                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <RestrictedDatePicker
                    id="inteqal-burial-date"
                    inputTestId="inteqal-burial-date-input"
                    label={`${t.inteqal.burialDate} *`}
                    required
                    value={burialDate}
                    onChange={setBurialDate}
                    minDate={today}
                    todayDateStr={today}
                    lang={lang}
                    minDateErrorMessage={NON_FATEHA_PAST_DATE_ERROR}
                  />
                  <div className="space-y-1.5">
                    <label className="block text-sm font-semibold text-text-primary">
                      {t.inteqal.burialTime} *
                    </label>
                    <input
                      type="time"
                      required
                      value={burialTime}
                      onChange={(e) => setBurialTime(e.target.value)}
                      className="w-full min-h-12 px-3 rounded-xl border border-slate-300 bg-bg text-text-primary focus:outline-none focus:border-mourning"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-sm font-semibold text-text-primary">
                    Namaz-e-Janaza Place (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.inteqalLocationMax}
                    value={janazaPlace}
                    onChange={(e) => setJanazaPlace(e.target.value)}
                    placeholder="e.g. Khoja Shia Masjid, Dongri / Residence"
                    className="w-full min-h-12 px-3.5 rounded-xl border border-slate-300 bg-bg text-text-primary focus:outline-none focus:border-mourning"
                  />
                </div>
              </div>

              {previewExpiryMs !== null && (
                <div className="rounded-xl bg-slate-100 border border-slate-300 px-3.5 py-2.5 flex items-center gap-2 text-xs text-text-primary">
                  <Icon icon={Clock} size="sm" className="text-mourning" />
                  <span className="font-medium text-mourning">
                    {t.inteqalForm.liveFor24hAfterJanaza}
                  </span>
                </div>
              )}
            </section>
          </>
        )}

        {/* Step 4: Qabristan & Location + Applicant & Contact Privacy */}
        {wizardStep === 4 && (
          <>
            <section className="bg-surface rounded-2xl border border-slate-300 shadow-xs p-5 sm:p-6 space-y-4 text-sm">
              <div className="flex items-center gap-2 text-base font-bold text-mourning-deep pb-3 border-b border-slate-200">
                <Icon icon={MapPin} size="sm" className="text-mourning" />
                <span>{t.inteqal.graveyardName} & Location</span>
              </div>

              <GoogleMapsLocationPicker
                label={`${t.inteqal.graveyardLocation} (Google Maps Search or GPS) *`}
                searchPlaceholder="Search Kabrastan on Google Maps or tap Auto Locate (GPS)"
                city={city}
                address={graveyardLocation}
                mapQuery={graveyardLocation}
                latitude={previewLat}
                longitude={previewLng}
                onSelectLocation={(loc) => {
                  if (loc.city) setCity(loc.city);
                  const nextLoc = (loc.formattedAddress || loc.mapQuery || '').slice(
                    0,
                    BLUEPRINT_LIMITS.inteqalLocationMax
                  );
                  if (nextLoc) setGraveyardLocation(nextLoc);
                  if (loc.latitude !== undefined) setPreviewLat(loc.latitude);
                  if (loc.longitude !== undefined) setPreviewLng(loc.longitude);
                  if (
                    loc.placeName &&
                    (!graveyardName.trim() || graveyardName.trim() === lastAutoGraveyardRef.current)
                  ) {
                    const nextGraveyard = loc.placeName.slice(0, BLUEPRINT_LIMITS.inteqalGraveyardMax);
                    setGraveyardName(nextGraveyard);
                    lastAutoGraveyardRef.current = nextGraveyard;
                  }
                }}
                onManualSearchTextChange={(val) => {
                  setGraveyardLocation(val.slice(0, BLUEPRINT_LIMITS.inteqalLocationMax));
                  if (!val) {
                    setPreviewLat(undefined);
                    setPreviewLng(undefined);
                  }
                }}
                onManualCityChange={(val) => setCity(val.slice(0, BLUEPRINT_LIMITS.cityMax))}
              />

              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-text-primary">
                  {t.inteqal.graveyardName} *
                </label>
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.inteqalGraveyardMax}
                  value={graveyardName}
                  onChange={(e) => setGraveyardName(e.target.value)}
                  placeholder={t.inteqalForm.graveyardPlaceholder}
                  className="w-full min-h-12 px-3.5 rounded-xl border border-slate-300 bg-bg text-text-primary focus:outline-none focus:border-mourning"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-text-primary">
                  {t.inteqalForm.parkingOptionalLabel}
                </label>
                <select
                  value={parkingAvailability}
                  onChange={(e) => setParkingAvailability(e.target.value as ParkingAvailability | '')}
                  className="w-full min-h-12 px-3.5 rounded-xl border border-slate-300 bg-bg text-text-primary focus:outline-none focus:border-mourning"
                >
                  <option value="">{t.inteqalForm.parkingSelectOption}</option>
                  <option value="available">{t.inteqalForm.parkingAvailableOption}</option>
                  <option value="limited">{t.inteqalForm.parkingLimitedOption}</option>
                  <option value="not_available">{t.inteqalForm.parkingNotAvailableOption}</option>
                  {parkingAvailability === 'two_wheeler' && (
                    <option value="two_wheeler">{t.inteqalForm.legacyTwoWheeler}</option>
                  )}
                  {parkingAvailability === 'two_and_four_wheeler' && (
                    <option value="two_and_four_wheeler">
                      {t.inteqalForm.legacyTwoAndFourWheeler}
                    </option>
                  )}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-text-primary">
                  {t.inteqalForm.parkingNoteOptionalLabel}
                </label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.inteqalParkingNoteMax}
                  value={parkingNote}
                  onChange={(e) => setParkingNote(e.target.value)}
                  placeholder={t.inteqalForm.parkingNotePlaceholder}
                  className="w-full min-h-12 px-3.5 rounded-xl border border-slate-300 bg-bg text-text-primary focus:outline-none focus:border-mourning"
                />
              </div>
            </section>

            <section className="bg-surface rounded-2xl border border-slate-300 shadow-xs p-5 sm:p-6 space-y-4 text-sm">
              <div className="flex items-center gap-2 text-base font-bold text-mourning-deep pb-3 border-b border-slate-200">
                <Icon icon={Phone} size="sm" className="text-mourning" />
                <span>{t.inteqalForm.applicantSectionTitle}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-text-primary">
                    {t.inteqal.applicantName} *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.inteqalNameMax}
                    value={applicantName}
                    onChange={(e) => setApplicantName(e.target.value)}
                    placeholder={t.inteqalForm.applicantNamePlaceholder}
                    className="w-full min-h-12 px-3.5 rounded-xl border border-slate-300 bg-bg text-text-primary focus:outline-none focus:border-mourning"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-text-primary">
                    {t.inteqal.applicantContact} *
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={BLUEPRINT_LIMITS.contactMax}
                    value={applicantContact}
                    onChange={(e) => setApplicantContact(e.target.value)}
                    placeholder="+91 98..."
                    className="w-full min-h-12 px-3.5 rounded-xl border border-slate-300 bg-bg text-text-primary focus:outline-none focus:border-mourning"
                  />
                </div>

                <div className="sm:col-span-2">
                  <ContactPrivacySelector
                    value={contactVisibility}
                    onChange={setContactVisibility}
                    sober
                    isInteqal
                    lang={lang}
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-sm font-semibold text-text-primary">
                    {t.inteqal.applicantRelation} *
                  </label>
                  <select
                    value={relationSelect}
                    onChange={(e) => setRelationSelect(e.target.value)}
                    className="w-full min-h-12 px-3.5 rounded-xl border border-slate-300 bg-bg text-text-primary focus:outline-none focus:border-mourning"
                  >
                    {RELATION_OPTIONS.map((rel) => (
                      <option key={rel} value={rel}>
                        {rel}
                      </option>
                    ))}
                  </select>
                  {relationSelect === 'Other' && (
                    <input
                      type="text"
                      required
                      maxLength={BLUEPRINT_LIMITS.inteqalRelationMax}
                      value={customRelation}
                      onChange={(e) => setCustomRelation(e.target.value)}
                      placeholder={t.inteqal.otherRelationPlaceholder}
                      className="mt-2 w-full min-h-12 px-3.5 rounded-xl border border-slate-300 bg-bg text-text-primary focus:outline-none focus:border-mourning"
                    />
                  )}
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-sm font-semibold text-text-primary">
                    {t.inteqal.condolenceNotice}
                  </label>
                  <textarea
                    rows={4}
                    maxLength={BLUEPRINT_LIMITS.inteqalNoticeMax}
                    value={condolenceNotice}
                    onChange={(e) => setCondolenceNotice(e.target.value)}
                    placeholder={t.inteqal.condolencePlaceholder}
                    className="w-full p-3.5 rounded-xl border border-slate-300 bg-bg text-text-primary focus:outline-none focus:border-mourning min-h-12"
                  />
                </div>
              </div>
            </section>
          </>
        )}

        {/* Step 5: Live Inteqal Card Preview & Submission */}
        {wizardStep === 5 && (
          <>
            <section className="bg-surface rounded-2xl border border-slate-300 shadow-xs p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <div className="flex items-center gap-2 text-base font-bold text-mourning-deep">
                  <Icon icon={ImageIcon} size="sm" className="text-mourning" />
                  <span>{t.inteqalForm.cardPreviewTitle}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setWizardStep(2);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-300 bg-bg text-xs font-semibold text-text-primary hover:bg-surface-subtle cursor-pointer transition-colors"
                >
                  Change / Re-crop Photo
                </button>
              </div>

              {(() => {
                const resolvedRelation =
                  relationSelect === 'Other' ? customRelation.trim() : relationSelect;
                const previewAnnouncement: InteqalAnnouncement = {
                  id: editingAnnouncement?.id || 'preview-inteqal',
                  deceasedName: deceasedName.trim() || t.inteqalForm.deceasedFallback,
                  fatherName: fatherName.trim() || t.inteqalForm.parentFallback,
                  motherOrFatherName: fatherName.trim() || t.inteqalForm.parentFallback,
                  photoUrl: photoUrl.trim(),
                  imageUrl: photoUrl.trim(),
                  thumbnailUrl: thumbnailUrl.trim() || photoUrl.trim(),
                  imageType: 'portrait',
                  ...(age.trim() ? { age: age.trim() } : {}),
                  ...(birthDate ? { birthDate } : {}),
                  inteqalDate,
                  gender: (gender === 'male' || gender === 'female' ? gender : 'male') as InteqalGender,
                  burialDate,
                  burialTime: burialTime.trim() || '14:00',
                  ...(janazaPlace.trim() ? { janazaPlace: janazaPlace.trim() } : {}),
                  applicantName: applicantName.trim() || 'Applicant',
                  applicantContact: applicantContact.trim(),
                  contactVisibility,
                  applicantRelation: resolvedRelation || 'Son',
                  requestNamazEWehshat: editingAnnouncement?.requestNamazEWehshat ?? true,
                  graveyardName: graveyardName.trim() || 'Qabristan',
                  graveyardLocation: graveyardLocation.trim(),
                  city: city.trim() || defaultCity || 'Mumbai',
                  ...(parkingAvailability ? { parkingAvailability } : {}),
                  ...(parkingNote.trim() ? { parkingNote: parkingNote.trim() } : {}),
                  ...(condolenceNotice.trim() ? { condolenceNotice: condolenceNotice.trim() } : {}),
                  paymentAmountInr: 0,
                  paymentReference: editingAnnouncement?.paymentReference || 'PREVIEW',
                  paymentStatus: 'exempt',
                  status: editingAnnouncement?.status || 'published',
                  moderationStatus: 'approved',
                  submittedByUid: uid || 'preview',
                  isUrgent: canManageAll,
                  expiresAt: previewExpiryMs ?? Date.now() + 24 * 60 * 60 * 1000,
                  createdAt: editingAnnouncement?.createdAt || Date.now(),
                  updatedAt: Date.now(),
                };
                return (
                  <div className="max-w-md mx-auto pointer-events-none select-none">
                    <InteqalCard
                      item={previewAnnouncement}
                      lang={lang}
                      hijriMonthStarts={[]}
                      onSelect={() => {}}
                    />
                  </div>
                );
              })()}
            </section>

            {isEditing && editingAnnouncement ? (
              <section className="bg-surface rounded-2xl border border-slate-300 shadow-xs p-5 sm:p-6 space-y-4 text-sm">
                <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-200">
                  <div className="flex items-center gap-2 text-base font-bold text-mourning-deep">
                    <Icon icon={ShieldCheck} size="sm" className="text-mourning" />
                    <span>{t.inteqalForm.updateInteqalHeading}</span>
                  </div>
                  <span className="text-xs font-mono-tabular font-semibold text-mourning">
                    {editingAnnouncement.paymentReference}
                  </span>
                </div>
              </section>
            ) : (
              <section className="bg-surface rounded-2xl border border-slate-300 shadow-xs p-5 sm:p-6 space-y-4 text-sm">
                <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-200">
                  <div className="flex items-center gap-2 text-base font-bold text-mourning-deep">
                    <Icon icon={ShieldCheck} size="sm" className="text-mourning" />
                    <span>
                      {canManageAll
                        ? t.inteqalForm.directAdminPublishHeading
                        : isVerifiedOrganizer
                        ? 'Verified Organizer · Admin Review'
                        : 'Urgent Admin Review & Submission'}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-mourning-deep tabular-nums">
                    Free
                  </div>
                </div>

                <div className="rounded-xl bg-bg border border-slate-200 p-3.5 flex items-start gap-2.5 text-xs text-text-secondary">
                  {isVerifiedOrganizer || canManageAll ? (
                    <Icon icon={ShieldCheck} size="sm" className="text-success mt-0.5" />
                  ) : (
                    <Icon icon={Clock} size="sm" className="text-mourning mt-0.5" />
                  )}
                  <div>
                    <div className="font-semibold text-text-primary">
                      {canManageAll
                        ? 'Direct Admin Publishing'
                        : isVerifiedOrganizer
                        ? 'Verified Organizer Submission'
                        : 'Urgent Approval Queue'}
                    </div>
                    <p className="mt-0.5">
                      {canManageAll
                        ? 'Admin submissions go live immediately for 24 hours after Namaz-e-Janaza.'
                        : isVerifiedOrganizer
                        ? interpolate(t.inteqalForm.verifiedSubmissionNote, {
                            max: maxDailySubmissions,
                          })
                        : listingMode === 'paid'
                        ? t.inteqalForm.freeUrgentNote
                        : t.inteqalForm.urgentPendingNote}
                    </p>
                  </div>
                </div>
              </section>
            )}

            {isEditing &&
              editingAnnouncement &&
              onDeleteInteqal &&
              (canManageAll || editingAnnouncement.submittedByUid === uid) && (
                <EventDeleteSection
                  itemTitle={editingAnnouncement.deceasedName || t.inteqal.menuTitle}
                  heading="Delete Inteqal Listing"
                  description="Permanently remove this Inteqal announcement from Shia Updates. This action cannot be undone."
                  buttonLabel={t.actions.delete}
                  onConfirmDelete={() => onDeleteInteqal(editingAnnouncement)}
                />
              )}
          </>
        )}

        {/* Persistent Step Navigation Bar */}
        <div className="bg-surface rounded-2xl border border-slate-300 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs">
          <button
            type="button"
            disabled={submitting}
            onClick={handlePrevStep}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-bg text-sm font-semibold text-text-primary hover:bg-surface-subtle inline-flex items-center justify-center gap-2 cursor-pointer transition-colors sm:order-1"
          >
            <Icon icon={ArrowLeft} size="sm" />
            <span>Back</span>
          </button>

          {wizardStep < 5 ? (
            <button
              type="button"
              disabled={submitting}
              onClick={handleNextStep}
              className="min-h-[46px] px-6 py-2.5 rounded-xl bg-mourning text-white text-sm font-semibold hover:bg-mourning-deep inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs sm:order-2"
            >
              <span>Next</span>
              <Icon icon={ArrowRight} size="sm" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitting || isDailyLimitReached}
              className="min-h-[46px] px-6 py-2.5 rounded-xl bg-mourning text-white text-sm font-semibold hover:bg-mourning-deep inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors shadow-xs sm:order-2"
            >
              <Icon icon={CheckCircle2} size="sm" />
              <span>
                {submitting
                  ? isEditing
                    ? 'Saving...'
                    : 'Submitting...'
                  : isEditing
                  ? t.actions.save
                  : canManageAll
                  ? 'Publish Inteqal Announcement'
                  : 'Submit Urgent Inteqal for Approval'}
              </span>
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

