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
  formatReadableDate,
  getTodayDateStr,
  matchNearestIndianCity,
  MAX_EVENT_RADIUS_KM,
} from '../utils/formatters';
import {
  ALL_CITIES_VALUE,
  calculatePromotionPriceInr,
  computePromotionEndDate,
  getEffectiveBannerStatus,
  isValidPhone10Digits,
  normalizePhone10Digits,
  PROMOTION_BANNER_MAX_BYTES,
  PROMOTION_BRAND_MAX_LEN,
  PROMOTION_DURATION_OPTIONS,
  PROMOTION_TAGLINE_MAX_LEN,
  resolveBannerBrandName,
  sanitizeHttpsPromotionUrl,
} from '../utils/promotionHelpers';
import { SponsoredBannerCard } from './SponsoredBannerCard';
import { UniversalImageUploader } from './UniversalImageUploader';
import { Badge, Button, Card, Heading, Icon, Text } from './ui';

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
    <div className="fixed inset-0 z-50 bg-primary-deep/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-surface rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-accent/45 space-y-6">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-accent-ink flex items-center gap-1.5">
            <span className="text-accent text-xs leading-none" aria-hidden="true">♦</span>
            <span>{t.appName}</span>
          </div>
          <h2 className="text-xl font-bold text-primary">
            {step === 1 ? t.onboarding.chooseLanguage : t.onboarding.setupProfile}
          </h2>
          <p className="text-xs text-text-secondary">{initialEmail}</p>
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
                      ? 'border-primary bg-primary/8 ring-2 ring-primary/20'
                      : 'border-accent/35 bg-bg hover:bg-surface-subtle'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-text-primary">{opt.title}</div>
                    <div className="text-xs text-text-secondary mt-0.5">{opt.sub}</div>
                  </div>
                  {language === opt.code && <Icon icon={Check} size="md" className="text-primary" />}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="w-full min-h-[48px] rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover cursor-pointer transition-colors"
            >
              {t.actions.continue}
            </button>
          </div>
        ) : (
          <form onSubmit={handleFinish} className="space-y-4 text-sm">
            <div className="space-y-1">
              <label className="text-sm font-semibold text-text-primary">{t.profile.fullName}</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full min-h-12 px-3.5 rounded-xl border border-accent/45 bg-bg text-text-primary focus:outline-none focus:border-primary"
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm font-semibold text-text-primary">{t.profile.mobile}</label>
              <input
                type="tel"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder="+91 98..."
                className="w-full min-h-12 px-3.5 rounded-xl border border-accent/45 bg-bg text-text-primary focus:outline-none focus:border-primary"
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm font-semibold text-text-primary">{t.profile.gender}</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as UserGender)}
                className="w-full min-h-12 px-3.5 rounded-xl border border-accent/45 bg-bg text-text-primary focus:outline-none focus:border-primary"
              >
                <option value="male">{t.profile.male}</option>
                <option value="female">{t.profile.female}</option>
                <option value="prefer_not_to_say">{t.profile.preferNotToSay}</option>
              </select>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-sm font-semibold text-text-primary">{t.onboarding.selectCity}</label>
                <button
                  type="button"
                  onClick={handleDetect}
                  disabled={locating}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  <Icon icon={LocateFixed} size="sm" className="text-accent" />
                  <span>{locating ? '...' : t.actions.detectLocation}</span>
                </button>
              </div>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full min-h-12 px-3.5 rounded-xl border border-accent/45 bg-bg text-text-primary focus:outline-none focus:border-primary"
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
                className="min-h-[46px] px-4 rounded-xl border border-accent/45 bg-bg text-sm font-medium text-text-primary hover:bg-surface-subtle cursor-pointer transition-colors"
              >
                {t.actions.back}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 min-h-[46px] rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover cursor-pointer disabled:opacity-60 transition-colors"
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
      setGpsError(t.profileUi.gpsUnavailable);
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
        setGpsError(t.profileUi.gpsDetectFailed);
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
      className="fixed inset-0 z-50 bg-primary-deep/55 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="location-radius-sheet-title"
        className="bg-surface w-full sm:max-w-md sm:rounded-3xl rounded-t-3xl p-5 sm:p-6 space-y-4 max-h-[88vh] flex flex-col border border-accent/45 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 rounded-full bg-accent/40 mx-auto -mt-1 sm:hidden" aria-hidden="true" />

        <div className="flex items-center justify-between gap-2">
          <h3
            id="location-radius-sheet-title"
            className="text-lg font-bold text-primary flex items-center gap-2"
          >
            <Icon icon={MapPin} size="md" className="text-accent" />
            <span>{t.onboarding.selectCity}</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.actions.close}
            className="w-10 h-10 rounded-full hover:bg-surface-subtle text-text-primary flex items-center justify-center cursor-pointer transition-colors"
          >
            <Icon icon={X} size="md" />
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
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-accent/45 bg-bg text-primary hover:bg-surface-subtle'
            }`}
          >
            <span className="inline-flex items-center gap-2.5 min-w-0">
              <Icon icon={LocateFixed} size="sm" className="text-accent" />
              <span className="truncate">
                {locating ? t.location.detectingGps : t.location.useCurrentGps}
              </span>
            </span>
            {draftUseGps && (
              <span className="text-xs font-bold text-primary shrink-0">
                {draftCity} · GPS
              </span>
            )}
          </button>
          {gpsError && (
            <p className="text-xs text-red-700 font-medium px-1">{gpsError}</p>
          )}
        </div>

        {/* Radius Slider (10 km to 200 km, default 72 km) */}
        <div className="p-3.5 rounded-2xl border border-accent/35 bg-bg space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="location-radius-slider"
              className="text-sm font-bold text-text-primary"
            >
              Search Radius
            </label>
            <span className="text-xs font-bold text-primary bg-surface border border-accent/40 px-2.5 py-0.5 rounded-lg tabular-nums">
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
            className="w-full h-2 accent-primary cursor-pointer"
          />
          <div className="flex items-center justify-between text-xs font-medium text-text-secondary tabular-nums">
            <span>10 km</span>
            <button
              type="button"
              data-compact-icon="true"
              onClick={() => setDraftRadiusKm(MAX_EVENT_RADIUS_KM)}
              className="text-primary hover:underline font-semibold cursor-pointer"
            >
              72 km (Default)
            </button>
            <span>200 km</span>
          </div>
        </div>

        {/* Search & City List */}
        <div className="relative">
          <Icon icon={Search} size="sm" className="text-accent-ink absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Mumbai, Pune, Hyderabad..."
            className="w-full min-h-12 pl-9 pr-3 rounded-xl border border-accent/45 bg-bg text-base text-text-primary focus:outline-none focus:border-primary"
          />
        </div>

        <div className="overflow-y-auto divide-y divide-accent/20 flex-1 min-h-[150px] max-h-56 pr-0.5">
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
                  isSelected || isGpsMatched ? 'bg-primary/10' : 'hover:bg-bg'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon icon={MapPin} size="sm" className="text-primary" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-text-primary truncate">
                      {c.name}
                    </div>
                    <div className="text-xs text-text-secondary truncate">
                      {c.state}, {c.country}
                    </div>
                  </div>
                </div>
                {(isSelected || isGpsMatched) && (
                  <Icon icon={Check} size="sm" className="text-primary" />
                )}
              </button>
            );
          })}
          {filtered.length === 0 && (
            <p className="text-xs text-text-secondary text-center py-6">
              {t.profileUi.noCityFound}
            </p>
          )}
        </div>

        {/* Apply Footer */}
        <div className="pt-2 border-t border-accent/25 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-4 rounded-xl border border-accent/45 bg-bg text-sm font-semibold text-text-primary hover:bg-surface-subtle cursor-pointer transition-colors"
          >
            {t.actions.cancel}
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="flex-1 min-h-[46px] px-5 rounded-xl bg-primary hover:bg-primary-hover text-bg text-sm font-semibold cursor-pointer transition-colors shadow-xs"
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
      <section className="bg-surface rounded-3xl border border-accent/40 shadow-[0_2px_16px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-7 flex flex-col items-center text-center space-y-5">
        {/* Top Short Message */}
        <div className="space-y-2">
          <div className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-primary/10 border border-primary/20 text-primary">
            <Icon icon={HeartHandshake} size="md" />
          </div>
          <p className="text-base sm:text-lg font-bold text-primary leading-snug">
            {t.profileUi.donateSubtitle}
          </p>
        </div>

        {/* Centered Large Crisp Square QR Code (Pure White Background, Uncropped WebP) */}
        <div className="w-64 h-64 sm:w-72 sm:h-72 aspect-square bg-white rounded-2xl border border-accent/45 p-3 sm:p-4 shadow-xs flex items-center justify-center">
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
          <div className="text-xs font-semibold text-text-secondary text-center">
            UPI ID
          </div>
          <div className="w-full rounded-2xl border border-accent/45 bg-bg p-2.5 pl-3.5 flex items-center justify-between gap-2.5">
            <span className="font-mono text-xs sm:text-sm font-semibold text-text-primary select-all truncate">
              {DONATE_UPI_ID}
            </span>
            <button
              type="button"
              onClick={handleCopyUpi}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-surface border border-accent/45 hover:border-primary text-xs sm:text-sm font-semibold text-primary inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Icon icon={Check} size="sm" className="text-primary" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Icon icon={Copy} size="sm" className="text-primary" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Mobile-Only Big Green Pay with UPI Button (Hidden on Desktop) */}
        <a
          href={DONATE_UPI_URL}
          className="md:hidden w-full min-h-[50px] px-6 py-3 rounded-xl bg-primary hover:bg-primary-hover text-bg text-sm sm:text-base font-semibold inline-flex items-center justify-center gap-2.5 shadow-sm transition-colors"
        >
          <Icon icon={Smartphone} size="md" />
          <span>Pay with UPI</span>
        </a>

        {/* Bottom Optional Note */}
        <p className="text-xs sm:text-sm text-text-secondary leading-relaxed max-w-sm">
          {t.profileUi.donateScreenshotHint}
        </p>
      </section>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-5 py-2.5 rounded-xl border border-accent/45 bg-surface text-sm font-semibold text-text-primary hover:bg-surface-subtle inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          <Icon icon={ArrowLeft} size="sm" />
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
    input: Omit<PromotionalBanner, 'id' | 'status' | 'clicks' | 'createdAt' | 'updatedAt'> & {
      contactPhone?: string;
    }
  ) => Promise<void>;
  onBack: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const t = TRANSLATIONS[lang];
  const today = getTodayDateStr();
  const initialCity = defaultCity && defaultCity.trim() ? defaultCity.trim() : 'Mumbai';

  const [brandName, setBrandName] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [bannerFileName, setBannerFileName] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [city, setCity] = useState(initialCity);
  const [startDate, setStartDate] = useState(today);
  const [durationDays, setDurationDays] = useState<number>(7);
  const [contactPhone, setContactPhone] = useState('');
  const [tagline, setTagline] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState(false);

  const computedEndDate = useMemo(
    () => computePromotionEndDate(startDate, durationDays),
    [startDate, durationDays]
  );

  const computedPriceInr = useMemo(
    () => calculatePromotionPriceInr(durationDays, city),
    [durationDays, city]
  );

  const activeCityOptions = useMemo(() => {
    const names = cities.filter((c) => c.isActive).map((c) => c.name);
    if (!names.some((n) => n.toLowerCase() === 'mumbai')) {
      names.unshift('Mumbai');
    }
    return names;
  }, [cities]);

  const isDirty = useMemo(() => {
    return Boolean(
      brandName.trim() ||
        imageUrl ||
        linkUrl.trim() ||
        city !== initialCity ||
        startDate !== today ||
        durationDays !== 7 ||
        contactPhone.trim() ||
        tagline.trim()
    );
  }, [brandName, imageUrl, linkUrl, city, initialCity, startDate, durationDays, contactPhone, tagline, today]);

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
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }

    const cleanBrand = brandName.trim().slice(0, PROMOTION_BRAND_MAX_LEN);
    if (!cleanBrand) {
      setFormError(t.ads.brandNameRequiredError);
      return;
    }
    if (!imageUrl) {
      setFormError(t.ads.bannerRequiredError);
      return;
    }
    const safeLink = sanitizeHttpsPromotionUrl(linkUrl);
    if (!safeLink) {
      setFormError(t.ads.linkHttpsError);
      return;
    }
    if (!startDate || startDate < today) {
      setFormError(t.ads.startDateError);
      return;
    }
    const cleanPhone = normalizePhone10Digits(contactPhone);
    if (!isValidPhone10Digits(cleanPhone)) {
      setFormError(t.ads.contactPhoneError);
      return;
    }
    const cleanTagline = tagline.replace(/\s+/g, ' ').trim().slice(0, PROMOTION_TAGLINE_MAX_LEN);

    setSubmitting(true);
    setSubmittedNotice(false);
    setFormError(null);
    try {
      await onSubmitAd({
        title: cleanBrand,
        businessName: cleanBrand,
        ...(cleanTagline ? { tagline: cleanTagline } : {}),
        type: 'sponsored',
        imageUrl,
        mobileImageUrl: imageUrl,
        linkUrl: safeLink,
        city,
        startDate,
        endDate: computedEndDate,
        durationDays,
        priceInr: computedPriceInr,
        paymentStatus: 'pending',
        placement: 'home_carousel',
        submittedByUid: uid,
        contactPhone: cleanPhone,
      });
      setSubmittedNotice(true);
      setBrandName('');
      setLinkUrl('');
      setCity(initialCity);
      setStartDate(today);
      setDurationDays(7);
      setContactPhone('');
      setTagline('');
      handleClearBanner();
      onDirtyChange?.(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to submit business promotion right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-8">
      {/* Header */}
      <Card as="section" className="space-y-2">
        <div className="flex items-center gap-2">
          <Icon icon={Building2} size="md" className="text-primary" />
          <Heading level={1} tone="primary">
            {t.ads.title}
          </Heading>
        </div>
        <Text variant="label">{t.ads.subtitle}</Text>
      </Card>

      {!isSignedIn && (
        <Card className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-accent/50">
          <div className="space-y-1">
            <Heading level={3} tone="primary">
              {t.actions.loginOrSignup}
            </Heading>
            <Text variant="label">{t.ads.subtitle}</Text>
          </div>
          <Button variant="primary" onClick={onRequireSignIn} className="whitespace-nowrap shrink-0">
            {t.actions.loginOrSignup}
          </Button>
        </Card>
      )}

      {submittedNotice && (
        <div
          role="status"
          className="p-4 rounded-2xl bg-primary/10 border border-primary/25 text-primary flex items-center gap-2"
        >
          <Icon icon={CheckCircle2} size="md" />
          <Text variant="body" tone="primary" className="font-medium">
            {t.ads.submittedSuccess}
          </Text>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-danger/10 border border-danger/30 text-danger flex items-start gap-2"
        >
          <Icon icon={FileText} size="md" className="mt-0.5" />
          <Text variant="label" tone="danger">
            {formError}
          </Text>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Form fields (strictly 8 fields) */}
        <div className="lg:col-span-7 space-y-6">
          <Card as="section" className="space-y-5">
            <div className="flex items-center gap-2 pb-3 border-b border-border">
              <Icon icon={FileText} size="md" className="text-primary" />
              <Heading level={2} tone="primary">
                {t.ads.summaryTitle}
              </Heading>
            </div>

            {/* 1. Brand Name (required, max 40 chars) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Text variant="label" as="label" htmlFor="promo-brand-name" tone="default" className="font-semibold">
                  {t.ads.brandName} *
                </Text>
                <Text variant="caption">
                  {brandName.length}/{PROMOTION_BRAND_MAX_LEN}
                </Text>
              </div>
              <input
                id="promo-brand-name"
                type="text"
                required
                maxLength={PROMOTION_BRAND_MAX_LEN}
                value={brandName}
                onChange={(e) => {
                  setBrandName(e.target.value.slice(0, PROMOTION_BRAND_MAX_LEN));
                  setFormError(null);
                }}
                placeholder={t.ads.brandNamePlaceholder}
                className="w-full min-h-12 px-3.5 rounded-xl border border-border bg-bg ds-body text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
            </div>

            {/* 2. Tagline (optional, max 60 chars, single line) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Text variant="label" as="label" htmlFor="promo-tagline" tone="default" className="font-semibold">
                  {t.ads.tagline}
                </Text>
                <Text variant="caption">
                  {tagline.length}/{PROMOTION_TAGLINE_MAX_LEN}
                </Text>
              </div>
              <input
                id="promo-tagline"
                type="text"
                maxLength={PROMOTION_TAGLINE_MAX_LEN}
                value={tagline}
                onChange={(e) =>
                  setTagline(e.target.value.replace(/[\r\n]+/g, ' ').slice(0, PROMOTION_TAGLINE_MAX_LEN))
                }
                placeholder={t.ads.taglinePlaceholder}
                className="w-full min-h-12 px-3.5 rounded-xl border border-border bg-bg ds-body text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
            </div>

            {/* 3. Link (required, https:// only) */}
            <div className="space-y-1.5">
              <Text variant="label" as="label" htmlFor="promo-link" tone="default" className="block font-semibold">
                {t.ads.linkLabel} *
              </Text>
              <input
                id="promo-link"
                type="url"
                required
                value={linkUrl}
                onChange={(e) => {
                  setLinkUrl(e.target.value);
                  setFormError(null);
                }}
                placeholder={t.ads.linkPlaceholder}
                className="w-full min-h-12 px-3.5 rounded-xl border border-border bg-bg ds-body text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
              <Text variant="caption">{t.ads.linkHttpsError.replace('Please enter a valid ', 'Accepted: ')}</Text>
            </div>

            {/* 4. City (default Mumbai, or All cities) & 5. Start Date & 6. Duration */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Text variant="label" as="label" htmlFor="promo-city" tone="default" className="block font-semibold">
                  {t.ads.cityLabel} *
                </Text>
                <select
                  id="promo-city"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full min-h-12 px-3.5 rounded-xl border border-border bg-bg ds-body text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                >
                  <option value={ALL_CITIES_VALUE}>{t.ads.allCities}</option>
                  {activeCityOptions.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Text variant="label" as="label" htmlFor="promo-start-date" tone="default" className="block font-semibold">
                  {t.ads.startDate} *
                </Text>
                <input
                  id="promo-start-date"
                  type="date"
                  required
                  min={today}
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setFormError(null);
                  }}
                  className="w-full min-h-12 px-3.5 rounded-xl border border-border bg-bg ds-body text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
              </div>
            </div>

            {/* Duration selector (7, 15, or 30 days) */}
            <div className="space-y-2">
              <Text variant="label" tone="default" className="block font-semibold">
                {t.ads.duration} *
              </Text>
              <div className="grid grid-cols-3 gap-2.5">
                {PROMOTION_DURATION_OPTIONS.map((days) => {
                  const selected = durationDays === days;
                  return (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setDurationDays(days)}
                      aria-pressed={selected}
                      className={`min-h-12 px-3 rounded-xl border ds-label font-semibold cursor-pointer transition-colors ${
                        selected
                          ? 'bg-primary text-bg border-primary'
                          : 'bg-bg text-text-primary border-border hover:bg-surface-subtle'
                      }`}
                    >
                      {days} {t.ads.durationOptionDays}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 7. Contact Phone (required, 10 digits, private) */}
            <div className="space-y-1.5">
              <Text variant="label" as="label" htmlFor="promo-phone" tone="default" className="block font-semibold">
                {t.ads.contactPhone} *
              </Text>
              <input
                id="promo-phone"
                type="tel"
                inputMode="numeric"
                required
                pattern="[0-9]{10}"
                maxLength={10}
                value={contactPhone}
                onChange={(e) => {
                  setContactPhone(normalizePhone10Digits(e.target.value));
                  setFormError(null);
                }}
                placeholder={t.ads.contactPhonePlaceholder}
                className="w-full min-h-12 px-3.5 rounded-xl border border-border bg-bg ds-body text-text-primary tabular-nums focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
              <Text variant="caption">{t.ads.contactPhoneHint}</Text>
            </div>
          </Card>

          {/* 8. Banner Image (required, 1:1 square, 1080x1080, WebP < 150 KB) */}
          <Card as="section" className="space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-border">
              <Icon icon={ImageIcon} size="md" className="text-primary" />
              <Heading level={2} tone="primary">
                {t.ads.bannerImage} *
              </Heading>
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
              maxByteSize={PROMOTION_BANNER_MAX_BYTES}
              label={t.ads.creativeBanner}
              required
              ctaLabel={t.ads.bannerUploadCta}
              changeLabel={t.ads.bannerChangeCta}
              hint={t.ads.bannerHint}
              value={imageUrl}
              fileName={bannerFileName}
              externalError={null}
              onChange={(croppedUrl, meta) => {
                setImageUrl(croppedUrl);
                if (meta?.fileName) setBannerFileName(meta.fileName);
                setFormError(null);
              }}
              onRemove={handleClearBanner}
            />
          </Card>
        </div>

        {/* Right: Live Home Preview + Read-Only Price & Dates Summary */}
        <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-20">
          <Card as="section" className="space-y-4">
            <div className="space-y-1">
              <Heading level={2} tone="primary">
                {t.ads.livePreviewTitle}
              </Heading>
              <Text variant="caption">{t.ads.livePreviewHint}</Text>
            </div>

            <div className="max-w-[22rem] mx-auto">
              <SponsoredBannerCard
                preview
                imageUrl={imageUrl}
                brandName={brandName}
                tagline={tagline}
                sponsoredLabel={t.home.sponsored}
                placeholderTitle={t.ads.brandName}
                placeholderSubtitle={t.ads.bannerHint}
                hasLink={Boolean(sanitizeHttpsPromotionUrl(linkUrl))}
              />
            </div>
          </Card>

          <Card as="section" className="space-y-3 border-accent/45">
            <Heading level={3} tone="primary">
              {t.ads.summaryTitle}
            </Heading>

            <div className="space-y-2.5 pt-2 border-t border-border">
              <div className="flex items-center justify-between gap-3">
                <Text variant="label">{t.ads.startDate}</Text>
                <Text variant="value" className="tabular-nums">
                  {formatReadableDate(startDate, lang)}
                </Text>
              </div>
              <div className="flex items-center justify-between gap-3">
                <Text variant="label">{t.ads.endDate}</Text>
                <Text variant="value" className="tabular-nums">
                  {formatReadableDate(computedEndDate, lang)}
                </Text>
              </div>
              <div className="flex items-center justify-between gap-3">
                <Text variant="label">{t.ads.cityLabel}</Text>
                <Text variant="value">{city}</Text>
              </div>
              <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-border">
                <Text variant="label" tone="default" className="font-semibold">
                  {t.ads.totalPrice}
                </Text>
                <Heading level={2} tone="primary" className="tabular-nums">
                  ₹{computedPriceInr.toLocaleString('en-IN')}
                </Heading>
              </div>
              <Text variant="caption">{t.ads.priceReadOnlyNote}</Text>
            </div>
          </Card>

          <div className="flex flex-col-reverse sm:flex-row gap-3">
            <Button variant="secondary" onClick={onBack} icon={ArrowLeft} className="sm:flex-1">
              {t.actions.back}
            </Button>
            <Button type="submit" variant="primary" disabled={submitting} className="sm:flex-[2]">
              {submitting ? t.ads.submitting : t.ads.submitRequest}
            </Button>
          </div>
        </div>
      </form>

      {userBanners.length > 0 && (
        <Card as="section" className="space-y-3">
          <div className="pb-2 border-b border-border">
            <Heading level={2} tone="primary">
              {t.ads.myRequests}
            </Heading>
          </div>
          <div className="space-y-2.5">
            {userBanners.map((b) => {
              const effectiveStatus = getEffectiveBannerStatus(b, today);
              const badgeTone =
                effectiveStatus === 'active'
                  ? 'primary'
                  : effectiveStatus === 'rejected'
                  ? 'danger'
                  : effectiveStatus === 'expired'
                  ? 'muted'
                  : 'accent';
              return (
                <div
                  key={b.id}
                  className="p-3.5 rounded-xl bg-bg border border-border flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <Text variant="value" className="truncate">
                      {resolveBannerBrandName(b)}
                    </Text>
                    <Text variant="caption" className="tabular-nums">
                      {b.city} · {b.startDate} – {b.endDate}
                    </Text>
                  </div>
                  <Badge tone={badgeTone}>{t.statusLabels[effectiveStatus]}</Badge>
                </div>
              );
            })}
          </div>
        </Card>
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
      className="fixed inset-0 z-50 bg-primary-deep/55 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-surface w-full sm:max-w-md sm:rounded-3xl rounded-t-3xl p-5 sm:p-6 max-h-[82vh] flex flex-col space-y-4 shadow-2xl border border-accent/45"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Icon icon={Bell} size="md" className="text-accent" />
            <h2 className="text-lg font-bold text-primary">Notifications</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-10 h-10 rounded-full hover:bg-surface-subtle text-text-primary flex items-center justify-center cursor-pointer transition-colors"
          >
            <Icon icon={X} size="md" />
          </button>
        </div>

        <div className="overflow-y-auto space-y-2.5 flex-1">
          {relevant.length === 0 ? (
            <p className="text-sm text-text-secondary py-8 text-center">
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
                      ? 'bg-surface border-accent/25 opacity-80'
                      : 'bg-bg border-primary/35 shadow-xs'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-text-secondary mb-1">
                    <span className="font-semibold text-primary">{n.city}</span>
                    <span className={!isRead ? 'font-semibold text-accent-ink' : ''}>
                      {isRead ? 'Read' : 'New'}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-text-primary">{n.title}</div>
                  <p className="text-xs text-text-secondary mt-1">{n.message}</p>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
