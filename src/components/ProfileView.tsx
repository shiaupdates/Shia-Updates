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
  UserGeoLocation,
  UserGender,
  UserPrivateInfo,
  UserProfile,
  UserRole,
} from '../types';
import type { AppTextSize } from '../utils/textSize';
import { interpolate, TRANSLATIONS } from '../i18n/translations';
import type { ActivityIndicatorState } from '../utils/activityIndicator';
import type { ProfileSubPage } from '../utils/headerConfig';
import { copyShareText } from '../utils/shareListing';
import { ProfileActionModals, type ProfileModalType } from './ProfileActionModals';
import { ProfileEditSubPage } from './profile/ProfileEditSubPage';
import { MyActivitySubPage } from './profile/MyActivitySubPage';
import { LanguageDisplaySubPage } from './profile/LanguageDisplaySubPage';
import { APP_VERSION_LABEL, HelpAboutSubPage } from './profile/HelpAboutSubPage';
import { Button, Card, Heading, Icon, Text } from './ui';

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
  textSize: AppTextSize;
  onChangeTextSize: (next: AppTextSize) => void;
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
      setDeleteError(t.profileUi.enterPasswordError);
      return;
    }
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      setDeleteError(t.profileUi.typeDeleteError);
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
    const shareText = interpolate(t.profileUi.shareAppText, { url: shareUrl });
    const shareShortText = interpolate(t.profileUi.shareAppText, { url: '' }).trim();
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Shia Updates',
          text: shareShortText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }
    const copied = await copyShareText(shareText);
    if (copied) {
      setShareToast(t.profileUi.appLinkCopied);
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
      : textSize === 'normal'
      ? t.profile.textSizeNormal
      : t.profile.textSizeSmall;

  const dotColorClass =
    activityIndicator.color === 'red'
      ? 'bg-danger'
      : activityIndicator.color === 'maroon'
      ? 'bg-maroon'
      : activityIndicator.color === 'green'
      ? 'bg-primary'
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
        <div className="max-w-3xl mx-auto space-y-6">
          {/* 1. TOP CARD: Only Photo, Name, Role, City, and Admin Button (admin only) */}
          {isSignedIn ? (
            <Card as="section">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt={displayName}
                      className="w-16 h-16 rounded-full object-cover border-2 border-border-strong shadow-xs shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-primary border-2 border-border-strong text-white ds-h1 flex items-center justify-center shrink-0">
                      {(displayName || effectiveEmail || effectiveMobile || 'S')
                        .charAt(0)
                        .toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Heading level={2} tone="primary" className="truncate">
                        {displayName}
                      </Heading>
                      <Text variant="caption" as="span" className="font-semibold text-accent-ink">
                        · {roleLabel}
                      </Text>
                    </div>
                    <div className="inline-flex items-center gap-2 text-text-secondary">
                      <Icon icon={MapPin} size="md" />
                      <Text variant="label" as="span" className="truncate">
                        {activeCity}
                      </Text>
                    </div>
                  </div>
                </div>

                {isAdmin && (
                  <Button
                    variant="primary"
                    icon={ShieldCheck}
                    onClick={onOpenAdminPanel}
                    className="bg-primary-deep hover:bg-primary shrink-0"
                  >
                    <span>{t.actions.adminPanel}</span>
                    {pendingApprovalCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-md bg-accent text-accent-ink ds-caption font-semibold tabular-nums">
                        {pendingApprovalCount}
                      </span>
                    )}
                  </Button>
                )}
              </div>
            </Card>
          ) : (
            <Card as="section" className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <Text variant="caption" className="font-semibold uppercase tracking-wider text-accent-ink inline-flex items-center gap-2">
                  <span className="text-accent leading-none" aria-hidden="true">♦</span>
                  <span>{t.appName}</span>
                </Text>
                <Heading level={2} tone="primary" className="break-words">
                  {t.onboarding.welcomeTitle}
                </Heading>
                <Text variant="body" tone="muted">{t.details.signInToRsvp}</Text>
              </div>
              <Button variant="primary" onClick={onSignIn} className="shrink-0 whitespace-nowrap">
                {t.actions.loginOrSignup}
              </Button>
            </Card>
          )}

          {shareToast && (
            <div
              role="status"
              className="px-4 py-2.5 rounded-2xl bg-surface border border-primary/30 inline-flex items-center gap-2 ds-label font-semibold text-primary shadow-xs"
            >
              <Icon icon={Check} size="md" />
              <span>{shareToast}</span>
            </div>
          )}

          {/* 2–5. MAIN LIST VIEW */}
          <Card noPadding className="overflow-hidden divide-y divide-border">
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
              className="w-full min-h-[60px] p-4 text-left flex items-center justify-between gap-4 hover:bg-bg transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon icon={UserIcon} box boxTone="primary" />
                <div className="min-w-0">
                  <Text variant="value">Profile</Text>
                  <Text variant="caption" className="truncate">
                    {isSignedIn
                      ? 'Name, DOB, Gender, Mobile, Email, City'
                      : t.actions.loginOrSignup}
                  </Text>
                </div>
              </div>
              <Icon icon={ChevronRight} size="md" className="text-text-secondary" />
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
              className="w-full min-h-[60px] p-4 text-left flex items-center justify-between gap-4 hover:bg-bg transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon icon={Bell} box boxTone="primary" />
                <div className="min-w-0">
                  <Text variant="value">{t.commonMisc.profileMyActivity}</Text>
                  <Text variant="caption" className="truncate">
                    {t.commonMisc.profileMyActivitySubtitle}
                  </Text>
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
                      <Text variant="caption" as="span" className="font-semibold text-danger">
                        {t.commonMisc.profileRejectedBadge}
                      </Text>
                    )}
                  </span>
                )}
                <Icon icon={ChevronRight} size="md" className="text-text-secondary" />
              </div>
            </button>

            {/* Language & Display */}
            <button
              type="button"
              onClick={() => onChangeSubPage('language')}
              className="w-full min-h-[60px] p-4 text-left flex items-center justify-between gap-4 hover:bg-bg transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon icon={Globe} box boxTone="primary" />
                <div className="min-w-0">
                  <Text variant="value">{t.commonMisc.profileLanguageDisplay}</Text>
                  <Text variant="caption" className="truncate">
                    {languageLabel} · {textSizeLabel}
                  </Text>
                </div>
              </div>
              <Icon icon={ChevronRight} size="md" className="text-text-secondary" />
            </button>

            {/* Donate */}
            <button
              type="button"
              onClick={onOpenDonation}
              className="w-full min-h-[60px] p-4 text-left flex items-center justify-between gap-4 hover:bg-bg transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon icon={HeartHandshake} box boxTone="primary" />
                <div className="min-w-0">
                  <Text variant="value">{t.commonMisc.profileDonate}</Text>
                  <Text variant="caption" className="truncate">
                    {t.profileUi.donateHelpSubtitle}
                  </Text>
                </div>
              </div>
              <Icon icon={ChevronRight} size="md" className="text-text-secondary" />
            </button>

            {/* Promote Business */}
            <button
              type="button"
              onClick={onOpenBusinessAd}
              className="w-full min-h-[60px] p-4 text-left flex items-center justify-between gap-4 hover:bg-bg transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon icon={Building2} box boxTone="primary" />
                <div className="min-w-0">
                  <Text variant="value">{t.actions.promoteBusiness}</Text>
                  <Text variant="caption" className="truncate">{t.ads.title}</Text>
                </div>
              </div>
              <Icon icon={ChevronRight} size="md" className="text-text-secondary" />
            </button>

            {/* Share this app */}
            <button
              type="button"
              onClick={() => void handleShareApp()}
              className="w-full min-h-[60px] p-4 text-left flex items-center justify-between gap-4 hover:bg-bg transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon icon={Share2} box boxTone="primary" />
                <div className="min-w-0">
                  <Text variant="value">{t.commonMisc.profileShareApp}</Text>
                  <Text variant="caption" className="truncate">
                    {t.profileUi.shareWithCommunity}
                  </Text>
                </div>
              </div>
              <Icon icon={ChevronRight} size="md" className="text-text-secondary" />
            </button>

            {/* Help & About */}
            <button
              type="button"
              onClick={() => onChangeSubPage('help')}
              className="w-full min-h-[60px] p-4 text-left flex items-center justify-between gap-4 hover:bg-bg transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon icon={HelpCircle} box boxTone="primary" />
                <div className="min-w-0">
                  <Text variant="value">{t.commonMisc.profileHelpAbout}</Text>
                  <Text variant="caption" className="truncate">
                    {t.commonMisc.profileHelpSubtitle} · v{APP_VERSION_LABEL}
                  </Text>
                </div>
              </div>
              <Icon icon={ChevronRight} size="md" className="text-text-secondary" />
            </button>

            {/* Logout */}
            {isSignedIn && (
              <button
                type="button"
                onClick={() => setActiveModal('logout')}
                className="w-full min-h-[60px] p-4 text-left flex items-center justify-between gap-4 hover:bg-bg transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon icon={LogOut} box boxTone="primary" />
                  <div className="min-w-0">
                    <Text variant="value">{t.profile.logout}</Text>
                    <Text variant="caption" className="truncate">
                      {t.commonMisc.profileSignOutSubtitle}
                    </Text>
                  </div>
                </div>
                <Icon icon={ChevronRight} size="md" className="text-text-secondary" />
              </button>
            )}
          </Card>
        </div>
      )}

      {/* Delete Account Confirmation Modal Popup */}
      {showDeleteModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-modal-title"
          onClick={closeDeleteModal}
          className="fixed inset-0 z-50 bg-primary-deep/65 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <Card
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md border-danger/30 shadow-2xl p-4 sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Icon icon={AlertTriangle} box boxTone="danger" />
                <div className="min-w-0">
                  <Heading level={3} id="delete-account-modal-title" className="text-danger">
                    {t.profile.deleteAccount}
                  </Heading>
                  <Text variant="caption">{t.commonMisc.profileDeletePermanentSubtitle}</Text>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={deletingAccount}
                aria-label="Close"
                className="w-12 h-12 rounded-xl border border-border bg-bg text-text-secondary hover:text-text-primary flex items-center justify-center cursor-pointer shrink-0"
              >
                <Icon icon={X} size="md" />
              </button>
            </div>

            <Text variant="body" tone="muted">
              {t.profileUi.deleteAccountWarning}
            </Text>

            {userRole === 'owner' ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-bg border border-border ds-label text-text-primary">
                  The Platform Owner account is protected from self-service deletion.
                </div>
                <Button variant="secondary" fullWidth onClick={closeDeleteModal}>
                  {t.actions.close}
                </Button>
              </div>
            ) : (
              <form onSubmit={handleDeleteConfirm} className="space-y-4">
                {!isGoogleOnlyProvider ? (
                  <div className="space-y-1.5">
                    <Text
                      variant="label"
                      as="label"
                      htmlFor="delete-account-password"
                      className="block"
                    >
                      {t.profileUi.enterPasswordLabel}
                    </Text>
                    <div className="relative">
                      <input
                        id="delete-account-password"
                        type={showDeletePassword ? 'text' : 'password'}
                        required
                        autoFocus
                        value={deletePassword}
                        onChange={(e) => setDeletePassword(e.target.value)}
                        placeholder={t.profileUi.enterPasswordPlaceholder}
                        className="w-full min-h-12 pl-3.5 pr-12 rounded-xl border border-danger/30 bg-bg ds-body text-text-primary focus:outline-none focus:border-danger"
                      />
                      <button
                        type="button"
                        onClick={() => setShowDeletePassword((prev) => !prev)}
                        aria-label={showDeletePassword ? 'Hide password' : 'Show password'}
                        className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg text-text-secondary hover:text-text-primary flex items-center justify-center cursor-pointer"
                      >
                        <Icon icon={showDeletePassword ? EyeOff : Eye} size="md" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-bg border border-border ds-caption text-text-secondary">
                    {t.profileUi.reloginToDelete}
                  </div>
                )}

                <div className="space-y-1.5">
                  <Text
                    variant="label"
                    as="label"
                    htmlFor="delete-account-confirm-text"
                    className="block"
                  >
                    {t.profileUi.confirmDeleteInstructionPrefix}
                    <span className="font-mono font-semibold text-danger">DELETE</span>
                    {t.profileUi.confirmDeleteInstructionSuffix}
                  </Text>
                  <input
                    id="delete-account-confirm-text"
                    type="text"
                    required
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder="DELETE"
                    className="w-full min-h-12 px-3.5 rounded-xl border border-danger/30 bg-bg ds-body text-text-primary focus:outline-none focus:border-danger"
                  />
                </div>

                {deleteError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-danger-soft border border-danger/25 ds-caption text-danger font-medium"
                  >
                    {deleteError}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-1">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={deletingAccount}
                    onClick={closeDeleteModal}
                  >
                    {t.actions.cancel}
                  </Button>
                  <Button
                    type="submit"
                    variant="danger"
                    disabled={deletingAccount}
                    icon={Trash2}
                  >
                    {deletingAccount ? 'Deleting...' : 'Delete Account'}
                  </Button>
                </div>
              </form>
            )}
          </Card>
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
