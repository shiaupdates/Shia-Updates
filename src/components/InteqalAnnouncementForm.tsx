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
import { TRANSLATIONS } from '../i18n/translations';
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
  const DAILY_LIMIT_ERROR = 'Aaj ki limit poori ho gayi, kal try karein.';

  const initialRel = resolveInitialRelationState(editingAnnouncement?.applicantRelation);

  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4 | 5>(() =>
    !isEditing && (initialStartStep === 2 || initialRawPhoto) ? 2 : 1
  );
  const [photoUrl, setPhotoUrl] = useState(
    editingAnnouncement?.imageUrl || editingAnnouncement?.photoUrl || ''
  );
  const [thumbnailUrl, setThumbnailUrl] = useState(editingAnnouncement?.thumbnailUrl || '');
  const [photoFileName, setPhotoFileName] = useState(
    editingAnnouncement?.imageUrl || editingAnnouncement?.photoUrl ? 'Marhoom / Marhooma Photo' : ''
  );
  const [rawSourcePhoto, setRawSourcePhoto] = useState<RawPhotoHandoff | null>(() =>
    initialRawPhoto || null
  );
  const [ratioRecropNotice, setRatioRecropNotice] = useState<string | null>(() =>
    initialRawPhoto?.ratioChanged
      ? 'Category badalne se photo ka ratio badla hai, dobara crop karein.'
      : null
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
      ? 'Category badalne se photo ka ratio badla hai, dobara crop karein.'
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
        ? 'Marhoom / Marhooma Photo'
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
        setErrorMsg('Inteqal listing ke liye marhoom/marhooma ki 3:4 portrait photo zaroori hai.');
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
        setErrorMsg('Please specify the Namaz-e-Janaza time.');
        return false;
      }
      if (previewExpiryMs === null) {
        setErrorMsg('Please enter a valid burial date and Namaz-e-Janaza time.');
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
        setErrorMsg(
          'Please search and select the graveyard location on Google Maps or tap Auto Locate (GPS), and confirm the Qabristan name.'
        );
        return false;
      }
      if (applicantName.trim().length < 2 || applicantContact.trim().length < 6) {
        setErrorMsg('Please enter valid applicant name and contact number.');
        return false;
      }
      if (resolvedRelation.length < 2) {
        setErrorMsg('Please specify the relation of applicant with the deceased person.');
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
        <section className="bg-[#FFFDF8] rounded-3xl border border-slate-300 shadow-xs p-6 sm:p-8 text-center space-y-6">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-300 flex items-center justify-center text-emerald-700">
            <CheckCircle2 className="w-7 h-7" />
          </div>

          <div className="space-y-2 max-w-lg mx-auto">
            <div
              className="font-arabic text-[1rem] sm:text-[1.125rem] font-medium text-slate-600 leading-[1.8] py-0.5"
              dir="rtl"
              lang="ar"
            >
              إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-300 text-xs font-bold uppercase tracking-wider text-emerald-800">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
              <span>Approved & Live · Verified Organizer</span>
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-[#111827]">
              Inteqal Announcement Live ho gaya
            </h2>
            <p className="text-sm text-[#4E5B61] leading-relaxed">
              Verified Organizer status ke saath yeh Inteqal ittilaa auto-approve hokar seedha live ho gayi hai.
            </p>
          </div>

          <div className="max-w-md mx-auto rounded-2xl border border-slate-200 bg-[#FAF7F0] p-4 text-left space-y-1.5 text-xs sm:text-sm">
            <div className="font-bold text-[#111827] text-base">
              {submittedApprovedRecord.deceasedName}
            </div>
            <div className="text-[#4E5B61]">
              Namaz-e-Janaza: {submittedApprovedRecord.burialDate} · {submittedApprovedRecord.burialTime}
            </div>
            <div className="text-[#4E5B61]">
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
              className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl bg-[#1F2937] text-white text-sm font-semibold hover:bg-[#111827] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <ListChecks className="w-4 h-4" />
              <span>Inteqal Section dekhein</span>
            </button>
            <button
              type="button"
              onClick={onBack}
              className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl border border-slate-300 bg-[#FAF7F0] text-sm font-semibold text-[#111827] hover:bg-[#EFECE2] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Home className="w-4 h-4 text-[#1F2937]" />
              <span>Back to Home</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (submittedPendingRecord) {
    return (
      <div className="max-w-2xl mx-auto">
        <section className="bg-[#FFFDF8] rounded-3xl border border-slate-300 shadow-xs p-6 sm:p-8 text-center space-y-6">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-slate-100 border border-slate-300 flex items-center justify-center text-[#1F2937]">
            <Clock className="w-7 h-7" />
          </div>

          <div className="space-y-2 max-w-lg mx-auto">
            <div
              className="font-arabic text-[1rem] sm:text-[1.125rem] font-medium text-slate-600 leading-[1.8] py-0.5"
              dir="rtl"
              lang="ar"
            >
              إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-100 border border-slate-300 text-xs font-bold uppercase tracking-wider text-[#1F2937]">
              <Clock className="w-3.5 h-3.5 text-[#1F2937]" />
              <span>Pending Approval · Urgent</span>
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-[#111827]">
              Inteqal Announcement Submit ho gaya
            </h2>
            <p className="text-sm text-[#4E5B61] leading-relaxed">
              Yeh Inteqal ittilaa Admin ke{' '}
              <strong className="text-[#111827]">Urgent Pending Approvals</strong> queue mein bhej di gayi hai. Approval ke foran baad yeh live dikhai degi.
            </p>
          </div>

          <div className="max-w-md mx-auto rounded-2xl border border-slate-200 bg-[#FAF7F0] p-4 text-left space-y-1.5 text-xs sm:text-sm">
            <div className="font-bold text-[#111827] text-base">
              {submittedPendingRecord.deceasedName}
            </div>
            <div className="text-[#4E5B61]">
              Namaz-e-Janaza: {submittedPendingRecord.burialDate} · {submittedPendingRecord.burialTime}
            </div>
            <div className="text-[#4E5B61]">
              Qabristan: {submittedPendingRecord.graveyardName}, {submittedPendingRecord.city}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            {onViewMyListings && (
              <button
                type="button"
                onClick={onViewMyListings}
                className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl bg-[#1F2937] text-white text-sm font-semibold hover:bg-[#111827] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <ListChecks className="w-4 h-4" />
                <span>My Listings dekhein</span>
              </button>
            )}
            <button
              type="button"
              onClick={onBack}
              className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl border border-slate-300 bg-[#FAF7F0] text-sm font-semibold text-[#111827] hover:bg-[#EFECE2] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Home className="w-4 h-4 text-[#1F2937]" />
              <span>Back to Home</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5 sm:space-y-6 pb-6 sm:pb-4">
      {/* Sober Bereavement Header */}
      <div className="bg-[#1F2937] text-slate-100 rounded-2xl border border-slate-700 px-5 py-4 shadow-xs space-y-1">
        <div
          className="font-arabic text-[1.0625rem] sm:text-[1.125rem] font-medium text-slate-200 text-center leading-[1.8] py-0.5"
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
        <div className="bg-[#FFFDF8] rounded-2xl border border-slate-300 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="text-xs sm:text-sm text-[#263238]">
            Please sign in with your account to submit an Inteqal announcement.
          </div>
          <button
            type="button"
            onClick={onRequireSignIn}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1F2937] text-white text-xs sm:text-sm font-semibold hover:bg-[#111827] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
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
            Aaj ki limit: {maxDailySubmissions}/{maxDailySubmissions} listings
          </div>
          <div className="flex items-start gap-2 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <span>{DAILY_LIMIT_ERROR}</span>
          </div>
        </div>
      )}

      {isSignedIn && requiresDailyLimit && !isDailyLimitReached && (
        <div className="px-4 py-3 rounded-xl bg-[#FAF7F0] border border-slate-300 text-xs sm:text-sm text-[#263238] flex flex-wrap items-center justify-between gap-2">
          <strong className="text-[#111827] tabular-nums">
            Aaj ki limit: {Math.min(dailySubmissionCount, maxDailySubmissions)}/{maxDailySubmissions} listings
          </strong>
          <span className="text-xs text-[#4E5B61]">Resets at 12:00 AM</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800 font-medium flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 5-Step Wizard Progress Bar */}
      <div className="bg-[#FFFDF8] rounded-2xl border border-slate-300 p-3.5 sm:p-4 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#111827]">
          <span>Step {wizardStep} of 5</span>
          <span className="text-[#4E5B61]">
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
                className={`flex-1 min-w-[calc(33%-6px)] sm:min-w-0 min-h-[38px] px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap text-center ${
                  active
                    ? 'bg-[#1F2937] text-[#FAF7F0] border-[#1F2937] shadow-xs'
                    : completed
                    ? 'bg-[#075B45]/10 text-[#075B45] border-[#075B45]/30'
                    : 'bg-[#FAF7F0] text-[#4E5B61] border-slate-300'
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
          <section className="bg-[#FFFDF8] rounded-2xl border border-slate-300 shadow-xs p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 text-base font-bold text-[#111827] pb-3 border-b border-slate-200">
              <FileText className="w-4 h-4 text-[#1F2937]" />
              <span>1. Category Chunein</span>
            </div>

            {!isEditing && selectableCategories.length > 0 && onSwitchToEventForm ? (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#263238]">Event Category *</label>
                <select
                  value={inteqalCategoryId}
                  onChange={(e) => handleCategoryChangeInStep1(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#1F2937]"
                >
                  {selectableCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {getCategoryLabel(c, lang)}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="rounded-xl bg-[#FAF7F0] border border-slate-200 px-4 py-3 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-[#4E5B61]">Category</div>
                  <div className="text-sm font-bold text-[#111827] mt-0.5">{t.inteqal.menuTitle}</div>
                </div>
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-200 text-[#1F2937]">
                  3:4 Portrait
                </span>
              </div>
            )}

            <div className="rounded-xl bg-[#FAF7F0] border border-slate-200 px-3.5 py-2.5 text-xs text-[#4E5B61] leading-relaxed">
              Agla step <strong className="text-[#111827]">Photo Upload</strong> hai: Inteqal ke liye{' '}
              <strong className="text-[#111827]">Photo 3:4 (passport jaisi) rahegi</strong> (Zaroori).
            </div>
          </section>
        )}

        {/* Step 2: Mandatory 3:4 Portrait Photo Upload */}
        {wizardStep === 2 && (
          <section className="bg-[#FFFDF8] rounded-2xl border border-slate-300 shadow-xs p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2 text-base font-bold text-[#111827]">
                <ImageIcon className="w-4 h-4 text-[#1F2937]" />
                <span>2. Photo Upload</span>
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-300 text-[#1F2937]">
                3:4 Portrait · Zaroori
              </span>
            </div>

            {/* 3:4 Ratio Guide + Small Empty Frame */}
            <div className="rounded-2xl border border-slate-300 bg-[#FAF7F0] p-3.5 sm:p-4 flex items-center gap-3.5 sm:gap-4">
              <div
                aria-hidden="true"
                className="w-11 aspect-[3/4] shrink-0 rounded-lg border-2 border-dashed border-slate-400 bg-[#FFFDF8] flex items-center justify-center text-[10px] font-bold text-slate-600"
              >
                3:4
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs sm:text-sm font-bold text-[#111827]">
                  Photo 3:4 (passport jaisi) rahegi
                </div>
                <p className="text-[11px] sm:text-xs text-[#4E5B61] leading-snug">
                  600 × 800 px · WebP · 150 KB se kam · Inteqal ke liye zaroori
                </p>
              </div>
            </div>

            {ratioRecropNotice && (
              <div
                role="alert"
                className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-3 text-xs sm:text-sm text-amber-950 space-y-2.5"
              >
                <div className="flex items-start gap-2 font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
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
                    className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#1F2937] text-white text-xs font-semibold hover:bg-[#111827] cursor-pointer transition-colors"
                  >
                    Dobara Crop Karein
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
              faceGuideText="Chehra frame ke beech mein rakhein"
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
              hint="3:4 passport portrait (600 × 800 px) · WebP · < 150 KB"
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
              fatherOrMotherLabel="Father / Mother's Full Name"
              fatherOrMotherPlaceholder="Walid ya Walida ka poora naam"
            />

            <section className="bg-[#FFFDF8] rounded-2xl border border-slate-300 shadow-xs p-5 sm:p-6 space-y-5">
              <div className="flex items-center gap-2 text-base font-bold text-[#111827] pb-3 border-b border-slate-200">
                <Calendar className="w-4 h-4 text-[#1F2937]" />
                <span>Age, Inteqal Date & Namaz-e-Janaza</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#263238]">
                    {t.inteqal.ageOptional}
                  </label>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.inteqalAgeMax}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder={t.inteqal.agePlaceholder}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#1F2937]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#263238]">
                    {t.inteqal.birthDateOptional}
                  </label>
                  <input
                    type="date"
                    max={today}
                    value={birthDate}
                    onChange={(e) => handleBirthDateChange(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#1F2937]"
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
                    <label className="block text-xs font-semibold text-[#263238]">
                      {t.inteqal.burialTime} *
                    </label>
                    <input
                      type="time"
                      required
                      value={burialTime}
                      onChange={(e) => setBurialTime(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#1F2937]"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-xs font-semibold text-[#263238]">
                    Namaz-e-Janaza Place (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.inteqalLocationMax}
                    value={janazaPlace}
                    onChange={(e) => setJanazaPlace(e.target.value)}
                    placeholder="e.g. Khoja Shia Masjid, Dongri / Residence"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#1F2937]"
                  />
                </div>
              </div>

              {previewExpiryMs !== null && (
                <div className="rounded-xl bg-slate-100 border border-slate-300 px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#263238]">
                  <Clock className="w-4 h-4 text-[#1F2937] shrink-0" />
                  <span className="font-medium text-[#1F2937]">
                    Janaza ke 24 ghante baad tak live
                  </span>
                </div>
              )}
            </section>
          </>
        )}

        {/* Step 4: Qabristan & Location + Applicant & Contact Privacy */}
        {wizardStep === 4 && (
          <>
            <section className="bg-[#FFFDF8] rounded-2xl border border-slate-300 shadow-xs p-5 sm:p-6 space-y-4 text-sm">
              <div className="flex items-center gap-2 text-base font-bold text-[#111827] pb-3 border-b border-slate-200">
                <MapPin className="w-4 h-4 text-[#1F2937]" />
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
                <label className="block text-xs font-semibold text-[#263238]">
                  {t.inteqal.graveyardName} *
                </label>
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.inteqalGraveyardMax}
                  value={graveyardName}
                  onChange={(e) => setGraveyardName(e.target.value)}
                  placeholder="e.g. Rahmatabad Kabrastan / Khoja Kabrastan"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#1F2937]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#263238]">
                  Parking (Optional)
                </label>
                <select
                  value={parkingAvailability}
                  onChange={(e) => setParkingAvailability(e.target.value as ParkingAvailability | '')}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#1F2937]"
                >
                  <option value="">Select Parking (Optional)</option>
                  <option value="available">Available</option>
                  <option value="limited">Limited</option>
                  <option value="not_available">Not available</option>
                  {parkingAvailability === 'two_wheeler' && (
                    <option value="two_wheeler">Two-Wheeler (Purani setting)</option>
                  )}
                  {parkingAvailability === 'two_and_four_wheeler' && (
                    <option value="two_and_four_wheeler">
                      Two &amp; Four-Wheeler (Purani setting)
                    </option>
                  )}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#263238]">
                  Parking Note (Optional)
                </label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.inteqalParkingNoteMax}
                  value={parkingNote}
                  onChange={(e) => setParkingNote(e.target.value)}
                  placeholder="e.g. Gate ke paas 2-wheeler space hai"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#1F2937]"
                />
              </div>
            </section>

            <section className="bg-[#FFFDF8] rounded-2xl border border-slate-300 shadow-xs p-5 sm:p-6 space-y-4 text-sm">
              <div className="flex items-center gap-2 text-base font-bold text-[#111827] pb-3 border-b border-slate-200">
                <Phone className="w-4 h-4 text-[#1F2937]" />
                <span>Applicant Details & Contact Privacy</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#263238]">
                    {t.inteqal.applicantName} *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.inteqalNameMax}
                    value={applicantName}
                    onChange={(e) => setApplicantName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#1F2937]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#263238]">
                    {t.inteqal.applicantContact} *
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={BLUEPRINT_LIMITS.contactMax}
                    value={applicantContact}
                    onChange={(e) => setApplicantContact(e.target.value)}
                    placeholder="+91 98..."
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#1F2937]"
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
                  <label className="block text-xs font-semibold text-[#263238]">
                    {t.inteqal.applicantRelation} *
                  </label>
                  <select
                    value={relationSelect}
                    onChange={(e) => setRelationSelect(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#1F2937]"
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
                      className="mt-2 w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#1F2937]"
                    />
                  )}
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-xs font-semibold text-[#263238]">
                    {t.inteqal.condolenceNotice}
                  </label>
                  <textarea
                    rows={4}
                    maxLength={BLUEPRINT_LIMITS.inteqalNoticeMax}
                    value={condolenceNotice}
                    onChange={(e) => setCondolenceNotice(e.target.value)}
                    placeholder={t.inteqal.condolencePlaceholder}
                    className="w-full p-3.5 rounded-xl border border-slate-300 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#1F2937]"
                  />
                </div>
              </div>
            </section>
          </>
        )}

        {/* Step 5: Live Inteqal Card Preview & Submission */}
        {wizardStep === 5 && (
          <>
            <section className="bg-[#FFFDF8] rounded-2xl border border-slate-300 shadow-xs p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <div className="flex items-center gap-2 text-base font-bold text-[#111827]">
                  <ImageIcon className="w-4 h-4 text-[#1F2937]" />
                  <span>Card Preview</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setWizardStep(2);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-300 bg-[#FAF7F0] text-xs font-semibold text-[#263238] hover:bg-[#EFECE2] cursor-pointer transition-colors"
                >
                  Change / Re-crop Photo
                </button>
              </div>

              {(() => {
                const resolvedRelation =
                  relationSelect === 'Other' ? customRelation.trim() : relationSelect;
                const previewAnnouncement: InteqalAnnouncement = {
                  id: editingAnnouncement?.id || 'preview-inteqal',
                  deceasedName: deceasedName.trim() || 'Marhoom / Marhooma',
                  fatherName: fatherName.trim() || 'Walid / Walida',
                  motherOrFatherName: fatherName.trim() || 'Walid / Walida',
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
              <section className="bg-[#FFFDF8] rounded-2xl border border-slate-300 shadow-xs p-5 sm:p-6 space-y-4 text-sm">
                <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-200">
                  <div className="flex items-center gap-2 text-base font-bold text-[#111827]">
                    <ShieldCheck className="w-4 h-4 text-[#1F2937]" />
                    <span>Update Inteqal Announcement</span>
                  </div>
                  <span className="text-xs font-mono-tabular font-semibold text-[#1F2937]">
                    {editingAnnouncement.paymentReference}
                  </span>
                </div>
              </section>
            ) : (
              <section className="bg-[#FFFDF8] rounded-2xl border border-slate-300 shadow-xs p-5 sm:p-6 space-y-4 text-sm">
                <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-200">
                  <div className="flex items-center gap-2 text-base font-bold text-[#111827]">
                    <ShieldCheck className="w-4 h-4 text-[#1F2937]" />
                    <span>
                      {canManageAll
                        ? 'Direct Admin Publishing'
                        : isVerifiedOrganizer
                        ? 'Verified Organizer · Admin Review'
                        : 'Urgent Admin Review & Submission'}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-[#111827] tabular-nums">
                    Free
                  </div>
                </div>

                <div className="rounded-xl bg-[#FAF7F0] border border-slate-200 p-3.5 flex items-start gap-2.5 text-xs text-[#4E5B61]">
                  {isVerifiedOrganizer || canManageAll ? (
                    <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                  ) : (
                    <Clock className="w-4 h-4 text-[#1F2937] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-semibold text-[#263238]">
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
                        ? `Verified Organizer badge ke saath aapki Inteqal listing Pending review mein jayegi (rozana max ${maxDailySubmissions} listings). Admin approval ke baad yeh live ho jayegi.`
                        : listingMode === 'paid'
                        ? 'Abhi sabhi Inteqal listings bilkul free hain. Urgent priority ke saath Pending queue mein bheja jayega.'
                        : 'Inteqal announcements ko Urgent priority ke saath Pending queue mein bheja jata hai. Approval ke baad yeh live ho jayega.'}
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
        <div className="bg-[#FFFDF8] rounded-2xl border border-slate-300 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs">
          <button
            type="button"
            disabled={submitting}
            onClick={handlePrevStep}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-[#FAF7F0] text-sm font-semibold text-[#263238] hover:bg-[#EFECE2] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors sm:order-1"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          {wizardStep < 5 ? (
            <button
              type="button"
              disabled={submitting}
              onClick={handleNextStep}
              className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#1F2937] text-white text-sm font-semibold hover:bg-[#111827] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs sm:order-2"
            >
              <span>Next</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitting || isDailyLimitReached}
              className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#1F2937] text-white text-sm font-semibold hover:bg-[#111827] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors shadow-xs sm:order-2"
            >
              <CheckCircle2 className="w-4 h-4" />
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

