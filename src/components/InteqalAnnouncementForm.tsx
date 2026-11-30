import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  MapPin,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  type CityItem,
  type InteqalAnnouncement,
  type InteqalGender,
  type LanguageCode,
  type ParkingAvailability,
  type PaymentMethod,
} from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import type { InteqalEditableFields } from '../services/firestoreService';
import { getTodayDateStr } from '../utils/formatters';
import {
  computeInteqalExpiryMs,
  formatIstDateTimeLabel,
  normalizeTimeForInput,
} from '../utils/inteqalExpiry';
import { CategoryIcon } from './CategoryIcon';
import { DeceasedPersonDetailsSection } from './DeceasedPersonFields';
import { EventDeleteSection } from './EventDeleteSection';
import { GoogleMapsLocationPicker } from './GoogleMapsLocationPicker';
import { RestrictedDatePicker } from './RestrictedDatePicker';
import {
  getIstTodayDateStr,
  NON_FATEHA_PAST_DATE_ERROR,
  validateInteqalBurialDate,
} from '../utils/eventDateValidation';

const INTEQAL_LISTING_FEE_INR = 251;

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

interface InteqalAnnouncementFormProps {
  lang: LanguageCode;
  isSignedIn: boolean;
  uid: string;
  cities: CityItem[];
  defaultCity: string;
  defaultApplicantName?: string;
  defaultApplicantContact?: string;
  editingAnnouncement?: InteqalAnnouncement | null;
  canManageAll?: boolean;
  onBack: () => void;
  onBrowseInteqalSection: () => void;
  onRequireSignIn: () => void;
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

export function InteqalAnnouncementForm({
  lang,
  isSignedIn,
  uid,
  cities,
  defaultCity,
  defaultApplicantName = '',
  defaultApplicantContact = '',
  editingAnnouncement = null,
  canManageAll = false,
  onBack: _onBack,
  onBrowseInteqalSection: _onBrowseInteqalSection,
  onRequireSignIn,
  onSubmitInteqal,
  onUpdateInteqal,
  onDeleteInteqal,
  onPublished,
}: InteqalAnnouncementFormProps) {
  const t = TRANSLATIONS[lang];
  const today = getIstTodayDateStr();
  const isEditing = Boolean(editingAnnouncement);

  const initialRel = resolveInitialRelationState(editingAnnouncement?.applicantRelation);

  const [photoUrl, setPhotoUrl] = useState(editingAnnouncement?.photoUrl || '');

  const [deceasedName, setDeceasedName] = useState(editingAnnouncement?.deceasedName || '');
  const [fatherName, setFatherName] = useState(editingAnnouncement?.fatherName || '');
  const [age, setAge] = useState(editingAnnouncement?.age || '');
  const [birthDate, setBirthDate] = useState(editingAnnouncement?.birthDate || '');
  const [gender, setGender] = useState<InteqalGender | ''>(editingAnnouncement?.gender || '');
  const [burialDate, setBurialDate] = useState(editingAnnouncement?.burialDate || today);
  const [burialTime, setBurialTime] = useState(
    editingAnnouncement?.burialTime ? normalizeTimeForInput(editingAnnouncement.burialTime) : '14:00'
  );
  const [applicantName, setApplicantName] = useState(
    editingAnnouncement?.applicantName || defaultApplicantName
  );
  const [applicantContact, setApplicantContact] = useState(
    editingAnnouncement?.applicantContact || defaultApplicantContact
  );
  const [relationSelect, setRelationSelect] = useState<string>(initialRel.select);
  const [customRelation, setCustomRelation] = useState(initialRel.custom);
  const [graveyardName, setGraveyardName] = useState(editingAnnouncement?.graveyardName || '');
  const lastAutoGraveyardRef = useRef<string>('');
  const [city, setCity] = useState(editingAnnouncement?.city || '');
  const [graveyardLocation, setGraveyardLocation] = useState(
    editingAnnouncement?.graveyardLocation || ''
  );
  const [previewLat, setPreviewLat] = useState<number | undefined>(undefined);
  const [previewLng, setPreviewLng] = useState<number | undefined>(undefined);
  const [parkingAvailability, setParkingAvailability] = useState<ParkingAvailability | ''>(
    editingAnnouncement?.parkingAvailability || ''
  );
  const [condolenceNotice, setCondolenceNotice] = useState(
    editingAnnouncement?.condolenceNotice || ''
  );

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    editingAnnouncement?.paymentMethod || 'upi'
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deceasedValidationAttempted, setDeceasedValidationAttempted] = useState(false);

  useEffect(() => {
    if (!editingAnnouncement) return;
    const rel = resolveInitialRelationState(editingAnnouncement.applicantRelation);
    setPhotoUrl(editingAnnouncement.photoUrl || '');
    setDeceasedName(editingAnnouncement.deceasedName || '');
    setFatherName(editingAnnouncement.fatherName || '');
    setAge(editingAnnouncement.age || '');
    setBirthDate(editingAnnouncement.birthDate || '');
    setGender(editingAnnouncement.gender || '');
    setBurialDate(editingAnnouncement.burialDate || today);
    setBurialTime(normalizeTimeForInput(editingAnnouncement.burialTime || '14:00'));
    setApplicantName(editingAnnouncement.applicantName || defaultApplicantName);
    setApplicantContact(editingAnnouncement.applicantContact || defaultApplicantContact);
    setRelationSelect(rel.select);
    setCustomRelation(rel.custom);
    setGraveyardName(editingAnnouncement.graveyardName || '');
    lastAutoGraveyardRef.current = '';
    setCity(editingAnnouncement.city || '');
    setGraveyardLocation(editingAnnouncement.graveyardLocation || '');
    setPreviewLat(undefined);
    setPreviewLng(undefined);
    setParkingAvailability(editingAnnouncement.parkingAvailability || '');
    setCondolenceNotice(editingAnnouncement.condolenceNotice || '');
    setPaymentMethod(editingAnnouncement.paymentMethod || 'upi');
    setErrorMsg(null);
    setDeceasedValidationAttempted(false);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }

    const resolvedRelation =
      relationSelect === 'Other' ? customRelation.trim() : relationSelect;

    if (gender !== 'male' && gender !== 'female') {
      setDeceasedValidationAttempted(true);
      setErrorMsg(t.deceased.genderRequiredError);
      return;
    }
    if (deceasedName.trim().length < 2) {
      setDeceasedValidationAttempted(true);
      setErrorMsg(t.deceased.fullNameRequiredError);
      return;
    }
    if (fatherName.trim().length < 2) {
      setDeceasedValidationAttempted(true);
      setErrorMsg(t.deceased.fatherNameRequiredError);
      return;
    }
    const burialDateCheck = validateInteqalBurialDate(burialDate, getIstTodayDateStr());
    if (!burialDateCheck.valid) {
      setErrorMsg(burialDateCheck.error || NON_FATEHA_PAST_DATE_ERROR);
      return;
    }
    if (!burialTime.trim()) {
      setErrorMsg('Please specify the Namaz-e-Janaza time.');
      return;
    }
    if (previewExpiryMs === null) {
      setErrorMsg('Please enter a valid burial date and Namaz-e-Janaza time.');
      return;
    }
    if (applicantName.trim().length < 2 || applicantContact.trim().length < 6) {
      setErrorMsg('Please enter valid applicant name and contact number.');
      return;
    }
    if (resolvedRelation.length < 2) {
      setErrorMsg('Please specify the relation of applicant with the deceased person.');
      return;
    }
    if (graveyardName.trim().length < 2 || graveyardLocation.trim().length < 3 || city.trim().length < 2) {
      setErrorMsg('Please search and select the graveyard location on Google Maps or tap Auto Locate (GPS), and confirm the graveyard (Kabrastan) name.');
      return;
    }

    setSubmitting(true);
    try {
      const sharedEditablePayload: InteqalEditableFields = {
        deceasedName: deceasedName.trim(),
        fatherName: fatherName.trim(),
        ...(photoUrl ? { photoUrl } : {}),
        ...(age.trim() ? { age: age.trim() } : {}),
        ...(birthDate ? { birthDate } : {}),
        gender,
        burialDate,
        burialTime: burialTime.trim(),
        applicantName: applicantName.trim(),
        applicantContact: applicantContact.trim(),
        applicantRelation: resolvedRelation,
        requestNamazEWehshat: editingAnnouncement?.requestNamazEWehshat ?? true,
        graveyardName: graveyardName.trim(),
        graveyardLocation: graveyardLocation.trim(),
        city: city.trim() || 'Mumbai',
        ...(parkingAvailability ? { parkingAvailability } : {}),
        ...(condolenceNotice.trim() ? { condolenceNotice: condolenceNotice.trim() } : {}),
      };

      if (editingAnnouncement && onUpdateInteqal) {
        const updated = await onUpdateInteqal(editingAnnouncement.id, sharedEditablePayload);
        onPublished(updated);
      } else {
        const created = await onSubmitInteqal({
          ...sharedEditablePayload,
          paymentAmountInr: INTEQAL_LISTING_FEE_INR,
          paymentMethod,
          submittedByUid: uid,
        });
        onPublished(created);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEditing
          ? 'Unable to update Inteqal listing.'
          : 'Unable to publish Inteqal listing.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Dignified Emerald & Gold Banner */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#075B45] via-[#054635] to-[#043D2E] text-[#FAF7F0] rounded-2xl border border-[#BD984B]/45 px-5 py-4 shadow-sm">
        <div className="islamic-lattice-bg absolute inset-0 opacity-20 pointer-events-none" aria-hidden="true" />
        <div className="relative flex items-center gap-2.5 text-sm sm:text-base font-semibold text-[#BD984B]">
          <CategoryIcon iconName="grave" className="w-4 h-4 shrink-0" />
          <span>{t.inteqal.innaLillahi}</span>
        </div>
      </div>

      {!isSignedIn && (
        <div className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="text-xs sm:text-sm text-[#263238]">
            Please sign in with a verified account before completing payment to publish your announcement live.
          </div>
          <button
            type="button"
            onClick={onRequireSignIn}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#075B45] text-[#FAF7F0] text-xs sm:text-sm font-semibold hover:bg-[#054635] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            {t.actions.loginOrSignup}
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800 font-medium">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Deceased Person Details (Standardized 4-Field Sequence) */}
        <DeceasedPersonDetailsSection
          lang={lang}
          photoUrl={photoUrl}
          gender={gender}
          fullName={deceasedName}
          fatherName={fatherName}
          onChangePhoto={(url) => setPhotoUrl(url)}
          onRemovePhoto={() => setPhotoUrl('')}
          onChangeGender={(nextGender) => setGender(nextGender)}
          onChangeFullName={setDeceasedName}
          onChangeFatherName={setFatherName}
          photoMaxLength={BLUEPRINT_LIMITS.inteqalPhotoMax}
          maxNameLength={BLUEPRINT_LIMITS.inteqalNameMax}
          showValidationErrors={deceasedValidationAttempted}
          fullNameRequired
          compactRelationship
        />

        {/* Additional Deceased & Burial Timing Details */}
        <section className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2 text-base font-bold text-[#075B45] pb-3 border-b border-[#BD984B]/25">
            <User className="w-4 h-4 text-[#BD984B]" />
            <span>Age & Namaz-e-Janaza Timing</span>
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
                className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45]"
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
                className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45]"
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
                  className="w-full h-11 px-3 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45]"
                />
              </div>
            </div>
          </div>

          {previewExpiryMs !== null && (
            <div className="rounded-xl bg-[#075B45]/6 border border-[#075B45]/25 p-3.5 flex items-start gap-2.5 text-xs text-[#263238]">
              <Clock className="w-4 h-4 text-[#BD984B] shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-semibold text-[#075B45]">
                  Automatic Public Visibility Window (IST)
                </div>
                <p className="text-[#4E5B61] tabular-nums">
                  {previewExpiryMs > Date.now() ? (
                    <>
                      Visible publicly until{' '}
                      <span className="font-semibold text-[#263238]">{formatIstDateTimeLabel(previewExpiryMs)}</span>{' '}
                      (24 hours after the scheduled Namaz-e-Janaza).
                    </>
                  ) : (
                    <>
                      Scheduled expiry{' '}
                      <span className="font-semibold text-[#263238]">{formatIstDateTimeLabel(previewExpiryMs)}</span>{' '}
                      has already passed. Saving with this past schedule will keep it as Expired in
                      My Events; update to a newer date/time to restore public visibility.
                    </>
                  )}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Section 2: Bold Namaz-e-Wehshat-e-Qabr Request */}
        <section className="rounded-2xl border-2 border-[#075B45]/35 bg-[#075B45]/6 p-5 space-y-1.5">
          <div className="text-base sm:text-lg font-bold text-[#075B45]">
            {t.inteqal.namazEWehshatHeading}
          </div>
          <p className="text-xs sm:text-sm font-semibold text-[#263238] leading-relaxed">
            {t.inteqal.namazEWehshatBody}
          </p>
        </section>

        {/* Section 3: Graveyard (Kabrastan) & Location */}
        <section className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4 text-sm">
          <div className="flex items-center gap-2 text-base font-bold text-[#075B45] pb-3 border-b border-[#BD984B]/25">
            <MapPin className="w-4 h-4 text-[#BD984B]" />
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
              className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#263238]">
              {t.details.parkingLabel} (Optional)
            </label>
            <select
              value={parkingAvailability}
              onChange={(e) => setParkingAvailability(e.target.value as ParkingAvailability | '')}
              className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45]"
            >
              <option value="">Select Parking Availability (Optional)</option>
              <option value="two_wheeler">{t.details.parkingTwoWheeler}</option>
              <option value="two_and_four_wheeler">{t.details.parkingBoth}</option>
              <option value="not_available">{t.details.parkingNotAvailable}</option>
            </select>
          </div>
        </section>

        {/* Section 4: Applicant Details & Condolence Notice */}
        <section className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4 text-sm">
          <div className="flex items-center gap-2 text-base font-bold text-[#075B45] pb-3 border-b border-[#BD984B]/25">
            <Phone className="w-4 h-4 text-[#BD984B]" />
            <span>Applicant Details & Condolence Notice</span>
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
                className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45]"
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
                className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45]"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label className="block text-xs font-semibold text-[#263238]">
                {t.inteqal.applicantRelation} *
              </label>
              <select
                value={relationSelect}
                onChange={(e) => setRelationSelect(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45]"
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
                  className="mt-2 w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45]"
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
                className="w-full p-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45]"
              />
            </div>
          </div>
        </section>

        {/* Section 5: Payment / Save Section */}
        {isEditing && editingAnnouncement ? (
          <section className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4 text-sm">
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#BD984B]/25">
              <div className="flex items-center gap-2 text-base font-bold text-[#075B45]">
                <ShieldCheck className="w-4 h-4 text-[#BD984B]" />
                <span>Listing Record & Visibility Update</span>
              </div>
              <span className="text-xs font-mono-tabular font-semibold text-[#075B45]">
                {editingAnnouncement.paymentReference}
              </span>
            </div>

            <div className="rounded-xl bg-[#FAF7F0] border border-[#BD984B]/35 p-3.5 text-xs text-[#4E5B61] space-y-1">
              <div className="font-semibold text-[#263238]">
                Listing fee already paid (₹{editingAnnouncement.paymentAmountInr} ·{' '}
                {editingAnnouncement.paymentMethod.toUpperCase()})
              </div>
              <p>
                Editing updates this existing Inteqal listing directly without creating a duplicate or
                charging another fee.
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[50px] rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{submitting ? '...' : t.actions.save}</span>
            </button>
          </section>
        ) : (
          <section className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4 text-sm">
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#BD984B]/25">
              <div className="flex items-center gap-2 text-base font-bold text-[#075B45]">
                <CreditCard className="w-4 h-4 text-[#BD984B]" />
                <span>{t.inteqal.paymentSectionTitle}</span>
              </div>
              <div className="text-lg font-bold text-[#075B45] tabular-nums">
                ₹{INTEQAL_LISTING_FEE_INR}
              </div>
            </div>

            <div className="rounded-xl bg-[#FAF7F0] border border-[#BD984B]/35 p-3.5 flex items-start gap-2.5 text-xs text-[#4E5B61]">
              <ShieldCheck className="w-4 h-4 text-[#075B45] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-[#263238]">{t.inteqal.listingFeeLabel}: ₹{INTEQAL_LISTING_FEE_INR}</div>
                <p className="mt-0.5">{t.inteqal.listingFeeNote}</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#263238]">
                {t.donation.methodLabel}
              </label>
              <div className="grid grid-cols-3 gap-2">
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
                    onClick={() => setPaymentMethod(m.id)}
                    className={`h-11 rounded-xl border text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                      paymentMethod === m.id
                        ? 'bg-[#075B45] text-[#FAF7F0] border-[#075B45]'
                        : 'bg-[#FAF7F0] border-[#BD984B]/40 text-[#263238] hover:border-[#075B45]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[50px] rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {submitting
                  ? '...'
                  : `${t.inteqal.payAndPublish} · ₹${INTEQAL_LISTING_FEE_INR}`}
              </span>
            </button>
          </section>
        )}
      </form>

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
    </div>
  );
}
