import { useEffect, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  Loader2,
  LocateFixed,
  Mail,
  RefreshCw,
} from 'lucide-react';
import type {
  AudienceFilter,
  CityItem,
  LanguageCode,
  UserGender,
  UserPrivateInfo,
  UserProfile,
} from '../../types';
import { TRANSLATIONS } from '../../i18n/translations';
import { getTodayDateStr, matchNearestIndianCity } from '../../utils/formatters';

interface ProfileEditSubPageProps {
  lang: LanguageCode;
  isSignedIn: boolean;
  userEmail?: string;
  userPhoneNumber?: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  authProviderIds: string[];
  userPhoto?: string;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  cities: CityItem[];
  selectedCity: string;
  onRequireSignIn: () => void;
  onOpenAvatarModal: () => void;
  onSaveAll: (payload: {
    displayName: string;
    dateOfBirth: string;
    gender: UserGender;
    mobileNumber: string;
    email: string;
    city: string;
    location: string;
    preferredAudience: AudienceFilter;
  }) => Promise<void>;
  onChangeCity: (city: string) => void;
  onResendVerification?: () => Promise<void>;
  onRefreshVerification?: () => Promise<boolean>;
  onUpdateAuthEmail?: (nextEmail: string) => Promise<'updated' | 'verification_sent'>;
  onOpenDeleteAccount: () => void;
}

export function ProfileEditSubPage({
  lang,
  isSignedIn,
  userEmail,
  userPhoneNumber,
  emailVerified,
  phoneVerified,
  authProviderIds,
  userPhoto,
  profile,
  privateInfo,
  cities,
  selectedCity,
  onRequireSignIn,
  onOpenAvatarModal,
  onSaveAll,
  onChangeCity,
  onResendVerification,
  onRefreshVerification,
  onUpdateAuthEmail,
  onOpenDeleteAccount,
}: ProfileEditSubPageProps) {
  const t = TRANSLATIONS[lang];
  const todayStr = getTodayDateStr();

  const initialEmail = userEmail || privateInfo?.email || '';
  const initialMobile = privateInfo?.mobileNumber || userPhoneNumber || '';

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [dateOfBirth, setDateOfBirth] = useState(profile?.dateOfBirth || '');
  const [gender, setGender] = useState<UserGender>(profile?.gender || 'prefer_not_to_say');
  const [mobileNumber, setMobileNumber] = useState(initialMobile);
  const [email, setEmail] = useState(initialEmail);
  const [city, setCity] = useState(profile?.city || selectedCity || 'Mumbai');
  const [locationText, setLocationText] = useState(profile?.location || '');
  const [preferredAudience, setPreferredAudience] = useState<AudienceFilter>(
    profile?.preferredAudience || 'all'
  );

  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);

  useEffect(() => {
    setDisplayName(profile?.displayName || '');
    setDateOfBirth(profile?.dateOfBirth || '');
    setGender(profile?.gender || 'prefer_not_to_say');
    setCity(profile?.city || selectedCity || 'Mumbai');
    setLocationText(profile?.location || '');
    setPreferredAudience(profile?.preferredAudience || 'all');
  }, [profile, selectedCity]);

  useEffect(() => {
    setMobileNumber(privateInfo?.mobileNumber || userPhoneNumber || '');
  }, [privateInfo?.mobileNumber, userPhoneNumber]);

  useEffect(() => {
    setEmail(userEmail || privateInfo?.email || '');
  }, [userEmail, privateInfo?.email]);

  const photoUrl = profile ? profile.photoUrl || '' : userPhoto || '';
  const isPasswordAccount = authProviderIds.includes('password');
  const isGoogleOnlyAccount = authProviderIds.includes('google.com') && !isPasswordAccount;

  const handleDetectCity = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const matched = matchNearestIndianCity(
          pos.coords.latitude,
          pos.coords.longitude,
          cities.map((c) => c.name)
        );
        setCity(matched);
        onChangeCity(matched);
        setLocating(false);
      },
      () => setLocating(false),
      { timeout: 6000 }
    );
  };

  const handleResendEmail = async () => {
    if (!onResendVerification) return;
    setVerifyBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await onResendVerification();
      setInfoMsg(t.auth.verifyResent);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send verification email.');
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleRefreshEmail = async () => {
    if (!onRefreshVerification) return;
    setVerifyBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const ok = await onRefreshVerification();
      setInfoMsg(ok ? t.profile.verified : t.auth.verifyStillPending);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to refresh verification status.');
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    setErrorMsg(null);
    setInfoMsg(null);
    setSavedNotice(false);

    const cleanedName = displayName.trim();
    if (!cleanedName) {
      setErrorMsg('Please enter your name.');
      return;
    }

    const cleanedDob = dateOfBirth.trim();
    if (cleanedDob) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanedDob)) {
        setErrorMsg('Please select a valid date of birth.');
        return;
      }
      if (cleanedDob > todayStr || cleanedDob < '1900-01-01') {
        setErrorMsg('Please enter a valid date of birth.');
        return;
      }
    }

    const cleanedMobile = mobileNumber.trim();
    if (cleanedMobile) {
      const digitsOnly = cleanedMobile.replace(/[^0-9]/g, '');
      if (digitsOnly.length < 7 || cleanedMobile.length > 24) {
        setErrorMsg('Please enter a valid mobile number (at least 7 digits).');
        return;
      }
    }

    const cleanedEmail = email.trim();
    if (cleanedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanedEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setSaving(true);
    try {
      let effectiveSavedEmail = initialEmail;
      if (
        isPasswordAccount &&
        onUpdateAuthEmail &&
        cleanedEmail &&
        cleanedEmail.toLowerCase() !== initialEmail.trim().toLowerCase()
      ) {
        const res = await onUpdateAuthEmail(cleanedEmail);
        if (res === 'verification_sent') {
          setInfoMsg(
            `Verification link sent to ${cleanedEmail}. Open the link in your inbox to complete the email update.`
          );
        } else {
          effectiveSavedEmail = cleanedEmail;
        }
      } else if (!isGoogleOnlyAccount && cleanedEmail) {
        effectiveSavedEmail = cleanedEmail;
      }

      await onSaveAll({
        displayName: cleanedName,
        dateOfBirth: cleanedDob,
        gender,
        mobileNumber: cleanedMobile,
        email: effectiveSavedEmail,
        city,
        location: locationText.trim(),
        preferredAudience,
      });
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 3000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save profile details.');
    } finally {
      setSaving(false);
    }
  };

  if (!isSignedIn) {
    return (
      <div className="max-w-3xl mx-auto">
        <div className="bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 p-8 text-center space-y-4 shadow-xs">
          <h2 className="text-lg font-bold text-[#075B45]">{t.profile.myProfile}</h2>
          <p className="text-sm text-[#4E5B61]">{t.details.signInToRsvp}</p>
          <button
            type="button"
            onClick={onRequireSignIn}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] cursor-pointer transition-colors"
          >
            {t.actions.loginOrSignup}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <form
        onSubmit={handleSubmit}
        className="bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 p-5 sm:p-6 shadow-xs space-y-5"
      >
        {/* Profile Photo */}
        <div className="flex items-center gap-4 pb-4 border-b border-[#BD984B]/20">
          <button
            type="button"
            onClick={onOpenAvatarModal}
            aria-label={t.profile.changeAvatar}
            className="relative group shrink-0 cursor-pointer rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#075B45]"
          >
            {photoUrl ? (
              <img
                src={photoUrl}
                alt={displayName || 'Profile photo'}
                className="w-16 h-16 rounded-full object-cover border-2 border-[#BD984B] shadow-xs"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-[#075B45] border-2 border-[#BD984B]/70 text-[#FAF7F0] text-xl font-bold flex items-center justify-center">
                {(displayName || initialEmail || initialMobile || 'S').charAt(0).toUpperCase()}
              </div>
            )}
            <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-[#075B45] border border-[#FFFDF8] text-[#FAF7F0] flex items-center justify-center shadow-xs group-hover:bg-[#054635]">
              <Camera className="w-3 h-3" />
            </span>
          </button>
          <div className="min-w-0 space-y-1">
            <div className="text-sm font-semibold text-[#263238]">{t.profile.avatar}</div>
            <button
              type="button"
              onClick={onOpenAvatarModal}
              className="text-xs font-semibold text-[#075B45] hover:underline cursor-pointer"
            >
              {t.profile.changeAvatar}
            </button>
          </div>
        </div>

        {/* Name */}
        <div className="space-y-1.5">
          <label htmlFor="profile-edit-name" className="block text-xs font-semibold text-[#263238]">
            {t.profile.fullName}
          </label>
          <input
            id="profile-edit-name"
            type="text"
            required
            maxLength={100}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Apna naam likhein"
            className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-sm text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
          />
        </div>

        {/* DOB (Optional) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="profile-edit-dob" className="block text-xs font-semibold text-[#263238]">
              {t.profile.dob} <span className="font-normal text-[#4E5B61]">(Optional)</span>
            </label>
            {dateOfBirth && (
              <button
                type="button"
                data-compact-icon="true"
                onClick={() => setDateOfBirth('')}
                className="text-xs font-medium text-[#4E5B61] hover:text-red-700 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
          <input
            id="profile-edit-dob"
            type="date"
            min="1900-01-01"
            max={todayStr}
            value={dateOfBirth}
            onChange={(e) => setDateOfBirth(e.target.value)}
            className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-sm text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
          />
          <p className="text-xs text-[#4E5B61]">Sirf aapko dikhta hai</p>
        </div>

        {/* Gender */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[#263238]">{t.profile.gender}</label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                { value: 'male', label: t.profile.male },
                { value: 'female', label: t.profile.female },
                { value: 'prefer_not_to_say', label: t.profile.preferNotToSay },
              ] as const
            ).map((opt) => {
              const selected = gender === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setGender(opt.value)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    selected
                      ? 'bg-[#075B45] text-[#FAF7F0] border-[#075B45]'
                      : 'bg-[#FAF7F0] text-[#263238] border-[#BD984B]/40 hover:bg-[#F3EDE0]'
                  }`}
                >
                  {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="profile-edit-mobile" className="block text-xs font-semibold text-[#263238]">
              {t.profile.mobile}
            </label>
            {phoneVerified && userPhoneNumber && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#075B45]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{t.profile.verified}</span>
              </span>
            )}
          </div>
          <input
            id="profile-edit-mobile"
            type="tel"
            maxLength={24}
            value={mobileNumber}
            onChange={(e) => setMobileNumber(e.target.value)}
            placeholder="+91 98XXXXXXXX"
            className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-sm text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
          />
          <p className="text-xs text-[#4E5B61]">Sirf aapko dikhta hai</p>
        </div>

        {/* Email (with Verified badge) */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="profile-edit-email" className="block text-xs font-semibold text-[#263238]">
              {t.profile.email}
            </label>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold ${
                emailVerified
                  ? 'bg-emerald-50 text-[#075B45] border border-[#075B45]/25'
                  : 'bg-amber-50 text-amber-800 border border-amber-300'
              }`}
            >
              {emailVerified ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#075B45]" />
              ) : (
                <Mail className="w-3.5 h-3.5 text-amber-700" />
              )}
              <span>{emailVerified ? t.profile.verified : t.profile.notVerified}</span>
            </span>
          </div>
          <input
            id="profile-edit-email"
            type="email"
            maxLength={160}
            readOnly={isGoogleOnlyAccount}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className={`w-full min-h-[46px] px-3.5 rounded-xl border border-[#BD984B]/45 text-sm text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15 ${
              isGoogleOnlyAccount ? 'bg-[#F2ECE0] opacity-85 cursor-not-allowed' : 'bg-[#FAF7F0]'
            }`}
          />
          {isGoogleOnlyAccount && (
            <p className="text-xs text-[#4E5B61]">
              Managed and verified via your connected Google Account.
            </p>
          )}
          {isPasswordAccount && !emailVerified && initialEmail && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {onResendVerification && (
                <button
                  type="button"
                  data-compact-icon="true"
                  disabled={verifyBusy}
                  onClick={() => void handleResendEmail()}
                  className="px-3 py-1.5 rounded-lg bg-[#075B45]/10 text-[#075B45] text-xs font-semibold hover:bg-[#075B45]/15 cursor-pointer"
                >
                  {t.auth.resendVerify}
                </button>
              )}
              {onRefreshVerification && (
                <button
                  type="button"
                  data-compact-icon="true"
                  disabled={verifyBusy}
                  onClick={() => void handleRefreshEmail()}
                  className="px-3 py-1.5 rounded-lg border border-[#BD984B]/40 bg-[#FAF7F0] text-[#263238] text-xs font-semibold hover:bg-[#F3EDE0] inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{t.auth.refreshVerify}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* City & Locality */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="profile-edit-city" className="block text-xs font-semibold text-[#263238]">
              {t.profile.city}
            </label>
            <button
              type="button"
              data-compact-icon="true"
              onClick={handleDetectCity}
              disabled={locating}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#075B45] hover:underline cursor-pointer"
            >
              <LocateFixed className="w-3.5 h-3.5 text-[#BD984B]" />
              <span>{locating ? '...' : t.actions.detectLocation}</span>
            </button>
          </div>
          <select
            id="profile-edit-city"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-sm text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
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

        <div className="space-y-1.5">
          <label htmlFor="profile-edit-area" className="block text-xs font-semibold text-[#263238]">
            {t.profile.location} <span className="font-normal text-[#4E5B61]">(Optional)</span>
          </label>
          <input
            id="profile-edit-area"
            type="text"
            maxLength={160}
            value={locationText}
            onChange={(e) => setLocationText(e.target.value)}
            placeholder="e.g. Dongri, Mazgaon, Hazratganj..."
            className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-sm text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
          />
        </div>

        {/* Optional Default Home Audience Filter */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[#263238]">
            Home par shuru mein dikhao <span className="font-normal text-[#4E5B61]">(Optional)</span>
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { value: 'all', label: 'Koi nahi' },
                { value: 'men', label: t.audience.men },
                { value: 'women', label: t.audience.women },
                { value: 'both', label: t.audience.both },
              ] as const
            ).map((opt) => {
              const selected = preferredAudience === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPreferredAudience(opt.value)}
                  className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    selected
                      ? 'bg-[#075B45] text-[#FAF7F0] border-[#075B45]'
                      : 'bg-[#FAF7F0] text-[#263238] border-[#BD984B]/40 hover:bg-[#F3EDE0]'
                  }`}
                >
                  {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-[#4E5B61]">
            &ldquo;Koi nahi&rdquo; chune rehne par shuru mein sabhi events dikhte hain.
          </p>
        </div>

        {infoMsg && (
          <div className="p-3 rounded-xl bg-[#075B45]/10 border border-[#075B45]/25 text-xs text-[#075B45] font-medium">
            {infoMsg}
          </div>
        )}

        {errorMsg && (
          <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
            {errorMsg}
          </div>
        )}

        {savedNotice && (
          <div
            role="status"
            className="p-3 rounded-xl bg-[#075B45]/10 border border-[#075B45]/30 text-xs sm:text-sm font-semibold text-[#075B45] flex items-center gap-2"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>{t.profile.savedSuccess}</span>
          </div>
        )}

        {/* Single Save Button */}
        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[48px] px-5 py-2.5 rounded-xl bg-[#075B45] hover:bg-[#054635] text-[#FAF7F0] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors shadow-xs"
        >
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{t.actions.save}</span>
        </button>
      </form>

      {/* Account Settings (Delete Account in small text at the bottom) */}
      <section
        aria-label="Account Settings"
        className="px-2 pt-1 pb-4 flex flex-col items-start gap-1.5"
      >
        <div className="text-xs font-semibold text-[#4E5B61]">Account Settings</div>
        <button
          type="button"
          data-compact-icon="true"
          onClick={onOpenDeleteAccount}
          className="text-xs font-medium text-red-700/85 hover:text-red-700 hover:underline cursor-pointer py-1"
        >
          {t.profile.deleteAccount}
        </button>
      </section>
    </div>
  );
}
