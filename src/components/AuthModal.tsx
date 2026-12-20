import { useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  RecaptchaVerifier,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  updateProfile,
  type ConfirmationResult,
} from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  ShieldAlert,
  User as UserIcon,
  X,
} from 'lucide-react';
import { auth, googleProvider, isFirebaseUserVerified } from '../firebase';
import type { CityItem, LanguageCode, UserGender } from '../types';
import { INITIAL_CITIES } from '../data/seedData';
import { TRANSLATIONS } from '../i18n/translations';
import type { AuthScreenMode } from '../utils/headerConfig';

export const PENDING_PROFILE_STORAGE_PREFIX = 'shia_updates_pending_profile_';

export interface PendingManualProfile {
  displayName: string;
  mobileNumber: string;
  city: string;
  gender: UserGender;
  preferredLanguage: LanguageCode;
}

const COUNTRY_DIAL_CODES = [
  { code: '+91', label: 'India (+91)' },
  { code: '+971', label: 'UAE (+971)' },
  { code: '+92', label: 'Pakistan (+92)' },
  { code: '+964', label: 'Iraq (+964)' },
  { code: '+98', label: 'Iran (+98)' },
  { code: '+44', label: 'UK (+44)' },
  { code: '+1', label: 'US / Canada (+1)' },
  { code: '+61', label: 'Australia (+61)' },
] as const;

function normalizeE164Phone(dialCode: string, rawNumber: string): string | null {
  const trimmed = rawNumber.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('+')) {
    const cleaned = `+${trimmed.slice(1).replace(/\D/g, '')}`;
    return /^\+[1-9]\d{6,14}$/.test(cleaned) ? cleaned : null;
  }
  const digits = trimmed.replace(/\D/g, '').replace(/^0+/, '');
  if (digits.length < 6) return null;
  const combined = `${dialCode}${digits}`;
  return /^\+[1-9]\d{6,14}$/.test(combined) ? combined : null;
}

function mapFirebaseAuthError(
  err: unknown,
  context: 'email-login' | 'email-register' | 'phone' | 'google' = 'email-login'
): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return context === 'phone'
        ? 'Phone OTP sign-in is not yet enabled in Firebase Authentication. Please enable Phone under Firebase Console → Authentication → Sign-in method, or use Google / Email sign-in.'
        : 'Email/Password sign-in is not yet enabled in Firebase Authentication. Please enable Email/Password under Firebase Console → Authentication → Sign-in method, or use Continue with Google.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in instead.';
    case 'auth/invalid-email':
      return context === 'email-login'
        ? 'Email ya password galat hai'
        : 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Email ya password galat hai';
    case 'auth/invalid-phone-number':
    case 'auth/missing-phone-number':
      return 'Please enter a valid mobile number with country code.';
    case 'auth/invalid-verification-code':
    case 'auth/missing-verification-code':
      return 'Invalid OTP code. Please check the 6-digit code and try again.';
    case 'auth/code-expired':
      return 'This OTP has expired. Please request a new verification code.';
    case 'auth/captcha-check-failed':
      return 'Security verification failed. Please wait a moment and request the OTP again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes before trying again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing sign-in.';
    case 'auth/popup-blocked':
      return 'Please allow popups for this site to continue with Google sign-in.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection and try again.';
    default:
      return err instanceof Error ? err.message : 'Authentication could not be completed.';
  }
}

interface AuthModalProps {
  lang: LanguageCode;
  defaultCity: string;
  cities?: CityItem[];
  initialMode?: 'login' | 'register';
  onScreenChange?: (screen: AuthScreenMode) => void;
  onBrowseAsGuest?: () => void;
  onClose: () => void;
  onAuthenticated: () => void;
}

type ModalMode =
  | 'login'
  | 'register'
  | 'phone-login'
  | 'phone-register'
  | 'forgot-password'
  | 'reset-success';

export function AuthModal({
  lang,
  defaultCity,
  cities,
  initialMode = 'login',
  onScreenChange,
  onBrowseAsGuest,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const t = TRANSLATIONS[lang];
  const cityOptions = (cities && cities.length > 0 ? cities : INITIAL_CITIES).filter(
    (c) => c.isActive !== false
  );
  const resolvedDefaultCity = cityOptions.some((c) => c.name === 'Mumbai')
    ? 'Mumbai'
    : cityOptions[0]?.name || defaultCity || 'Mumbai';

  const [mode, setMode] = useState<ModalMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [registerCity, setRegisterCity] = useState(resolvedDefaultCity);

  const [dialCode, setDialCode] = useState('+91');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [phoneStep, setPhoneStep] = useState<'enter-phone' | 'verify-otp'>('enter-phone');
  const [sentPhoneDisplay, setSentPhoneDisplay] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrorMsg, setFieldErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [verificationPendingEmail, setVerificationPendingEmail] = useState<string | null>(null);

  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);
  const confirmationResultRef = useRef<ConfirmationResult | null>(null);

  const activeScreen: AuthScreenMode = verificationPendingEmail ? 'verify-email' : mode;

  useEffect(() => {
    onScreenChange?.(activeScreen);
  }, [activeScreen, onScreenChange]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => setResendCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  const resetRecaptcha = () => {
    if (recaptchaVerifierRef.current) {
      try {
        recaptchaVerifierRef.current.clear();
      } catch {
        // Ignore clear errors if widget was already torn down
      }
      recaptchaVerifierRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      resetRecaptcha();
    };
  }, []);

  const switchMode = (next: ModalMode) => {
    setMode(next);
    setSubmitting(false);
    setErrorMsg(null);
    setFieldErrorMsg(null);
    setInfoMsg(null);
    setShowPassword(false);
    setShowConfirmPassword(false);
    setPassword('');
    setConfirmPassword('');
    if (next !== 'phone-login' && next !== 'phone-register') {
      setPhoneStep('enter-phone');
      setOtpCode('');
      confirmationResultRef.current = null;
      resetRecaptcha();
    }
  };

  const persistPendingProfile = (
    uid: string,
    name: string,
    mobileNumber: string,
    cityName = resolvedDefaultCity
  ) => {
    const pending: PendingManualProfile = {
      displayName: name,
      mobileNumber,
      city: cityName || 'Mumbai',
      gender: 'prefer_not_to_say',
      preferredLanguage: lang,
    };
    try {
      localStorage.setItem(`${PENDING_PROFILE_STORAGE_PREFIX}${uid}`, JSON.stringify(pending));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setFieldErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onAuthenticated();
      onClose();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err, 'google'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFieldErrorMsg(null);
    setInfoMsg(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFieldErrorMsg('Email ya password galat hai');
      return;
    }
    setSubmitting(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
      if (!isFirebaseUserVerified(cred.user)) {
        setVerificationPendingEmail(cred.user.email || trimmedEmail);
        return;
      }
      onAuthenticated();
      onClose();
    } catch (err) {
      setFieldErrorMsg(mapFirebaseAuthError(err, 'email-login'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFieldErrorMsg(null);
    setInfoMsg(null);
    const cleanName = displayName.trim();
    const trimmedEmail = email.trim();
    if (cleanName.length < 2) {
      setFieldErrorMsg('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFieldErrorMsg('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setFieldErrorMsg(t.auth.passwordHint);
      return;
    }
    if (password !== confirmPassword) {
      setFieldErrorMsg('Password aur Confirm Password match nahi kar rahe.');
      return;
    }
    setSubmitting(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
      await updateProfile(cred.user, { displayName: cleanName });
      persistPendingProfile(cred.user.uid, cleanName, '', registerCity || 'Mumbai');

      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Non-fatal if rate-limited; user can tap resend
      }

      setVerificationPendingEmail(cred.user.email || trimmedEmail);
    } catch (err) {
      setFieldErrorMsg(mapFirebaseAuthError(err, 'email-register'));
    } finally {
      setSubmitting(false);
    }
  };

  const getOrCreateRecaptchaVerifier = (): RecaptchaVerifier => {
    if (recaptchaVerifierRef.current) {
      return recaptchaVerifierRef.current;
    }
    if (!recaptchaContainerRef.current) {
      throw new Error('Security check container is unavailable. Please close and reopen this dialog.');
    }
    const verifier = new RecaptchaVerifier(auth, recaptchaContainerRef.current, {
      size: 'invisible',
      callback: () => {
        // reCAPTCHA solved automatically
      },
      'expired-callback': () => {
        resetRecaptcha();
      },
    });
    recaptchaVerifierRef.current = verifier;
    return verifier;
  };

  const sendOtpToPhone = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (mode === 'phone-register' && displayName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }

    const e164 = normalizeE164Phone(dialCode, phoneInput);
    if (!e164) {
      setErrorMsg('Please enter a valid mobile number (e.g. 9876543210).');
      return;
    }

    setSubmitting(true);
    try {
      resetRecaptcha();
      const verifier = getOrCreateRecaptchaVerifier();
      const confirmation = await signInWithPhoneNumber(auth, e164, verifier);
      confirmationResultRef.current = confirmation;
      setSentPhoneDisplay(e164);
      setPhoneStep('verify-otp');
      setOtpCode('');
      setResendCooldown(30);
    } catch (err) {
      resetRecaptcha();
      setErrorMsg(mapFirebaseAuthError(err, 'phone'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const cleanCode = otpCode.replace(/\D/g, '');
    if (cleanCode.length < 6) {
      setErrorMsg('Please enter the 6-digit verification code sent to your mobile.');
      return;
    }
    if (!confirmationResultRef.current) {
      setErrorMsg('Verification session expired. Please request a new OTP.');
      setPhoneStep('enter-phone');
      return;
    }

    setSubmitting(true);
    try {
      const cred = await confirmationResultRef.current.confirm(cleanCode);
      const cleanName = displayName.trim();
      if (cleanName && !cred.user.displayName) {
        await updateProfile(cred.user, { displayName: cleanName });
      }
      persistPendingProfile(
        cred.user.uid,
        cleanName || cred.user.displayName || 'Community Member',
        cred.user.phoneNumber || sentPhoneDisplay
      );
      resetRecaptcha();
      onAuthenticated();
      onClose();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err, 'phone'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setErrorMsg('Please enter your email address first.');
      return;
    }
    setSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setMode('reset-success');
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err, 'email-register'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      await sendEmailVerification(auth.currentUser);
      setInfoMsg(t.auth.verifyResent);
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err, 'email-register'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!auth.currentUser) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      await auth.currentUser.reload();
      if (isFirebaseUserVerified(auth.currentUser)) {
        await auth.currentUser.getIdToken(true);
        onAuthenticated();
        onClose();
      } else {
        setErrorMsg(t.auth.verifyStillPending);
      }
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err, 'email-register'));
    } finally {
      setSubmitting(false);
    }
  };

  const isPhoneMode = mode === 'phone-login' || mode === 'phone-register';
  const showBackArrow =
    !verificationPendingEmail &&
    (mode === 'forgot-password' || mode === 'reset-success' || isPhoneMode);

  const headingTitle = verificationPendingEmail
    ? t.auth.verifyTitle
    : mode === 'register'
    ? t.auth.createAccountTitle
    : mode === 'phone-register'
    ? t.auth.phoneRegisterTitle
    : mode === 'phone-login'
    ? t.auth.phoneLoginTitle
    : mode === 'forgot-password'
    ? t.auth.resetPasswordTitle
    : mode === 'reset-success'
    ? t.auth.passwordUpdatedTitle
    : t.auth.welcomeTitle;

  const headingSubtitle = verificationPendingEmail
    ? null
    : mode === 'forgot-password'
    ? t.auth.resetPasswordSubtitle
    : mode === 'reset-success'
    ? t.auth.passwordUpdatedSubtitle
    : mode === 'register' || mode === 'phone-register'
    ? 'Create your personal Shia Updates account in seconds.'
    : 'Sign in to RSVP, manage events, and customize your community profile.';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#043D2E]/55 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#FFFDF8] w-full sm:max-w-md max-h-[92vh] overflow-y-auto sm:rounded-3xl rounded-t-3xl p-5 sm:p-7 space-y-5 shadow-2xl border border-[#BD984B]/40"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Persistent invisible reCAPTCHA mount for Firebase Phone Auth */}
        <div ref={recaptchaContainerRef} className="hidden" aria-hidden="true" />

        {/* Header with Welcome-style Green Shia Updates Logo */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            {showBackArrow && (
              <button
                type="button"
                onClick={() =>
                  switchMode(mode === 'phone-register' ? 'register' : 'login')
                }
                aria-label={t.auth.backToLogin}
                className="w-10 h-10 bg-transparent border-0 rounded-full flex items-center justify-center text-[#075B45] hover:text-[#054635] active:opacity-70 shrink-0 cursor-pointer transition-colors -ml-1.5"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <div className="min-w-0 space-y-2">
              <picture className="block">
                <source srcSet="/assets/shia-updates-logo-green.webp" type="image/webp" />
                <img
                  src="/assets/aistudio/512-512-green-text-icon_90ad226a.png"
                  alt="Shia Updates"
                  width={512}
                  height={512}
                  loading="eager"
                  decoding="sync"
                  className="w-16 sm:w-[72px] h-auto object-contain select-none"
                />
              </picture>
              <h2 className="text-2xl font-bold text-[#075B45] tracking-tight leading-tight">
                {headingTitle}
              </h2>
              {headingSubtitle && (
                <p className="text-xs sm:text-sm text-[#4E5B61] leading-relaxed">
                  {headingSubtitle}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.actions.close}
            className="w-10 h-10 rounded-full hover:bg-[#F2ECE0] flex items-center justify-center text-[#263238] shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2.5 leading-relaxed">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {infoMsg && (
          <div className="p-3.5 rounded-xl bg-[#075B45]/10 border border-[#075B45]/25 text-xs text-[#075B45] flex items-start gap-2.5 leading-relaxed">
            <Check className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        {verificationPendingEmail ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[#FAF7F0] border border-[#BD984B]/40 space-y-2">
              <div className="text-xs font-semibold text-[#075B45]">{verificationPendingEmail}</div>
              <p className="text-xs sm:text-sm text-[#263238] leading-relaxed">
                {t.auth.verifyMessage}
              </p>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={handleRefreshVerification}
              className="w-full min-h-[48px] rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{t.auth.refreshVerify}</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleResendVerification}
              className="w-full min-h-[44px] rounded-xl border border-[#BD984B]/50 bg-[#FAF7F0] text-sm font-medium text-[#263238] hover:bg-[#F2ECE0] cursor-pointer disabled:opacity-60 transition-colors"
            >
              {t.auth.resendVerify}
            </button>
          </div>
        ) : mode === 'forgot-password' ? (
          <form onSubmit={handleForgotPasswordSubmit} className="space-y-4 text-sm">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#263238]">
                {t.auth.emailLabel}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#755718] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] cursor-pointer disabled:opacity-60 transition-colors"
            >
              {submitting ? '...' : t.auth.sendResetLink}
            </button>

            <button
              type="button"
              onClick={() => switchMode('login')}
              className="w-full min-h-[44px] rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-sm font-medium text-[#263238] hover:bg-[#F2ECE0] cursor-pointer transition-colors"
            >
              {t.auth.backToLogin}
            </button>
          </form>
        ) : mode === 'reset-success' ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[#075B45]/8 border border-[#075B45]/25 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#075B45] shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs sm:text-sm text-[#263238]">
                <p className="font-semibold text-[#075B45]">{t.auth.resetSent}</p>
                {email.trim() && (
                  <p className="text-xs text-[#4E5B61] font-medium">{email.trim()}</p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => switchMode('login')}
              className="w-full min-h-[48px] rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] cursor-pointer transition-colors"
            >
              {t.auth.backToLogin}
            </button>
          </div>
        ) : isPhoneMode ? (
          phoneStep === 'enter-phone' ? (
            <form onSubmit={sendOtpToPhone} className="space-y-4 text-sm">
              {mode === 'phone-register' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#263238]">
                    {t.profile.fullName} *
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-[#755718] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Ali Rizvi"
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#263238]">
                  {t.auth.mobileLabel} *
                </label>
                <div className="flex gap-2">
                  <select
                    value={dialCode}
                    onChange={(e) => setDialCode(e.target.value)}
                    aria-label="Country code"
                    className="h-11 px-2.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-xs sm:text-sm font-medium text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15 shrink-0"
                  >
                    {COUNTRY_DIAL_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <div className="relative flex-1">
                    <Phone className="w-4 h-4 text-[#755718] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="tel"
                      inputMode="tel"
                      required
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="98765 43210"
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] cursor-pointer disabled:opacity-60 transition-colors"
              >
                {submitting ? 'Sending OTP...' : t.auth.sendOtp}
              </button>

              <p className="text-center text-xs text-[#4E5B61]">
                {mode === 'phone-register' ? (
                  <>
                    {t.auth.alreadyHaveAccount}{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('phone-login')}
                      className="font-semibold text-[#075B45] hover:underline cursor-pointer"
                    >
                      {t.auth.signInLink}
                    </button>
                  </>
                ) : (
                  <>
                    {t.auth.newUserPrompt}{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('phone-register')}
                      className="font-semibold text-[#075B45] hover:underline cursor-pointer"
                    >
                      {t.auth.createAccountLink}
                    </button>
                  </>
                )}
              </p>
            </form>
          ) : (
            <form onSubmit={handleVerifyPhoneOtp} className="space-y-4 text-sm">
              <div className="p-3.5 rounded-2xl bg-[#FAF7F0] border border-[#BD984B]/35 space-y-1">
                <p className="text-xs text-[#4E5B61]">{t.auth.otpSentTo}</p>
                <p className="text-sm font-bold text-[#075B45]">{sentPhoneDisplay}</p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#263238]">
                  {t.auth.otpLabel}
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#755718] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="• • • • • •"
                    className="w-full h-12 pl-10 pr-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-center text-lg font-bold tracking-[0.35em] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] cursor-pointer disabled:opacity-60 transition-colors"
              >
                {submitting ? 'Verifying...' : t.auth.verifyOtp}
              </button>

              <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setPhoneStep('enter-phone');
                    setOtpCode('');
                    setErrorMsg(null);
                  }}
                  className="font-medium text-[#4E5B61] hover:text-[#075B45] hover:underline cursor-pointer"
                >
                  {t.auth.changeNumber}
                </button>
                <button
                  type="button"
                  disabled={submitting || resendCooldown > 0}
                  onClick={() => void sendOtpToPhone()}
                  className="font-semibold text-[#075B45] hover:underline disabled:opacity-50 cursor-pointer tabular-nums"
                >
                  {resendCooldown > 0
                    ? `${t.auth.resendOtp} (${resendCooldown}s)`
                    : t.auth.resendOtp}
                </button>
              </div>
            </form>
          )
        ) : (
          <div className="space-y-4">
            {/* Quick Identity Providers: Google & Mobile OTP */}
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogleSignIn}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] hover:bg-[#F2ECE0] text-sm font-semibold text-[#263238] flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-60 shadow-xs"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>{t.actions.signInGoogle}</span>
              </button>

              {onBrowseAsGuest && (
                <div className="text-center">
                  <button
                    type="button"
                    data-compact-icon="true"
                    onClick={onBrowseAsGuest}
                    className="inline-flex items-center justify-center min-h-[38px] px-3 py-1 text-xs sm:text-sm font-semibold text-[#075B45] hover:text-[#043D2E] hover:underline underline-offset-4 cursor-pointer transition-colors"
                  >
                    Bina login ke events dekhein
                  </button>
                </div>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={() =>
                  switchMode(mode === 'register' ? 'phone-register' : 'phone-login')
                }
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] hover:bg-[#F2ECE0] text-sm font-semibold text-[#263238] flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60 shadow-xs"
              >
                <Phone className="w-4 h-4 text-[#075B45] shrink-0" />
                <span>{t.auth.continueWithPhone}</span>
              </button>
            </div>

            <div className="relative flex items-center justify-center py-0.5">
              <div className="border-t border-[#BD984B]/30 w-full" />
              <span className="bg-[#FFFDF8] px-3 text-[11px] font-medium text-[#4E5B61] whitespace-nowrap">
                or continue with email
              </span>
              <div className="border-t border-[#BD984B]/30 w-full" />
            </div>

            {mode === 'login' ? (
              <form onSubmit={handleEmailLogin} noValidate className="space-y-3.5 text-sm">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#263238]">
                    {t.auth.emailLabel}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#755718] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (fieldErrorMsg) setFieldErrorMsg(null);
                      }}
                      placeholder="name@example.com"
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-[#263238]">
                      {t.auth.passwordLabel}
                    </label>
                    <button
                      type="button"
                      data-compact-icon="true"
                      onClick={() => switchMode('forgot-password')}
                      className="text-sm font-semibold text-[#075B45] hover:text-[#043D2E] underline underline-offset-4 cursor-pointer min-h-[36px] inline-flex items-center px-1"
                    >
                      {t.auth.forgotPassword}
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#755718] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrorMsg) setFieldErrorMsg(null);
                      }}
                      placeholder="••••••••"
                      className="w-full h-11 pl-10 pr-12 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="w-10 h-10 rounded-lg text-[#4E5B61] hover:text-[#075B45] flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {fieldErrorMsg && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm font-medium text-red-800 flex items-start gap-2 leading-snug"
                  >
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
                    <span>{fieldErrorMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || !email.trim() || !password}
                  className="w-full min-h-[48px] rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] cursor-pointer disabled:bg-[#075B45]/40 disabled:text-[#FAF7F0]/85 disabled:hover:bg-[#075B45]/40 disabled:cursor-not-allowed disabled:shadow-none transition-colors shadow-xs"
                >
                  {submitting ? 'Signing in...' : 'Log in'}
                </button>

                <p className="text-center text-xs sm:text-sm text-[#4E5B61] pt-1">
                  {t.auth.newUserPrompt}{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="font-semibold text-[#075B45] hover:underline cursor-pointer"
                  >
                    {t.auth.createAccountLink}
                  </button>
                </p>
              </form>
            ) : (
              <form onSubmit={handleEmailRegister} noValidate className="space-y-3.5 text-sm">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#263238]">
                    Name *
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-[#755718] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => {
                        setDisplayName(e.target.value);
                        if (fieldErrorMsg) setFieldErrorMsg(null);
                      }}
                      placeholder="Ali Rizvi"
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#263238]">
                    Email *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#755718] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (fieldErrorMsg) setFieldErrorMsg(null);
                      }}
                      placeholder="name@example.com"
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#263238]">
                    City *
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-[#755718] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      required
                      aria-label="City"
                      value={registerCity}
                      onChange={(e) => {
                        setRegisterCity(e.target.value);
                        if (fieldErrorMsg) setFieldErrorMsg(null);
                      }}
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
                    >
                      {cityOptions.map((cityItem) => (
                        <option key={cityItem.id} value={cityItem.name}>
                          {cityItem.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#263238]">
                    Password *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#755718] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrorMsg) setFieldErrorMsg(null);
                      }}
                      placeholder={t.auth.passwordHint}
                      className="w-full h-11 pl-10 pr-12 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="w-10 h-10 rounded-lg text-[#4E5B61] hover:text-[#075B45] flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#263238]">
                    Confirm Password *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#755718] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (fieldErrorMsg) setFieldErrorMsg(null);
                      }}
                      placeholder="Re-enter your password"
                      className="w-full h-11 pl-10 pr-12 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                      }
                      className="w-10 h-10 rounded-lg text-[#4E5B61] hover:text-[#075B45] flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {fieldErrorMsg && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm font-medium text-red-800 flex items-start gap-2 leading-snug"
                  >
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
                    <span>{fieldErrorMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    submitting ||
                    !displayName.trim() ||
                    !email.trim() ||
                    !registerCity ||
                    !password ||
                    !confirmPassword
                  }
                  className="w-full min-h-[48px] rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] cursor-pointer disabled:bg-[#075B45]/40 disabled:text-[#FAF7F0]/85 disabled:hover:bg-[#075B45]/40 disabled:cursor-not-allowed disabled:shadow-none transition-colors shadow-xs"
                >
                  {submitting ? 'Creating account...' : t.auth.registerButton}
                </button>

                <p className="text-center text-xs sm:text-sm text-[#4E5B61] pt-1">
                  {t.auth.alreadyHaveAccount}{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-semibold text-[#075B45] hover:underline cursor-pointer"
                  >
                    {t.auth.signInLink}
                  </button>
                </p>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
