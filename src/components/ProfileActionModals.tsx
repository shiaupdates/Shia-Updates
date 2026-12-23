import { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Globe,
  Loader2,
  LocateFixed,
  LogOut,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  User as UserIcon,
  X,
} from 'lucide-react';
import type {
  CityItem,
  LanguageCode,
  UserGender,
} from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import { getTodayDateStr } from '../utils/formatters';
import { UniversalImageUploader } from './UniversalImageUploader';
import { Icon } from './ui';

export type ProfileModalType =
  | 'avatar'
  | 'name'
  | 'dob'
  | 'gender'
  | 'mobile'
  | 'email'
  | 'language'
  | 'city'
  | 'logout';

interface ProfileActionModalsProps {
  activeModal: ProfileModalType | null;
  lang: LanguageCode;
  isSignedIn: boolean;
  displayName: string;
  dateOfBirth: string;
  gender: UserGender;
  mobileNumber: string;
  userPhoneNumber?: string;
  phoneVerified: boolean;
  effectiveEmail: string;
  emailVerified: boolean;
  authProviderIds: string[];
  photoUrl: string;
  city: string;
  locationText: string;
  cities: CityItem[];
  onClose: () => void;
  onSaveFields: (patch: {
    displayName?: string;
    dateOfBirth?: string;
    gender?: UserGender;
    photoUrl?: string;
    city?: string;
    location?: string;
    preferredLanguage?: LanguageCode;
    mobileNumber?: string;
    email?: string;
  }) => Promise<void>;
  onChangeLanguage: (lang: LanguageCode) => void;
  onChangeCity: (city: string) => void;
  onDetectCity: () => void;
  locatingCity: boolean;
  onResendVerification?: () => Promise<void>;
  onRefreshVerification?: () => Promise<boolean>;
  onUpdateAuthEmail?: (nextEmail: string) => Promise<'updated' | 'verification_sent'>;
  onConfirmLogout: () => Promise<void> | void;
}

function calculateAgeFromYyyyMmDd(dob: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return null;
  const [y, m, d] = dob.split('-').map(Number);
  const birth = new Date(y, m - 1, d);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age >= 0 && age <= 130 ? age : null;
}

export function ProfileActionModals({
  activeModal,
  lang,
  isSignedIn,
  displayName,
  dateOfBirth,
  gender,
  mobileNumber,
  userPhoneNumber,
  phoneVerified,
  effectiveEmail,
  emailVerified,
  authProviderIds,
  photoUrl,
  city,
  locationText,
  cities,
  onClose,
  onSaveFields,
  onChangeLanguage,
  onChangeCity,
  onDetectCity,
  locatingCity,
  onResendVerification,
  onRefreshVerification,
  onUpdateAuthEmail,
  onConfirmLogout,
}: ProfileActionModalsProps) {
  const t = TRANSLATIONS[lang];
  const todayStr = getTodayDateStr();

  const [draftName, setDraftName] = useState(displayName);
  const [draftDob, setDraftDob] = useState(dateOfBirth);
  const [draftGender, setDraftGender] = useState<UserGender>(gender);
  const [draftMobile, setDraftMobile] = useState(mobileNumber);
  const [draftEmail, setDraftEmail] = useState(effectiveEmail);
  const [draftPhoto, setDraftPhoto] = useState(photoUrl);
  const [draftCity, setDraftCity] = useState(city);
  const [draftLocation, setDraftLocation] = useState(locationText);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!activeModal) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(false);
    setDraftName(displayName);
    setDraftDob(dateOfBirth);
    setDraftGender(gender);
    setDraftMobile(phoneVerified && userPhoneNumber ? mobileNumber || userPhoneNumber : mobileNumber);
    setDraftEmail(effectiveEmail);
    setDraftPhoto(photoUrl);
    setDraftCity(city);
    setDraftLocation(locationText);
  }, [
    activeModal,
    displayName,
    dateOfBirth,
    gender,
    mobileNumber,
    userPhoneNumber,
    phoneVerified,
    effectiveEmail,
    photoUrl,
    city,
    locationText,
  ]);

  useEffect(() => {
    if (!activeModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeModal, submitting, onClose]);

  if (!activeModal) return null;

  const isPasswordAccount = authProviderIds.includes('password');
  const isGoogleAccount = authProviderIds.includes('google.com');
  const isPhoneOnlyAccount = authProviderIds.includes('phone') && !isPasswordAccount && !isGoogleAccount;

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftName.trim();
    if (!cleaned) {
      setErrorMsg('Please enter your name.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onSaveFields({ displayName: cleaned });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update name.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveDob = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftDob.trim();
    if (cleaned) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
        setErrorMsg('Please select a valid date.');
        return;
      }
      if (cleaned > todayStr) {
        setErrorMsg('Date of birth cannot be in the future.');
        return;
      }
      if (cleaned < '1900-01-01') {
        setErrorMsg('Please select a valid year after 1900.');
        return;
      }
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onSaveFields({ dateOfBirth: cleaned });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save date of birth.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClearDob = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onSaveFields({ dateOfBirth: '' });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to clear date of birth.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveGender = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onSaveFields({ gender: draftGender });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update gender.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveMobile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftMobile.trim();
    if (cleaned) {
      const digitsOnly = cleaned.replace(/[^0-9]/g, '');
      if (digitsOnly.length < 7 || cleaned.length > 24) {
        setErrorMsg('Please enter a valid mobile number (at least 7 digits).');
        return;
      }
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onSaveFields({ mobileNumber: cleaned });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update mobile number.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftEmail.trim();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      if (isPasswordAccount && onUpdateAuthEmail) {
        if (cleaned.toLowerCase() === effectiveEmail.trim().toLowerCase()) {
          setInfoMsg('This is already your current login email.');
          setSubmitting(false);
          return;
        }
        const result = await onUpdateAuthEmail(cleaned);
        if (result === 'verification_sent') {
          setInfoMsg(
            `Verification link sent to ${cleaned}. Open the link in your inbox to complete the email update.`
          );
        } else {
          onClose();
        }
      } else if (isPhoneOnlyAccount || !isGoogleAccount) {
        await onSaveFields({ email: cleaned });
        onClose();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update email address.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendEmailVerification = async () => {
    if (!onResendVerification) return;
    setSubmitting(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await onResendVerification();
      setInfoMsg(t.auth.verifyResent);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send verification email.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefreshEmailStatus = async () => {
    if (!onRefreshVerification) return;
    setSubmitting(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const nowVerified = await onRefreshVerification();
      setInfoMsg(nowVerified ? t.profile.verified : t.auth.verifyStillPending);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to refresh verification status.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveAvatar = async (nextUrl: string) => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onSaveFields({ photoUrl: nextUrl.trim() });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save avatar.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveCityLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      if (isSignedIn) {
        await onSaveFields({
          city: draftCity,
          location: draftLocation.trim(),
        });
      } else {
        onChangeCity(draftCity);
      }
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update city and locality.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogoutConfirm = async () => {
    setSubmitting(true);
    try {
      await onConfirmLogout();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const dobAge = draftDob ? calculateAgeFromYyyyMmDd(draftDob) : null;

  const modalTitleMap: Record<ProfileModalType, string> = {
    avatar: t.profile.changeAvatar,
    name: t.profile.editName,
    dob: t.profile.editDob,
    gender: t.profile.selectGender,
    mobile: t.profile.editMobile,
    email: t.profile.editEmail,
    language: t.profile.selectLanguage,
    city: `${t.profile.city} & ${t.profile.location}`,
    logout: t.profile.confirmLogoutTitle,
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-primary-deep/60 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-action-modal-title"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto bg-surface rounded-t-3xl sm:rounded-3xl border border-accent/45 shadow-2xl p-5 sm:p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-accent/25">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              {activeModal === 'avatar' && <Icon icon={UserIcon} size="sm" />}
              {activeModal === 'name' && <Icon icon={UserIcon} size="sm" />}
              {activeModal === 'dob' && <Icon icon={Calendar} size="sm" />}
              {activeModal === 'gender' && <Icon icon={UserIcon} size="sm" />}
              {activeModal === 'mobile' && <Icon icon={Phone} size="sm" />}
              {activeModal === 'email' && <Icon icon={Mail} size="sm" />}
              {activeModal === 'language' && <Icon icon={Globe} size="sm" />}
              {activeModal === 'city' && <Icon icon={MapPin} size="sm" />}
              {activeModal === 'logout' && <Icon icon={LogOut} size="sm" />}
            </span>
            <h2
              id="profile-action-modal-title"
              className="text-base sm:text-lg font-bold text-primary truncate"
            >
              {modalTitleMap[activeModal]}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label={t.actions.close}
            className="w-10 h-10 rounded-xl border border-accent/35 bg-bg text-text-primary hover:border-primary/50 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <Icon icon={X} size="sm" />
          </button>
        </div>

        {/* 1. Avatar Modal */}
        {activeModal === 'avatar' && (
          <div className="space-y-4">
            <UniversalImageUploader
              preset="userAvatar"
              targetWidth={400}
              targetHeight={400}
              aspectRatio={1}
              cropShape="round"
              maxFileSizeMb={15}
              acceptedFormats={['image/png', 'image/jpeg', 'image/webp']}
              outputFormat="image/jpeg"
              compressionQuality={0.88}
              previewVariant="avatar"
              label={t.profile.avatar}
              ctaLabel="Upload Profile Photo"
              changeLabel="Change Photo"
              hint="Crop cleanly into a 1:1 avatar (400 × 400 px)"
              value={draftPhoto}
              onChange={(croppedUrl) => setDraftPhoto(croppedUrl)}
              onRemove={() => setDraftPhoto('')}
            />
            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                {errorMsg}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-accent/20">
              {draftPhoto && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSaveAvatar('')}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs sm:text-sm font-semibold hover:bg-red-100 cursor-pointer disabled:opacity-60"
                >
                  Remove Avatar
                </button>
              )}
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-accent/40 bg-bg text-sm font-medium text-text-primary hover:bg-surface-subtle cursor-pointer"
              >
                {t.actions.cancel}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSaveAvatar(draftPhoto)}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {submitting && <Icon icon={Loader2} size="sm" className="animate-spin" />}
                <span>{t.actions.save}</span>
              </button>
            </div>
          </div>
        )}

        {/* 2. Name Modal */}
        {activeModal === 'name' && (
          <form onSubmit={handleSaveName} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-semibold text-text-primary">
                {t.profile.fullName}
              </label>
              <input
                type="text"
                required
                autoFocus
                maxLength={100}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="Enter your full name"
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-accent/45 bg-bg text-base text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 min-h-12"
              />
            </div>
            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                {errorMsg}
              </div>
            )}
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-accent/20">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-accent/40 bg-bg text-sm font-medium text-text-primary hover:bg-surface-subtle cursor-pointer"
              >
                {t.actions.cancel}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {submitting && <Icon icon={Loader2} size="sm" className="animate-spin" />}
                <span>{t.actions.save}</span>
              </button>
            </div>
          </form>
        )}

        {/* 3. Date of Birth (DOB) Modal */}
        {activeModal === 'dob' && (
          <form onSubmit={handleSaveDob} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-semibold text-text-primary">{t.profile.dob}</label>
              <input
                type="date"
                min="1900-01-01"
                max={todayStr}
                value={draftDob}
                onChange={(e) => setDraftDob(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-accent/45 bg-bg text-base text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 min-h-12"
              />
              {dobAge !== null && (
                <p className="text-xs text-text-secondary">
                  Age: <span className="font-semibold text-primary">{dobAge} years</span>
                </p>
              )}
            </div>
            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                {errorMsg}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-accent/20">
              {dateOfBirth ? (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleClearDob()}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                >
                  Clear Date
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={onClose}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-accent/40 bg-bg text-sm font-medium text-text-primary hover:bg-surface-subtle cursor-pointer"
                >
                  {t.actions.cancel}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {submitting && <Icon icon={Loader2} size="sm" className="animate-spin" />}
                  <span>{t.actions.save}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {/* 4. Gender Modal */}
        {activeModal === 'gender' && (
          <form onSubmit={handleSaveGender} className="space-y-4">
            <div className="space-y-2">
              {(
                [
                  { value: 'male', label: t.profile.male },
                  { value: 'female', label: t.profile.female },
                  { value: 'prefer_not_to_say', label: t.profile.preferNotToSay },
                ] as const
              ).map((opt) => {
                const selected = draftGender === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDraftGender(opt.value)}
                    className={`w-full min-h-[48px] px-4 py-3 rounded-2xl border text-left flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                      selected
                        ? 'bg-primary text-bg border-accent/70'
                        : 'bg-bg text-text-primary border-accent/35 hover:border-primary/50 hover:bg-surface-subtle'
                    }`}
                  >
                    <span className="text-sm font-semibold">{opt.label}</span>
                    {selected && <Icon icon={Check} size="sm" className="text-accent" />}
                  </button>
                );
              })}
            </div>
            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                {errorMsg}
              </div>
            )}
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-accent/20">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-accent/40 bg-bg text-sm font-medium text-text-primary hover:bg-surface-subtle cursor-pointer"
              >
                {t.actions.cancel}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {submitting && <Icon icon={Loader2} size="sm" className="animate-spin" />}
                <span>{t.actions.save}</span>
              </button>
            </div>
          </form>
        )}

        {/* 5. Mobile Modal */}
        {activeModal === 'mobile' && (
          <form onSubmit={handleSaveMobile} className="space-y-4">
            {phoneVerified && userPhoneNumber && (
              <div className="p-3.5 rounded-2xl bg-bg border border-accent/35 flex items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs font-semibold uppercase tracking-wide text-accent-ink">
                    OTP Verified Account Number
                  </div>
                  <div className="text-sm font-bold text-text-primary truncate">{userPhoneNumber}</div>
                </div>
                <Icon icon={CheckCircle2} size="md" className="text-primary" />
              </div>
            )}
            <div className="space-y-1.5">
              <label className="block text-sm font-semibold text-text-primary">
                {phoneVerified ? 'Alternate Contact Mobile Number' : t.profile.mobile}
              </label>
              <input
                type="tel"
                autoFocus
                maxLength={24}
                value={draftMobile}
                onChange={(e) => setDraftMobile(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-accent/45 bg-bg text-base text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 min-h-12"
              />
              <p className="text-xs text-text-secondary">
                Saved privately for event organizer coordination and account contact.
              </p>
            </div>
            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                {errorMsg}
              </div>
            )}
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-accent/20">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-accent/40 bg-bg text-sm font-medium text-text-primary hover:bg-surface-subtle cursor-pointer"
              >
                {t.actions.cancel}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {submitting && <Icon icon={Loader2} size="sm" className="animate-spin" />}
                <span>{t.actions.save}</span>
              </button>
            </div>
          </form>
        )}

        {/* 6. Email Modal */}
        {activeModal === 'email' && (
          <form onSubmit={handleSaveEmail} className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-bg border border-accent/35 flex items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-semibold uppercase tracking-wide text-accent-ink">
                  {t.profile.verificationStatus}
                </div>
                <div className="text-sm font-bold text-text-primary truncate">
                  {effectiveEmail || t.profile.notProvided}
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary shrink-0">
                <Icon
                  icon={CheckCircle2}
                  size="sm"
                  className={emailVerified ? 'text-primary' : 'text-text-secondary/45'}
                />
                <span>
                  {effectiveEmail
                    ? emailVerified
                      ? t.profile.verified
                      : t.profile.notVerified
                    : t.profile.notSet}
                </span>
              </span>
            </div>

            {isPasswordAccount && !emailVerified && effectiveEmail && (
              <div className="flex flex-wrap items-center gap-2">
                {onResendVerification && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleResendEmailVerification()}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-primary/10 text-primary text-xs font-semibold hover:bg-primary/15 cursor-pointer"
                  >
                    {t.auth.resendVerify}
                  </button>
                )}
                {onRefreshVerification && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleRefreshEmailStatus()}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-accent/40 bg-bg text-text-primary text-xs font-semibold hover:bg-surface-subtle inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Icon icon={RefreshCw} size="sm" />
                    <span>{t.auth.refreshVerify}</span>
                  </button>
                )}
              </div>
            )}

            {isGoogleAccount && !isPasswordAccount ? (
              <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
                Your email address is verified and managed automatically through your connected Google Account.
              </p>
            ) : (
              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-text-primary">
                  {isPasswordAccount ? 'New Email Address' : 'Contact Email Address'}
                </label>
                <input
                  type="email"
                  required
                  maxLength={160}
                  value={draftEmail}
                  onChange={(e) => setDraftEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-accent/45 bg-bg text-base text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 min-h-12"
                />
                {isPasswordAccount && (
                  <p className="text-xs text-text-secondary">
                    We will send a confirmation link to your new email address before changing your login email.
                  </p>
                )}
              </div>
            )}

            {infoMsg && (
              <div className="p-3 rounded-xl bg-primary/10 border border-primary/25 text-xs text-primary font-medium">
                {infoMsg}
              </div>
            )}
            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                {errorMsg}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-accent/20">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-accent/40 bg-bg text-sm font-medium text-text-primary hover:bg-surface-subtle cursor-pointer"
              >
                {t.actions.close}
              </button>
              {(!isGoogleAccount || isPasswordAccount) && (
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {submitting && <Icon icon={Loader2} size="sm" className="animate-spin" />}
                  <span>{isPasswordAccount ? 'Verify & Update Email' : t.actions.save}</span>
                </button>
              )}
            </div>
          </form>
        )}

        {/* 7. Language Modal */}
        {activeModal === 'language' && (
          <div className="space-y-4">
            <div className="space-y-2">
              {(
                [
                  { code: 'en', label: 'English', nativeSub: 'Global English interface' },
                  { code: 'ur', label: 'اردو', nativeSub: 'Urdu (Nastaliq / RTL)' },
                  { code: 'hinglish', label: 'Hinglish', nativeSub: 'Hindi in Roman script' },
                ] as const
              ).map((opt) => {
                const selected = lang === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => {
                      onChangeLanguage(opt.code);
                      onClose();
                    }}
                    className={`w-full min-h-[54px] px-4 py-3 rounded-2xl border text-left flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                      selected
                        ? 'bg-primary text-bg border-accent/70'
                        : 'bg-bg text-text-primary border-accent/35 hover:border-primary/50 hover:bg-surface-subtle'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold">{opt.label}</div>
                      <div
                        className={`text-xs ${selected ? 'text-bg/80' : 'text-text-secondary'}`}
                      >
                        {opt.nativeSub}
                      </div>
                    </div>
                    {selected && <Icon icon={Check} size="sm" className="text-accent" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 8. City & Area Modal */}
        {activeModal === 'city' && (
          <form onSubmit={handleSaveCityLocation} className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-semibold text-text-primary">{t.profile.city}</label>
                <button
                  type="button"
                  onClick={onDetectCity}
                  disabled={locatingCity}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  <Icon icon={LocateFixed} size="sm" className="text-accent" />
                  <span>{locatingCity ? '...' : t.actions.detectLocation}</span>
                </button>
              </div>
              <select
                value={draftCity}
                onChange={(e) => setDraftCity(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-accent/45 bg-bg text-base text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 min-h-12"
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

            {isSignedIn && (
              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-text-primary">
                  {t.profile.location}
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={draftLocation}
                  onChange={(e) => setDraftLocation(e.target.value)}
                  placeholder="e.g. Dongri, Mazgaon, Hazratganj..."
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-accent/45 bg-bg text-base text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 min-h-12"
                />
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                {errorMsg}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-accent/20">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-accent/40 bg-bg text-sm font-medium text-text-primary hover:bg-surface-subtle cursor-pointer"
              >
                {t.actions.cancel}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {submitting && <Icon icon={Loader2} size="sm" className="animate-spin" />}
                <span>{t.actions.save}</span>
              </button>
            </div>
          </form>
        )}

        {/* 9. Logout Confirmation Modal */}
        {activeModal === 'logout' && (
          <div className="space-y-4">
            <p className="text-sm text-text-secondary leading-relaxed">
              {t.profile.confirmLogoutMessage}
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-accent/20">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-accent/40 bg-bg text-sm font-medium text-text-primary hover:bg-surface-subtle cursor-pointer"
              >
                {t.actions.cancel}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleLogoutConfirm()}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {submitting ? <Icon icon={Loader2} size="sm" className="animate-spin" /> : <Icon icon={LogOut} size="sm" />}
                <span>{t.profile.logout}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
