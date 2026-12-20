import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  HeartHandshake,
  Image as ImageIcon,
  LocateFixed,
  MapPin,
  Search,
  Smartphone,
  X,
} from 'lucide-react';
import type {
  CityItem,
  CommunityNotification,
  DonationPurpose,
  DonationRecord,
  LanguageCode,
  PaymentMethod,
  PromotionalBanner,
  UserGender,
} from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import {
  addDaysToDateStr,
  getTodayDateStr,
  matchNearestIndianCity,
  MAX_EVENT_RADIUS_KM,
  sanitizeExternalBannerUrl,
} from '../utils/formatters';
import { UniversalImageUploader } from './UniversalImageUploader';

/* -------------------------------------------------------------------------- */
/* 1. Onboarding Modal (Post-Login Language & City Setup)                     */
/* -------------------------------------------------------------------------- */
export function OnboardingModal({
  initialName,
  initialEmail,
  initialMobileNumber = '',
  initialGender = 'prefer_not_to_say',
  initialCity = 'Mumbai',
  cities,
  currentLang,
  onComplete,
}: {
  initialName: string;
  initialEmail: string;
  initialMobileNumber?: string;
  initialGender?: UserGender;
  initialCity?: string;
  cities: CityItem[];
  currentLang: LanguageCode;
  onComplete: (data: {
    language: LanguageCode;
    displayName: string;
    mobileNumber: string;
    gender: UserGender;
    city: string;
  }) => Promise<void>;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [language, setLanguage] = useState<LanguageCode>(currentLang);
  const [displayName, setDisplayName] = useState(initialName);
  const [mobileNumber, setMobileNumber] = useState(initialMobileNumber);
  const [gender, setGender] = useState<UserGender>(initialGender);
  const [city, setCity] = useState(initialCity || 'Mumbai');
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);

  const t = TRANSLATIONS[language];

  const handleDetect = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCity(
          matchNearestIndianCity(
            pos.coords.latitude,
            pos.coords.longitude,
            cities.map((c) => c.name)
          )
        );
        setLocating(false);
      },
      () => setLocating(false),
      { timeout: 6000 }
    );
  };

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onComplete({
        language,
        displayName: displayName.trim() || initialName || 'Community Member',
        mobileNumber: mobileNumber.trim(),
        gender,
        city,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#043D2E]/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#FFFDF8] rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-[#BD984B]/45 space-y-6">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-[#755718] flex items-center gap-1.5">
            <span className="text-[#BD984B] text-[11px] leading-none" aria-hidden="true">♦</span>
            <span>{t.appName}</span>
          </div>
          <h2 className="text-xl font-bold text-[#075B45]">
            {step === 1 ? t.onboarding.chooseLanguage : t.onboarding.setupProfile}
          </h2>
          <p className="text-xs text-[#4E5B61]">{initialEmail}</p>
        </div>

        {step === 1 ? (
          <div className="space-y-4">
            <div className="space-y-2.5">
              {(
                [
                  { code: 'en', title: 'English', sub: 'Left-to-right · Mumbai & India' },
                  { code: 'hinglish', title: 'Hinglish', sub: 'Hindi in Roman script (LTR)' },
                  { code: 'hi', title: 'हिन्दी (Hindi)', sub: 'देवनागरी लिपि (LTR)' },
                  { code: 'ur', title: 'اردو (Urdu)', sub: 'دائیں سے بائیں (RTL) ترتیب' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguage(opt.code)}
                  className={`w-full p-4 rounded-2xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                    language === opt.code
                      ? 'border-[#075B45] bg-[#075B45]/8 ring-2 ring-[#075B45]/20'
                      : 'border-[#BD984B]/35 bg-[#FAF7F0] hover:bg-[#F2ECE0]'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-[#263238]">{opt.title}</div>
                    <div className="text-xs text-[#4E5B61] mt-0.5">{opt.sub}</div>
                  </div>
                  {language === opt.code && <Check className="w-5 h-5 text-[#075B45]" />}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="w-full min-h-[48px] rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] cursor-pointer transition-colors"
            >
              {t.actions.continue}
            </button>
          </div>
        ) : (
          <form onSubmit={handleFinish} className="space-y-4 text-sm">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#263238]">{t.profile.fullName}</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#263238]">{t.profile.mobile}</label>
              <input
                type="tel"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder="+91 98..."
                className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#263238]">{t.profile.gender}</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as UserGender)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45]"
              >
                <option value="male">{t.profile.male}</option>
                <option value="female">{t.profile.female}</option>
                <option value="prefer_not_to_say">{t.profile.preferNotToSay}</option>
              </select>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[#263238]">{t.onboarding.selectCity}</label>
                <button
                  type="button"
                  onClick={handleDetect}
                  disabled={locating}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#075B45] hover:underline cursor-pointer"
                >
                  <LocateFixed className="w-3.5 h-3.5 text-[#BD984B]" />
                  <span>{locating ? '...' : t.actions.detectLocation}</span>
                </button>
              </div>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45]"
              >
                {cities
                  .filter((c) => c.isActive)
                  .map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}, {c.state}
                    </option>
                  ))}
              </select>
            </div>

            <div className="pt-2 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="min-h-[46px] px-4 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-sm font-medium text-[#263238] hover:bg-[#F2ECE0] cursor-pointer transition-colors"
              >
                {t.actions.back}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 min-h-[46px] rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] cursor-pointer disabled:opacity-60 transition-colors"
              >
                {saving ? '...' : t.onboarding.completeSetup}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Location, GPS & Radius Bottom Sheet                                     */
/* -------------------------------------------------------------------------- */
export function CitySelectorModal({
  cities,
  selectedCity,
  locationMode = 'city',
  gpsCityName = null,
  radiusKm = MAX_EVENT_RADIUS_KM,
  lang,
  onSelectCity,
  onApplyLocation,
  onClose,
}: {
  cities: CityItem[];
  selectedCity: string;
  locationMode?: 'gps' | 'city';
  gpsCityName?: string | null;
  radiusKm?: number;
  lang: LanguageCode;
  onSelectCity?: (city: string) => void;
  onApplyLocation?: (config: {
    city: string;
    useGps: boolean;
    gpsCoords?: { lat: number; lng: number } | null;
    radiusKm: number;
  }) => void;
  onClose: () => void;
}) {
  const t = TRANSLATIONS[lang];
  const [query, setQuery] = useState('');
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [draftUseGps, setDraftUseGps] = useState<boolean>(locationMode === 'gps');
  const [draftCity, setDraftCity] = useState<string>(
    locationMode === 'gps' && gpsCityName ? gpsCityName : selectedCity || 'Mumbai'
  );
  const [draftGpsCoords, setDraftGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [draftRadiusKm, setDraftRadiusKm] = useState<number>(
    Math.min(200, Math.max(10, Number.isFinite(radiusKm) ? radiusKm : MAX_EVENT_RADIUS_KM))
  );

  const filtered = cities.filter(
    (c) =>
      c.isActive &&
      `${c.name} ${c.state} ${c.country}`.toLowerCase().includes(query.trim().toLowerCase())
  );

  const handleAutoDetect = () => {
    if (!navigator.geolocation) {
      setGpsError('Browser mein GPS available nahi hai. Neeche se city select karein.');
      return;
    }
    setLocating(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const matched = matchNearestIndianCity(
          pos.coords.latitude,
          pos.coords.longitude,
          cities.map((c) => c.name)
        );
        setDraftGpsCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setDraftCity(matched);
        setDraftUseGps(true);
        setLocating(false);
      },
      () => {
        setGpsError('Current GPS location detect nahi ho paya. City manually select karein.');
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 7000, maximumAge: 180000 }
    );
  };

  const handleApply = () => {
    if (onApplyLocation) {
      onApplyLocation({
        city: draftCity,
        useGps: draftUseGps,
        gpsCoords: draftUseGps ? draftGpsCoords : null,
        radiusKm: draftRadiusKm,
      });
    } else if (onSelectCity) {
      onSelectCity(draftCity);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#043D2E]/55 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="location-radius-sheet-title"
        className="bg-[#FFFDF8] w-full sm:max-w-md sm:rounded-3xl rounded-t-3xl p-5 sm:p-6 space-y-4 max-h-[88vh] flex flex-col border border-[#BD984B]/45 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 rounded-full bg-[#BD984B]/40 mx-auto -mt-1 sm:hidden" aria-hidden="true" />

        <div className="flex items-center justify-between gap-2">
          <h3
            id="location-radius-sheet-title"
            className="text-lg font-bold text-[#075B45] flex items-center gap-2"
          >
            <MapPin className="w-5 h-5 text-[#BD984B] shrink-0" />
            <span>{t.onboarding.selectCity}</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.actions.close}
            className="w-10 h-10 rounded-full hover:bg-[#F2ECE0] text-[#263238] flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Use Current GPS Button */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={handleAutoDetect}
            disabled={locating}
            className={`w-full min-h-[46px] px-4 py-2.5 rounded-2xl border text-sm font-semibold inline-flex items-center justify-between gap-3 cursor-pointer transition-colors disabled:opacity-60 ${
              draftUseGps
                ? 'border-[#075B45] bg-[#075B45]/10 text-[#075B45]'
                : 'border-[#BD984B]/45 bg-[#FAF7F0] text-[#075B45] hover:bg-[#F2ECE0]'
            }`}
          >
            <span className="inline-flex items-center gap-2.5 min-w-0">
              <LocateFixed className="w-4 h-4 text-[#BD984B] shrink-0" />
              <span className="truncate">
                {locating ? t.location.detectingGps : t.location.useCurrentGps}
              </span>
            </span>
            {draftUseGps && (
              <span className="text-xs font-bold text-[#075B45] shrink-0">
                {draftCity} · GPS
              </span>
            )}
          </button>
          {gpsError && (
            <p className="text-xs text-red-700 font-medium px-1">{gpsError}</p>
          )}
        </div>

        {/* Radius Slider (10 km to 200 km, default 72 km) */}
        <div className="p-3.5 rounded-2xl border border-[#BD984B]/35 bg-[#FAF7F0] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="location-radius-slider"
              className="text-xs font-bold text-[#263238]"
            >
              Search Radius
            </label>
            <span className="text-xs font-bold text-[#075B45] bg-[#FFFDF8] border border-[#BD984B]/40 px-2.5 py-0.5 rounded-lg tabular-nums">
              {draftRadiusKm} km
            </span>
          </div>
          <input
            id="location-radius-slider"
            type="range"
            min={10}
            max={200}
            step={1}
            value={draftRadiusKm}
            onChange={(e) => setDraftRadiusKm(Number(e.target.value))}
            className="w-full h-2 accent-[#075B45] cursor-pointer"
          />
          <div className="flex items-center justify-between text-[11px] font-medium text-[#4E5B61] tabular-nums">
            <span>10 km</span>
            <button
              type="button"
              data-compact-icon="true"
              onClick={() => setDraftRadiusKm(MAX_EVENT_RADIUS_KM)}
              className="text-[#075B45] hover:underline font-semibold cursor-pointer"
            >
              72 km (Default)
            </button>
            <span>200 km</span>
          </div>
        </div>

        {/* Search & City List */}
        <div className="relative">
          <Search className="w-4 h-4 text-[#755718] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Mumbai, Pune, Hyderabad..."
            className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-sm text-[#263238] focus:outline-none focus:border-[#075B45]"
          />
        </div>

        <div className="overflow-y-auto divide-y divide-[#BD984B]/20 flex-1 min-h-[150px] max-h-56 pr-0.5">
          {filtered.map((c) => {
            const isSelected =
              !draftUseGps && draftCity.toLowerCase() === c.name.toLowerCase();
            const isGpsMatched =
              draftUseGps && draftCity.toLowerCase() === c.name.toLowerCase();
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setDraftCity(c.name);
                  setDraftUseGps(false);
                }}
                className={`w-full py-3 px-3 flex items-center justify-between text-left rounded-xl cursor-pointer transition-colors ${
                  isSelected || isGpsMatched ? 'bg-[#075B45]/10' : 'hover:bg-[#FAF7F0]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <MapPin className="w-4 h-4 text-[#075B45] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#263238] truncate">
                      {c.name}
                    </div>
                    <div className="text-xs text-[#4E5B61] truncate">
                      {c.state}, {c.country}
                    </div>
                  </div>
                </div>
                {(isSelected || isGpsMatched) && (
                  <Check className="w-4 h-4 text-[#075B45] shrink-0" />
                )}
              </button>
            );
          })}
          {filtered.length === 0 && (
            <p className="text-xs text-[#4E5B61] text-center py-6">
              Koi city nahi mili.
            </p>
          )}
        </div>

        {/* Apply Footer */}
        <div className="pt-2 border-t border-[#BD984B]/25 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-4 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-sm font-semibold text-[#263238] hover:bg-[#F2ECE0] cursor-pointer transition-colors"
          >
            {t.actions.cancel}
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="flex-1 min-h-[46px] px-5 rounded-xl bg-[#075B45] hover:bg-[#054635] text-[#FAF7F0] text-sm font-semibold cursor-pointer transition-colors shadow-xs"
          >
            Apply ({draftCity} · {draftRadiusKm} km)
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Profile -> Donate Full-Page Screen                                      */
/* -------------------------------------------------------------------------- */
const DONATE_UPI_ID = '[YAHAN APNI UPI ID LIKHO]';
const DONATE_UPI_URL = `upi://pay?pa=${DONATE_UPI_ID}&pn=Shia%20Updates&cu=INR`;

export function SupportCommunityPage({
  lang,
  onBack,
  onDirtyChange,
}: {
  lang: LanguageCode;
  isSignedIn?: boolean;
  userName?: string;
  userDonations?: DonationRecord[];
  onRequireSignIn?: () => void;
  onSubmitDonation?: (input: {
    donorName: string;
    amountInr: number;
    purpose: DonationPurpose;
    paymentMethod: PaymentMethod;
  }) => Promise<DonationRecord>;
  onBack: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const t = TRANSLATIONS[lang];
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    onDirtyChange?.(false);
    return () => {
      onDirtyChange?.(false);
    };
  }, [onDirtyChange]);

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(DONATE_UPI_ID);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = DONATE_UPI_ID;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
      } finally {
        document.body.removeChild(textarea);
      }
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="max-w-lg mx-auto space-y-5 pb-8 sm:pb-6">
      <section className="bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 shadow-[0_2px_16px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-7 flex flex-col items-center text-center space-y-5">
        {/* Top Short Message */}
        <div className="space-y-2">
          <div className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-[#075B45]/10 border border-[#075B45]/20 text-[#075B45]">
            <HeartHandshake className="w-5 h-5" />
          </div>
          <p className="text-base sm:text-lg font-bold text-[#075B45] leading-snug">
            Is app ko chalaye rakhne mein madad karein.
          </p>
        </div>

        {/* Centered Large Crisp Square QR Code (Pure White Background, Uncropped WebP) */}
        <div className="w-64 h-64 sm:w-72 sm:h-72 aspect-square bg-white rounded-2xl border border-[#BD984B]/45 p-3 sm:p-4 shadow-xs flex items-center justify-center">
          <img
            src="/assets/donate-upi-qr.webp"
            alt="Shia Updates UPI QR Code"
            width={656}
            height={656}
            decoding="async"
            className="w-full h-full object-contain block [image-rendering:crisp-edges]"
          />
        </div>

        {/* UPI ID + Copy Button */}
        <div className="w-full space-y-2 text-left">
          <div className="text-xs font-semibold text-[#4E5B61] text-center">
            UPI ID
          </div>
          <div className="w-full rounded-2xl border border-[#BD984B]/45 bg-[#FAF7F0] p-2.5 pl-3.5 flex items-center justify-between gap-2.5">
            <span className="font-mono text-xs sm:text-sm font-semibold text-[#263238] select-all truncate">
              {DONATE_UPI_ID}
            </span>
            <button
              type="button"
              onClick={handleCopyUpi}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FFFDF8] border border-[#BD984B]/45 hover:border-[#075B45] text-xs sm:text-sm font-semibold text-[#075B45] inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-[#075B45]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-[#075B45]" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Mobile-Only Big Green Pay with UPI Button (Hidden on Desktop) */}
        <a
          href={DONATE_UPI_URL}
          className="md:hidden w-full min-h-[50px] px-6 py-3 rounded-xl bg-[#075B45] hover:bg-[#054635] text-[#FAF7F0] text-sm sm:text-base font-semibold inline-flex items-center justify-center gap-2.5 shadow-sm transition-colors"
        >
          <Smartphone className="w-5 h-5 shrink-0" />
          <span>Pay with UPI</span>
        </a>

        {/* Bottom Optional Note */}
        <p className="text-xs sm:text-sm text-[#4E5B61] leading-relaxed max-w-sm">
          Donation ke baad payment ka screenshot admin ko bhej sakte hain (optional).
        </p>
      </section>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#BD984B]/45 bg-[#FFFDF8] text-sm font-semibold text-[#263238] hover:bg-[#F2ECE0] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.actions.back}</span>
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Promote Your Business Full-Page Screen                                  */
/* -------------------------------------------------------------------------- */
export function PromoteBusinessPage({
  lang,
  isSignedIn,
  uid,
  cities,
  defaultCity,
  userBanners,
  onRequireSignIn,
  onSubmitAd,
  onBack,
  onDirtyChange,
}: {
  lang: LanguageCode;
  isSignedIn: boolean;
  uid: string;
  cities: CityItem[];
  defaultCity: string;
  userBanners: PromotionalBanner[];
  onRequireSignIn: () => void;
  onSubmitAd: (
    input: Omit<PromotionalBanner, 'id' | 'status' | 'clicks' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onBack: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const t = TRANSLATIONS[lang];
  const today = getTodayDateStr();

  const [businessName, setBusinessName] = useState('');
  const [businessCategory, setBusinessCategory] = useState('');
  const [contactDetails, setContactDetails] = useState('');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [desktopImageUrl, setDesktopImageUrl] = useState('');
  const [bannerFileName, setBannerFileName] = useState('');
  const [desktopBannerFileName, setDesktopBannerFileName] = useState('');
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [linkUrl, setLinkUrl] = useState('');
  const [city, setCity] = useState(defaultCity || 'Mumbai');
  const [startDate, setStartDate] = useState(today);
  const [durationDays, setDurationDays] = useState(14);
  const [submitting, setSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState(false);

  const isDirty = useMemo(() => {
    return Boolean(
      businessName.trim() ||
        businessCategory.trim() ||
        contactDetails.trim() ||
        title.trim() ||
        subtitle.trim() ||
        imageUrl ||
        desktopImageUrl ||
        linkUrl.trim() ||
        startDate !== today ||
        durationDays !== 14
    );
  }, [
    businessName,
    businessCategory,
    contactDetails,
    title,
    subtitle,
    imageUrl,
    desktopImageUrl,
    linkUrl,
    startDate,
    durationDays,
    today,
  ]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    return () => {
      onDirtyChange?.(false);
    };
  }, [onDirtyChange]);

  useEffect(() => {
    if (!isDirty || submitting) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty, submitting]);

  const handleClearBanner = () => {
    setImageUrl('');
    setBannerFileName('');
    setBannerError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    if (!imageUrl) {
      setBannerError(t.ads.bannerRequiredError);
      return;
    }
    let normalizedLinkUrl: string | undefined;
    if (linkUrl.trim()) {
      const safe = sanitizeExternalBannerUrl(linkUrl);
      if (!safe) {
        setBannerError(
          'Please enter a valid external URL (Website, Instagram, Facebook, or YouTube).'
        );
        return;
      }
      normalizedLinkUrl = safe;
    }
    setSubmitting(true);
    setSubmittedNotice(false);
    setBannerError(null);
    try {
      await onSubmitAd({
        title: title.trim() || businessName.trim(),
        subtitle: subtitle.trim(),
        type: 'sponsored',
        businessName: businessName.trim(),
        businessCategory: businessCategory.trim(),
        contactDetails: contactDetails.trim(),
        imageUrl,
        mobileImageUrl: imageUrl,
        ...(desktopImageUrl ? { desktopImageUrl } : {}),
        ...(normalizedLinkUrl ? { linkUrl: normalizedLinkUrl } : {}),
        city,
        startDate,
        endDate: addDaysToDateStr(startDate, durationDays),
        durationDays,
        placement: 'home_carousel',
        submittedByUid: uid,
      });
      setSubmittedNotice(true);
      setBusinessName('');
      setBusinessCategory('');
      setTitle('');
      setSubtitle('');
      setContactDetails('');
      setLinkUrl('');
      setStartDate(today);
      setDurationDays(14);
      setDesktopImageUrl('');
      setDesktopBannerFileName('');
      handleClearBanner();
      onDirtyChange?.(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : 'Unable to submit business promotion right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5 sm:space-y-6 pb-6 sm:pb-4">
      {/* Intro Banner */}
      <section className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-2">
        <div className="flex items-center gap-2.5 text-base sm:text-lg font-bold text-[#075B45]">
          <Building2 className="w-5 h-5 text-[#BD984B] shrink-0" />
          <span>{t.ads.title}</span>
        </div>
        <p className="text-xs sm:text-sm text-[#4E5B61] leading-relaxed">{t.ads.subtitle}</p>
      </section>

      {!isSignedIn && (
        <div className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/50 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)]">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[#075B45]">
              Sign in required to promote your business
            </h2>
            <p className="text-xs sm:text-sm text-[#4E5B61]">
              Please sign in with your verified account to submit a sponsored business banner for Admin approval.
            </p>
          </div>
          <button
            type="button"
            onClick={onRequireSignIn}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            {t.actions.loginOrSignup}
          </button>
        </div>
      )}

      {submittedNotice && (
        <div
          role="status"
          className="p-4 rounded-2xl bg-[#075B45]/10 border border-[#075B45]/25 text-[#075B45] text-xs sm:text-sm font-medium flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Advertisement request submitted for Admin approval.</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-6 text-sm">
        {/* Section 1: Business & Banner Details */}
        <section className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-[#075B45] pb-3 border-b border-[#BD984B]/25">
            <FileText className="w-4 h-4 text-[#BD984B]" />
            <span>Business & Campaign Details</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#263238]">
                {t.ads.businessName} *
              </label>
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#263238]">
                {t.ads.businessCategory} *
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={businessCategory}
                onChange={(e) => setBusinessCategory(e.target.value)}
                placeholder={t.ads.businessCategoryPlaceholder}
                className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label className="block text-xs font-semibold text-[#263238]">
                {t.ads.bannerTitle} *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label className="block text-xs font-semibold text-[#263238]">
                {t.ads.bannerSubtitle}
              </label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#263238]">
                {t.ads.contactDetails} *
              </label>
              <input
                type="text"
                required
                value={contactDetails}
                onChange={(e) => setContactDetails(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#263238]">
                {t.profile.city}
              </label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
              >
                {cities
                  .filter((c) => c.isActive)
                  .map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#263238]">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#263238]">
                {t.ads.duration}
              </label>
              <select
                value={durationDays}
                onChange={(e) => setDurationDays(Number(e.target.value))}
                className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
              >
                <option value={7}>7 Days</option>
                <option value={14}>14 Days</option>
                <option value={30}>30 Days</option>
              </select>
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label className="block text-xs font-semibold text-[#263238]">
                {t.ads.websiteLink}
              </label>
              <input
                type="text"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://instagram.com/... or https://yourwebsite.com"
                className="w-full h-11 px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
              />
            </div>
          </div>
        </section>

        {/* Section 2: Creative Banner Upload */}
        <section className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-[#075B45] pb-3 border-b border-[#BD984B]/25">
            <ImageIcon className="w-4 h-4 text-[#BD984B]" />
            <span>{t.ads.creativeBanner}</span>
          </div>

          <UniversalImageUploader
            preset="homeBannerMobile"
            targetWidth={1080}
            targetHeight={1080}
            aspectRatio={1}
            minSourceWidth={400}
            maxFileSizeMb={25}
            acceptedFormats={['image/png', 'image/jpeg', 'image/webp']}
            outputFormat="image/webp"
            compressionQuality={0.86}
            maxByteSize={148 * 1024}
            label={`${t.ads.creativeBanner} (1:1 Square · 1080×1080 WebP < 150 KB)`}
            required
            ctaLabel={t.ads.uploadBannerCta}
            changeLabel={t.ads.changeBanner}
            hint="Fixed 1:1 square crop (1080×1080 WebP under 150 KB)"
            value={imageUrl}
            fileName={bannerFileName}
            externalError={bannerError}
            onChange={(croppedUrl, meta) => {
              setImageUrl(croppedUrl);
              if (meta?.fileName) setBannerFileName(meta.fileName);
              setBannerError(null);
            }}
            onRemove={handleClearBanner}
          />

          <UniversalImageUploader
            preset="homeBannerDesktop"
            targetWidth={1200}
            targetHeight={600}
            aspectRatio={2}
            minSourceWidth={600}
            maxFileSizeMb={25}
            acceptedFormats={['image/png', 'image/jpeg', 'image/webp']}
            outputFormat="image/webp"
            compressionQuality={0.86}
            maxByteSize={148 * 1024}
            label="Desktop Banner (Optional · 2:1 WebP < 150 KB)"
            ctaLabel="Upload Optional 2:1 Desktop Banner"
            changeLabel="Change Desktop Banner"
            hint="Optional 2:1 wide banner for desktop/tablet. If omitted, the 1:1 banner is center-cropped automatically."
            value={desktopImageUrl}
            fileName={desktopBannerFileName}
            onChange={(croppedUrl, meta) => {
              setDesktopImageUrl(croppedUrl);
              if (meta?.fileName) setDesktopBannerFileName(meta.fileName);
            }}
            onRemove={() => {
              setDesktopImageUrl('');
              setDesktopBannerFileName('');
            }}
          />
        </section>

        {/* Footer Action Bar */}
        <section className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-4 sm:p-5 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[46px] px-5 py-2.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-sm font-semibold text-[#263238] hover:bg-[#F2ECE0] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.actions.back}</span>
          </button>

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[48px] sm:min-w-[260px] px-6 py-2.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] cursor-pointer disabled:opacity-60 transition-colors"
          >
            {submitting ? '...' : t.ads.submitRequest}
          </button>
        </section>
      </form>

      {userBanners.length > 0 && (
        <section className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-3">
          <div className="text-sm font-bold text-[#075B45] pb-2 border-b border-[#BD984B]/25">
            {t.ads.myRequests}
          </div>
          <div className="space-y-2.5">
            {userBanners.map((b) => (
              <div
                key={b.id}
                className="p-3.5 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/30 flex items-center justify-between gap-3 text-xs sm:text-sm"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-[#263238] truncate">{b.title}</div>
                  <div className="text-xs text-[#4E5B61]">
                    {b.city} · {b.startDate} to {b.endDate}
                  </div>
                </div>
                <span
                  className={`font-semibold shrink-0 ${
                    b.status === 'active'
                      ? 'text-[#075B45]'
                      : b.status === 'rejected'
                      ? 'text-red-700'
                      : 'text-[#755718]'
                  }`}
                >
                  {t.statusLabels[b.status]}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. Notifications Drawer / Modal                                            */
/* -------------------------------------------------------------------------- */
export function NotificationsModal({
  notifications,
  readIds,
  selectedCity,
  currentUid,
  onMarkRead,
  onClose,
}: {
  notifications: CommunityNotification[];
  readIds: Set<string>;
  selectedCity: string;
  currentUid?: string;
  onMarkRead: (id: string) => void;
  onClose: () => void;
}) {
  const relevant = notifications.filter(
    (n) =>
      Boolean(currentUid && n.targetUid === currentUid) ||
      !n.city ||
      n.city === 'All' ||
      n.city.toLowerCase() === selectedCity.toLowerCase()
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-[#043D2E]/55 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#FFFDF8] w-full sm:max-w-md sm:rounded-3xl rounded-t-3xl p-5 sm:p-6 max-h-[82vh] flex flex-col space-y-4 shadow-2xl border border-[#BD984B]/45"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#BD984B]" />
            <h2 className="text-lg font-bold text-[#075B45]">Notifications</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-10 h-10 rounded-full hover:bg-[#F2ECE0] text-[#263238] flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto space-y-2.5 flex-1">
          {relevant.length === 0 ? (
            <p className="text-sm text-[#4E5B61] py-8 text-center">
              No notifications yet.
            </p>
          ) : (
            relevant.map((n) => {
              const isRead = readIds.has(n.id);
              return (
                <div
                  key={n.id}
                  onClick={() => {
                    if (!isRead) onMarkRead(n.id);
                  }}
                  className={`p-3.5 rounded-2xl border transition-colors cursor-pointer ${
                    isRead
                      ? 'bg-[#FFFDF8] border-[#BD984B]/25 opacity-80'
                      : 'bg-[#FAF7F0] border-[#075B45]/35 shadow-xs'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#4E5B61] mb-1">
                    <span className="font-semibold text-[#075B45]">{n.city}</span>
                    <span className={!isRead ? 'font-semibold text-[#755718]' : ''}>
                      {isRead ? 'Read' : 'New'}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-[#263238]">{n.title}</div>
                  <p className="text-xs text-[#4E5B61] mt-1">{n.message}</p>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
