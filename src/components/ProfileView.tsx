import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Building2,
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  Globe,
  HeartHandshake,
  HelpCircle,
  LogOut,
  MapPin,
  Share2,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import type {
  AdminCmsPageRecord,
  AttendanceStatus,
  CityItem,
  CommunityEvent,
  CommunityNotification,
  ContactRequestAction,
  ContactRequestRecord,
  HijriMonthStartRecord,
  InteqalAnnouncement,
  LanguageCode,
  PromotionalBanner,
  TextSizePreference,
  UserGeoLocation,
  UserGender,
  UserPrivateInfo,
  UserProfile,
  UserRole,
} from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import type { ActivityIndicatorState } from '../utils/activityIndicator';
import type { ProfileSubPage } from '../utils/headerConfig';
import { copyShareText } from '../utils/shareListing';
import { ProfileActionModals, type ProfileModalType } from './ProfileActionModals';
import { ProfileEditSubPage } from './profile/ProfileEditSubPage';
import { MyActivitySubPage } from './profile/MyActivitySubPage';
import { LanguageDisplaySubPage } from './profile/LanguageDisplaySubPage';
import { APP_VERSION_LABEL, HelpAboutSubPage } from './profile/HelpAboutSubPage';

interface ProfileViewProps {
  lang: LanguageCode;
  isSignedIn: boolean;
  isAdmin: boolean;
  currentUid?: string | null;
  userRole?: UserRole;
  userEmail?: string;
  userPhoneNumber?: string;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  authProviderIds?: string[];
  userPhoto?: string;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  cities: CityItem[];
  selectedCity: string;
  subPage: ProfileSubPage;
  onChangeSubPage: (next: ProfileSubPage) => void;
  activityIndicator: ActivityIndicatorState;
  events: CommunityEvent[];
  userListings: CommunityEvent[];
  userInteqalAnnouncements?: InteqalAnnouncement[];
  userBanners?: PromotionalBanner[];
  categories: import('../types').EventCategory[];
  hijriMonthStarts?: HijriMonthStartRecord[];
  userLocation: UserGeoLocation;
  userAttendanceMap: Record<string, AttendanceStatus>;
  pendingApprovalCount?: number;
  notifications?: CommunityNotification[];
  readNotificationIds?: Set<string>;
  incomingContactRequests?: ContactRequestRecord[];
  outgoingContactRequests?: ContactRequestRecord[];
  onReplyContactRequest?: (input: {
    requestId: string;
    action: ContactRequestAction;
    replyMessage?: string;
    legacyListingContact?: string;
  }) => Promise<void>;
  showContactPrivacyNotice?: boolean;
  onDismissContactPrivacyNotice?: () => void;
  onMarkNotificationRead?: (id: string) => void;
  onMarkAllNotificationsRead?: () => void;
  eventRemindersEnabled?: boolean;
  scheduledReminderCount?: number;
  onToggleEventReminders?: (next: boolean) => Promise<void> | void;
  textSize: TextSizePreference;
  onChangeTextSize: (next: TextSizePreference) => void;
  onChangeLanguage: (lang: LanguageCode) => void;
  onChangeCity: (city: string) => void;
  onSaveProfile: (
    profileData: {
      displayName: string;
      city: string;
      location?: string;
      preferredLanguage: LanguageCode;
      gender: UserGender;
      dateOfBirth?: string;
      preferredAudience: UserProfile['preferredAudience'];
      photoUrl?: string;
    },
    privateData: {
      email: string;
      mobileNumber?: string;
      notificationsEnabled: boolean;
      cityAlerts: boolean;
      eventReminders: boolean;
      privacyShowProfileToOrganizers: boolean;
    }
  ) => Promise<void>;
  onResendVerification?: () => Promise<void>;
  onRefreshVerification?: () => Promise<boolean>;
  onUpdateAuthEmail?: (nextEmail: string) => Promise<'updated' | 'verification_sent'>;
  onSignIn: () => void;
  onSignOut: () => void | Promise<void>;
  onDeleteAccount?: (passwordForReauth?: string) => Promise<void>;
  onOpenDonation: () => void;
  onOpenBusinessAd: () => void;
  onOpenAdminPanel: () => void;
  onSelectEvent: (ev: CommunityEvent) => void;
  onRepostEvent?: (ev: CommunityEvent) => void;
  onSelectInteqal?: (item: InteqalAnnouncement) => void;
  onSelectInteqalById?: (inteqalId: string) => void;
  supportEmail?: string;
  cmsPages?: AdminCmsPageRecord[];
}

export function ProfileView({
  lang,
  isSignedIn,
  isAdmin,
  currentUid,
  userRole,
  userEmail,
  userPhoneNumber,
  emailVerified = false,
  phoneVerified = false,
  authProviderIds = [],
  userPhoto,
  profile,
  privateInfo,
  cities,
  selectedCity,
  subPage,
  onChangeSubPage,
  activityIndicator,
  events,
  userListings,
  userInteqalAnnouncements = [],
  userBanners = [],
  categories,
  hijriMonthStarts = [],
  userLocation,
  userAttendanceMap,
  pendingApprovalCount = 0,
  notifications = [],
  readNotificationIds = new Set<string>(),
  incomingContactRequests = [],
  outgoingContactRequests = [],
  onReplyContactRequest,
  showContactPrivacyNotice = false,
  onDismissContactPrivacyNotice,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  eventRemindersEnabled = true,
  scheduledReminderCount = 0,
  onToggleEventReminders,
  textSize,
  onChangeTextSize,
  onChangeLanguage,
  onChangeCity,
  onSaveProfile,
  onResendVerification,
  onRefreshVerification,
  onUpdateAuthEmail,
  onSignIn,
  onSignOut,
  onDeleteAccount,
  onOpenDonation,
  onOpenBusinessAd,
  onOpenAdminPanel,
  onSelectEvent,
  onRepostEvent,
  onSelectInteqal,
  onSelectInteqalById,
  supportEmail,
  cmsPages,
}: ProfileViewProps) {
  const t = TRANSLATIONS[lang];
  const [activeModal, setActiveModal] = useState<ProfileModalType | null>(null);
  const [shareToast, setShareToast] = useState<string | null>(null);

  // Delete Account Popup State (triggered from Profile > Account Settings)
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [showDeletePassword, setShowDeletePassword] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [photoUrl, setPhotoUrl] = useState<string>(
    profile ? profile.photoUrl || '' : userPhoto || ''
  );

  useEffect(() => {
    setPhotoUrl(profile ? profile.photoUrl || '' : userPhoto || '');
  }, [profile, userPhoto]);

  const effectiveEmail = userEmail || privateInfo?.email || '';
  const effectiveMobile = privateInfo?.mobileNumber || userPhoneNumber || '';
  const displayName = profile?.displayName || 'Community Member';
  const activeCity = profile?.city || selectedCity || 'Mumbai';
  const roleLabel =
    userRole === 'owner' ? 'Platform Owner' : userRole === 'admin' || isAdmin ? 'Admin' : 'Member';

  const usesPasswordProvider = authProviderIds.includes('password');
  const isGoogleOnlyProvider =
    authProviderIds.length > 0 &&
    !usesPasswordProvider &&
    authProviderIds.includes('google.com');

  const openDeleteModal = () => {
    setDeleteError(null);
    setDeletePassword('');
    setDeleteConfirmText('');
    setShowDeletePassword(false);
    setShowDeleteModal(true);
  };

  const closeDeleteModal = () => {
    if (deletingAccount) return;
    setShowDeleteModal(false);
    setDeleteError(null);
    setDeletePassword('');
    setDeleteConfirmText('');
  };

  const handleDeleteConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onDeleteAccount) return;
    setDeleteError(null);
    if (!isGoogleOnlyProvider && !deletePassword.trim()) {
      setDeleteError('Account delete karne ke liye apna current password darj karein.');
      return;
    }
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      setDeleteError('Confirm karne ke liye neeche box mein DELETE type karein.');
      return;
    }
    setDeletingAccount(true);
    try {
      await onDeleteAccount(deletePassword.trim() || undefined);
      setShowDeleteModal(false);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete account right now.');
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleShareApp = async () => {
    const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const shareText = `Shia Updates — Majlis, Jashan, Inteqal, Namaz timings aur Shia Hijri Calendar ek jagah.\n${shareUrl}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Shia Updates',
          text: 'Shia Updates — Majlis, Jashan, Inteqal, Namaz timings aur Shia Hijri Calendar.',
          url: shareUrl,
        });
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }
    const copied = await copyShareText(shareText);
    if (copied) {
      setShareToast('App link copy ho gaya hai.');
      window.setTimeout(() => setShareToast(null), 2600);
    }
  };

  const languageLabel =
    lang === 'hi'
      ? 'हिन्दी (Hindi)'
      : lang === 'ur'
      ? 'اردو (Urdu)'
      : lang === 'hinglish'
      ? 'Hinglish'
      : 'English';

  const textSizeLabel =
    textSize === 'large'
      ? t.profile.textSizeLarge
      : textSize === 'xlarge'
      ? t.profile.textSizeXLarge
      : t.profile.textSizeNormal;

  const dotColorClass =
    activityIndicator.color === 'red'
      ? 'bg-red-500'
      : activityIndicator.color === 'maroon'
      ? 'bg-[#800020]'
      : activityIndicator.color === 'green'
      ? 'bg-emerald-600'
      : '';

  return (
    <>
      {subPage === 'edit' ? (
        <ProfileEditSubPage
          lang={lang}
          isSignedIn={isSignedIn}
          userEmail={userEmail}
          userPhoneNumber={userPhoneNumber}
          emailVerified={emailVerified}
          phoneVerified={phoneVerified}
          authProviderIds={authProviderIds}
          userPhoto={userPhoto}
          profile={profile}
          privateInfo={privateInfo}
          cities={cities}
          selectedCity={selectedCity}
          onRequireSignIn={onSignIn}
          onOpenAvatarModal={() => setActiveModal('avatar')}
          onSaveAll={async (payload) => {
            await onSaveProfile(
              {
                displayName: payload.displayName,
                city: payload.city,
                location: payload.location,
                preferredLanguage: profile?.preferredLanguage || lang,
                gender: payload.gender,
                dateOfBirth: payload.dateOfBirth,
                preferredAudience: payload.preferredAudience,
                photoUrl: photoUrl.trim(),
              },
              {
                email: payload.email,
                mobileNumber: payload.mobileNumber,
                notificationsEnabled: privateInfo?.notificationsEnabled ?? true,
                cityAlerts: privateInfo?.cityAlerts ?? true,
                eventReminders: privateInfo?.eventReminders ?? true,
                privacyShowProfileToOrganizers:
                  privateInfo?.privacyShowProfileToOrganizers ?? true,
              }
            );
          }}
          onChangeCity={onChangeCity}
          onResendVerification={onResendVerification}
          onRefreshVerification={onRefreshVerification}
          onUpdateAuthEmail={onUpdateAuthEmail}
          onOpenDeleteAccount={openDeleteModal}
        />
      ) : subPage === 'activity' ? (
        <MyActivitySubPage
          lang={lang}
          isSignedIn={isSignedIn}
          isAdmin={isAdmin}
          currentUid={currentUid}
          events={events}
          organizerEvents={userListings}
          userInteqalAnnouncements={userInteqalAnnouncements}
          userBanners={userBanners}
          categories={categories}
          hijriMonthStarts={hijriMonthStarts}
          userLocation={userLocation}
          userAttendanceMap={userAttendanceMap}
          notifications={notifications}
          readNotificationIds={readNotificationIds}
          incomingContactRequests={incomingContactRequests}
          outgoingContactRequests={outgoingContactRequests}
          onReplyContactRequest={onReplyContactRequest}
          showContactPrivacyNotice={showContactPrivacyNotice}
          onDismissContactPrivacyNotice={onDismissContactPrivacyNotice}
          eventRemindersEnabled={eventRemindersEnabled}
          scheduledReminderCount={scheduledReminderCount}
          onToggleEventReminders={onToggleEventReminders}
          onMarkNotificationRead={onMarkNotificationRead}
          onMarkAllNotificationsRead={onMarkAllNotificationsRead}
          onSelectEvent={onSelectEvent}
          onRepostEvent={onRepostEvent}
          onSelectInteqal={onSelectInteqal}
          onSelectInteqalById={onSelectInteqalById}
          onRequireSignIn={onSignIn}
        />
      ) : subPage === 'language' ? (
        <LanguageDisplaySubPage
          lang={lang}
          textSize={textSize}
          onChangeLanguage={onChangeLanguage}
          onChangeTextSize={onChangeTextSize}
        />
      ) : subPage === 'help' ? (
        <HelpAboutSubPage supportEmail={supportEmail} cmsPages={cmsPages} />
      ) : (
        <div className="max-w-3xl mx-auto space-y-5">
          {/* 1. TOP CARD: Only Photo, Name, Role, City, and Admin Button (admin only) */}
          {isSignedIn ? (
            <section className="bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 p-5 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt={displayName}
                      className="w-16 h-16 rounded-full object-cover border-2 border-[#BD984B] shadow-xs shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-[#075B45] border-2 border-[#BD984B]/70 text-[#FAF7F0] text-xl font-bold flex items-center justify-center shrink-0">
                      {(displayName || effectiveEmail || effectiveMobile || 'S')
                        .charAt(0)
                        .toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-bold text-[#075B45] truncate">
                        {displayName}
                      </h2>
                      <span className="text-xs font-semibold text-[#755718]">
                        · {roleLabel}
                      </span>
                    </div>
                    <div className="inline-flex items-center gap-1.5 text-xs text-[#4E5B61]">
                      <MapPin className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                      <span className="truncate">{activeCity}</span>
                    </div>
                  </div>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={onOpenAdminPanel}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#043D2E] border border-[#BD984B]/50 text-[#FAF7F0] text-xs sm:text-sm font-semibold hover:bg-[#075B45] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs shrink-0"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#BD984B]" />
                    <span>{t.actions.adminPanel}</span>
                    {pendingApprovalCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-md bg-amber-400 text-[#043D2E] text-[0.65rem] font-bold tabular-nums">
                        {pendingApprovalCount}
                      </span>
                    )}
                  </button>
                )}
              </div>
            </section>
          ) : (
            <section className="bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-xs">
              <div className="space-y-1 min-w-0">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#755718]">
                  <span className="text-[#BD984B] text-[0.85rem] leading-none" aria-hidden="true">
                    ♦
                  </span>
                  <span>{t.appName}</span>
                </div>
                <h2 className="text-xl font-bold text-[#075B45] tracking-tight break-words">
                  {t.onboarding.welcomeTitle}
                </h2>
                <p className="text-sm text-[#4E5B61]">{t.details.signInToRsvp}</p>
              </div>
              <button
                type="button"
                onClick={onSignIn}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] cursor-pointer whitespace-nowrap transition-colors shadow-xs shrink-0"
              >
                {t.actions.loginOrSignup}
              </button>
            </section>
          )}

          {shareToast && (
            <div
              role="status"
              className="px-4 py-2.5 rounded-2xl bg-[#FFFDF8] border border-[#075B45]/30 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#075B45] shadow-xs"
            >
              <Check className="w-4 h-4" />
              <span>{shareToast}</span>
            </div>
          )}

          {/* 2–5. MAIN LIST VIEW */}
          <div className="bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 overflow-hidden shadow-xs divide-y divide-[#BD984B]/20">
            {/* Profile */}
            <button
              type="button"
              onClick={() => {
                if (!isSignedIn) {
                  onSignIn();
                  return;
                }
                onChangeSubPage('edit');
              }}
              className="w-full min-h-[60px] px-5 py-3.5 text-left flex items-center justify-between gap-4 hover:bg-[#FAF7F0] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/30 text-[#075B45] flex items-center justify-center shrink-0">
                  <UserIcon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#263238]">Profile</div>
                  <div className="text-xs text-[#4E5B61] truncate">
                    {isSignedIn
                      ? 'Name, DOB, Gender, Mobile, Email, City'
                      : t.actions.loginOrSignup}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#BD984B] shrink-0" />
            </button>

            {/* My Activity (with Green / Red + "Rejected" / Maroon Dot Indicator) */}
            <button
              type="button"
              data-testid="profile-my-activity-row"
              onClick={() => {
                if (!isSignedIn) {
                  onSignIn();
                  return;
                }
                onChangeSubPage('activity');
              }}
              className="w-full min-h-[60px] px-5 py-3.5 text-left flex items-center justify-between gap-4 hover:bg-[#FAF7F0] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/30 text-[#075B45] flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#263238]">My Activity</div>
                  <div className="text-xs text-[#4E5B61] truncate">
                    My Events, Interested &amp; Notifications
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {activityIndicator.color && (
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      data-testid="my-activity-indicator-dot"
                      className={`w-2.5 h-2.5 rounded-full ${dotColorClass}`}
                      aria-hidden="true"
                    />
                    {activityIndicator.showRejectedText && (
                      <span className="text-xs font-semibold text-red-700">Rejected</span>
                    )}
                  </span>
                )}
                <ChevronRight className="w-4 h-4 text-[#BD984B]" />
              </div>
            </button>

            {/* Language & Display */}
            <button
              type="button"
              onClick={() => onChangeSubPage('language')}
              className="w-full min-h-[60px] px-5 py-3.5 text-left flex items-center justify-between gap-4 hover:bg-[#FAF7F0] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/30 text-[#075B45] flex items-center justify-center shrink-0">
                  <Globe className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#263238]">
                    Language &amp; Display
                  </div>
                  <div className="text-xs text-[#4E5B61] truncate">
                    {languageLabel} · {textSizeLabel}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#BD984B] shrink-0" />
            </button>

            {/* Donate */}
            <button
              type="button"
              onClick={onOpenDonation}
              className="w-full min-h-[60px] px-5 py-3.5 text-left flex items-center justify-between gap-4 hover:bg-[#FAF7F0] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/30 text-[#075B45] flex items-center justify-center shrink-0">
                  <HeartHandshake className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#263238]">Donate</div>
                  <div className="text-xs text-[#4E5B61] truncate">
                    Is app ko chalaye rakhne mein madad karein
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#BD984B] shrink-0" />
            </button>

            {/* Promote Business */}
            <button
              type="button"
              onClick={onOpenBusinessAd}
              className="w-full min-h-[60px] px-5 py-3.5 text-left flex items-center justify-between gap-4 hover:bg-[#FAF7F0] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/30 text-[#075B45] flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#263238]">Promote Business</div>
                  <div className="text-xs text-[#4E5B61] truncate">{t.ads.title}</div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#BD984B] shrink-0" />
            </button>

            {/* Share this app */}
            <button
              type="button"
              onClick={() => void handleShareApp()}
              className="w-full min-h-[60px] px-5 py-3.5 text-left flex items-center justify-between gap-4 hover:bg-[#FAF7F0] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/30 text-[#075B45] flex items-center justify-center shrink-0">
                  <Share2 className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#263238]">Share this app</div>
                  <div className="text-xs text-[#4E5B61] truncate">
                    Apne doston aur community ke saath share karein
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#BD984B] shrink-0" />
            </button>

            {/* Help & About */}
            <button
              type="button"
              onClick={() => onChangeSubPage('help')}
              className="w-full min-h-[60px] px-5 py-3.5 text-left flex items-center justify-between gap-4 hover:bg-[#FAF7F0] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/30 text-[#075B45] flex items-center justify-center shrink-0">
                  <HelpCircle className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#263238]">Help &amp; About</div>
                  <div className="text-xs text-[#4E5B61] truncate">
                    Privacy Policy, Terms, Contact · v{APP_VERSION_LABEL}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#BD984B] shrink-0" />
            </button>

            {/* Logout */}
            {isSignedIn && (
              <button
                type="button"
                onClick={() => setActiveModal('logout')}
                className="w-full min-h-[60px] px-5 py-3.5 text-left flex items-center justify-between gap-4 hover:bg-[#FAF7F0] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/30 text-[#075B45] flex items-center justify-center shrink-0">
                    <LogOut className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#263238]">{t.profile.logout}</div>
                    <div className="text-xs text-[#4E5B61] truncate">
                      Sign out of your account
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#BD984B] shrink-0" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Delete Account Confirmation Modal Popup */}
      {showDeleteModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-modal-title"
          onClick={closeDeleteModal}
          className="fixed inset-0 z-50 bg-[#043D2E]/65 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-[#FFFDF8] border border-red-200 shadow-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <h3
                    id="delete-account-modal-title"
                    className="text-base font-bold text-red-700"
                  >
                    {t.profile.deleteAccount}
                  </h3>
                  <p className="text-xs text-[#4E5B61]">Permanent account deletion</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={deletingAccount}
                aria-label="Close"
                className="w-9 h-9 rounded-xl border border-[#BD984B]/30 bg-[#FAF7F0] text-[#4E5B61] hover:text-[#263238] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-[#4E5B61] leading-relaxed">
              Account delete karne par aapka profile data aur login access hamesha ke liye khatam ho jayega. Yeh action wapas nahi ho sakta.
            </p>

            {userRole === 'owner' ? (
              <div className="space-y-4">
                <div className="p-3.5 rounded-2xl bg-[#FAF7F0] border border-[#BD984B]/40 text-xs sm:text-sm text-[#263238]">
                  The Platform Owner account is protected from self-service deletion.
                </div>
                <button
                  type="button"
                  onClick={closeDeleteModal}
                  className="w-full min-h-[2.75rem] px-4 py-2.5 rounded-xl border border-[#BD984B]/40 bg-[#FAF7F0] text-sm font-semibold text-[#263238] cursor-pointer"
                >
                  {t.actions.close}
                </button>
              </div>
            ) : (
              <form onSubmit={handleDeleteConfirm} className="space-y-4">
                {!isGoogleOnlyProvider ? (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="delete-account-password"
                      className="block text-xs font-semibold text-[#263238]"
                    >
                      Password darj karein *
                    </label>
                    <div className="relative">
                      <input
                        id="delete-account-password"
                        type={showDeletePassword ? 'text' : 'password'}
                        required
                        autoFocus
                        value={deletePassword}
                        onChange={(e) => setDeletePassword(e.target.value)}
                        placeholder="Apna current password likhein"
                        className="w-full min-h-[2.75rem] pl-3.5 pr-11 rounded-xl border border-red-200 bg-[#FAF7F0] text-sm text-[#263238] focus:outline-none focus:border-red-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowDeletePassword((prev) => !prev)}
                        aria-label={showDeletePassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg text-[#4E5B61] hover:text-[#263238] flex items-center justify-center cursor-pointer"
                      >
                        {showDeletePassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/35 text-xs text-[#4E5B61]">
                    Confirm dabane par Google account re-authentication popup khulega.
                  </div>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="delete-account-confirm-text"
                    className="block text-xs font-semibold text-[#263238]"
                  >
                    Confirm karne ke liye{' '}
                    <span className="font-mono font-bold text-red-700">DELETE</span> type karein *
                  </label>
                  <input
                    id="delete-account-confirm-text"
                    type="text"
                    required
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder="DELETE"
                    className="w-full min-h-[2.75rem] px-3.5 rounded-xl border border-red-200 bg-[#FAF7F0] text-sm text-[#263238] focus:outline-none focus:border-red-600"
                  />
                </div>

                {deleteError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed font-medium"
                  >
                    {deleteError}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={deletingAccount}
                    onClick={closeDeleteModal}
                    className="min-h-[2.75rem] px-4 py-2.5 rounded-xl border border-[#BD984B]/40 bg-[#FAF7F0] text-sm font-medium text-[#263238] hover:bg-[#F4EFE2] cursor-pointer"
                  >
                    {t.actions.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={deletingAccount}
                    className="min-h-[2.75rem] px-5 py-2.5 rounded-xl bg-red-700 text-white text-sm font-semibold hover:bg-red-800 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{deletingAccount ? 'Deleting...' : 'Delete Account'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Avatar Photo Cropper Modal & Logout Confirmation Modal */}
      <ProfileActionModals
        activeModal={activeModal}
        lang={lang}
        isSignedIn={isSignedIn}
        displayName={displayName}
        dateOfBirth={profile?.dateOfBirth || ''}
        gender={profile?.gender || 'prefer_not_to_say'}
        mobileNumber={effectiveMobile}
        userPhoneNumber={userPhoneNumber}
        phoneVerified={phoneVerified}
        effectiveEmail={effectiveEmail}
        emailVerified={emailVerified}
        authProviderIds={authProviderIds}
        photoUrl={photoUrl}
        city={activeCity}
        locationText={profile?.location || ''}
        cities={cities}
        onClose={() => setActiveModal(null)}
        onSaveFields={async (patch) => {
          if (patch.photoUrl === undefined) return;
          const nextPhoto = patch.photoUrl.trim();
          setPhotoUrl(nextPhoto);
          await onSaveProfile(
            {
              displayName: profile?.displayName || 'Community Member',
              city: activeCity,
              location: profile?.location || '',
              preferredLanguage: profile?.preferredLanguage || lang,
              gender: profile?.gender || 'prefer_not_to_say',
              dateOfBirth: profile?.dateOfBirth || '',
              preferredAudience: profile?.preferredAudience || 'all',
              photoUrl: nextPhoto,
            },
            {
              email: effectiveEmail,
              mobileNumber: effectiveMobile,
              notificationsEnabled: privateInfo?.notificationsEnabled ?? true,
              cityAlerts: privateInfo?.cityAlerts ?? true,
              eventReminders: privateInfo?.eventReminders ?? true,
              privacyShowProfileToOrganizers:
                privateInfo?.privacyShowProfileToOrganizers ?? true,
            }
          );
        }}
        onChangeLanguage={onChangeLanguage}
        onChangeCity={onChangeCity}
        onDetectCity={() => {}}
        locatingCity={false}
        onConfirmLogout={onSignOut}
      />
    </>
  );
}
