import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CalendarPlus,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileEdit,
  FileText,
  Globe,
  HeartHandshake,
  Info,
  LayoutList,
  LocateFixed,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Plus,
  Settings as SettingsIcon,
  ShieldCheck,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import type {
  CityItem,
  CommunityEvent,
  EventCategory,
  InteqalAnnouncement,
  LanguageCode,
  PromotionalBanner,
  UserGender,
  UserGeoLocation,
  UserPrivateInfo,
  UserProfile,
  UserRole,
} from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import { getDistanceToEventKm, isPastEvent, matchNearestIndianCity } from '../utils/formatters';
import { isInteqalPubliclyActive } from '../utils/inteqalExpiry';
import { EventCard } from './EventCard';
import { InteqalCard } from './InteqalViews';
import { ProfileActionModals, type ProfileModalType } from './ProfileActionModals';

export type AccountDashboardSection =
  | 'profile'
  | 'my-events'
  | 'drafts'
  | 'pending'
  | 'published'
  | 'settings'
  | 'delete-account';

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
  accountCreatedAt?: string;
  authProviderIds?: string[];
  userPhoto?: string;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  cities: CityItem[];
  selectedCity: string;
  userLocation: UserGeoLocation;
  categories: EventCategory[];
  organizerEvents: CommunityEvent[];
  userInteqalAnnouncements?: InteqalAnnouncement[];
  userBanners?: PromotionalBanner[];
  onSubViewChange?: (subView: 'profile' | 'settings') => void;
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
  onOpenCalendar?: () => void;
  onCreateEvent?: () => void;
  onSelectEvent?: (ev: CommunityEvent) => void;
  onEditEvent?: (ev: CommunityEvent) => void;
  onDeleteEvent?: (ev: CommunityEvent) => Promise<void>;
  onSelectInteqal?: (item: InteqalAnnouncement) => void;
  onEditInteqal?: (item: InteqalAnnouncement) => void;
  onDeleteInteqal?: (item: InteqalAnnouncement) => Promise<void>;
  onOpenMyEvents?: () => void;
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
  userLocation,
  categories,
  organizerEvents,
  userInteqalAnnouncements = [],
  userBanners = [],
  onSubViewChange,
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
  onOpenCalendar,
  onCreateEvent,
  onSelectEvent,
  onEditEvent,
  onDeleteEvent,
  onSelectInteqal,
  onEditInteqal,
  onDeleteInteqal,
  onOpenMyEvents,
}: ProfileViewProps) {
  const t = TRANSLATIONS[lang];
  const [activeSection, setActiveSection] = useState<AccountDashboardSection>('profile');
  const [activeModal, setActiveModal] = useState<ProfileModalType | null>(null);

  // Editable Profile & Settings State
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [dateOfBirth, setDateOfBirth] = useState(profile?.dateOfBirth || '');
  const [mobileNumber, setMobileNumber] = useState(
    privateInfo?.mobileNumber || userPhoneNumber || ''
  );
  const [gender, setGender] = useState<UserGender>(profile?.gender || 'prefer_not_to_say');
  const [city, setCity] = useState(profile?.city || selectedCity || 'Mumbai');
  const [locationText, setLocationText] = useState(profile?.location || '');
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageCode>(
    profile?.preferredLanguage || lang
  );
  const [photoUrl, setPhotoUrl] = useState<string>(
    profile ? profile.photoUrl || '' : userPhoto || ''
  );

  // Notification & Privacy Settings State
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(
    privateInfo?.notificationsEnabled ?? true
  );
  const [cityAlerts, setCityAlerts] = useState<boolean>(privateInfo?.cityAlerts ?? true);
  const [eventReminders, setEventReminders] = useState<boolean>(
    privateInfo?.eventReminders ?? true
  );
  const [privacyShowProfile, setPrivacyShowProfile] = useState<boolean>(
    privateInfo?.privacyShowProfileToOrganizers ?? true
  );

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [locating, setLocating] = useState(false);

  // Delete Account State
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    onSubViewChange?.(activeSection === 'settings' ? 'settings' : 'profile');
  }, [activeSection, onSubViewChange]);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setDateOfBirth(profile.dateOfBirth || '');
      setGender(profile.gender || 'prefer_not_to_say');
      setCity(profile.city || selectedCity || 'Mumbai');
      setLocationText(profile.location || '');
      setPreferredLanguage(profile.preferredLanguage || lang);
      setPhotoUrl(profile.photoUrl || '');
    } else {
      setDateOfBirth('');
      setPhotoUrl(userPhoto || '');
      setCity(selectedCity || 'Mumbai');
    }
  }, [profile, selectedCity, lang, userPhoto]);

  useEffect(() => {
    if (privateInfo) {
      setMobileNumber(privateInfo.mobileNumber || userPhoneNumber || '');
      setNotificationsEnabled(privateInfo.notificationsEnabled ?? true);
      setCityAlerts(privateInfo.cityAlerts ?? true);
      setEventReminders(privateInfo.eventReminders ?? true);
      setPrivacyShowProfile(privateInfo.privacyShowProfileToOrganizers ?? true);
    } else if (userPhoneNumber) {
      setMobileNumber(userPhoneNumber);
    }
  }, [privateInfo, userPhoneNumber]);

  const categoryMap = useMemo(() => {
    const m: Record<string, EventCategory> = {};
    for (const c of categories) m[c.id] = c;
    return m;
  }, [categories]);

  const { draftEvents, pendingEvents, publishedEvents, activeInteqal } = useMemo(() => {
    const drafts: CommunityEvent[] = [];
    const pending: CommunityEvent[] = [];
    const published: CommunityEvent[] = [];
    for (const ev of organizerEvents) {
      if (ev.status === 'draft') {
        drafts.push(ev);
      } else if (ev.moderationStatus === 'pending') {
        pending.push(ev);
      } else if (ev.status === 'published' && ev.moderationStatus === 'approved' && !isPastEvent(ev)) {
        published.push(ev);
      }
    }
    const activeInt = userInteqalAnnouncements.filter((item) => isInteqalPubliclyActive(item));
    return {
      draftEvents: drafts,
      pendingEvents: pending,
      publishedEvents: published,
      activeInteqal: activeInt,
    };
  }, [organizerEvents, userInteqalAnnouncements]);

  const pendingBanners = useMemo(
    () => userBanners.filter((b) => b.status === 'pending'),
    [userBanners]
  );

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
      () => {
        setLocating(false);
      },
      { timeout: 6000 }
    );
  };

  const handleSaveFields = async (patch: {
    displayName?: string;
    dateOfBirth?: string;
    gender?: UserGender;
    photoUrl?: string;
    city?: string;
    location?: string;
    preferredLanguage?: LanguageCode;
    mobileNumber?: string;
    email?: string;
  }) => {
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    const nextDisplayName =
      patch.displayName !== undefined
        ? patch.displayName.trim() || profile?.displayName || 'Community Member'
        : displayName.trim() || profile?.displayName || 'Community Member';
    const nextDob = patch.dateOfBirth !== undefined ? patch.dateOfBirth : dateOfBirth;
    const nextGender = patch.gender !== undefined ? patch.gender : gender;
    const nextPhoto = patch.photoUrl !== undefined ? patch.photoUrl : photoUrl;
    const nextCity = patch.city !== undefined ? patch.city : city;
    const nextLocation =
      patch.location !== undefined ? patch.location : locationText.trim();
    const nextLang =
      patch.preferredLanguage !== undefined ? patch.preferredLanguage : preferredLanguage;
    const nextMobile =
      patch.mobileNumber !== undefined
        ? patch.mobileNumber.trim()
        : (privateInfo?.mobileNumber || userPhoneNumber || mobileNumber).trim();
    const nextEmail =
      patch.email !== undefined
        ? patch.email.trim()
        : userEmail || privateInfo?.email || '';

    await onSaveProfile(
      {
        displayName: nextDisplayName,
        city: nextCity,
        location: nextLocation,
        preferredLanguage: nextLang,
        gender: nextGender,
        dateOfBirth: nextDob,
        preferredAudience: profile?.preferredAudience || 'all',
        photoUrl: nextPhoto.trim(),
      },
      {
        email: nextEmail,
        mobileNumber: nextMobile,
        notificationsEnabled,
        cityAlerts,
        eventReminders,
        privacyShowProfileToOrganizers: privacyShowProfile,
      }
    );

    setDisplayName(nextDisplayName);
    setDateOfBirth(nextDob);
    setGender(nextGender);
    setPhotoUrl(nextPhoto);
    setCity(nextCity);
    setLocationText(nextLocation);
    setPreferredLanguage(nextLang);
    setMobileNumber(nextMobile);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    setSaving(true);
    setSavedNotice(false);
    try {
      await handleSaveFields({});
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onDeleteAccount) return;
    setDeleteError(null);
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      setDeleteError('Please type DELETE to confirm permanent account deletion.');
      return;
    }
    const usesPassword = authProviderIds.includes('password');
    if (usesPassword && !deletePassword.trim()) {
      setDeleteError('Please enter your current password to confirm account deletion.');
      return;
    }
    setDeletingAccount(true);
    try {
      await onDeleteAccount(deletePassword.trim() || undefined);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete account right now.');
    } finally {
      setDeletingAccount(false);
    }
  };

  const effectiveEmail = userEmail || privateInfo?.email || '';
  const effectiveMobile = privateInfo?.mobileNumber || userPhoneNumber || mobileNumber || '';
  const totalMyEventsCount = organizerEvents.length + userInteqalAnnouncements.length;
  const totalPendingCount = pendingEvents.length + pendingBanners.length;
  const totalPublishedCount = publishedEvents.length + activeInteqal.length;

  const formattedDobDisplay = useMemo(() => {
    if (!dateOfBirth || !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) return t.profile.notSet;
    const [y, m, d] = dateOfBirth.split('-').map(Number);
    const parsed = new Date(y, m - 1, d);
    if (Number.isNaN(parsed.getTime())) return dateOfBirth;
    return new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(parsed);
  }, [dateOfBirth, t.profile.notSet]);

  const genderDisplay =
    gender === 'male'
      ? t.profile.male
      : gender === 'female'
      ? t.profile.female
      : t.profile.preferNotToSay;

  const languageDisplay =
    lang === 'hi' ? 'हिन्दी' : lang === 'ur' ? 'اردو' : 'English';

  const openProfileOption = (modal: ProfileModalType, requiresSignIn = true) => {
    if (requiresSignIn && !isSignedIn) {
      onSignIn();
      return;
    }
    setActiveModal(modal);
  };

  const canManageEv = (ev: CommunityEvent) =>
    Boolean(
      isAdmin ||
        (currentUid && (ev.createdBy === currentUid || ev.organizerId === currentUid))
    );

  const personalOptionRows: Array<{
    id: ProfileModalType;
    label: string;
    value: string;
    icon: typeof UserIcon;
    requiresSignIn: boolean;
  }> = [
    {
      id: 'avatar',
      label: t.profile.avatar,
      value: photoUrl ? 'Photo uploaded · Tap to change' : 'Tap to upload avatar',
      icon: Camera,
      requiresSignIn: true,
    },
    {
      id: 'name',
      label: t.profile.fullName,
      value: isSignedIn ? displayName || profile?.displayName || t.profile.notSet : t.actions.loginOrSignup,
      icon: UserIcon,
      requiresSignIn: true,
    },
    {
      id: 'dob',
      label: t.profile.dob,
      value: isSignedIn ? formattedDobDisplay : t.actions.loginOrSignup,
      icon: Calendar,
      requiresSignIn: true,
    },
    {
      id: 'gender',
      label: t.profile.gender,
      value: isSignedIn ? genderDisplay : t.actions.loginOrSignup,
      icon: UserIcon,
      requiresSignIn: true,
    },
    {
      id: 'mobile',
      label: t.profile.mobile,
      value: isSignedIn
        ? effectiveMobile
          ? `${effectiveMobile}${phoneVerified ? ` · ${t.profile.verified}` : ''}`
          : t.profile.notSet
        : t.actions.loginOrSignup,
      icon: Phone,
      requiresSignIn: true,
    },
    {
      id: 'email',
      label: t.profile.email,
      value: isSignedIn
        ? effectiveEmail
          ? `${effectiveEmail} · ${emailVerified ? t.profile.verified : t.profile.notVerified}`
          : t.profile.notSet
        : t.actions.loginOrSignup,
      icon: Mail,
      requiresSignIn: true,
    },
    {
      id: 'language',
      label: t.profile.language,
      value: languageDisplay,
      icon: Globe,
      requiresSignIn: false,
    },
    {
      id: 'city',
      label: t.profile.city,
      value: locationText.trim() ? `${locationText.trim()}, ${city}` : city,
      icon: MapPin,
      requiresSignIn: false,
    },
  ];

  const infoAndAccountRows: Array<{
    id: ProfileModalType;
    label: string;
    subtext: string;
    icon: typeof Info;
    requiresSignIn: boolean;
  }> = [
    {
      id: 'about',
      label: t.profile.about,
      subtext: 'Shia Updates worldwide community platform',
      icon: Info,
      requiresSignIn: false,
    },
    {
      id: 'contact',
      label: t.profile.contact,
      subtext: 'shiaupdatesapp@gmail.com · Support Desk',
      icon: Phone,
      requiresSignIn: false,
    },
    {
      id: 'terms',
      label: t.profile.termsAndConditions,
      subtext: 'Community guidelines & privacy policy',
      icon: FileText,
      requiresSignIn: false,
    },
    ...(isSignedIn
      ? [
          {
            id: 'logout' as const,
            label: t.profile.logout,
            subtext: 'Sign out of your account',
            icon: LogOut,
            requiresSignIn: true,
          },
        ]
      : []),
  ];

  const navItems: Array<{
    id: AccountDashboardSection;
    label: string;
    icon: typeof UserIcon;
    count?: number;
    danger?: boolean;
  }> = [
    { id: 'profile', label: t.profile.myProfile, icon: UserIcon },
    { id: 'my-events', label: t.profile.myEvents, icon: LayoutList, count: totalMyEventsCount },
    { id: 'drafts', label: t.profile.draftEvents, icon: FileEdit, count: draftEvents.length },
    { id: 'pending', label: t.profile.pendingApproval, icon: Clock, count: totalPendingCount },
    { id: 'published', label: t.profile.publishedEvents, icon: CheckCircle2, count: totalPublishedCount },
    { id: 'settings', label: t.profile.settings, icon: SettingsIcon },
    { id: 'delete-account', label: t.profile.deleteAccount, icon: Trash2, danger: true },
  ];

  const renderEventList = (
    list: CommunityEvent[],
    emptyTitle: string,
    emptyHint: string,
    inteqalList: InteqalAnnouncement[] = []
  ) => {
    if (list.length === 0 && inteqalList.length === 0) {
      return (
        <div className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 p-8 sm:p-10 text-center space-y-3 shadow-xs">
          <p className="text-base font-semibold text-[#075B45]">{emptyTitle}</p>
          <p className="text-xs sm:text-sm text-[#4E5B61] max-w-md mx-auto">{emptyHint}</p>
          {onCreateEvent && (
            <button
              type="button"
              onClick={onCreateEvent}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4 text-[#BD984B]" />
              <span>{t.profile.addNewEvent}</span>
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {inteqalList.map((item) => {
          const canManage = Boolean(isAdmin || (currentUid && item.submittedByUid === currentUid));
          return (
            <InteqalCard
              key={item.id}
              item={item}
              lang={lang}
              onSelect={(selected) => onSelectInteqal?.(selected)}
              onEdit={canManage && (item.status !== 'archived' || isAdmin) ? onEditInteqal : undefined}
              onDelete={canManage ? onDeleteInteqal : undefined}
            />
          );
        })}
        {list.map((ev) => {
          const manageable = canManageEv(ev);
          return (
            <EventCard
              key={ev.id}
              event={ev}
              category={categoryMap[ev.categoryId]}
              lang={lang}
              distanceKm={getDistanceToEventKm(ev, userLocation)}
              statusLabel={
                ev.status === 'draft'
                  ? t.statusLabels.draft
                  : ev.moderationStatus === 'pending'
                  ? t.statusLabels.pending
                  : ev.status === 'cancelled'
                  ? t.statusLabels.cancelled
                  : t.statusLabels.published
              }
              showResponseCount={
                manageable &&
                ev.status !== 'draft' &&
                ev.moderationStatus !== 'pending' &&
                ev.moderationStatus !== 'rejected'
              }
              onSelect={(selected) => onSelectEvent?.(selected)}
              onEdit={manageable && onEditEvent ? onEditEvent : undefined}
              onDelete={manageable && onDeleteEvent ? onDeleteEvent : undefined}
            />
          );
        })}
      </div>
    );
  };

  return (
    <>
      {!isSignedIn ? (
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5 shadow-xs">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#755718]">
                <span className="text-[#BD984B] text-[13.2px] leading-none" aria-hidden="true">♦</span>
                <span>{t.appName}</span>
              </div>
              <h1 className="text-2xl font-bold text-[#075B45] tracking-tight">
                {t.onboarding.welcomeTitle}
              </h1>
              <p className="text-sm text-[#4E5B61]">{t.details.signInToRsvp}</p>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] cursor-pointer whitespace-nowrap transition-colors shadow-xs"
            >
              {t.actions.loginOrSignup}
            </button>
          </div>

          {/* Interactive Profile & Preferences Rows */}
          <div className="bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 overflow-hidden shadow-xs divide-y divide-[#BD984B]/20">
            {personalOptionRows.map((row) => {
              const Icon = row.icon;
              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => openProfileOption(row.id, row.requiresSignIn)}
                  className="w-full min-h-[58px] px-5 py-3.5 text-left flex items-center justify-between gap-4 hover:bg-[#FAF7F0] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/30 text-[#075B45] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#263238]">{row.label}</div>
                      <div className="text-xs text-[#4E5B61] truncate">{row.value}</div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#BD984B] shrink-0" />
                </button>
              );
            })}
          </div>

          {/* About, Contact & Terms and Conditions */}
          <div className="bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 overflow-hidden shadow-xs divide-y divide-[#BD984B]/20">
            {infoAndAccountRows.map((row) => {
              const Icon = row.icon;
              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => openProfileOption(row.id, row.requiresSignIn)}
                  className="w-full min-h-[58px] px-5 py-3.5 text-left flex items-center justify-between gap-4 hover:bg-[#FAF7F0] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/30 text-[#075B45] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#263238]">{row.label}</div>
                      <div className="text-xs text-[#4E5B61] truncate">{row.subtext}</div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#BD984B] shrink-0" />
                </button>
              );
            })}
          </div>

          {/* Community Shortcuts */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {onOpenCalendar && (
              <button
                type="button"
                onClick={onOpenCalendar}
                className="p-4 rounded-2xl bg-[#FFFDF8] border border-[#BD984B]/40 hover:border-[#075B45]/55 hover:bg-[#FCF9F1] text-left flex items-center gap-3 transition-all cursor-pointer shadow-xs"
              >
                <div className="w-10 h-10 rounded-xl bg-[#BD984B]/15 border border-[#BD984B]/35 text-[#755718] flex items-center justify-center shrink-0">
                  <Calendar className="w-5 h-5 text-[#BD984B]" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#263238] truncate">{t.calendar.hijriTitle}</div>
                  <div className="text-xs text-[#4E5B61] truncate">{t.nav.calendar}</div>
                </div>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenDonation}
              className="p-4 rounded-2xl bg-[#FFFDF8] border border-[#BD984B]/40 hover:border-[#075B45]/55 hover:bg-[#FCF9F1] text-left flex items-center gap-3 transition-all cursor-pointer shadow-xs"
            >
              <div className="w-10 h-10 rounded-xl bg-[#075B45]/10 border border-[#075B45]/20 text-[#075B45] flex items-center justify-center shrink-0">
                <HeartHandshake className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#263238] truncate">{t.actions.donate}</div>
                <div className="text-xs text-[#4E5B61] truncate">{t.donation.title}</div>
              </div>
            </button>
            <button
              type="button"
              onClick={onOpenBusinessAd}
              className="p-4 rounded-2xl bg-[#FFFDF8] border border-[#BD984B]/40 hover:border-[#075B45]/55 hover:bg-[#FCF9F1] text-left flex items-center gap-3 transition-all cursor-pointer shadow-xs"
            >
              <div className="w-10 h-10 rounded-xl bg-[#BD984B]/15 border border-[#BD984B]/35 text-[#BD984B] flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#263238] truncate">{t.actions.promoteBusiness}</div>
                <div className="text-xs text-[#4E5B61] truncate">{t.ads.title}</div>
              </div>
            </button>
          </div>
        </div>
      ) : (
        <div className="max-w-6xl mx-auto space-y-6">
          {/* Account Overview Header Card */}
          <section className="bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <button
                type="button"
                onClick={() => openProfileOption('avatar', true)}
                aria-label={t.profile.changeAvatar}
                className="relative group shrink-0 cursor-pointer rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#075B45]"
              >
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt={displayName || profile?.displayName || 'Profile photo'}
                    className="w-16 h-16 sm:w-18 sm:h-18 rounded-full object-cover border-2 border-[#BD984B] shadow-xs"
                  />
                ) : (
                  <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-[#075B45] border-2 border-[#BD984B]/70 text-[#FAF7F0] text-xl font-bold flex items-center justify-center">
                    {(displayName || profile?.displayName || effectiveEmail || effectiveMobile || 'S')
                      .charAt(0)
                      .toUpperCase()}
                  </div>
                )}
                <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-[#075B45] border border-[#FFFDF8] text-[#FAF7F0] flex items-center justify-center shadow-xs group-hover:bg-[#054635]">
                  <Camera className="w-3 h-3" />
                </span>
              </button>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openProfileOption('name', true)}
                    className="text-xl sm:text-2xl font-bold text-[#075B45] truncate hover:underline cursor-pointer text-left"
                  >
                    {displayName || profile?.displayName || 'Community Member'}
                  </button>
                  <span className="text-xs font-semibold text-[#755718]">
                    ·{' '}
                    {userRole === 'owner'
                      ? 'Platform Owner'
                      : userRole === 'admin' || isAdmin
                      ? 'Admin'
                      : 'Member'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4E5B61]">
                  {effectiveEmail && (
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <Mail className="w-3.5 h-3.5 text-[#BD984B]" />
                      <span>{effectiveEmail}</span>
                    </span>
                  )}
                  {effectiveMobile && (
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-[#BD984B]" />
                      <span>{effectiveMobile}</span>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#BD984B]" />
                    <span>
                      {locationText.trim() ? `${locationText.trim()}, ${city}` : city}
                    </span>
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {onCreateEvent && (
                <button
                  type="button"
                  onClick={onCreateEvent}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#075B45] text-[#FAF7F0] text-xs sm:text-sm font-semibold hover:bg-[#054635] inline-flex items-center gap-2 cursor-pointer transition-colors shadow-xs"
                >
                  <Plus className="w-4 h-4 text-[#BD984B]" />
                  <span>{t.profile.addNewEvent}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => openProfileOption('logout', true)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-xs sm:text-sm font-medium text-[#263238] hover:border-[#075B45]/50 hover:bg-[#F4EFE2] inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <LogOut className="w-4 h-4 text-[#075B45]" />
                <span>{t.profile.logout}</span>
              </button>
            </div>
          </section>

      {/* Mobile & Tablet Horizontal Account Navigation */}
      <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1.5 bg-[#F2ECE0] border border-[#BD984B]/35 rounded-2xl">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                active
                  ? item.danger
                    ? 'bg-red-700 text-white shadow-xs'
                    : 'bg-[#075B45] text-[#FAF7F0] shadow-xs'
                  : item.danger
                  ? 'text-red-700 hover:bg-red-50'
                  : 'text-[#263238] hover:text-[#075B45]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{item.label}</span>
              {typeof item.count === 'number' && (
                <span className="opacity-80 tabular-nums">({item.count})</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Responsive Desktop Sidebar + Main Account Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6 items-start">
        <aside className="hidden lg:flex flex-col bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 p-3 space-y-1 shadow-xs sticky top-24">
          {navItems
            .filter((item) => !item.danger)
            .map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm flex items-center justify-between transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#075B45] text-[#FAF7F0] font-semibold shadow-xs'
                      : 'text-[#263238] hover:bg-[#FAF7F0] font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-[#BD984B]' : 'text-[#075B45]'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (
                    <span
                      className={`text-xs tabular-nums ${
                        active ? 'text-[#FAF7F0]/90' : 'text-[#4E5B61]'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}

          {onCreateEvent && (
            <button
              type="button"
              onClick={onCreateEvent}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#075B45] hover:bg-[#FAF7F0] flex items-center gap-2.5 cursor-pointer transition-colors"
            >
              <CalendarPlus className="w-4 h-4 text-[#BD984B] shrink-0" />
              <span className="truncate">{t.profile.addNewEvent}</span>
            </button>
          )}

          <div className="my-2 border-t border-[#BD984B]/25" />

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdminPanel}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#043D2E] text-[#FAF7F0] text-sm font-semibold hover:bg-[#075B45] flex items-center gap-2.5 cursor-pointer transition-colors"
            >
              <ShieldCheck className="w-4 h-4 text-[#BD984B] shrink-0" />
              <span className="truncate">{t.actions.adminPanel}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => openProfileOption('logout', true)}
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#263238] hover:bg-[#FAF7F0] flex items-center gap-2.5 cursor-pointer transition-colors"
          >
            <LogOut className="w-4 h-4 text-[#075B45] shrink-0" />
            <span>{t.profile.logout}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('delete-account')}
            className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm flex items-center gap-2.5 cursor-pointer transition-colors ${
              activeSection === 'delete-account'
                ? 'bg-red-700 text-white font-semibold'
                : 'text-red-700 hover:bg-red-50 font-medium'
            }`}
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            <span className="truncate">{t.profile.deleteAccount}</span>
          </button>
        </aside>

        {/* Main Workspace */}
        <div className="space-y-6 min-w-0">
          {activeSection === 'profile' && (
            <div className="space-y-5">
              {savedNotice && (
                <div className="px-4 py-2.5 rounded-2xl bg-[#FFFDF8] border border-[#075B45]/30 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#075B45] shadow-xs">
                  <Check className="w-4 h-4" />
                  <span>{t.profile.savedSuccess}</span>
                </div>
              )}

              {/* Personal Profile Options List (Avatar, Name, DOB, Gender, Mobile, Email, Language, City) */}
              <div className="bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 overflow-hidden shadow-xs divide-y divide-[#BD984B]/20">
                {personalOptionRows.map((row) => {
                  const Icon = row.icon;
                  return (
                    <button
                      key={row.id}
                      type="button"
                      onClick={() => openProfileOption(row.id, row.requiresSignIn)}
                      className="w-full min-h-[60px] px-5 py-3.5 text-left flex items-center justify-between gap-4 hover:bg-[#FAF7F0] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        {row.id === 'avatar' && photoUrl ? (
                          <img
                            src={photoUrl}
                            alt={displayName || t.profile.avatar}
                            className="w-10 h-10 rounded-full object-cover border border-[#BD984B] shrink-0"
                          />
                        ) : (
                          <span className="w-10 h-10 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/30 text-[#075B45] flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4" />
                          </span>
                        )}
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#263238]">{row.label}</div>
                          <div className="text-xs text-[#4E5B61] truncate">{row.value}</div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#BD984B] shrink-0" />
                    </button>
                  );
                })}
              </div>

              {/* Support, Legal & Logout Options List (About, Contact, Terms and Conditions, Logout) */}
              <div className="bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 overflow-hidden shadow-xs divide-y divide-[#BD984B]/20">
                {infoAndAccountRows.map((row) => {
                  const Icon = row.icon;
                  const isLogout = row.id === 'logout';
                  return (
                    <button
                      key={row.id}
                      type="button"
                      onClick={() => openProfileOption(row.id, row.requiresSignIn)}
                      className="w-full min-h-[60px] px-5 py-3.5 text-left flex items-center justify-between gap-4 hover:bg-[#FAF7F0] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span
                          className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                            isLogout
                              ? 'bg-red-50 border-red-200 text-red-700'
                              : 'bg-[#FAF7F0] border-[#BD984B]/30 text-[#075B45]'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div
                            className={`text-sm font-semibold ${
                              isLogout ? 'text-red-700' : 'text-[#263238]'
                            }`}
                          >
                            {row.label}
                          </div>
                          <div className="text-xs text-[#4E5B61] truncate">{row.subtext}</div>
                        </div>
                      </div>
                      <ChevronRight
                        className={`w-4 h-4 shrink-0 ${
                          isLogout ? 'text-red-400' : 'text-[#BD984B]'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activeSection === 'my-events' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-[#075B45]">
                    {t.profile.myEvents} ({totalMyEventsCount})
                  </h2>
                  <p className="text-xs sm:text-sm text-[#4E5B61]">
                    Events and Inteqal notices published or drafted under your account.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {onOpenMyEvents && (
                    <button
                      type="button"
                      onClick={onOpenMyEvents}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#BD984B]/45 bg-[#FFFDF8] text-xs font-semibold text-[#075B45] hover:bg-[#F4EFE2] cursor-pointer"
                    >
                      Open Full My Events
                    </button>
                  )}
                </div>
              </div>
              {renderEventList(
                organizerEvents,
                'No events created yet',
                'Create your first community gathering or Majlis listing using Add New Event.',
                userInteqalAnnouncements
              )}
            </div>
          )}

          {activeSection === 'drafts' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-[#075B45]">
                  {t.profile.draftEvents} ({draftEvents.length})
                </h2>
                <p className="text-xs sm:text-sm text-[#4E5B61]">
                  Saved drafts you can finish editing and publish anytime.
                </p>
              </div>
              {renderEventList(
                draftEvents,
                'No draft events saved',
                'Events saved as drafts appear here before publishing.'
              )}
            </div>
          )}

          {activeSection === 'pending' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-[#075B45]">
                  {t.profile.pendingApproval} ({totalPendingCount})
                </h2>
                <p className="text-xs sm:text-sm text-[#4E5B61]">
                  Submitted events or business promotions awaiting moderation review.
                </p>
              </div>
              {pendingBanners.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#755718]">
                    Pending Business Ads ({pendingBanners.length})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {pendingBanners.map((b) => (
                      <div
                        key={b.id}
                        className="p-4 rounded-2xl bg-[#FFFDF8] border border-[#BD984B]/40 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#263238] truncate">
                            {b.title}
                          </div>
                          <div className="text-xs text-[#4E5B61] truncate">
                            {b.businessName || b.city} · {t.statusLabels.pending}
                          </div>
                        </div>
                        <Clock className="w-4 h-4 text-[#BD984B] shrink-0" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {renderEventList(
                pendingEvents,
                'No submissions awaiting approval',
                'Any event or promotion waiting for moderator approval appears here.'
              )}
            </div>
          )}

          {activeSection === 'published' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-[#075B45]">
                  {t.profile.publishedEvents} ({totalPublishedCount})
                </h2>
                <p className="text-xs sm:text-sm text-[#4E5B61]">
                  Currently live upcoming events and active Inteqal notices you published.
                </p>
              </div>
              {renderEventList(
                publishedEvents,
                'No live published events right now',
                'Published upcoming events will appear here with quick Edit and Delete controls.',
                activeInteqal
              )}
            </div>
          )}

          {activeSection === 'settings' && (
            <form
              onSubmit={handleSave}
              className="bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 p-5 sm:p-7 space-y-6 shadow-xs"
            >
              <div className="border-b border-[#BD984B]/25 pb-4">
                <h2 className="text-lg sm:text-xl font-bold text-[#075B45]">{t.profile.settings}</h2>
                <p className="text-xs sm:text-sm text-[#4E5B61] mt-0.5">
                  Configure app language, notification alerts, and community shortcuts.
                </p>
              </div>

              {/* Language Picker */}
              <div className="space-y-2">
                <label className="text-sm font-semibold text-[#075B45] flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#BD984B]" />
                  <span>{t.profile.language}</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { code: 'en', label: 'English' },
                      { code: 'hi', label: 'हिन्दी' },
                      { code: 'ur', label: 'اردو' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => {
                        setPreferredLanguage(opt.code);
                        onChangeLanguage(opt.code);
                      }}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                        preferredLanguage === opt.code
                          ? 'bg-[#075B45] text-[#FAF7F0] border-[#BD984B]/60'
                          : 'bg-[#FAF7F0] text-[#263238] border-[#BD984B]/35 hover:border-[#075B45]/50 hover:bg-[#F4EFE2]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Notifications & Privacy */}
              <div className="space-y-3 pt-2 border-t border-[#BD984B]/20">
                <div className="text-sm font-semibold text-[#075B45]">
                  {t.profile.notifications} &amp; {t.profile.privacy}
                </div>
                {(
                  [
                    {
                      label: t.profile.cityAlerts,
                      checked: cityAlerts,
                      onChange: setCityAlerts,
                    },
                    {
                      label: t.profile.eventReminders,
                      checked: eventReminders,
                      onChange: setEventReminders,
                    },
                    {
                      label: t.profile.showProfileToOrganizers,
                      checked: privacyShowProfile,
                      onChange: setPrivacyShowProfile,
                    },
                  ] as const
                ).map((toggle) => (
                  <label
                    key={toggle.label}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#FAF7F0] border border-[#BD984B]/30 cursor-pointer"
                  >
                    <span className="text-sm font-medium text-[#263238]">{toggle.label}</span>
                    <input
                      type="checkbox"
                      checked={toggle.checked}
                      onChange={(e) => toggle.onChange(e.target.checked)}
                      className="w-4 h-4 accent-[#075B45] cursor-pointer"
                    />
                  </label>
                ))}
              </div>

              <div className="pt-2 flex items-center justify-between gap-4">
                {savedNotice ? (
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#075B45]">
                    <Check className="w-4 h-4" />
                    <span>{t.profile.savedSuccess}</span>
                  </span>
                ) : (
                  <span />
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] cursor-pointer disabled:opacity-60 transition-colors shadow-xs"
                >
                  {saving ? 'Saving...' : t.actions.save}
                </button>
              </div>

              {/* Community Services & Admin Access */}
              <div className="pt-4 border-t border-[#BD984B]/20 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {onOpenCalendar && (
                  <button
                    type="button"
                    onClick={onOpenCalendar}
                    className="p-3.5 rounded-2xl bg-[#FAF7F0] border border-[#BD984B]/35 hover:border-[#075B45]/50 text-left flex items-center gap-3 cursor-pointer transition-colors"
                  >
                    <Calendar className="w-5 h-5 text-[#BD984B] shrink-0" />
                    <span className="text-sm font-semibold text-[#263238]">{t.calendar.hijriTitle}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenDonation}
                  className="p-3.5 rounded-2xl bg-[#FAF7F0] border border-[#BD984B]/35 hover:border-[#075B45]/50 text-left flex items-center gap-3 cursor-pointer transition-colors"
                >
                  <HeartHandshake className="w-5 h-5 text-[#075B45] shrink-0" />
                  <span className="text-sm font-semibold text-[#263238]">{t.actions.donate}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenBusinessAd}
                  className="p-3.5 rounded-2xl bg-[#FAF7F0] border border-[#BD984B]/35 hover:border-[#075B45]/50 text-left flex items-center gap-3 cursor-pointer transition-colors"
                >
                  <Building2 className="w-5 h-5 text-[#BD984B] shrink-0" />
                  <span className="text-sm font-semibold text-[#263238]">{t.actions.promoteBusiness}</span>
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={onOpenAdminPanel}
                    className="p-3.5 rounded-2xl bg-[#043D2E] border border-[#BD984B]/50 text-[#FAF7F0] text-left flex items-center gap-3 hover:bg-[#075B45] cursor-pointer transition-colors"
                  >
                    <ShieldCheck className="w-5 h-5 text-[#BD984B] shrink-0" />
                    <span className="text-sm font-semibold">{t.actions.adminPanel}</span>
                  </button>
                )}
              </div>
            </form>
          )}

          {activeSection === 'delete-account' && (
            <div className="bg-[#FFFDF8] rounded-3xl border border-red-200 p-5 sm:p-7 space-y-5 shadow-xs">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-red-800">{t.profile.deleteAccount}</h2>
                  <p className="text-xs sm:text-sm text-[#4E5B61] mt-1 leading-relaxed">
                    Deleting your account permanently removes your personal profile and login access from Shia Updates. This action cannot be undone.
                  </p>
                </div>
              </div>

              {userRole === 'owner' ? (
                <div className="p-4 rounded-2xl bg-[#FAF7F0] border border-[#BD984B]/40 text-xs sm:text-sm text-[#263238]">
                  The Platform Owner account is protected from self-service deletion.
                </div>
              ) : (
                <form onSubmit={handleDeleteConfirm} className="space-y-4">
                  {authProviderIds.includes('password') && (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#263238]">
                        Confirm Current Password *
                      </label>
                      <input
                        type="password"
                        required
                        value={deletePassword}
                        onChange={(e) => setDeletePassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full min-h-[44px] px-3.5 rounded-xl border border-red-200 bg-[#FAF7F0] text-sm text-[#263238] focus:outline-none focus:border-red-600"
                      />
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#263238]">
                      Type <span className="font-mono font-bold text-red-700">DELETE</span> to confirm
                    </label>
                    <input
                      type="text"
                      required
                      value={deleteConfirmText}
                      onChange={(e) => setDeleteConfirmText(e.target.value)}
                      placeholder="DELETE"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-red-200 bg-[#FAF7F0] text-sm text-[#263238] focus:outline-none focus:border-red-600"
                    />
                  </div>

                  {deleteError && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed">
                      {deleteError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={deletingAccount}
                    className="min-h-[46px] px-6 py-2.5 rounded-xl bg-red-700 text-white text-sm font-semibold hover:bg-red-800 inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{deletingAccount ? 'Deleting Account...' : 'Delete Account Permanently'}</span>
                  </button>
                </form>
              )}
            </div>
          )}
          </div>
        </div>
        </div>
      )}

      <ProfileActionModals
        activeModal={activeModal}
        lang={lang}
        isSignedIn={isSignedIn}
        displayName={displayName}
        dateOfBirth={dateOfBirth}
        gender={gender}
        mobileNumber={effectiveMobile}
        userPhoneNumber={userPhoneNumber}
        phoneVerified={phoneVerified}
        effectiveEmail={effectiveEmail}
        emailVerified={emailVerified}
        authProviderIds={authProviderIds}
        photoUrl={photoUrl}
        city={city}
        locationText={locationText}
        cities={cities}
        onClose={() => setActiveModal(null)}
        onSaveFields={handleSaveFields}
        onChangeLanguage={(nextLang) => {
          setPreferredLanguage(nextLang);
          onChangeLanguage(nextLang);
        }}
        onChangeCity={(nextCity) => {
          setCity(nextCity);
          onChangeCity(nextCity);
        }}
        onDetectCity={handleDetectCity}
        locatingCity={locating}
        onResendVerification={onResendVerification}
        onRefreshVerification={onRefreshVerification}
        onUpdateAuthEmail={onUpdateAuthEmail}
        onConfirmLogout={onSignOut}
      />
    </>
  );
}
