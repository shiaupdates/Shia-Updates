import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  deleteUser,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  signOut,
  verifyBeforeUpdateEmail,
  type User,
} from 'firebase/auth';
import {
  ArrowLeft,
  Bell,
  Building2,
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  HeartHandshake,
  Home,
  Loader2,
  Mail,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { auth, googleProvider, isFirebaseUserVerified } from './firebase';
import type {
  AdminActivityLogRecord,
  AdminCmsPageRecord,
  AdminManagedPlatformSettings,
  AdminNotificationCampaign,
  AdminRoleRecord,
  AppSettings,
  AttendanceStatus,
  AudienceFilter,
  BusinessProfile,
  BusinessPromotionListing,
  BusinessPromotionPackage,
  BusinessPromotionPaymentRecord,
  BusinessPromotionPricingRule,
  CalendarCacheMeta,
  CityItem,
  CommunityEvent,
  CommunityNotification,
  DonationCampaign,
  DonationRecord,
  EventAttendance,
  EventCategory,
  HijriMonthStartRecord,
  InteqalAnnouncement,
  LanguageCode,
  MainTab,
  ModerationHistoryEntry,
  OrganizerProfile,
  PaymentTransactionRecord,
  PreacherProfile,
  PricingRuleRecord,
  PromotionPlacementOption,
  PromotionalBanner,
  RolePermissionMatrixRecord,
  UserGender,
  UserGeoLocation,
  UserPrivateInfo,
  UserProfile,
  WorldwideLocationNode,
} from './types';
import { TRANSLATIONS } from './i18n/translations';
import {
  extractEventDeceasedInfo,
  extractInteqalDeceasedInfo,
  getDeceasedRelationshipLabel,
  isFatehaCategoryEvent,
} from './utils/deceasedPerson';
import {
  formatReadableDate,
  formatTime12h,
  getCityCoordinates,
  getTodayDateStr,
  isEventWithinRadius,
  matchNearestIndianCity,
  MAX_EVENT_RADIUS_KM,
} from './utils/formatters';
import { isInteqalPubliclyActive } from './utils/inteqalExpiry';
import {
  buildAbsoluteDetailUrl,
  buildCreateEventPath,
  buildDetailPath,
  buildEditEventPath,
  buildPromoteBusinessPath,
  buildSupportCommunityPath,
  isCreateEventPath,
  isPromoteBusinessPath,
  isSupportCommunityPath,
  parseDetailRouteFromLocation,
  parseEditEventIdFromPath,
  type DetailKind,
  type DetailRoute,
} from './utils/routing';
import {
  resolveAppHeaderConfig,
  type AuthScreenMode,
} from './utils/headerConfig';
import {
  buildStarterBanners,
  buildStarterEvents,
  INITIAL_CATEGORIES,
  INITIAL_CITIES,
} from './data/seedData';
import {
  adminDeleteBanner,
  adminDeleteEvent,
  adminDeleteHijriMonthStart,
  adminDeleteInteqalAnnouncement,
  adminDeleteSubcategoryWithReassignment,
  adminRenameSubcategoryAndSyncEvents,
  adminSaveAppSettings,
  adminSaveCategory,
  adminSaveCategorySubcategories,
  adminSaveCity,
  adminSaveHijriMonthStart,
  adminUpdateBanner,
  adminUpdateEventModeration,
  adminUpdateInteqalStatus,
  adminUpdateUserRole,
  checkUserAccessRole,
  createOrUpdateUserProfile,
  deleteCommunityEvent,
  deleteInteqalAnnouncement,
  deleteOwnUserAccountData,
  fetchBannerById,
  fetchEventById,
  fetchInteqalById,
  fetchUserProfileAndPrivate,
  markNotificationRead,
  publishCityNotification,
  recordBannerClick,
  recordModerationHistory,
  saveCommunityEvent,
  seedInitialFirestoreData,
  submitBusinessAdRequest,
  submitDonation,
  submitEventAttendance,
  submitInteqalAnnouncement,
  subscribeActiveBanners,
  subscribeAdminsList,
  subscribeAllBannersAdmin,
  subscribeAllEventsAdmin,
  subscribeAllInteqalAdmin,
  subscribeAllUsersAdmin,
  subscribeAppSettings,
  subscribeCategories,
  subscribeCities,
  subscribeHijriMonthStarts,
  subscribeModerationHistoryAdmin,
  subscribeNotifications,
  subscribeOrganizerEvents,
  subscribePublicEvents,
  subscribePublishedInteqalAnnouncements,
  subscribeReadNotifications,
  subscribeUserAttendance,
  subscribeUserBanners,
  subscribeUserDonations,
  subscribeUserInteqalAnnouncements,
  syncPlatformOwnerUserRole,
  updateInteqalAnnouncement,
} from './services/firestoreService';
import {
  adminExtendEventListing,
  adminSaveFullEventDetails,
  deleteOrganizerAdmin,
  deletePreacherAdmin,
  deleteWorldwideLocationAdmin,
  loadPlatformSettingsExtended,
  recordAdminActivityLog,
  recordBusinessPromotionPaymentAdmin,
  refundDonationAdmin,
  saveBusinessAdmin,
  saveBusinessPromotionAdmin,
  saveCmsPageAdmin,
  saveDonationCampaignAdmin,
  saveDonationRecordAdmin,
  saveOrganizerAdmin,
  savePlatformSettingsExtended,
  savePreacherAdmin,
  savePricingRuleAdmin,
  savePromotionPackageAdmin,
  savePromotionPlacementAdmin,
  savePromotionPricingAdmin,
  saveRolePermissionMatrixAdmin,
  saveWorldwideLocationAdmin,
  sendNotificationCampaignAdmin,
  subscribeAdminActivityLogs,
  subscribeBusinessPromotionsAdmin,
  subscribeBusinessesAdmin,
  subscribeCmsPagesAdmin,
  subscribeDonationCampaignsAdmin,
  subscribeDonationsAdminMerged,
  subscribeNotificationCampaignsAdmin,
  subscribeOrganizersAdmin,
  subscribePreachersAdmin,
  subscribePricingRulesAdmin,
  subscribePromotionPackagesAdmin,
  subscribePromotionPaymentsAdmin,
  subscribePromotionPlacementsAdmin,
  subscribePromotionPricingAdmin,
  subscribeRolePermissionsAdmin,
  subscribeTransactionsAdmin,
  subscribeWorldwideLocationsAdmin,
  updateBusinessPromotionStatusAdmin,
  updateBusinessStatusAdmin,
  updateTransactionStatusAdmin,
} from './services/adminService';
import { DEFAULT_PLATFORM_SETTINGS, resolveEffectiveAdminRole } from './data/adminSeedData';
import { HomeView } from './components/HomeView';
import { ExploreView } from './components/ExploreView';
import { CalendarView } from './components/CalendarView';
import {
  MyEventsView,
  type MyEventsCreatedFilter,
  type MyEventsSubTab,
} from './components/MyEventsView';
import { ProfileView } from './components/ProfileView';
import { EventDetailView } from './components/EventDetailView';
import { EventFormModal } from './components/EventFormModal';
import { InteqalAnnouncementForm } from './components/InteqalAnnouncementForm';
import { InteqalDetailView } from './components/InteqalViews';
import { BannerDetailView } from './components/PromoCarousel';
import { AdminDashboard, type AdminSection } from './components/AdminDashboard';
import {
  CitySelectorModal,
  NotificationsModal,
  OnboardingModal,
  PromoteBusinessPage,
  SupportCommunityPage,
} from './components/CommunityModals';
import {
  AuthModal,
  PENDING_PROFILE_STORAGE_PREFIX,
  type PendingManualProfile,
} from './components/AuthModal';
import { MapsApiAvailabilityContext } from './components/GoogleMapsLocationPicker';

const STORAGE_LANG_KEY = 'shia_updates_lang';
const STORAGE_CITY_KEY = 'shia_updates_city';
const STORAGE_AUDIENCE_KEY = 'shia_updates_audience';

export default function App({ initialMapsApiKey = '' }: { initialMapsApiKey?: string }) {
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [firestoreQuotaExceeded, setFirestoreQuotaExceeded] = useState(false);
  const [dismissedFirestoreQuotaBanner, setDismissedFirestoreQuotaBanner] = useState(false);

  useEffect(() => {
    const onMapsQuotaExceeded = () => setMapsQuotaExceeded(true);
    const onFirestoreQuotaExceeded = () => setFirestoreQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onMapsQuotaExceeded);
    window.addEventListener('firestore-quota-exceeded', onFirestoreQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', onMapsQuotaExceeded);
      window.removeEventListener('firestore-quota-exceeded', onFirestoreQuotaExceeded);
    };
  }, []);
  // Auth & Role State
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isPlatformOwner, setIsPlatformOwner] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [userPrivateInfo, setUserPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);

  // Persisted Preferences
  const [lang, setLang] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem(STORAGE_LANG_KEY);
    return saved === 'hi' || saved === 'ur' ? saved : 'en';
  });
  const [selectedCity, setSelectedCity] = useState<string>(
    () => localStorage.getItem(STORAGE_CITY_KEY) || 'Mumbai'
  );
  const [audienceFilter, setAudienceFilter] = useState<AudienceFilter>(() => {
    const saved = localStorage.getItem(STORAGE_AUDIENCE_KEY);
    return saved === 'women' || saved === 'men' || saved === 'both' ? saved : 'all';
  });

  // Live Firestore Data (falls back smoothly to starter catalog if DB is unseeded yet)
  const [liveEvents, setLiveEvents] = useState<CommunityEvent[]>([]);
  const [organizerEvents, setOrganizerEvents] = useState<CommunityEvent[]>([]);
  const [adminEvents, setAdminEvents] = useState<CommunityEvent[]>([]);
  const [liveCategories, setLiveCategories] = useState<EventCategory[]>([]);
  const [liveCities, setLiveCities] = useState<CityItem[]>([]);
  const [liveBanners, setLiveBanners] = useState<PromotionalBanner[]>([]);
  const [userBanners, setUserBanners] = useState<PromotionalBanner[]>([]);
  const [adminBanners, setAdminBanners] = useState<PromotionalBanner[]>([]);
  const [userAttendanceDocs, setUserAttendanceDocs] = useState<Record<string, EventAttendance>>({});
  const [notifications, setNotifications] = useState<CommunityNotification[]>([]);
  const [readNotifIds, setReadNotifIds] = useState<Set<string>>(new Set());
  const [userDonations, setUserDonations] = useState<DonationRecord[]>([]);
  const [adminDonations, setAdminDonations] = useState<DonationRecord[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminRecords, setAdminRecords] = useState<AdminRoleRecord[]>([]);
  const [inteqalAnnouncements, setInteqalAnnouncements] = useState<InteqalAnnouncement[]>([]);
  const [userInteqalAnnouncements, setUserInteqalAnnouncements] = useState<InteqalAnnouncement[]>([]);
  const [adminInteqalAnnouncements, setAdminInteqalAnnouncements] = useState<InteqalAnnouncement[]>([]);
  const [moderationHistory, setModerationHistory] = useState<ModerationHistoryEntry[]>([]);
  const [hijriMonthStarts, setHijriMonthStarts] = useState<HijriMonthStartRecord[]>([]);
  const [hijriCacheMeta, setHijriCacheMeta] = useState<CalendarCacheMeta>({
    isOfflineFallback: false,
    lastSyncedAt: null,
    source: 'baseline',
  });
  const [appSettings, setAppSettings] = useState<AppSettings | null>(null);
  const [adminOrganizers, setAdminOrganizers] = useState<OrganizerProfile[]>([]);
  const [adminPreachers, setAdminPreachers] = useState<PreacherProfile[]>([]);
  const [adminWorldwideLocations, setAdminWorldwideLocations] = useState<WorldwideLocationNode[]>([]);
  const [adminPricingRules, setAdminPricingRules] = useState<PricingRuleRecord[]>([]);
  const [adminTransactions, setAdminTransactions] = useState<PaymentTransactionRecord[]>([]);
  const [adminBusinesses, setAdminBusinesses] = useState<BusinessProfile[]>([]);
  const [adminBusinessPromotions, setAdminBusinessPromotions] = useState<BusinessPromotionListing[]>([]);
  const [adminPromotionPlacements, setAdminPromotionPlacements] = useState<PromotionPlacementOption[]>([]);
  const [adminPromotionPackages, setAdminPromotionPackages] = useState<BusinessPromotionPackage[]>([]);
  const [adminPromotionPricingRules, setAdminPromotionPricingRules] = useState<BusinessPromotionPricingRule[]>([]);
  const [adminPromotionPayments, setAdminPromotionPayments] = useState<BusinessPromotionPaymentRecord[]>([]);
  const [adminDonationCampaigns, setAdminDonationCampaigns] = useState<DonationCampaign[]>([]);
  const [adminCmsPages, setAdminCmsPages] = useState<AdminCmsPageRecord[]>([]);
  const [adminCampaigns, setAdminCampaigns] = useState<AdminNotificationCampaign[]>([]);
  const [adminActivityLogs, setAdminActivityLogs] = useState<AdminActivityLogRecord[]>([]);
  const [adminRolePermissions, setAdminRolePermissions] = useState<RolePermissionMatrixRecord[]>([]);
  const [adminPlatformSettings, setAdminPlatformSettings] = useState<AdminManagedPlatformSettings>(
    () => (typeof window !== 'undefined' ? loadPlatformSettingsExtended() : DEFAULT_PLATFORM_SETTINGS)
  );

  // Navigation, Preserved Filter State & Full-Page Detail Routing
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [exploreCategoryFilter, setExploreCategoryFilter] = useState<string>('all');
  const [calendarViewDate, setCalendarViewDate] = useState<{ year: number; month: number }>(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [calendarSelectedDate, setCalendarSelectedDate] = useState<string>(() => getTodayDateStr());
  const [calendarCategoryFilter, setCalendarCategoryFilter] = useState<string>('all');
  const [myEventsSubTab, setMyEventsSubTab] = useState<MyEventsSubTab>('all');
  const [myEventsCreatedFilter, setMyEventsCreatedFilter] = useState<MyEventsCreatedFilter>('all');
  const [profileSubView, setProfileSubView] = useState<'profile' | 'settings'>('profile');

  const [showAdminDashboard, setShowAdminDashboard] = useState(false);
  const [adminInitialSection, setAdminInitialSection] = useState<AdminSection>('overview');
  const [showInteqalForm, setShowInteqalForm] = useState(false);
  const [editingInteqal, setEditingInteqal] = useState<InteqalAnnouncement | null>(null);
  const [recentPublishedInteqalRef, setRecentPublishedInteqalRef] = useState<string | null>(null);
  const [detailRoute, setDetailRoute] = useState<DetailRoute | null>(() => {
    try {
      return parseDetailRouteFromLocation(window.location.pathname, window.location.search);
    } catch {
      return null;
    }
  });
  const [selectedEventSnapshot, setSelectedEventSnapshot] = useState<CommunityEvent | null>(null);
  const [selectedInteqalSnapshot, setSelectedInteqalSnapshot] =
    useState<InteqalAnnouncement | null>(null);
  const [selectedBannerSnapshot, setSelectedBannerSnapshot] =
    useState<PromotionalBanner | null>(null);
  const [directFetchedEvent, setDirectFetchedEvent] = useState<CommunityEvent | null>(null);
  const [directFetchedInteqal, setDirectFetchedInteqal] =
    useState<InteqalAnnouncement | null>(null);
  const [directFetchedBanner, setDirectFetchedBanner] = useState<PromotionalBanner | null>(null);
  const [directLookupSettledKey, setDirectLookupSettledKey] = useState<string | null>(null);
  const [publicEventsLoaded, setPublicEventsLoaded] = useState(false);
  const [inteqalLoaded, setInteqalLoaded] = useState(false);
  const [bannersLoaded, setBannersLoaded] = useState(false);
  const pendingScrollRestoreRef = useRef<number | null>(null);

  const [pendingEditEventId, setPendingEditEventId] = useState<string | null>(() => {
    try {
      return parseEditEventIdFromPath(window.location.pathname);
    } catch {
      return null;
    }
  });
  const [showEventForm, setShowEventForm] = useState<boolean>(() => {
    try {
      const path = window.location.pathname;
      return isCreateEventPath(path) || Boolean(parseEditEventIdFromPath(path));
    } catch {
      return false;
    }
  });
  const [editingEvent, setEditingEvent] = useState<CommunityEvent | null>(null);
  const [createEventInitialDate, setCreateEventInitialDate] = useState<string | undefined>(undefined);
  const [pendingCreateEventAfterAuth, setPendingCreateEventAfterAuth] = useState(false);
  const isEventFormDirtyRef = useRef(false);
  const showEventFormRef = useRef(showEventForm);
  showEventFormRef.current = showEventForm;
  const editingEventRef = useRef(editingEvent);
  editingEventRef.current = editingEvent;
  const bypassPopStateGuardRef = useRef(false);
  const [pendingLeaveAction, setPendingLeaveAction] = useState<(() => void) | null>(null);
  const handleEventFormDirtyChange = useCallback((dirty: boolean) => {
    isEventFormDirtyRef.current = dirty;
  }, []);
  const [showBusinessAdPage, setShowBusinessAdPage] = useState<boolean>(() => {
    try {
      return isPromoteBusinessPath(window.location.pathname);
    } catch {
      return false;
    }
  });
  const [showSupportCommunityPage, setShowSupportCommunityPage] = useState<boolean>(() => {
    try {
      return isSupportCommunityPath(window.location.pathname);
    } catch {
      return false;
    }
  });
  const showBusinessAdPageRef = useRef(showBusinessAdPage);
  showBusinessAdPageRef.current = showBusinessAdPage;
  const showSupportCommunityPageRef = useRef(showSupportCommunityPage);
  showSupportCommunityPageRef.current = showSupportCommunityPage;
  const isBusinessAdDirtyRef = useRef(false);
  const isSupportCommunityDirtyRef = useRef(false);
  const handleBusinessAdDirtyChange = useCallback((dirty: boolean) => {
    isBusinessAdDirtyRef.current = dirty;
  }, []);
  const handleSupportCommunityDirtyChange = useCallback((dirty: boolean) => {
    isSupportCommunityDirtyRef.current = dirty;
  }, []);
  const [showCityModal, setShowCityModal] = useState(false);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);

  // Lock background page scroll while mobile drawer menu is open
  useEffect(() => {
    if (!showMobileMenu) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [showMobileMenu]);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authScreenMode, setAuthScreenMode] = useState<AuthScreenMode>('login');
  const [pendingManualProfile, setPendingManualProfile] = useState<PendingManualProfile | null>(null);
  const [verifyBannerMsg, setVerifyBannerMsg] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [eventUpdateToast, setEventUpdateToast] = useState<string | null>(null);
  const [headerShareCopied, setHeaderShareCopied] = useState(false);
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationMode, setLocationMode] = useState<'gps' | 'city'>('city');
  const [locatingGps, setLocatingGps] = useState(false);

  const t = TRANSLATIONS[lang];

  // Apply RTL & HTML lang attribute whenever language changes
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
    localStorage.setItem(STORAGE_LANG_KEY, lang);
  }, [lang]);

  useEffect(() => {
    localStorage.setItem(STORAGE_CITY_KEY, selectedCity);
  }, [selectedCity]);

  useEffect(() => {
    localStorage.setItem(STORAGE_AUDIENCE_KEY, audienceFilter);
  }, [audienceFilter]);

  const readPendingProfile = useCallback((uid: string): PendingManualProfile | null => {
    try {
      const raw = localStorage.getItem(`${PENDING_PROFILE_STORAGE_PREFIX}${uid}`);
      return raw ? (JSON.parse(raw) as PendingManualProfile) : null;
    } catch {
      return null;
    }
  }, []);

  const langRef = useRef(lang);
  langRef.current = lang;
  const selectedCityRef = useRef(selectedCity);
  selectedCityRef.current = selectedCity;
  const audienceFilterRef = useRef(audienceFilter);
  audienceFilterRef.current = audienceFilter;
  const inFlightProfileLoadsRef = useRef<Map<string, Promise<void>>>(new Map());

  const loadVerifiedUserProfile = useCallback(
    (user: User): Promise<void> => {
      const existingPromise = inFlightProfileLoadsRef.current.get(user.uid);
      if (existingPromise) {
        return existingPromise;
      }

      const task = (async () => {
        try {
          const pending = readPendingProfile(user.uid);
          setPendingManualProfile(pending);
          if (pending?.city) setSelectedCity(pending.city);
          if (pending?.preferredLanguage) setLang(pending.preferredLanguage);

          const access = await checkUserAccessRole(user.uid, user.email);
          setIsPlatformOwner(access.isOwner);
          setIsAdmin(access.isAdmin);
          if (access.isAdmin) {
            await seedInitialFirestoreData(user.uid);
          }
          const fetched = await fetchUserProfileAndPrivate(user.uid);
          let profile = fetched.profile;
          const privateInfo = fetched.privateInfo;
          if (fetched.unavailable) {
            if (profile) {
              setUserProfile(profile);
              setUserPrivateInfo(privateInfo);
              setLang(profile.preferredLanguage);
              setSelectedCity(profile.city);
              setAudienceFilter(profile.preferredAudience);
            }
            setShowOnboarding(false);
            return;
          }
          if (access.isOwner && profile && profile.role !== 'owner') {
            await syncPlatformOwnerUserRole(user.uid);
            profile = { ...profile, role: 'owner' };
          }
          if (profile) {
            setUserProfile(profile);
            setUserPrivateInfo(privateInfo);
            setLang(profile.preferredLanguage);
            setSelectedCity(profile.city);
            setAudienceFilter(profile.preferredAudience);
            setShowOnboarding(false);
            try {
              localStorage.removeItem(`${PENDING_PROFILE_STORAGE_PREFIX}${user.uid}`);
            } catch {
              // Ignore storage removal errors
            }
          } else {
            const initialLang = pending?.preferredLanguage || langRef.current;
            const initialCity = pending?.city || selectedCityRef.current || 'Mumbai';
            const initialName =
              pending?.displayName?.trim() ||
              user.displayName?.trim() ||
              (user.email ? user.email.split('@')[0] : '') ||
              'Community Member';
            const initialMobile = pending?.mobileNumber?.trim() || user.phoneNumber || '';

            await createOrUpdateUserProfile(
              user.uid,
              {
                displayName: initialName,
                photoUrl: user.photoURL || undefined,
                city: initialCity,
                preferredLanguage: initialLang,
                gender: pending?.gender || 'prefer_not_to_say',
                preferredAudience: audienceFilterRef.current,
              },
              {
                email: user.email || '',
                mobileNumber: initialMobile,
                notificationsEnabled: true,
                cityAlerts: true,
                eventReminders: true,
                privacyShowProfileToOrganizers: true,
              },
              true
            );

            try {
              localStorage.removeItem(`${PENDING_PROFILE_STORAGE_PREFIX}${user.uid}`);
            } catch {
              // Ignore storage removal errors
            }
            setPendingManualProfile(null);
            const refreshed = await fetchUserProfileAndPrivate(user.uid);
            setUserProfile(refreshed.profile);
            setUserPrivateInfo(refreshed.privateInfo);
            setShowOnboarding(false);
          }
        } catch (err) {
          console.warn('Unable to sync verified user profile:', err);
        } finally {
          inFlightProfileLoadsRef.current.delete(user.uid);
        }
      })();

      inFlightProfileLoadsRef.current.set(user.uid, task);
      return task;
    },
    [readPendingProfile]
  );

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError(null);
      setVerifyBannerMsg(null);
      if (user) {
        if (!isFirebaseUserVerified(user)) {
          const pending = readPendingProfile(user.uid);
          setPendingManualProfile(pending);
          setIsPlatformOwner(false);
          setIsAdmin(false);
          setUserProfile(null);
          setUserPrivateInfo(null);
          setShowOnboarding(false);
        } else {
          await loadVerifiedUserProfile(user);
        }
      } else {
        setPendingManualProfile(null);
        setIsPlatformOwner(false);
        setIsAdmin(false);
        setUserProfile(null);
        setUserPrivateInfo(null);
        setShowOnboarding(false);
        setShowAdminDashboard(false);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [loadVerifiedUserProfile, readPendingProfile]);

  // Public & Shared Firestore Subscriptions (stable across auth state changes to avoid duplicate reads)
  useEffect(() => {
    const unsubs = [
      subscribePublicEvents((items) => {
        setLiveEvents(items);
        setPublicEventsLoaded(true);
      }),
      subscribeActiveBanners((items) => {
        setLiveBanners(items);
        setBannersLoaded(true);
      }),
      subscribePublishedInteqalAnnouncements((items) => {
        setInteqalAnnouncements(items);
        setInteqalLoaded(true);
      }),
      subscribeHijriMonthStarts((items, meta) => {
        setHijriMonthStarts(items);
        setHijriCacheMeta(meta);
      }),
      subscribeAppSettings(setAppSettings),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  const includeInactiveCatalogForAdmin = Boolean(isAdmin && showAdminDashboard);

  useEffect(() => {
    const unsubs = [
      subscribeCategories(includeInactiveCatalogForAdmin, setLiveCategories),
      subscribeCities(includeInactiveCatalogForAdmin, setLiveCities),
    ];
    return () => unsubs.forEach((u) => u());
  }, [includeInactiveCatalogForAdmin]);

  // Authenticated Verified User Subscriptions
  useEffect(() => {
    if (!authReady || !firebaseUser || !isFirebaseUserVerified(firebaseUser)) {
      setOrganizerEvents([]);
      setUserInteqalAnnouncements([]);
      setUserAttendanceDocs({});
      setNotifications([]);
      setReadNotifIds(new Set());
      setUserDonations([]);
      setUserBanners([]);
      return;
    }
    const uid = firebaseUser.uid;
    const unsubs = [
      subscribeOrganizerEvents(uid, setOrganizerEvents),
      subscribeUserInteqalAnnouncements(uid, setUserInteqalAnnouncements),
      subscribeUserAttendance(uid, setUserAttendanceDocs),
      subscribeNotifications(uid, setNotifications),
      subscribeReadNotifications(uid, setReadNotifIds),
      subscribeUserDonations(uid, setUserDonations),
      subscribeUserBanners(uid, setUserBanners),
    ];
    return () => unsubs.forEach((u) => u());
  }, [authReady, firebaseUser]);

  // Admin Subscriptions (only active when Admin Dashboard is opened to conserve daily Firestore reads)
  useEffect(() => {
    if (!authReady || !firebaseUser || !isAdmin || !showAdminDashboard) {
      setAdminEvents([]);
      setAdminBanners([]);
      setAdminDonations([]);
      setAdminUsers([]);
      setAdminRecords([]);
      setAdminInteqalAnnouncements([]);
      setModerationHistory([]);
      setAdminOrganizers([]);
      setAdminPreachers([]);
      setAdminWorldwideLocations([]);
      setAdminPricingRules([]);
      setAdminTransactions([]);
      setAdminBusinesses([]);
      setAdminBusinessPromotions([]);
      setAdminPromotionPlacements([]);
      setAdminPromotionPackages([]);
      setAdminPromotionPricingRules([]);
      setAdminPromotionPayments([]);
      setAdminDonationCampaigns([]);
      setAdminCmsPages([]);
      setAdminCampaigns([]);
      setAdminActivityLogs([]);
      setAdminRolePermissions([]);
      return;
    }
    const unsubs = [
      subscribeAllEventsAdmin(setAdminEvents),
      subscribeAllBannersAdmin(setAdminBanners),
      subscribeDonationsAdminMerged(setAdminDonations),
      subscribeAllUsersAdmin(setAdminUsers),
      subscribeAdminsList(setAdminRecords),
      subscribeAllInteqalAdmin(setAdminInteqalAnnouncements),
      subscribeModerationHistoryAdmin(setModerationHistory),
      subscribeOrganizersAdmin(setAdminOrganizers),
      subscribePreachersAdmin(setAdminPreachers),
      subscribeWorldwideLocationsAdmin(setAdminWorldwideLocations),
      subscribePricingRulesAdmin(setAdminPricingRules),
      subscribeTransactionsAdmin(setAdminTransactions),
      subscribeBusinessesAdmin(setAdminBusinesses),
      subscribeBusinessPromotionsAdmin(setAdminBusinessPromotions),
      subscribePromotionPlacementsAdmin(setAdminPromotionPlacements),
      subscribePromotionPackagesAdmin(setAdminPromotionPackages),
      subscribePromotionPricingAdmin(setAdminPromotionPricingRules),
      subscribePromotionPaymentsAdmin(setAdminPromotionPayments),
      subscribeDonationCampaignsAdmin(setAdminDonationCampaigns),
      subscribeCmsPagesAdmin(setAdminCmsPages),
      subscribeNotificationCampaignsAdmin(setAdminCampaigns),
      subscribeAdminActivityLogs(setAdminActivityLogs),
      subscribeRolePermissionsAdmin(setAdminRolePermissions),
    ];
    return () => unsubs.forEach((u) => u());
  }, [authReady, firebaseUser, isAdmin, showAdminDashboard]);

  // Effective Data (Live Firestore or Starter Preview when DB is not yet seeded by admin)
  const categories = liveCategories.length > 0 ? liveCategories : INITIAL_CATEGORIES;
  const cities = liveCities.length > 0 ? liveCities : INITIAL_CITIES;
  const starterEvents = useMemo(() => buildStarterEvents(), []);
  const starterBanners = useMemo(() => buildStarterBanners(), []);
  const events = liveEvents.length > 0 ? liveEvents : starterEvents;
  const banners = liveBanners.length > 0 ? liveBanners : starterBanners;

  const handleDetectUserGps = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setLocationMode('gps');
        setLocatingGps(false);
      },
      () => {
        setLocatingGps(false);
      },
      { enableHighAccuracy: false, timeout: 7000, maximumAge: 180000 }
    );
  }, []);

  // Attempt automatic GPS detection on mount for accurate 72 km radius discovery
  useEffect(() => {
    handleDetectUserGps();
  }, [handleDetectUserGps]);

  const userLocation = useMemo<UserGeoLocation>(() => {
    if (locationMode === 'gps' && gpsCoords) {
      const nearest = matchNearestIndianCity(
        gpsCoords.lat,
        gpsCoords.lng,
        cities.map((c) => c.name)
      );
      return {
        lat: gpsCoords.lat,
        lng: gpsCoords.lng,
        source: 'gps',
        label: `${t.location.gpsActive} (${nearest})`,
      };
    }
    const cityCoords = getCityCoordinates(selectedCity) || { lat: 19.076, lng: 72.8777 };
    return {
      lat: cityCoords.lat,
      lng: cityCoords.lng,
      source: 'city',
      label: selectedCity,
    };
  }, [locationMode, gpsCoords, selectedCity, cities, t.location.gpsActive]);

  // Only events within 72 km of the user's current location can be viewed in feeds
  const radiusEvents = useMemo(() => {
    return events.filter((ev) => isEventWithinRadius(ev, userLocation, MAX_EVENT_RADIUS_KM));
  }, [events, userLocation]);

  const userAttendanceMap = useMemo(() => {
    const m: Record<string, AttendanceStatus> = {};
    for (const [evId, rec] of Object.entries(userAttendanceDocs)) {
      m[evId] = rec.status;
    }
    return m;
  }, [userAttendanceDocs]);

  const attendingYesOrMaybeEventIds = useMemo(() => {
    const ids = new Set<string>();
    for (const [evId, rec] of Object.entries(userAttendanceDocs)) {
      if (rec.status === 'yes' || rec.status === 'maybe') {
        ids.add(evId);
      }
    }
    return ids;
  }, [userAttendanceDocs]);

  const isVerifiedSignedIn = isFirebaseUserVerified(firebaseUser);
  const hasActiveAttendance = isVerifiedSignedIn && attendingYesOrMaybeEventIds.size > 0;

  const eligibleNotifications = useMemo(() => {
    if (!hasActiveAttendance) return [];
    return notifications.filter((n) => {
      const cityMatches =
        !n.city || n.city === 'All' || n.city.toLowerCase() === selectedCity.toLowerCase();
      if (!cityMatches) return false;
      if (n.eventId) {
        return attendingYesOrMaybeEventIds.has(n.eventId);
      }
      return true;
    });
  }, [hasActiveAttendance, notifications, selectedCity, attendingYesOrMaybeEventIds]);

  const unreadNotifCount = useMemo(() => {
    return eligibleNotifications.filter((n) => !readNotifIds.has(n.id)).length;
  }, [eligibleNotifications, readNotifIds]);

  useEffect(() => {
    if (!hasActiveAttendance && showNotificationsModal) {
      setShowNotificationsModal(false);
    }
  }, [hasActiveAttendance, showNotificationsModal]);

  const categoryMap = useMemo(() => {
    const m: Record<string, EventCategory> = {};
    for (const c of categories) m[c.id] = c;
    return m;
  }, [categories]);

  // Resolve active full-page detail entities and keep them synchronized with live Firestore updates
  const activeSelectedEvent = useMemo(() => {
    if (detailRoute?.kind !== 'event') return null;
    const id = detailRoute.id;
    return (
      events.find((e) => e.id === id) ||
      organizerEvents.find((e) => e.id === id) ||
      adminEvents.find((e) => e.id === id) ||
      (directFetchedEvent?.id === id ? directFetchedEvent : null) ||
      (selectedEventSnapshot?.id === id ? selectedEventSnapshot : null)
    );
  }, [detailRoute, events, organizerEvents, adminEvents, directFetchedEvent, selectedEventSnapshot]);

  const activeSelectedInteqal = useMemo(() => {
    if (detailRoute?.kind !== 'inteqal') return null;
    const id = detailRoute.id;
    const candidate =
      inteqalAnnouncements.find((item) => item.id === id) ||
      userInteqalAnnouncements.find((item) => item.id === id) ||
      adminInteqalAnnouncements.find((item) => item.id === id) ||
      (directFetchedInteqal?.id === id ? directFetchedInteqal : null) ||
      (selectedInteqalSnapshot?.id === id ? selectedInteqalSnapshot : null);
    if (!candidate) return null;
    const canViewPrivate =
      (isVerifiedSignedIn && firebaseUser?.uid === candidate.submittedByUid) || isAdmin;
    if (!isInteqalPubliclyActive(candidate) && !canViewPrivate) {
      return null;
    }
    return candidate;
  }, [
    detailRoute,
    inteqalAnnouncements,
    userInteqalAnnouncements,
    adminInteqalAnnouncements,
    directFetchedInteqal,
    selectedInteqalSnapshot,
    isVerifiedSignedIn,
    firebaseUser,
    isAdmin,
  ]);

  const activeSelectedBanner = useMemo(() => {
    if (detailRoute?.kind !== 'banner') return null;
    const id = detailRoute.id;
    return (
      banners.find((b) => b.id === id) ||
      userBanners.find((b) => b.id === id) ||
      adminBanners.find((b) => b.id === id) ||
      (directFetchedBanner?.id === id ? directFetchedBanner : null) ||
      (selectedBannerSnapshot?.id === id ? selectedBannerSnapshot : null)
    );
  }, [detailRoute, banners, userBanners, adminBanners, directFetchedBanner, selectedBannerSnapshot]);

  // Normalize legacy query-param URLs (?event= / ?inteqal= / ?banner=) to clean paths (/events/{id})
  useEffect(() => {
    if (!detailRoute) return;
    const targetPath = buildDetailPath(detailRoute.kind, detailRoute.id);
    if (window.location.pathname !== targetPath || window.location.search) {
      try {
        window.history.replaceState(window.history.state, '', targetPath);
      } catch {
        // Ignore history restrictions
      }
    }
  }, [detailRoute]);

  const activeLookupKey = detailRoute
    ? `${detailRoute.kind}:${detailRoute.id}:${firebaseUser?.uid || 'anon'}`
    : null;

  // Direct single-document lookup when a detail URL is opened directly or refreshed
  useEffect(() => {
    if (!detailRoute || !activeLookupKey) {
      setDirectLookupSettledKey(null);
      return;
    }

    const alreadyFound =
      (detailRoute.kind === 'event' && activeSelectedEvent) ||
      (detailRoute.kind === 'inteqal' && activeSelectedInteqal) ||
      (detailRoute.kind === 'banner' && activeSelectedBanner);

    if (alreadyFound) {
      setDirectLookupSettledKey(activeLookupKey);
      return;
    }

    if (!authReady) {
      return;
    }

    let cancelled = false;

    const runLookup = async () => {
      try {
        if (detailRoute.kind === 'event') {
          const found = await fetchEventById(detailRoute.id);
          if (!cancelled && found) setDirectFetchedEvent(found);
        } else if (detailRoute.kind === 'inteqal') {
          const found = await fetchInteqalById(detailRoute.id);
          if (!cancelled && found) setDirectFetchedInteqal(found);
        } else if (detailRoute.kind === 'banner') {
          const found = await fetchBannerById(detailRoute.id);
          if (!cancelled && found) setDirectFetchedBanner(found);
        }
      } finally {
        if (!cancelled) setDirectLookupSettledKey(activeLookupKey);
      }
    };

    void runLookup();
    return () => {
      cancelled = true;
    };
  }, [
    detailRoute,
    activeLookupKey,
    authReady,
    activeSelectedEvent,
    activeSelectedInteqal,
    activeSelectedBanner,
  ]);

  // Ensure base list or direct full-page route history entry has explicit navigation state on initial load
  useEffect(() => {
    if (detailRoute !== null) return;
    const current = window.history.state as { tab?: MainTab; view?: string } | null;
    if (showEventForm) {
      if (!current || current.view !== 'event_form') {
        try {
          window.history.replaceState(
            {
              view: 'event_form',
              mode: pendingEditEventId ? 'edit' : 'create',
              ...(pendingEditEventId ? { eventId: pendingEditEventId } : {}),
              tab: activeTab,
              exploreCategory: exploreCategoryFilter,
              myEventsSubTab,
              fromInternalList: false,
            },
            '',
            window.location.pathname + window.location.search
          );
        } catch {
          // Ignore history restrictions
        }
      }
      return;
    }
    if (showBusinessAdPage) {
      if (!current || current.view !== 'promote_business') {
        try {
          window.history.replaceState(
            {
              view: 'promote_business',
              tab: activeTab,
              exploreCategory: exploreCategoryFilter,
              myEventsSubTab,
              fromInternalList: false,
            },
            '',
            window.location.pathname + window.location.search
          );
        } catch {
          // Ignore history restrictions
        }
      }
      return;
    }
    if (showSupportCommunityPage) {
      if (!current || current.view !== 'support_community') {
        try {
          window.history.replaceState(
            {
              view: 'support_community',
              tab: activeTab,
              exploreCategory: exploreCategoryFilter,
              myEventsSubTab,
              fromInternalList: false,
            },
            '',
            window.location.pathname + window.location.search
          );
        } catch {
          // Ignore history restrictions
        }
      }
      return;
    }
    if (!current || !current.tab) {
      try {
        window.history.replaceState(
          {
            view: 'list',
            tab: activeTab,
            exploreCategory: exploreCategoryFilter,
            myEventsSubTab,
            scrollY: 0,
          },
          '',
          window.location.pathname + window.location.search
        );
      } catch {
        // Ignore history restrictions
      }
    }
    // Run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Listen to browser & Android hardware back/forward navigation
  useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      const state = (e.state && typeof e.state === 'object' ? e.state : null) as {
        view?: string;
        tab?: MainTab;
        exploreCategory?: string;
        myEventsSubTab?: MyEventsSubTab;
        scrollY?: number;
      } | null;

      setShowMobileMenu(false);

      const nextPath = window.location.pathname;
      const nextIsCreate = isCreateEventPath(nextPath);
      const nextEditId = parseEditEventIdFromPath(nextPath);
      const nextIsEventForm = nextIsCreate || Boolean(nextEditId);
      const nextIsPromoteBusiness = isPromoteBusinessPath(nextPath);
      const nextIsSupportCommunity = isSupportCommunityPath(nextPath);

      if (showEventFormRef.current && isEventFormDirtyRef.current && !nextIsEventForm) {
        if (bypassPopStateGuardRef.current) {
          bypassPopStateGuardRef.current = false;
        } else {
          const restorePath = editingEventRef.current
            ? buildEditEventPath(editingEventRef.current.id)
            : buildCreateEventPath();
          try {
            window.history.pushState(
              {
                view: 'event_form',
                mode: editingEventRef.current ? 'edit' : 'create',
                ...(editingEventRef.current ? { eventId: editingEventRef.current.id } : {}),
                fromInternalList: true,
              },
              '',
              restorePath
            );
          } catch {
            // Ignore history restrictions
          }
          setPendingLeaveAction(() => () => {
            isEventFormDirtyRef.current = false;
            bypassPopStateGuardRef.current = true;
            window.history.back();
          });
          return;
        }
      }

      if (showBusinessAdPageRef.current && isBusinessAdDirtyRef.current && !nextIsPromoteBusiness) {
        if (bypassPopStateGuardRef.current) {
          bypassPopStateGuardRef.current = false;
        } else {
          try {
            window.history.pushState(
              {
                view: 'promote_business',
                fromInternalList: true,
              },
              '',
              buildPromoteBusinessPath()
            );
          } catch {
            // Ignore history restrictions
          }
          setPendingLeaveAction(() => () => {
            isBusinessAdDirtyRef.current = false;
            bypassPopStateGuardRef.current = true;
            window.history.back();
          });
          return;
        }
      }

      if (
        showSupportCommunityPageRef.current &&
        isSupportCommunityDirtyRef.current &&
        !nextIsSupportCommunity
      ) {
        if (bypassPopStateGuardRef.current) {
          bypassPopStateGuardRef.current = false;
        } else {
          try {
            window.history.pushState(
              {
                view: 'support_community',
                fromInternalList: true,
              },
              '',
              buildSupportCommunityPath()
            );
          } catch {
            // Ignore history restrictions
          }
          setPendingLeaveAction(() => () => {
            isSupportCommunityDirtyRef.current = false;
            bypassPopStateGuardRef.current = true;
            window.history.back();
          });
          return;
        }
      }
      bypassPopStateGuardRef.current = false;

      if (nextIsEventForm) {
        setDetailRoute(null);
        setSelectedEventSnapshot(null);
        setSelectedInteqalSnapshot(null);
        setSelectedBannerSnapshot(null);
        setShowInteqalForm(false);
        setEditingInteqal(null);
        isBusinessAdDirtyRef.current = false;
        setShowBusinessAdPage(false);
        isSupportCommunityDirtyRef.current = false;
        setShowSupportCommunityPage(false);
        if (nextIsCreate) {
          setEditingEvent(null);
          setPendingEditEventId(null);
        } else if (nextEditId) {
          setPendingEditEventId(nextEditId);
        }
        setShowEventForm(true);
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }

      if (nextIsPromoteBusiness) {
        setDetailRoute(null);
        setSelectedEventSnapshot(null);
        setSelectedInteqalSnapshot(null);
        setSelectedBannerSnapshot(null);
        setShowInteqalForm(false);
        setEditingInteqal(null);
        isEventFormDirtyRef.current = false;
        setShowEventForm(false);
        setEditingEvent(null);
        setCreateEventInitialDate(undefined);
        setPendingEditEventId(null);
        isSupportCommunityDirtyRef.current = false;
        setShowSupportCommunityPage(false);
        setShowBusinessAdPage(true);
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }

      if (nextIsSupportCommunity) {
        setDetailRoute(null);
        setSelectedEventSnapshot(null);
        setSelectedInteqalSnapshot(null);
        setSelectedBannerSnapshot(null);
        setShowInteqalForm(false);
        setEditingInteqal(null);
        isEventFormDirtyRef.current = false;
        setShowEventForm(false);
        setEditingEvent(null);
        setCreateEventInitialDate(undefined);
        setPendingEditEventId(null);
        isBusinessAdDirtyRef.current = false;
        setShowBusinessAdPage(false);
        setShowSupportCommunityPage(true);
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }

      isEventFormDirtyRef.current = false;
      setShowEventForm(false);
      setEditingEvent(null);
      setCreateEventInitialDate(undefined);
      setPendingEditEventId(null);
      isBusinessAdDirtyRef.current = false;
      setShowBusinessAdPage(false);
      isSupportCommunityDirtyRef.current = false;
      setShowSupportCommunityPage(false);

      const nextRoute = parseDetailRouteFromLocation(
        window.location.pathname,
        window.location.search
      );
      setDetailRoute(nextRoute);

      if (!nextRoute) {
        setSelectedEventSnapshot(null);
        setSelectedInteqalSnapshot(null);
        setSelectedBannerSnapshot(null);
        const isFormView = state?.view === 'inteqal_form';
        setShowInteqalForm(isFormView);
        if (!isFormView) setEditingInteqal(null);
        setActiveTab(state?.tab ?? 'home');
        setExploreCategoryFilter(state?.exploreCategory ?? 'all');
        if (state?.myEventsSubTab) {
          setMyEventsSubTab(state.myEventsSubTab);
        } else if ((state?.tab ?? 'home') !== 'my-events') {
          setMyEventsSubTab('all');
        }
        pendingScrollRestoreRef.current = typeof state?.scrollY === 'number' ? state.scrollY : 0;
      } else {
        setShowInteqalForm(false);
        setEditingInteqal(null);
        if (state?.tab) {
          setActiveTab(state.tab);
        }
        if (state?.exploreCategory !== undefined) {
          setExploreCategoryFilter(state.exploreCategory);
        }
        if (state?.myEventsSubTab) {
          setMyEventsSubTab(state.myEventsSubTab);
        }
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Restore exact listing scroll position after returning from a full-page detail or form view
  useLayoutEffect(() => {
    if (
      detailRoute !== null ||
      showEventForm ||
      showBusinessAdPage ||
      showSupportCommunityPage ||
      pendingScrollRestoreRef.current === null
    ) {
      return;
    }
    const targetY = pendingScrollRestoreRef.current;
    pendingScrollRestoreRef.current = null;
    const rafId = window.requestAnimationFrame(() => {
      window.scrollTo({ top: targetY, behavior: 'auto' });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [
    detailRoute,
    activeTab,
    showInteqalForm,
    showEventForm,
    showBusinessAdPage,
    showSupportCommunityPage,
  ]);

  const openDetailRoute = useCallback(
    (kind: DetailKind, id: string) => {
      const savedScrollY = window.scrollY;
      const existingState =
        window.history.state && typeof window.history.state === 'object'
          ? (window.history.state as Record<string, unknown>)
          : {};
      try {
        window.history.replaceState(
          {
            ...existingState,
            view: 'list',
            tab: activeTab,
            exploreCategory: exploreCategoryFilter,
            myEventsSubTab,
            scrollY: savedScrollY,
          },
          '',
          window.location.pathname + window.location.search
        );
        window.history.pushState(
          {
            view: 'detail',
            tab: activeTab,
            exploreCategory: exploreCategoryFilter,
            myEventsSubTab,
            detailKind: kind,
            detailId: id,
            fromInternalList: true,
          },
          '',
          buildDetailPath(kind, id)
        );
      } catch {
        // Ignore history API restrictions in sandboxed environments
      }
      setShowInteqalForm(false);
      setEditingInteqal(null);
      isBusinessAdDirtyRef.current = false;
      setShowBusinessAdPage(false);
      isSupportCommunityDirtyRef.current = false;
      setShowSupportCommunityPage(false);
      setDetailRoute({ kind, id });
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [activeTab, exploreCategoryFilter, myEventsSubTab]
  );

  const handleOpenEventDetail = useCallback(
    (ev: CommunityEvent) => {
      setSelectedEventSnapshot(ev);
      setDirectFetchedEvent(null);
      openDetailRoute('event', ev.id);
    },
    [openDetailRoute]
  );

  const handleOpenInteqalDetail = useCallback(
    (item: InteqalAnnouncement) => {
      setSelectedInteqalSnapshot(item);
      setDirectFetchedInteqal(null);
      openDetailRoute('inteqal', item.id);
    },
    [openDetailRoute]
  );

  const handleBannerAdClick = useCallback((banner: PromotionalBanner) => {
    void recordBannerClick(banner);
  }, []);

  const handleDetailBack = useCallback(() => {
    const state = window.history.state as { fromInternalList?: boolean } | null;
    if (state?.fromInternalList) {
      window.history.back();
      return;
    }
    setDetailRoute(null);
    setSelectedEventSnapshot(null);
    setSelectedInteqalSnapshot(null);
    setSelectedBannerSnapshot(null);
    try {
      window.history.pushState(
        {
          view: 'list',
          tab: activeTab,
          exploreCategory: exploreCategoryFilter,
          myEventsSubTab,
          scrollY: 0,
        },
        '',
        '/'
      );
    } catch {
      // Ignore history API errors
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeTab, exploreCategoryFilter, myEventsSubTab]);

  useEffect(() => {
    setHeaderShareCopied(false);
  }, [detailRoute?.kind, detailRoute?.id]);

  const handleHeaderShareDetail = useCallback(async () => {
    let shareUrl = '';
    let shareTitle = '';
    let shareText = '';

    if (detailRoute?.kind === 'event' && activeSelectedEvent) {
      if (!isEventWithinRadius(activeSelectedEvent, userLocation, MAX_EVENT_RADIUS_KM)) return;
      shareUrl = buildAbsoluteDetailUrl('event', activeSelectedEvent.id);
      const isFatehaEvent = isFatehaCategoryEvent(activeSelectedEvent);
      const deceasedInfo = extractEventDeceasedInfo(activeSelectedEvent, lang);
      const deceasedSubline =
        deceasedInfo.relationshipLabel || deceasedInfo.legacyNeutralFatherLabel;
      const deceasedLine =
        deceasedInfo.name && !isFatehaEvent
          ? `${deceasedInfo.name}${deceasedSubline ? ` (${deceasedSubline})` : ''}\n`
          : isFatehaEvent && deceasedSubline
          ? `${deceasedSubline}\n`
          : '';
      const timePart =
        !isFatehaEvent && activeSelectedEvent.startTime
          ? ` · ${formatTime12h(activeSelectedEvent.startTime)}`
          : '';
      shareTitle = isFatehaEvent
        ? deceasedInfo.name || activeSelectedEvent.title
        : activeSelectedEvent.title;
      const locationLine = [activeSelectedEvent.venueName, activeSelectedEvent.city]
        .filter(Boolean)
        .join(', ');
      shareText = `${shareTitle}\n${deceasedLine}${formatReadableDate(
        isFatehaEvent && activeSelectedEvent.expiredDate
          ? activeSelectedEvent.expiredDate
          : activeSelectedEvent.eventDate,
        lang
      )}${timePart}${locationLine ? `\n${locationLine}` : ''}`;
    } else if (detailRoute?.kind === 'inteqal' && activeSelectedInteqal) {
      shareUrl = buildAbsoluteDetailUrl('inteqal', activeSelectedInteqal.id);
      const deceasedInfo = extractInteqalDeceasedInfo(activeSelectedInteqal, lang);
      const deceasedSubline =
        deceasedInfo.relationshipLabel || deceasedInfo.legacyNeutralFatherLabel;
      const formattedBurialTime = activeSelectedInteqal.burialTime.includes(':')
        ? formatTime12h(activeSelectedInteqal.burialTime)
        : activeSelectedInteqal.burialTime;
      shareTitle = `${deceasedInfo.name || activeSelectedInteqal.deceasedName} — ${t.inteqal.menuTitle}`;
      shareText = `${t.inteqal.innaLillahi}\n${deceasedInfo.name || activeSelectedInteqal.deceasedName}${
        deceasedSubline ? ` (${deceasedSubline})` : ''
      }\n${t.inteqal.burialTime}: ${formatReadableDate(activeSelectedInteqal.burialDate, lang)} · ${formattedBurialTime}\n${activeSelectedInteqal.graveyardName}, ${activeSelectedInteqal.graveyardLocation}, ${activeSelectedInteqal.city}${
        activeSelectedInteqal.requestNamazEWehshat ? `\n${t.inteqal.namazEWehshatHeading}` : ''
      }`;
    } else {
      return;
    }

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
      }
    }

    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = shareUrl;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setHeaderShareCopied(true);
      window.setTimeout(() => setHeaderShareCopied(false), 2500);
    }
  }, [detailRoute?.kind, activeSelectedEvent, activeSelectedInteqal, userLocation, lang, t]);

  const executeNavigateToTab = useCallback(
    (nextTab: MainTab, opts?: { exploreCategory?: string; myEventsSubTab?: MyEventsSubTab }) => {
      setShowMobileMenu(false);
      setShowInteqalForm(false);
      setEditingInteqal(null);
      isEventFormDirtyRef.current = false;
      setShowEventForm(false);
      setEditingEvent(null);
      setCreateEventInitialDate(undefined);
      setPendingEditEventId(null);
      isBusinessAdDirtyRef.current = false;
      setShowBusinessAdPage(false);
      isSupportCommunityDirtyRef.current = false;
      setShowSupportCommunityPage(false);

      const nextExploreCategory =
        nextTab === 'explore' ? opts?.exploreCategory ?? 'all' : 'all';
      const nextMyEventsSubTab =
        nextTab === 'my-events'
          ? opts?.myEventsSubTab ?? (activeTab === 'my-events' ? myEventsSubTab : 'all')
          : 'all';

      const changedView =
        detailRoute !== null ||
        showInteqalForm ||
        showEventForm ||
        showBusinessAdPage ||
        showSupportCommunityPage ||
        nextTab !== activeTab ||
        (nextTab === 'explore' && nextExploreCategory !== exploreCategoryFilter) ||
        (nextTab === 'my-events' && nextMyEventsSubTab !== myEventsSubTab);

      setExploreCategoryFilter(nextExploreCategory);
      setMyEventsSubTab(nextMyEventsSubTab);
      if (nextTab !== 'profile') {
        setProfileSubView('profile');
      }
      setActiveTab(nextTab);

      if (detailRoute !== null) {
        setDetailRoute(null);
        setSelectedEventSnapshot(null);
        setSelectedInteqalSnapshot(null);
        setSelectedBannerSnapshot(null);
      }

      if (changedView) {
        try {
          window.history.pushState(
            {
              view: 'list',
              tab: nextTab,
              exploreCategory: nextExploreCategory,
              myEventsSubTab: nextMyEventsSubTab,
              fromInternalList: true,
              scrollY: 0,
            },
            '',
            '/'
          );
        } catch {
          // Ignore history API errors
        }
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [
      activeTab,
      detailRoute,
      exploreCategoryFilter,
      myEventsSubTab,
      showInteqalForm,
      showEventForm,
      showBusinessAdPage,
      showSupportCommunityPage,
    ]
  );

  const requestLeaveActiveForm = useCallback(
    (action: () => void) => {
      const hasDirtyForm =
        (showEventForm && isEventFormDirtyRef.current) ||
        (showBusinessAdPage && isBusinessAdDirtyRef.current) ||
        (showSupportCommunityPage && isSupportCommunityDirtyRef.current);
      if (hasDirtyForm) {
        setPendingLeaveAction(() => action);
        return;
      }
      isEventFormDirtyRef.current = false;
      isBusinessAdDirtyRef.current = false;
      isSupportCommunityDirtyRef.current = false;
      action();
    },
    [showEventForm, showBusinessAdPage, showSupportCommunityPage]
  );

  const navigateToTab = useCallback(
    (nextTab: MainTab, opts?: { exploreCategory?: string; myEventsSubTab?: MyEventsSubTab }) => {
      requestLeaveActiveForm(() => executeNavigateToTab(nextTab, opts));
    },
    [executeNavigateToTab, requestLeaveActiveForm]
  );

  const handleExploreCategoryChange = useCallback(
    (nextCat: string) => {
      if (nextCat === exploreCategoryFilter) return;
      setExploreCategoryFilter(nextCat);
      try {
        window.history.pushState(
          {
            view: 'list',
            tab: 'explore',
            exploreCategory: nextCat,
            myEventsSubTab,
            fromInternalList: true,
            scrollY: 0,
          },
          '',
          '/'
        );
      } catch {
        // Ignore history API errors
      }
    },
    [exploreCategoryFilter, myEventsSubTab]
  );

  const handleMyEventsSubTabChange = useCallback(
    (nextSubTab: MyEventsSubTab) => {
      setMyEventsSubTab(nextSubTab);
      try {
        const existingState =
          window.history.state && typeof window.history.state === 'object'
            ? (window.history.state as Record<string, unknown>)
            : {};
        window.history.replaceState(
          {
            ...existingState,
            view: 'list',
            tab: 'my-events',
            exploreCategory: exploreCategoryFilter,
            myEventsSubTab: nextSubTab,
          },
          '',
          window.location.pathname + window.location.search
        );
      } catch {
        // Ignore history API errors
      }
    },
    [exploreCategoryFilter]
  );

  const handleRequireAuth = () => {
    setAuthError(null);
    if (!firebaseUser) {
      setShowAuthModal(true);
      return;
    }
    if (!isFirebaseUserVerified(firebaseUser)) {
      setVerifyBannerMsg(t.auth.verifyStillPending);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleRefreshVerification = async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    setVerifyBannerMsg(null);
    try {
      await auth.currentUser.reload();
      if (isFirebaseUserVerified(auth.currentUser)) {
        await auth.currentUser.getIdToken(true);
        setFirebaseUser(auth.currentUser);
        await loadVerifiedUserProfile(auth.currentUser);
        return true;
      } else {
        setVerifyBannerMsg(t.auth.verifyStillPending);
        return false;
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to check verification status.');
      return false;
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      setVerifyBannerMsg(t.auth.verifyResent);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to send verification email.');
      throw err;
    }
  };

  const handleUpdateAuthEmail = async (
    nextEmail: string
  ): Promise<'updated' | 'verification_sent'> => {
    if (!auth.currentUser) {
      throw new Error('Please sign in again before updating your email.');
    }
    try {
      await verifyBeforeUpdateEmail(auth.currentUser, nextEmail);
      return 'verification_sent';
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (code === 'auth/requires-recent-login') {
        throw new Error(
          'For security, please log out and sign back in before changing your account email.'
        );
      }
      if (code === 'auth/email-already-in-use') {
        throw new Error('This email address is already linked to another account.');
      }
      if (code === 'auth/invalid-email') {
        throw new Error('Please enter a valid email address.');
      }
      throw new Error(err instanceof Error ? err.message : 'Unable to update email address.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setProfileSubView('profile');
    setActiveTab('home');
  };

  const handleDeleteAccount = async (passwordForReauth?: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('Please sign in again before deleting your account.');
    }
    if (isPlatformOwner) {
      throw new Error('Platform Owner accounts cannot be deleted from self-service settings.');
    }

    const providerIds = currentUser.providerData.map((p) => p.providerId);
    if (providerIds.includes('password')) {
      if (!currentUser.email || !passwordForReauth) {
        throw new Error('Please enter your password to confirm account deletion.');
      }
      await reauthenticateWithCredential(
        currentUser,
        EmailAuthProvider.credential(currentUser.email, passwordForReauth)
      );
    } else if (providerIds.includes('google.com')) {
      await reauthenticateWithPopup(currentUser, googleProvider);
    } else if (providerIds.includes('phone')) {
      const lastSignInMs = Date.parse(currentUser.metadata.lastSignInTime || '');
      if (!lastSignInMs || Date.now() - lastSignInMs > 4.5 * 60 * 1000) {
        throw new Error(
          'For security, please log out and sign back in with your mobile OTP right before deleting your account.'
        );
      }
    }

    await deleteOwnUserAccountData(currentUser.uid);
    await deleteUser(currentUser);
    setProfileSubView('profile');
    setActiveTab('home');
    setEventUpdateToast('Your account has been permanently deleted.');
  };

  const handleCompleteOnboarding = async (data: {
    language: LanguageCode;
    displayName: string;
    mobileNumber: string;
    gender: UserGender;
    city: string;
  }) => {
    if (!firebaseUser) return;
    setLang(data.language);
    setSelectedCity(data.city);
    await createOrUpdateUserProfile(
      firebaseUser.uid,
      {
        displayName: data.displayName,
        photoUrl: firebaseUser.photoURL || undefined,
        city: data.city,
        preferredLanguage: data.language,
        gender: data.gender,
        preferredAudience: audienceFilter,
      },
      {
        email: firebaseUser.email || '',
        mobileNumber: data.mobileNumber,
        notificationsEnabled: true,
        cityAlerts: true,
        eventReminders: true,
        privacyShowProfileToOrganizers: true,
      },
      true
    );
    try {
      localStorage.removeItem(`${PENDING_PROFILE_STORAGE_PREFIX}${firebaseUser.uid}`);
    } catch {
      // Ignore storage cleanup errors
    }
    setPendingManualProfile(null);
    const { profile, privateInfo } = await fetchUserProfileAndPrivate(firebaseUser.uid);
    setUserProfile(profile);
    setUserPrivateInfo(privateInfo);
    setShowOnboarding(false);
  };

  const handleChangeLanguage = async (nextLang: LanguageCode) => {
    setLang(nextLang);
    if (firebaseUser && userProfile) {
      try {
        await createOrUpdateUserProfile(
          firebaseUser.uid,
          {
            displayName: userProfile.displayName,
            photoUrl: userProfile.photoUrl,
            city: selectedCity,
            location: userProfile.location,
            preferredLanguage: nextLang,
            gender: userProfile.gender,
            dateOfBirth: userProfile.dateOfBirth,
            preferredAudience: audienceFilter,
          },
          {
            email: userPrivateInfo?.email || firebaseUser.email || '',
            mobileNumber: userPrivateInfo?.mobileNumber,
            notificationsEnabled: userPrivateInfo?.notificationsEnabled ?? true,
            cityAlerts: userPrivateInfo?.cityAlerts ?? true,
            eventReminders: userPrivateInfo?.eventReminders ?? true,
            privacyShowProfileToOrganizers: userPrivateInfo?.privacyShowProfileToOrganizers ?? true,
          },
          false
        );
      } catch {
        // Local language preference is already persisted; avoid crashing when DB quota is reached
      }
    }
  };

  const handleChangeCity = async (nextCity: string) => {
    setSelectedCity(nextCity);
    setLocationMode('city');
    if (firebaseUser && userProfile) {
      try {
        await createOrUpdateUserProfile(
          firebaseUser.uid,
          {
            displayName: userProfile.displayName,
            photoUrl: userProfile.photoUrl,
            city: nextCity,
            location: userProfile.location,
            preferredLanguage: lang,
            gender: userProfile.gender,
            dateOfBirth: userProfile.dateOfBirth,
            preferredAudience: audienceFilter,
          },
          {
            email: userPrivateInfo?.email || firebaseUser.email || '',
            mobileNumber: userPrivateInfo?.mobileNumber,
            notificationsEnabled: userPrivateInfo?.notificationsEnabled ?? true,
            cityAlerts: userPrivateInfo?.cityAlerts ?? true,
            eventReminders: userPrivateInfo?.eventReminders ?? true,
            privacyShowProfileToOrganizers: userPrivateInfo?.privacyShowProfileToOrganizers ?? true,
          },
          false
        );
      } catch {
        // Local city preference is already persisted; avoid crashing when DB quota is reached
      }
    }
  };

  useEffect(() => {
    if (!eventUpdateToast) return;
    const timer = window.setTimeout(() => setEventUpdateToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [eventUpdateToast]);

  // Resolve /events/:id/edit deep links or refreshes cleanly
  useEffect(() => {
    if (!pendingEditEventId || !showEventForm) return;
    if (editingEvent && editingEvent.id === pendingEditEventId) {
      setPendingEditEventId(null);
      return;
    }
    if (!authReady) return;
    if (!isVerifiedSignedIn || !firebaseUser) return;

    let cancelled = false;
    const resolveTarget = async () => {
      const localMatch =
        events.find((e) => e.id === pendingEditEventId) ||
        organizerEvents.find((e) => e.id === pendingEditEventId) ||
        adminEvents.find((e) => e.id === pendingEditEventId);
      const target = localMatch || (await fetchEventById(pendingEditEventId));
      if (cancelled) return;
      if (!target) {
        setAuthError('The event you tried to edit could not be found.');
        setShowEventForm(false);
        setPendingEditEventId(null);
        try {
          window.history.replaceState({ view: 'list', tab: 'home', scrollY: 0 }, '', '/');
        } catch {
          // Ignore history errors
        }
        return;
      }
      const canEdit =
        isAdmin || target.createdBy === firebaseUser.uid || target.organizerId === firebaseUser.uid;
      if (!canEdit) {
        setAuthError('Only the original event creator or an Admin can edit this event.');
        setShowEventForm(false);
        setPendingEditEventId(null);
        setDetailRoute({ kind: 'event', id: target.id });
        try {
          window.history.replaceState(
            { view: 'detail', detailKind: 'event', detailId: target.id, tab: 'home' },
            '',
            buildDetailPath('event', target.id)
          );
        } catch {
          // Ignore history errors
        }
        return;
      }
      setEditingEvent(target);
      setPendingEditEventId(null);
    };

    void resolveTarget();
    return () => {
      cancelled = true;
    };
  }, [
    pendingEditEventId,
    showEventForm,
    editingEvent,
    authReady,
    isVerifiedSignedIn,
    firebaseUser,
    events,
    organizerEvents,
    adminEvents,
    isAdmin,
  ]);

  const openCreateEventPage = useCallback(
    (prefillDate?: string) => {
      setShowMobileMenu(false);
      setShowAdminDashboard(false);
      setShowInteqalForm(false);
      setEditingInteqal(null);
      setPendingEditEventId(null);
      isBusinessAdDirtyRef.current = false;
      setShowBusinessAdPage(false);
      isSupportCommunityDirtyRef.current = false;
      setShowSupportCommunityPage(false);

      if (showEventForm && !editingEvent && isCreateEventPath(window.location.pathname)) {
        if (typeof prefillDate === 'string') {
          setCreateEventInitialDate(prefillDate);
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const wasOnList =
        detailRoute === null &&
        !showInteqalForm &&
        !showEventForm &&
        !showBusinessAdPage &&
        !showSupportCommunityPage;
      const savedScrollY = wasOnList ? window.scrollY : 0;
      const existingState =
        window.history.state && typeof window.history.state === 'object'
          ? (window.history.state as Record<string, unknown>)
          : {};

      try {
        if (wasOnList) {
          window.history.replaceState(
            {
              ...existingState,
              view: 'list',
              tab: activeTab,
              exploreCategory: exploreCategoryFilter,
              myEventsSubTab,
              scrollY: savedScrollY,
            },
            '',
            window.location.pathname + window.location.search
          );
        }
        window.history.pushState(
          {
            view: 'event_form',
            mode: 'create',
            tab: activeTab,
            exploreCategory: exploreCategoryFilter,
            myEventsSubTab,
            fromInternalList: true,
          },
          '',
          buildCreateEventPath()
        );
      } catch {
        // Ignore history API restrictions
      }

      if (detailRoute !== null) {
        setDetailRoute(null);
        setSelectedEventSnapshot(null);
        setSelectedInteqalSnapshot(null);
        setSelectedBannerSnapshot(null);
      }
      isEventFormDirtyRef.current = false;
      setEditingEvent(null);
      setCreateEventInitialDate(typeof prefillDate === 'string' ? prefillDate : undefined);
      setShowEventForm(true);
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [
      activeTab,
      detailRoute,
      editingEvent,
      exploreCategoryFilter,
      myEventsSubTab,
      showEventForm,
      showInteqalForm,
      showBusinessAdPage,
      showSupportCommunityPage,
    ]
  );

  useEffect(() => {
    if (pendingCreateEventAfterAuth && isVerifiedSignedIn) {
      setPendingCreateEventAfterAuth(false);
      openCreateEventPage(createEventInitialDate);
    }
  }, [pendingCreateEventAfterAuth, isVerifiedSignedIn, openCreateEventPage, createEventInitialDate]);

  const handleOpenCreateEvent = (prefillDate?: string) => {
    requestLeaveActiveForm(() => {
      if (!isVerifiedSignedIn) {
        setPendingCreateEventAfterAuth(true);
        setCreateEventInitialDate(typeof prefillDate === 'string' ? prefillDate : undefined);
        handleRequireAuth();
        return;
      }
      setPendingCreateEventAfterAuth(false);
      openCreateEventPage(prefillDate);
    });
  };

  const handleEditEvent = (ev: CommunityEvent) => {
    if (!isVerifiedSignedIn || !firebaseUser) {
      handleRequireAuth();
      return;
    }
    const existingId = typeof ev?.id === 'string' ? ev.id.trim() : '';
    if (!existingId) {
      setAuthError('Cannot edit this event because its document ID is missing.');
      return;
    }
    const canEdit =
      isAdmin || ev.createdBy === firebaseUser.uid || ev.organizerId === firebaseUser.uid;
    if (!canEdit) {
      setAuthError('Only the original event creator or an Admin can edit this event.');
      return;
    }

    setPendingCreateEventAfterAuth(false);
    setShowMobileMenu(false);
    setShowAdminDashboard(false);
    setShowInteqalForm(false);
    setEditingInteqal(null);
    setPendingEditEventId(null);
    isBusinessAdDirtyRef.current = false;
    setShowBusinessAdPage(false);
    isSupportCommunityDirtyRef.current = false;
    setShowSupportCommunityPage(false);

    const wasOnList =
      detailRoute === null &&
      !showInteqalForm &&
      !showEventForm &&
      !showBusinessAdPage &&
      !showSupportCommunityPage;
    const savedScrollY = wasOnList ? window.scrollY : 0;
    const existingState =
      window.history.state && typeof window.history.state === 'object'
        ? (window.history.state as Record<string, unknown>)
        : {};
    try {
      if (wasOnList) {
        window.history.replaceState(
          {
            ...existingState,
            view: 'list',
            tab: activeTab,
            exploreCategory: exploreCategoryFilter,
            myEventsSubTab,
            scrollY: savedScrollY,
          },
          '',
          window.location.pathname + window.location.search
        );
      }
      window.history.pushState(
        {
          view: 'event_form',
          mode: 'edit',
          eventId: ev.id,
          tab: activeTab,
          exploreCategory: exploreCategoryFilter,
          myEventsSubTab,
          fromInternalList: true,
        },
        '',
        buildEditEventPath(ev.id)
      );
    } catch {
      // Ignore history API restrictions
    }

    if (detailRoute !== null) {
      setDetailRoute(null);
      setSelectedEventSnapshot(null);
      setSelectedInteqalSnapshot(null);
      setSelectedBannerSnapshot(null);
    }
    isEventFormDirtyRef.current = false;
    setEditingEvent(ev);
    setCreateEventInitialDate(undefined);
    setShowEventForm(true);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleCloseEventForm = useCallback(() => {
    isEventFormDirtyRef.current = false;
    const state = window.history.state as { view?: string; fromInternalList?: boolean } | null;
    if (state?.view === 'event_form' && state?.fromInternalList) {
      bypassPopStateGuardRef.current = true;
      window.history.back();
      return;
    }
    setShowEventForm(false);
    setEditingEvent(null);
    setCreateEventInitialDate(undefined);
    setPendingEditEventId(null);
    try {
      window.history.replaceState(
        {
          view: 'list',
          tab: activeTab,
          exploreCategory: exploreCategoryFilter,
          myEventsSubTab,
          scrollY: 0,
        },
        '',
        '/'
      );
    } catch {
      // Ignore history API restrictions
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeTab, exploreCategoryFilter, myEventsSubTab]);

  const openPromoteBusinessPage = useCallback(() => {
    setShowMobileMenu(false);
    setShowAdminDashboard(false);
    setShowInteqalForm(false);
    setEditingInteqal(null);
    isEventFormDirtyRef.current = false;
    setShowEventForm(false);
    setEditingEvent(null);
    setCreateEventInitialDate(undefined);
    setPendingEditEventId(null);
    isSupportCommunityDirtyRef.current = false;
    setShowSupportCommunityPage(false);

    if (showBusinessAdPage && isPromoteBusinessPath(window.location.pathname)) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const wasOnList =
      detailRoute === null &&
      !showInteqalForm &&
      !showEventForm &&
      !showBusinessAdPage &&
      !showSupportCommunityPage;
    const savedScrollY = wasOnList ? window.scrollY : 0;
    const existingState =
      window.history.state && typeof window.history.state === 'object'
        ? (window.history.state as Record<string, unknown>)
        : {};

    try {
      if (wasOnList) {
        window.history.replaceState(
          {
            ...existingState,
            view: 'list',
            tab: activeTab,
            exploreCategory: exploreCategoryFilter,
            myEventsSubTab,
            scrollY: savedScrollY,
          },
          '',
          window.location.pathname + window.location.search
        );
      }
      window.history.pushState(
        {
          view: 'promote_business',
          tab: activeTab,
          exploreCategory: exploreCategoryFilter,
          myEventsSubTab,
          fromInternalList: true,
        },
        '',
        buildPromoteBusinessPath()
      );
    } catch {
      // Ignore history API restrictions
    }

    if (detailRoute !== null) {
      setDetailRoute(null);
      setSelectedEventSnapshot(null);
      setSelectedInteqalSnapshot(null);
      setSelectedBannerSnapshot(null);
    }
    isBusinessAdDirtyRef.current = false;
    setShowBusinessAdPage(true);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [
    activeTab,
    detailRoute,
    exploreCategoryFilter,
    myEventsSubTab,
    showInteqalForm,
    showEventForm,
    showBusinessAdPage,
    showSupportCommunityPage,
  ]);

  const handleOpenPromoteBusiness = useCallback(() => {
    if (showBusinessAdPage && isPromoteBusinessPath(window.location.pathname)) {
      setShowMobileMenu(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    requestLeaveActiveForm(() => {
      openPromoteBusinessPage();
    });
  }, [showBusinessAdPage, requestLeaveActiveForm, openPromoteBusinessPage]);

  const handleClosePromoteBusinessPage = useCallback(() => {
    isBusinessAdDirtyRef.current = false;
    const state = window.history.state as { view?: string; fromInternalList?: boolean } | null;
    if (state?.view === 'promote_business' && state?.fromInternalList) {
      bypassPopStateGuardRef.current = true;
      window.history.back();
      return;
    }
    setShowBusinessAdPage(false);
    try {
      window.history.replaceState(
        {
          view: 'list',
          tab: activeTab,
          exploreCategory: exploreCategoryFilter,
          myEventsSubTab,
          scrollY: 0,
        },
        '',
        '/'
      );
    } catch {
      // Ignore history API restrictions
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeTab, exploreCategoryFilter, myEventsSubTab]);

  const openSupportCommunityPage = useCallback(() => {
    setShowMobileMenu(false);
    setShowAdminDashboard(false);
    setShowInteqalForm(false);
    setEditingInteqal(null);
    isEventFormDirtyRef.current = false;
    setShowEventForm(false);
    setEditingEvent(null);
    setCreateEventInitialDate(undefined);
    setPendingEditEventId(null);
    isBusinessAdDirtyRef.current = false;
    setShowBusinessAdPage(false);

    if (showSupportCommunityPage && isSupportCommunityPath(window.location.pathname)) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const wasOnList =
      detailRoute === null &&
      !showInteqalForm &&
      !showEventForm &&
      !showBusinessAdPage &&
      !showSupportCommunityPage;
    const savedScrollY = wasOnList ? window.scrollY : 0;
    const existingState =
      window.history.state && typeof window.history.state === 'object'
        ? (window.history.state as Record<string, unknown>)
        : {};

    try {
      if (wasOnList) {
        window.history.replaceState(
          {
            ...existingState,
            view: 'list',
            tab: activeTab,
            exploreCategory: exploreCategoryFilter,
            myEventsSubTab,
            scrollY: savedScrollY,
          },
          '',
          window.location.pathname + window.location.search
        );
      }
      window.history.pushState(
        {
          view: 'support_community',
          tab: activeTab,
          exploreCategory: exploreCategoryFilter,
          myEventsSubTab,
          fromInternalList: true,
        },
        '',
        buildSupportCommunityPath()
      );
    } catch {
      // Ignore history API restrictions
    }

    if (detailRoute !== null) {
      setDetailRoute(null);
      setSelectedEventSnapshot(null);
      setSelectedInteqalSnapshot(null);
      setSelectedBannerSnapshot(null);
    }
    isSupportCommunityDirtyRef.current = false;
    setShowSupportCommunityPage(true);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [
    activeTab,
    detailRoute,
    exploreCategoryFilter,
    myEventsSubTab,
    showInteqalForm,
    showEventForm,
    showBusinessAdPage,
    showSupportCommunityPage,
  ]);

  const handleOpenSupportCommunity = useCallback(() => {
    if (showSupportCommunityPage && isSupportCommunityPath(window.location.pathname)) {
      setShowMobileMenu(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    requestLeaveActiveForm(() => {
      openSupportCommunityPage();
    });
  }, [showSupportCommunityPage, requestLeaveActiveForm, openSupportCommunityPage]);

  const handleCloseSupportCommunityPage = useCallback(() => {
    isSupportCommunityDirtyRef.current = false;
    const state = window.history.state as { view?: string; fromInternalList?: boolean } | null;
    if (state?.view === 'support_community' && state?.fromInternalList) {
      bypassPopStateGuardRef.current = true;
      window.history.back();
      return;
    }
    setShowSupportCommunityPage(false);
    try {
      window.history.replaceState(
        {
          view: 'list',
          tab: activeTab,
          exploreCategory: exploreCategoryFilter,
          myEventsSubTab,
          scrollY: 0,
        },
        '',
        '/'
      );
    } catch {
      // Ignore history API restrictions
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeTab, exploreCategoryFilter, myEventsSubTab]);

  const handleDeleteEvent = async (ev: CommunityEvent) => {
    if (!isVerifiedSignedIn || !firebaseUser) {
      handleRequireAuth();
      throw new Error('Please sign in with your verified account before deleting an event.');
    }
    const canDelete =
      isAdmin || ev.createdBy === firebaseUser.uid || ev.organizerId === firebaseUser.uid;
    if (!canDelete) {
      throw new Error('Only the original event publisher or an Admin can delete this event.');
    }
    await deleteCommunityEvent(ev.id);
    if (editingEvent?.id === ev.id) {
      isEventFormDirtyRef.current = false;
      setShowEventForm(false);
      setEditingEvent(null);
      setCreateEventInitialDate(undefined);
      setPendingEditEventId(null);
      try {
        window.history.replaceState(
          {
            view: 'list',
            tab: activeTab,
            exploreCategory: exploreCategoryFilter,
            myEventsSubTab,
            scrollY: 0,
          },
          '',
          '/'
        );
      } catch {
        // Ignore history restrictions
      }
    }
    if (selectedEventSnapshot?.id === ev.id) {
      setSelectedEventSnapshot(null);
    }
    if (directFetchedEvent?.id === ev.id) {
      setDirectFetchedEvent(null);
    }
    if (detailRoute?.kind === 'event' && detailRoute.id === ev.id) {
      handleDetailBack();
    }
    setEventUpdateToast('Event has been deleted.');
  };

  const handleOpenCreateInteqal = () => {
    requestLeaveActiveForm(() => {
      setShowMobileMenu(false);
      setEditingInteqal(null);
      isBusinessAdDirtyRef.current = false;
      setShowBusinessAdPage(false);
      isSupportCommunityDirtyRef.current = false;
      setShowSupportCommunityPage(false);
      isEventFormDirtyRef.current = false;
      setShowEventForm(false);
      setEditingEvent(null);
      setCreateEventInitialDate(undefined);
      setPendingEditEventId(null);
      if (detailRoute !== null) {
        setDetailRoute(null);
        setSelectedEventSnapshot(null);
        setSelectedInteqalSnapshot(null);
        setSelectedBannerSnapshot(null);
      }
      try {
        window.history.pushState(
          {
            view: 'inteqal_form',
            tab: activeTab,
            exploreCategory: exploreCategoryFilter,
            myEventsSubTab,
            fromInternalList: true,
          },
          '',
          '/'
        );
      } catch {
        // Ignore history errors
      }
      setShowInteqalForm(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const handleEditInteqal = (item: InteqalAnnouncement) => {
    if (!isVerifiedSignedIn || !firebaseUser) {
      handleRequireAuth();
      return;
    }
    const canEdit = isAdmin || item.submittedByUid === firebaseUser.uid;
    if (!canEdit) {
      setAuthError('Only the original publisher or an Admin can edit this Inteqal listing.');
      return;
    }
    if (item.status === 'archived' && !isAdmin) {
      setAuthError('Archived Inteqal listings cannot be edited directly.');
      return;
    }
    if (showAdminDashboard) {
      setShowAdminDashboard(false);
    }
    isBusinessAdDirtyRef.current = false;
    setShowBusinessAdPage(false);
    isSupportCommunityDirtyRef.current = false;
    setShowSupportCommunityPage(false);
    isEventFormDirtyRef.current = false;
    setShowEventForm(false);
    setEditingEvent(null);
    setCreateEventInitialDate(undefined);
    setPendingEditEventId(null);
    if (detailRoute !== null) {
      setDetailRoute(null);
      setSelectedInteqalSnapshot(null);
      setDirectFetchedInteqal(null);
    }
    try {
      window.history.pushState(
        {
          view: 'inteqal_form',
          tab: activeTab,
          exploreCategory: exploreCategoryFilter,
          myEventsSubTab,
          fromInternalList: true,
        },
        '',
        '/'
      );
    } catch {
      // Ignore history errors
    }
    setEditingInteqal(item);
    setShowInteqalForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseInteqalForm = useCallback(() => {
    const state = window.history.state as { view?: string; fromInternalList?: boolean } | null;
    if (state?.view === 'inteqal_form' && state?.fromInternalList) {
      window.history.back();
      return;
    }
    setShowInteqalForm(false);
    setEditingInteqal(null);
  }, []);

  const handleHeaderBack = useCallback(() => {
    if (showEventForm) {
      requestLeaveActiveForm(handleCloseEventForm);
      return;
    }
    if (showBusinessAdPage) {
      requestLeaveActiveForm(handleClosePromoteBusinessPage);
      return;
    }
    if (showSupportCommunityPage) {
      requestLeaveActiveForm(handleCloseSupportCommunityPage);
      return;
    }
    if (showInteqalForm) {
      handleCloseInteqalForm();
      return;
    }
    if (detailRoute !== null) {
      handleDetailBack();
      return;
    }
    if (activeTab === 'explore' && exploreCategoryFilter !== 'all') {
      const state = window.history.state as { fromInternalList?: boolean } | null;
      if (state?.fromInternalList) {
        window.history.back();
        return;
      }
      handleExploreCategoryChange('all');
      return;
    }
    if (activeTab !== 'home') {
      const state = window.history.state as { fromInternalList?: boolean } | null;
      if (state?.fromInternalList) {
        window.history.back();
        return;
      }
      navigateToTab('home');
    }
  }, [
    showEventForm,
    showBusinessAdPage,
    showSupportCommunityPage,
    requestLeaveActiveForm,
    handleCloseEventForm,
    handleClosePromoteBusinessPage,
    handleCloseSupportCommunityPage,
    showInteqalForm,
    handleCloseInteqalForm,
    detailRoute,
    handleDetailBack,
    activeTab,
    exploreCategoryFilter,
    handleExploreCategoryChange,
    navigateToTab,
  ]);

  const headerConfig = useMemo(
    () =>
      resolveAppHeaderConfig({
        activeTab,
        exploreCategoryFilter,
        myEventsSubTab,
        profileSubView,
        detailRoute,
        activeSelectedEvent,
        activeSelectedInteqal,
        activeSelectedBanner,
        showInteqalForm,
        editingInteqal,
        showEventForm,
        editingEvent,
        showBusinessAdPage,
        showSupportCommunityPage,
        showAuthModal,
        authScreenMode,
        categories,
        lang,
      }),
    [
      activeTab,
      exploreCategoryFilter,
      myEventsSubTab,
      profileSubView,
      detailRoute,
      activeSelectedEvent,
      activeSelectedInteqal,
      activeSelectedBanner,
      showInteqalForm,
      editingInteqal,
      showEventForm,
      editingEvent,
      showBusinessAdPage,
      showSupportCommunityPage,
      showAuthModal,
      authScreenMode,
      categories,
      lang,
    ]
  );

  useEffect(() => {
    document.title =
      showAdminDashboard && isAdmin ? `${t.admin.title} — ${t.appName}` : headerConfig.documentTitle;
  }, [headerConfig.documentTitle, showAdminDashboard, isAdmin, t.admin.title, t.appName]);

  useEffect(() => {
    if (!headerConfig.showHamburgerMenu && showMobileMenu) {
      setShowMobileMenu(false);
    }
  }, [headerConfig.showHamburgerMenu, showMobileMenu]);

  const handleDeleteInteqal = async (item: InteqalAnnouncement) => {
    if (!isVerifiedSignedIn || !firebaseUser) {
      handleRequireAuth();
      throw new Error('Please sign in with your verified account before deleting an Inteqal listing.');
    }
    const canDelete = isAdmin || item.submittedByUid === firebaseUser.uid;
    if (!canDelete) {
      throw new Error('Only the original publisher or an Admin can delete this Inteqal listing.');
    }
    await deleteInteqalAnnouncement(item.id);
    if (editingInteqal?.id === item.id) {
      setShowInteqalForm(false);
      setEditingInteqal(null);
    }
    if (selectedInteqalSnapshot?.id === item.id) {
      setSelectedInteqalSnapshot(null);
    }
    if (directFetchedInteqal?.id === item.id) {
      setDirectFetchedInteqal(null);
    }
    if (detailRoute?.kind === 'inteqal' && detailRoute.id === item.id) {
      handleDetailBack();
    }
    setEventUpdateToast('Inteqal listing has been deleted.');
  };

  // Full-Screen Web Admin Dashboard View (rendered inside APIProvider so EventFormModal & Map can run seamlessly)
  const adminDashboardView =
    showAdminDashboard && isAdmin && firebaseUser ? (
      <AdminDashboard
        lang={lang}
        onChangeLang={setLang}
        adminUid={firebaseUser.uid}
        currentAdminName={userProfile?.displayName || firebaseUser.displayName || 'Platform Admin'}
        currentAdminEmail={firebaseUser.email || ''}
        isPlatformOwner={isPlatformOwner}
        adminRecords={adminRecords}
        events={adminEvents}
        categories={categories}
        cities={cities}
        banners={adminBanners}
        users={adminUsers}
        donations={adminDonations}
        inteqalAnnouncements={adminInteqalAnnouncements}
        moderationHistory={moderationHistory}
        hijriMonthStarts={hijriMonthStarts}
        appSettings={appSettings}
        initialSection={adminInitialSection}
        organizers={adminOrganizers}
        preachers={adminPreachers}
        worldwideLocations={adminWorldwideLocations}
        pricingRules={adminPricingRules}
        transactions={adminTransactions}
        businesses={adminBusinesses}
        businessPromotions={adminBusinessPromotions}
        promotionPlacements={adminPromotionPlacements}
        promotionPackages={adminPromotionPackages}
        promotionPricingRules={adminPromotionPricingRules}
        promotionPayments={adminPromotionPayments}
        donationCampaigns={adminDonationCampaigns}
        cmsPages={adminCmsPages}
        campaigns={adminCampaigns}
        activityLogs={adminActivityLogs}
        rolePermissions={adminRolePermissions}
        platformSettings={adminPlatformSettings}
        onExitAdmin={() => {
          setShowAdminDashboard(false);
          setAdminInitialSection('overview');
        }}
        onGoToHome={() => {
          setShowAdminDashboard(false);
          setAdminInitialSection('overview');
          navigateToTab('home');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onLogout={() => {
          setShowAdminDashboard(false);
          void signOut(auth);
        }}
        onCreateEvent={() => handleOpenCreateEvent()}
        onEditEvent={handleEditEvent}
        onEditInteqal={handleEditInteqal}
        onSaveFullEvent={async (payload, isNew) => {
          await adminSaveFullEventDetails(payload, isNew);
        }}
        onExtendListing={adminExtendEventListing}
        onSaveCategory={adminSaveCategory}
        onSaveSubcategories={adminSaveCategorySubcategories}
        onRenameSubcategory={adminRenameSubcategoryAndSyncEvents}
        onDeleteSubcategory={adminDeleteSubcategoryWithReassignment}
        onSaveCity={adminSaveCity}
        onUpdateEventModeration={adminUpdateEventModeration}
        onDeleteEvent={adminDeleteEvent}
        onUpdateBanner={adminUpdateBanner}
        onCreateCommunityBanner={(input) => submitBusinessAdRequest(input, true).then(() => undefined)}
        onDeleteBanner={adminDeleteBanner}
        onUpdateUserRole={adminUpdateUserRole}
        onUpdateInteqalStatus={adminUpdateInteqalStatus}
        onDeleteInteqal={adminDeleteInteqalAnnouncement}
        onSaveHijriMonthStart={(input) => adminSaveHijriMonthStart(input, firebaseUser.uid)}
        onDeleteHijriMonthStart={adminDeleteHijriMonthStart}
        onBroadcastNotification={publishCityNotification}
        onSaveSettings={adminSaveAppSettings}
        onSaveOrganizer={async (input) => {
          await saveOrganizerAdmin(input);
        }}
        onDeleteOrganizer={deleteOrganizerAdmin}
        onSavePreacher={async (input) => {
          await savePreacherAdmin(input);
        }}
        onDeletePreacher={deletePreacherAdmin}
        onSaveLocation={async (input) => {
          await saveWorldwideLocationAdmin(input);
        }}
        onDeleteLocation={deleteWorldwideLocationAdmin}
        onSavePricingRule={async (rule) => {
          await savePricingRuleAdmin(rule);
        }}
        onUpdateTransactionStatus={async (txn, nextStatus, reason) => {
          await updateTransactionStatusAdmin(txn, nextStatus, reason);
        }}
        onSaveBusiness={async (input) => {
          await saveBusinessAdmin(input);
        }}
        onUpdateBusinessStatus={async (biz, status) => {
          await updateBusinessStatusAdmin(biz, status);
        }}
        onSaveBusinessPromotion={async (input) => {
          await saveBusinessPromotionAdmin(input);
        }}
        onUpdateBusinessPromotionStatus={async (promo, approvalStatus, paymentStatus) => {
          await updateBusinessPromotionStatusAdmin(promo, approvalStatus, paymentStatus);
        }}
        onSavePromotionPlacement={async (placement) => {
          await savePromotionPlacementAdmin(placement);
        }}
        onSavePromotionPackage={async (pkg) => {
          await savePromotionPackageAdmin(pkg);
        }}
        onSavePromotionPricingRule={async (rule) => {
          await savePromotionPricingAdmin(rule);
        }}
        onRecordPromotionPayment={async (input) => {
          await recordBusinessPromotionPaymentAdmin(input);
        }}
        onSaveDonationCampaign={async (input) => {
          await saveDonationCampaignAdmin(input);
        }}
        onSaveDonationRecord={async (input) => {
          await saveDonationRecordAdmin(input);
        }}
        onRefundDonation={async (don, reason) => {
          await refundDonationAdmin(don, reason);
        }}
        onSaveCmsPage={async (page) => {
          await saveCmsPageAdmin(page);
        }}
        onSendCampaign={async (input) => {
          await sendNotificationCampaignAdmin(input);
        }}
        onSaveRolePermission={async (record) => {
          await saveRolePermissionMatrixAdmin(record);
        }}
        onSavePlatformSettings={(next) => {
          savePlatformSettingsExtended(next);
          setAdminPlatformSettings(next);
        }}
        onRecordActivityLog={(entry) =>
          recordAdminActivityLog({
            adminName: userProfile?.displayName || firebaseUser.displayName || 'Administrator',
            adminRole: resolveEffectiveAdminRole(isPlatformOwner, userProfile?.role),
            ...entry,
          })
        }
      />
    ) : null;

  const appTree = (
    <div className="min-h-screen bg-[#FAF7F0] text-[#263238] pb-24 lg:pb-12">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      {firestoreQuotaExceeded && !dismissedFirestoreQuotaBanner && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-950 px-4 py-2.5 text-xs md:text-sm flex items-center justify-center gap-3 sticky top-0 z-40 shadow-sm">
          <span className="text-center">
            Daily database read quota reached. Showing cached and preview listings until quota resets tomorrow.
          </span>
          <button
            type="button"
            onClick={() => setDismissedFirestoreQuotaBanner(true)}
            aria-label={t.actions.close}
            className="p-1 rounded-lg hover:bg-amber-200/60 text-amber-900 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {/* Top Bar (3-zone on Desktop, Compact App Bar + Hamburger Drawer on Mobile) */}
      <header className="sticky top-0 z-30 bg-[#FAF7F0]/95 backdrop-blur-md border-b border-[#BD984B]/35 shadow-[0_2px_10px_-6px_rgba(7,91,69,0.12)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 min-h-14 sm:min-h-16 py-2 flex items-center justify-between gap-2 sm:gap-6">
          {/* Zone 1: Hamburger Toggle (Mobile) + Inner-Page Back Button + Context-Aware Title */}
          <div className="min-h-[44px] min-w-0 flex-1 lg:flex-initial flex items-center gap-1.5 sm:gap-2">
            {headerConfig.showHamburgerMenu && (
              <button
                type="button"
                onClick={() => setShowMobileMenu(true)}
                aria-label="Open navigation menu"
                className="lg:hidden w-11 h-11 min-w-[44px] min-h-[44px] bg-transparent border-0 text-[#075B45] hover:text-[#054635] active:opacity-70 flex items-center justify-center cursor-pointer transition-colors shrink-0 -ml-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#075B45] rounded-full"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}

            {headerConfig.showBackButton && (
              <button
                type="button"
                onClick={handleHeaderBack}
                aria-label={t.actions.back}
                title={t.actions.back}
                className="w-11 h-11 min-w-[44px] min-h-[44px] bg-transparent border-0 text-[#075B45] hover:text-[#054635] active:opacity-70 flex items-center justify-center cursor-pointer transition-colors shrink-0 -ml-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#075B45] rounded-full"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (headerConfig.isHome) {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                } else {
                  navigateToTab('home');
                }
              }}
              title={headerConfig.title}
              className="h-11 min-h-[44px] min-w-0 flex items-center gap-1.5 text-base sm:text-lg leading-none font-bold tracking-tight text-[#075B45] cursor-pointer"
            >
              <svg
                viewBox="0 0 24 24"
                className="w-[15.5px] h-[15.5px] text-[#BD984B] shrink-0"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12 2.5L21.5 12L12 21.5L2.5 12L12 2.5Z" />
              </svg>
              <span className="truncate">{headerConfig.title}</span>
            </button>
          </div>

          {/* Zone 2: Desktop Single-Line Nav Links */}
          <nav className="hidden lg:flex min-h-[44px] items-center gap-7 text-sm font-medium text-[#4E5B61]">
            {(
              [
                { id: 'home', label: t.nav.home },
                { id: 'explore', label: t.nav.explore },
                { id: 'calendar', label: t.nav.calendar },
                { id: 'my-events', label: t.nav.myEvents },
                { id: 'profile', label: t.nav.profile },
              ] as const
            ).map((navItem) => {
              const isNavActive =
                detailRoute === null &&
                !showInteqalForm &&
                !showEventForm &&
                !showBusinessAdPage &&
                !showSupportCommunityPage &&
                activeTab === navItem.id;
              return (
                <button
                  key={navItem.id}
                  type="button"
                  onClick={() => navigateToTab(navItem.id)}
                  className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                    isNavActive
                      ? 'border-[#075B45] text-[#075B45] font-semibold'
                      : 'border-transparent text-[#263238]/80 hover:text-[#075B45]'
                  }`}
                >
                  {isNavActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#BD984B] shrink-0" aria-hidden="true" />
                  )}
                  <span>{navItem.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Home Search + Notifications + Event Share */}
          <div className="min-h-[44px] flex items-center gap-1.5 sm:gap-2 shrink-0">
            {headerConfig.isHome && (
              <button
                type="button"
                onClick={() => {
                  navigateToTab('explore', { exploreCategory: 'all' });
                  window.scrollTo({ top: 0, behavior: 'auto' });
                }}
                aria-label={t.nav.explore}
                title={t.nav.explore}
                className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl hover:bg-[#F2ECE0] flex items-center justify-center text-[#075B45] cursor-pointer shrink-0 transition-colors"
              >
                <Search className="w-5 h-5" />
              </button>
            )}

            {hasActiveAttendance && (
              <button
                type="button"
                onClick={() => setShowNotificationsModal(true)}
                aria-label="Notifications"
                className="relative w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl hover:bg-[#F2ECE0] flex items-center justify-center text-[#075B45] cursor-pointer shrink-0 transition-colors"
              >
                <Bell className="w-5 h-5" />
                {unreadNotifCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#BD984B] text-[#043D2E] text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadNotifCount}
                  </span>
                )}
              </button>
            )}

            {((detailRoute?.kind === 'event' &&
              activeSelectedEvent &&
              isEventWithinRadius(activeSelectedEvent, userLocation, MAX_EVENT_RADIUS_KM)) ||
              (detailRoute?.kind === 'inteqal' && activeSelectedInteqal)) && (
              <div className="min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0">
                <button
                  type="button"
                  onClick={() => void handleHeaderShareDetail()}
                  aria-label={headerShareCopied ? t.actions.linkCopied : t.actions.share}
                  title={headerShareCopied ? t.actions.linkCopied : t.actions.share}
                  className={`min-w-[44px] min-h-[44px] h-11 ${
                    headerShareCopied
                      ? 'w-11 sm:w-auto sm:px-3 sm:gap-1.5 bg-[#075B45]/10 border border-[#075B45]/30 text-[#075B45]'
                      : 'w-11 hover:bg-[#F2ECE0] text-[#075B45]'
                  } rounded-xl flex items-center justify-center cursor-pointer shrink-0 transition-colors`}
                >
                  {headerShareCopied ? (
                    <>
                      <Check className="w-5 h-5 shrink-0" />
                      <span className="hidden sm:inline text-xs font-medium whitespace-nowrap">
                        {t.actions.linkCopied}
                      </span>
                    </>
                  ) : (
                    <Share2 className="w-5 h-5" />
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Hamburger Menu Drawer (Home screen only) */}
      {headerConfig.showHamburgerMenu && showMobileMenu && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-[#043D2E]/55 backdrop-blur-xs flex"
          onClick={() => setShowMobileMenu(false)}
        >
          <aside
            aria-label="Mobile Navigation Menu"
            className="w-72 max-w-[85vw] h-full bg-[#FFFDF8] border-r border-[#BD984B]/45 shadow-2xl flex flex-col justify-between overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 space-y-5">
              {/* Drawer Header */}
              <div className="flex items-center justify-between pb-3 border-b border-[#BD984B]/30">
                <div className="flex items-center gap-2">
                  <svg
                    viewBox="0 0 24 24"
                    className="w-[17.6px] h-[17.6px] text-[#BD984B] shrink-0"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M12 2.5L21.5 12L12 21.5L2.5 12L12 2.5Z" />
                  </svg>
                  <div>
                    <div className="text-base font-bold text-[#075B45] leading-tight">
                      {t.appName}
                    </div>
                    <div className="text-[11px] font-medium text-[#755718]">
                      {selectedCity}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMobileMenu(false)}
                  aria-label={t.actions.close}
                  className="w-10 h-10 rounded-full hover:bg-[#F2ECE0] text-[#263238] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Primary Navigation Destinations */}
              <nav className="space-y-1.5" aria-label="Primary Drawer Links">
                {(
                  [
                    { id: 'home', label: t.nav.home, icon: Home },
                    { id: 'explore', label: t.nav.explore, icon: Search },
                    { id: 'calendar', label: t.nav.calendar, icon: Calendar },
                    { id: 'my-events', label: t.nav.myEvents, icon: CalendarPlus },
                    { id: 'profile', label: t.nav.profile, icon: UserIcon },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active =
                    detailRoute === null &&
                    !showInteqalForm &&
                    !showEventForm &&
                    !showBusinessAdPage &&
                    !showSupportCommunityPage &&
                    activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateToTab(item.id)}
                      className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center justify-between text-sm transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#075B45] text-[#FAF7F0] font-semibold shadow-xs'
                          : 'text-[#263238] hover:bg-[#F2ECE0] font-medium'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon
                          className={`w-5 h-5 shrink-0 ${
                            active ? 'text-[#BD984B]' : 'text-[#075B45]'
                          }`}
                        />
                        <span>{item.label}</span>
                      </span>
                      {active && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#BD984B]" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="gold-hairline" />

              {/* Community Actions */}
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileMenu(false);
                    handleOpenCreateEvent();
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#263238] hover:bg-[#F2ECE0] flex items-center gap-3 cursor-pointer transition-colors"
                >
                  <Plus className="w-5 h-5 text-[#075B45] shrink-0" />
                  <span>{t.actions.createEvent}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowMobileMenu(false);
                    handleOpenCreateInteqal();
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#263238] hover:bg-[#F2ECE0] flex items-center gap-3 cursor-pointer transition-colors"
                >
                  <CalendarPlus className="w-5 h-5 text-[#755718] shrink-0" />
                  <span>{t.inteqal.menuTitle}</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenSupportCommunity}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#263238] hover:bg-[#F2ECE0] flex items-center gap-3 cursor-pointer transition-colors"
                >
                  <HeartHandshake className="w-5 h-5 text-[#BD984B] shrink-0" />
                  <span>{t.donation.title}</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenPromoteBusiness}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#263238] hover:bg-[#F2ECE0] flex items-center gap-3 cursor-pointer transition-colors"
                >
                  <Building2 className="w-5 h-5 text-[#075B45] shrink-0" />
                  <span>{t.ads.title}</span>
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowMobileMenu(false);
                      setShowAdminDashboard(true);
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#FAF7F0] bg-[#075B45] hover:bg-[#054635] flex items-center gap-3 cursor-pointer transition-colors mt-2"
                  >
                    <ShieldCheck className="w-5 h-5 text-[#BD984B] shrink-0" />
                    <span>{t.admin.title}</span>
                  </button>
                )}
              </div>
            </div>

            {!isVerifiedSignedIn && (
              <div className="p-4 border-t border-[#BD984B]/30 bg-[#FAF7F0]">
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileMenu(false);
                    handleRequireAuth();
                  }}
                  className="w-full min-h-[44px] rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] cursor-pointer transition-colors"
                >
                  {t.actions.loginOrSignup}
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {firebaseUser && !isFirebaseUserVerified(firebaseUser) && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-3">
          <div className="p-4 rounded-2xl bg-[#FFFDF8] border border-[#BD984B]/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs">
            <div className="flex items-start gap-3">
              <Mail className="w-5 h-5 text-[#BD984B] shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="text-sm font-semibold text-[#263238]">
                  {t.auth.verifyTitle} ({firebaseUser.email})
                </div>
                <p className="text-xs text-[#4E5B61]">{t.auth.verifyMessage}</p>
                {verifyBannerMsg && (
                  <p className="text-xs font-medium text-[#075B45] pt-1">{verifyBannerMsg}</p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleRefreshVerification()}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-xs font-semibold hover:bg-[#054635] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t.auth.refreshVerify}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleResendVerification()}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-xs font-medium text-[#263238] hover:bg-[#F2ECE0] cursor-pointer whitespace-nowrap transition-colors"
              >
                {t.auth.resendVerify}
              </button>
            </div>
          </div>
        </div>
      )}

      {authError && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-3">
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between">
            <span>{authError}</span>
            <button type="button" onClick={() => setAuthError(null)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {eventUpdateToast && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-3">
          <div
            role="status"
            className="p-3.5 rounded-xl bg-[#FFFDF8] border border-[#075B45]/35 text-sm font-medium text-[#075B45] flex items-center justify-between gap-3 shadow-xs"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#075B45]" />
              <span>{eventUpdateToast}</span>
            </div>
            <button
              type="button"
              onClick={() => setEventUpdateToast(null)}
              aria-label={t.actions.close}
              className="cursor-pointer text-[#075B45] hover:opacity-75"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-6 sm:pt-5 sm:pb-8 overflow-x-clip">
        <div
          key={
            detailRoute
              ? `detail:${detailRoute.kind}:${detailRoute.id}`
              : showEventForm
              ? `event-form:${editingEvent?.id || pendingEditEventId || 'create'}`
              : showBusinessAdPage
              ? 'promote-business'
              : showSupportCommunityPage
              ? 'support-community'
              : showInteqalForm
              ? `inteqal-form:${editingInteqal?.id || 'new'}`
              : `tab:${activeTab}`
          }
          className="page-slide-in"
        >
        {detailRoute?.kind === 'event' ? (
          activeSelectedEvent ? (
            <EventDetailView
              event={activeSelectedEvent}
              category={categoryMap[activeSelectedEvent.categoryId]}
              lang={lang}
              userLocation={userLocation}
              locatingGps={locatingGps}
              onUseCurrentGps={handleDetectUserGps}
              isSignedIn={isVerifiedSignedIn}
              currentUid={firebaseUser?.uid}
              canManage={isAdmin}
              userRsvp={userAttendanceMap[activeSelectedEvent.id]}
              onEditEvent={handleEditEvent}
              onDeleteEvent={handleDeleteEvent}
              onSubmitAttendance={async (eventId, status) => {
                if (!firebaseUser || !isFirebaseUserVerified(firebaseUser)) return;
                const target =
                  events.find((e) => e.id === eventId) ||
                  organizerEvents.find((e) => e.id === eventId) ||
                  activeSelectedEvent;
                if (!target || !isEventWithinRadius(target, userLocation, MAX_EVENT_RADIUS_KM)) {
                  throw new Error(t.location.outsideRadiusTitle);
                }
                await submitEventAttendance(eventId, firebaseUser.uid, status);
              }}
              onRequireSignIn={handleRequireAuth}
            />
          ) : !publicEventsLoaded || !authReady || directLookupSettledKey !== activeLookupKey ? (
            <div className="max-w-4xl mx-auto bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 p-12 text-center space-y-3 shadow-xs">
              <Loader2 className="w-7 h-7 animate-spin text-[#075B45] mx-auto" />
              <p className="text-sm text-[#4E5B61]">Loading event details...</p>
            </div>
          ) : (
            <div className="max-w-2xl mx-auto bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 p-8 sm:p-10 text-center space-y-4 shadow-xs">
              <h1 className="text-xl font-bold text-[#075B45]">Event not found</h1>
              <p className="text-sm text-[#4E5B61]">
                This event listing may have been removed or is not publicly visible.
              </p>
              <button
                type="button"
                onClick={handleDetailBack}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{t.actions.back}</span>
              </button>
            </div>
          )
        ) : detailRoute?.kind === 'inteqal' ? (
          activeSelectedInteqal ? (
            <InteqalDetailView
              item={activeSelectedInteqal}
              lang={lang}
              isPublisher={Boolean(
                isVerifiedSignedIn &&
                  (isAdmin || firebaseUser?.uid === activeSelectedInteqal.submittedByUid)
              )}
              isAdmin={isAdmin}
              onEdit={handleEditInteqal}
              onDelete={handleDeleteInteqal}
            />
          ) : !inteqalLoaded || !authReady || directLookupSettledKey !== activeLookupKey ? (
            <div className="max-w-3xl mx-auto bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 p-12 text-center space-y-3 shadow-xs">
              <Loader2 className="w-7 h-7 animate-spin text-[#075B45] mx-auto" />
              <p className="text-sm text-[#4E5B61]">Loading Inteqal details...</p>
            </div>
          ) : (
            <div className="max-w-2xl mx-auto bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 p-8 sm:p-10 text-center space-y-4 shadow-xs">
              <h1 className="text-xl font-bold text-[#075B45]">Inteqal unavailable</h1>
              <p className="text-sm text-[#4E5B61]">
                This Inteqal listing may have expired or is no longer publicly visible.
              </p>
              <button
                type="button"
                onClick={handleDetailBack}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{t.actions.back}</span>
              </button>
            </div>
          )
        ) : detailRoute?.kind === 'banner' ? (
          activeSelectedBanner ? (
            <BannerDetailView
              banner={activeSelectedBanner}
              lang={lang}
            />
          ) : !bannersLoaded || !authReady || directLookupSettledKey !== activeLookupKey ? (
            <div className="max-w-4xl mx-auto bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 p-12 text-center space-y-3 shadow-xs">
              <Loader2 className="w-7 h-7 animate-spin text-[#075B45] mx-auto" />
              <p className="text-sm text-[#4E5B61]">Loading announcement...</p>
            </div>
          ) : (
            <div className="max-w-2xl mx-auto bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 p-8 sm:p-10 text-center space-y-4 shadow-xs">
              <h1 className="text-xl font-bold text-[#075B45]">Listing not found</h1>
              <p className="text-sm text-[#4E5B61]">
                This community banner or business promotion is no longer active.
              </p>
              <button
                type="button"
                onClick={handleDetailBack}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{t.actions.back}</span>
              </button>
            </div>
          )
        ) : showEventForm ? (
          pendingEditEventId && !editingEvent && isVerifiedSignedIn ? (
            <div className="max-w-4xl mx-auto bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 p-12 text-center space-y-3 shadow-xs">
              <Loader2 className="w-7 h-7 animate-spin text-[#075B45] mx-auto" />
              <p className="text-sm text-[#4E5B61]">Loading event for editing...</p>
            </div>
          ) : (
            <EventFormModal
              key={editingEvent ? `edit-${editingEvent.id}` : 'create'}
              lang={lang}
              uid={firebaseUser?.uid || ''}
              isSignedIn={isVerifiedSignedIn}
              defaultOrganizerName={userProfile?.displayName || firebaseUser?.displayName || ''}
              defaultCity={selectedCity}
              categories={categories}
              cities={cities}
              appSettings={appSettings}
              editingEvent={editingEvent}
              initialEventDate={createEventInitialDate}
              isPrivilegedManager={isAdmin}
              onRequireSignIn={handleRequireAuth}
              onDirtyChange={handleEventFormDirtyChange}
              onClose={() => requestLeaveActiveForm(handleCloseEventForm)}
              onDeleteEvent={handleDeleteEvent}
              onRedirectToInteqalForm={() => {
                isEventFormDirtyRef.current = false;
                    setShowEventForm(false);
                setEditingEvent(null);
                setCreateEventInitialDate(undefined);
                setPendingEditEventId(null);
                setShowAdminDashboard(false);
                setDetailRoute(null);
                try {
                  window.history.replaceState(
                    {
                      view: 'inteqal_form',
                      tab: activeTab,
                      exploreCategory: exploreCategoryFilter,
                      myEventsSubTab,
                      fromInternalList: true,
                    },
                    '',
                    '/'
                  );
                } catch {
                  // Ignore history errors
                }
                setShowInteqalForm(true);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onSave={async (payload, isNew) => {
                if (editingEvent) {
                  if (isNew || !payload.id || payload.id !== editingEvent.id) {
                    throw new Error(
                      'Unable to update event because the original event document ID could not be verified.'
                    );
                  }
                }
                const savedId = await saveCommunityEvent(payload, isNew);
                const draftToastMessage =
                  payload.paymentStatus === 'failed'
                    ? 'Event saved as Draft (Payment Failed).'
                    : payload.paymentStatus === 'pending'
                    ? 'Event saved as Draft (Payment Pending).'
                    : 'Your event draft has been saved.';

                if (isNew) {
                  setEventUpdateToast(
                    payload.status === 'published'
                      ? 'Your event has been published.'
                      : draftToastMessage
                  );
                } else {
                  if (isAdmin && firebaseUser) {
                    const isFatehaPayload = isFatehaCategoryEvent(payload);
                    const relation = getDeceasedRelationshipLabel(
                      payload.deceasedGender,
                      payload.deceasedFatherName || payload.fatherName,
                      'en',
                      isFatehaPayload
                    );
                    const deceasedNote =
                      payload.deceasedName || relation
                        ? ` · Deceased: ${[payload.deceasedName, relation].filter(Boolean).join(' — ')}`
                        : '';
                    void recordModerationHistory({
                      targetType: 'event',
                      targetId: savedId,
                      targetTitle: payload.title,
                      categoryLabel: payload.subcategory
                        ? `${payload.categoryName} · ${payload.subcategory}`
                        : payload.categoryName,
                      action: 'edited_details',
                      changesSummary: `Admin updated event details (${payload.categoryName}${payload.subcategory ? ` / ${payload.subcategory}` : ''}${deceasedNote}).`,
                      actorName: userProfile?.displayName || firebaseUser.displayName || undefined,
                    });
                  }
                  setEventUpdateToast(
                    payload.status === 'draft'
                      ? draftToastMessage
                      : 'Your event has been updated successfully.'
                  );
                }

                isEventFormDirtyRef.current = false;
                    setShowEventForm(false);
                setEditingEvent(null);
                setCreateEventInitialDate(undefined);
                setPendingEditEventId(null);

                if (payload.status === 'draft') {
                  setMyEventsSubTab('created');
                  setActiveTab('my-events');
                  setDetailRoute(null);
                  setSelectedEventSnapshot(null);
                  setDirectFetchedEvent(null);
                  try {
                    window.history.replaceState(
                      {
                        view: 'list',
                        tab: 'my-events',
                        exploreCategory: 'all',
                        myEventsSubTab: 'created',
                        scrollY: 0,
                      },
                      '',
                      '/'
                    );
                  } catch {
                    // Ignore history restrictions
                  }
                  window.scrollTo({ top: 0, behavior: 'auto' });
                  return;
                }

                const optimisticEvent: CommunityEvent = {
                  ...payload,
                  id: savedId,
                  yesCount: editingEvent?.yesCount ?? 0,
                  noCount: editingEvent?.noCount ?? 0,
                  maybeCount: editingEvent?.maybeCount ?? 0,
                  totalResponses: editingEvent?.totalResponses ?? 0,
                  moderationStatus: editingEvent?.moderationStatus ?? 'approved',
                };
                setSelectedEventSnapshot(optimisticEvent);
                setDirectFetchedEvent(null);
                setDetailRoute({ kind: 'event', id: savedId });
                try {
                  window.history.replaceState(
                    {
                      view: 'detail',
                      tab: activeTab,
                      exploreCategory: exploreCategoryFilter,
                      myEventsSubTab,
                      detailKind: 'event',
                      detailId: savedId,
                      fromInternalList: true,
                    },
                    '',
                    buildDetailPath('event', savedId)
                  );
                } catch {
                  // Ignore history restrictions
                }
                void fetchEventById(savedId).then((ev) => {
                  if (ev) setDirectFetchedEvent(ev);
                });
                window.scrollTo({ top: 0, behavior: 'auto' });
              }}
            />
          )
        ) : showInteqalForm ? (
          <InteqalAnnouncementForm
            lang={lang}
            isSignedIn={isVerifiedSignedIn}
            uid={firebaseUser?.uid || ''}
            cities={cities}
            defaultCity={selectedCity}
            defaultApplicantName={userProfile?.displayName || firebaseUser?.displayName || ''}
            defaultApplicantContact={userPrivateInfo?.mobileNumber || ''}
            editingAnnouncement={editingInteqal}
            canManageAll={isAdmin}
            onBack={handleCloseInteqalForm}
            onBrowseInteqalSection={() => {
              navigateToTab('explore', { exploreCategory: 'cat_intaqal' });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onRequireSignIn={handleRequireAuth}
            onSubmitInteqal={submitInteqalAnnouncement}
            onUpdateInteqal={async (announcementId, input) => {
              const updated = await updateInteqalAnnouncement(announcementId, input);
              if (isAdmin && firebaseUser) {
                const relation = getDeceasedRelationshipLabel(
                  updated.gender,
                  updated.fatherName,
                  'en',
                  true
                );
                void recordModerationHistory({
                  targetType: 'inteqal',
                  targetId: updated.id,
                  targetTitle: updated.deceasedName,
                  categoryLabel: 'Inteqal',
                  action: 'edited_details',
                  changesSummary: `Admin edited Inteqal details (${updated.deceasedName}${relation ? ` · ${relation}` : ''}).`,
                  actorName: userProfile?.displayName || firebaseUser.displayName || undefined,
                });
              }
              return updated;
            }}
            onDeleteInteqal={handleDeleteInteqal}
            onPublished={(record) => {
              const wasEdit = Boolean(editingInteqal);
              setEditingInteqal(null);
              setShowInteqalForm(false);
              if (wasEdit) {
                setSelectedInteqalSnapshot(record);
                setDirectFetchedInteqal(record);
                if (isInteqalPubliclyActive(record)) {
                  setEventUpdateToast(
                    'Inteqal updated and publicly active until 24 hours after Namaz-e-Janaza.'
                  );
                  navigateToTab('explore', { exploreCategory: 'cat_intaqal' });
                } else {
                  setEventUpdateToast(
                    'Inteqal updated. Because its funeral + 24h window has elapsed, it remains visible only in My Events.'
                  );
                  setMyEventsSubTab('created');
                  navigateToTab('my-events');
                }
              } else {
                setRecentPublishedInteqalRef(record.paymentReference);
                navigateToTab('explore', { exploreCategory: 'cat_intaqal' });
              }
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        ) : showBusinessAdPage ? (
          <PromoteBusinessPage
            lang={lang}
            isSignedIn={isVerifiedSignedIn}
            uid={firebaseUser?.uid || ''}
            cities={cities}
            defaultCity={selectedCity}
            userBanners={userBanners}
            onRequireSignIn={handleRequireAuth}
            onDirtyChange={handleBusinessAdDirtyChange}
            onSubmitAd={async (input) => {
              await submitBusinessAdRequest(input, false);
            }}
            onBack={() => requestLeaveActiveForm(handleClosePromoteBusinessPage)}
          />
        ) : showSupportCommunityPage ? (
          <SupportCommunityPage
            lang={lang}
            isSignedIn={isVerifiedSignedIn}
            userName={userProfile?.displayName || firebaseUser?.displayName || ''}
            userDonations={userDonations}
            onRequireSignIn={handleRequireAuth}
            onDirtyChange={handleSupportCommunityDirtyChange}
            onSubmitDonation={async (input) => {
              if (!firebaseUser || !isFirebaseUserVerified(firebaseUser)) {
                throw new Error('Sign in required');
              }
              return submitDonation({
                donorUid: firebaseUser.uid,
                ...input,
              });
            }}
            onBack={() => requestLeaveActiveForm(handleCloseSupportCommunityPage)}
          />
        ) : activeTab === 'home' ? (
          <HomeView
            events={radiusEvents}
            categories={categories}
            banners={banners}
            inteqalAnnouncements={inteqalAnnouncements}
            lang={lang}
            selectedCity={selectedCity}
            userLocation={userLocation}
            locatingGps={locatingGps}
            onUseCurrentGps={handleDetectUserGps}
            onOpenCitySelector={() => setShowCityModal(true)}
            audienceFilter={audienceFilter}
            userAttendanceMap={userAttendanceMap}
            onAudienceChange={setAudienceFilter}
            onSelectEvent={handleOpenEventDetail}
            onSelectInteqal={handleOpenInteqalDetail}
            onBannerClick={handleBannerAdClick}
            onBrowseCategory={(catId) => {
              navigateToTab('explore', { exploreCategory: catId });
              window.scrollTo({ top: 0, behavior: 'auto' });
            }}
            onViewAllEvents={() => {
              navigateToTab('explore', { exploreCategory: 'all' });
              window.scrollTo({ top: 0, behavior: 'auto' });
            }}
            onOpenInteqalForm={handleOpenCreateInteqal}
          />
        ) : activeTab === 'explore' ? (
          <ExploreView
            events={events}
            categories={categories}
            cities={cities}
            inteqalAnnouncements={inteqalAnnouncements}
            lang={lang}
            userLocation={userLocation}
            isLoadingEvents={!publicEventsLoaded}
            initialCategoryId={exploreCategoryFilter}
            categoryFilter={exploreCategoryFilter}
            onCategoryFilterChange={handleExploreCategoryChange}
            userAttendanceMap={userAttendanceMap}
            recentPublishedInteqalRef={recentPublishedInteqalRef}
            onDismissPublishedBanner={() => setRecentPublishedInteqalRef(null)}
            onSelectEvent={handleOpenEventDetail}
            onSelectInteqal={handleOpenInteqalDetail}
            onOpenInteqalForm={handleOpenCreateInteqal}
          />
        ) : activeTab === 'calendar' ? (
          <CalendarView
            events={radiusEvents}
            categories={categories}
            inteqalAnnouncements={inteqalAnnouncements}
            hijriMonthStarts={hijriMonthStarts}
            hijriCacheMeta={hijriCacheMeta}
            isAdmin={isAdmin}
            lang={lang}
            userLocation={userLocation}
            userAttendanceMap={userAttendanceMap}
            viewDate={calendarViewDate}
            onViewDateChange={setCalendarViewDate}
            selectedDate={calendarSelectedDate}
            onSelectedDateChange={setCalendarSelectedDate}
            categoryFilter={calendarCategoryFilter}
            onCategoryFilterChange={setCalendarCategoryFilter}
            onSelectEvent={handleOpenEventDetail}
            onSelectInteqal={handleOpenInteqalDetail}
            onCreateEventForDate={(dateStr) => handleOpenCreateEvent(dateStr)}
            onOpenAdminCalendar={() => {
              setAdminInitialSection('hijriCalendar');
              setShowAdminDashboard(true);
            }}
          />
        ) : activeTab === 'my-events' ? (
          <MyEventsView
            events={events}
            organizerEvents={organizerEvents}
            userInteqalAnnouncements={userInteqalAnnouncements}
            categories={categories}
            lang={lang}
            userLocation={userLocation}
            isSignedIn={isVerifiedSignedIn}
            currentUid={firebaseUser?.uid}
            isAdmin={isAdmin}
            userAttendanceMap={userAttendanceMap}
            subTab={myEventsSubTab}
            onSubTabChange={handleMyEventsSubTabChange}
            createdFilter={myEventsCreatedFilter}
            onCreatedFilterChange={setMyEventsCreatedFilter}
            onSelectEvent={handleOpenEventDetail}
            onEditEvent={handleEditEvent}
            onDeleteEvent={handleDeleteEvent}
            onSelectInteqal={handleOpenInteqalDetail}
            onEditInteqal={handleEditInteqal}
            onDeleteInteqal={handleDeleteInteqal}
            onCreateEvent={() => handleOpenCreateEvent()}
            onRequireSignIn={handleRequireAuth}
          />
        ) : (
          <ProfileView
            lang={lang}
            isSignedIn={isVerifiedSignedIn}
            isAdmin={isAdmin}
            currentUid={firebaseUser?.uid}
            userRole={isPlatformOwner ? 'owner' : isAdmin ? 'admin' : userProfile?.role}
            userEmail={firebaseUser?.email || undefined}
            userPhoneNumber={firebaseUser?.phoneNumber || undefined}
            emailVerified={Boolean(firebaseUser?.emailVerified)}
            phoneVerified={Boolean(firebaseUser?.phoneNumber)}
            accountCreatedAt={firebaseUser?.metadata?.creationTime}
            authProviderIds={firebaseUser?.providerData.map((p) => p.providerId) || []}
            userPhoto={firebaseUser?.photoURL || undefined}
            profile={userProfile}
            privateInfo={userPrivateInfo}
            cities={cities}
            selectedCity={selectedCity}
            userLocation={userLocation}
            categories={categories}
            organizerEvents={organizerEvents}
            userInteqalAnnouncements={userInteqalAnnouncements}
            userBanners={userBanners}
            onSubViewChange={setProfileSubView}
            onChangeLanguage={handleChangeLanguage}
            onChangeCity={handleChangeCity}
            onSaveProfile={async (prof, priv) => {
              if (!firebaseUser) return;
              await createOrUpdateUserProfile(firebaseUser.uid, prof, priv, !userProfile);
              const refreshed = await fetchUserProfileAndPrivate(firebaseUser.uid);
              setUserProfile(refreshed.profile);
              setUserPrivateInfo(refreshed.privateInfo);
              setLang(prof.preferredLanguage);
              setSelectedCity(prof.city);
            }}
            onResendVerification={handleResendVerification}
            onRefreshVerification={handleRefreshVerification}
            onUpdateAuthEmail={handleUpdateAuthEmail}
            onSignIn={handleRequireAuth}
            onSignOut={handleSignOut}
            onDeleteAccount={handleDeleteAccount}
            onOpenDonation={handleOpenSupportCommunity}
            onOpenBusinessAd={handleOpenPromoteBusiness}
            onOpenAdminPanel={() => setShowAdminDashboard(true)}
            onOpenCalendar={() => {
              navigateToTab('calendar');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onCreateEvent={() => handleOpenCreateEvent()}
            onSelectEvent={handleOpenEventDetail}
            onEditEvent={handleEditEvent}
            onDeleteEvent={handleDeleteEvent}
            onSelectInteqal={handleOpenInteqalDetail}
            onEditInteqal={handleEditInteqal}
            onDeleteInteqal={handleDeleteInteqal}
            onOpenMyEvents={() => {
              navigateToTab('my-events');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (5 Tabs: Home, Calendar, Add Event, Search, Profile) */}
      <nav
        aria-label="Primary Mobile Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#FAF7F0]/95 backdrop-blur-md border-t border-[#BD984B]/40 shadow-[0_-4px_16px_-6px_rgba(7,91,69,0.14)]"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {(
            [
              { id: 'home', label: t.nav.home, icon: Home, kind: 'tab' },
              { id: 'calendar', label: t.nav.calendar, icon: Calendar, kind: 'tab' },
              { id: 'add-event', label: t.nav.addEvent, icon: Plus, kind: 'action' },
              { id: 'explore', label: t.nav.explore, icon: Search, kind: 'tab' },
              { id: 'profile', label: t.nav.profile, icon: UserIcon, kind: 'tab' },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active =
              item.kind === 'action'
                ? showEventForm && !editingEvent
                : !showEventForm &&
                  !showBusinessAdPage &&
                  !showSupportCommunityPage &&
                  detailRoute === null &&
                  !showInteqalForm &&
                  activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.kind === 'action') {
                    handleOpenCreateEvent();
                  } else {
                    navigateToTab(item.id);
                  }
                }}
                className={`relative h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                  active
                    ? 'text-[#075B45] font-semibold bg-[#075B45]/6'
                    : 'text-[#4E5B61] hover:text-[#263238] font-medium'
                }`}
              >
                {active && (
                  <span
                    className="absolute top-0 inset-x-3 h-[2.5px] rounded-b-full bg-[#BD984B]"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={`w-5 h-5 shrink-0 ${
                    active ? 'text-[#075B45]' : 'text-[#4E5B61]'
                  }`}
                />
                <span className="text-[10px] tracking-tight truncate max-w-[68px]">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      {showAuthModal && (
        <AuthModal
          lang={lang}
          defaultCity={selectedCity}
          onScreenChange={setAuthScreenMode}
          onClose={() => {
            setShowAuthModal(false);
            setAuthScreenMode('login');
            setPendingCreateEventAfterAuth(false);
          }}
          onAuthenticated={() => {
            if (auth.currentUser && isFirebaseUserVerified(auth.currentUser)) {
              setFirebaseUser(auth.currentUser);
              void loadVerifiedUserProfile(auth.currentUser);
            }
          }}
        />
      )}



      {showOnboarding && isVerifiedSignedIn && firebaseUser && (
        <OnboardingModal
          initialName={pendingManualProfile?.displayName || firebaseUser.displayName || ''}
          initialEmail={firebaseUser.email || ''}
          initialMobileNumber={pendingManualProfile?.mobileNumber || ''}
          initialGender={pendingManualProfile?.gender || 'prefer_not_to_say'}
          initialCity={pendingManualProfile?.city || selectedCity || 'Mumbai'}
          cities={cities}
          currentLang={pendingManualProfile?.preferredLanguage || lang}
          onComplete={handleCompleteOnboarding}
        />
      )}

      {showCityModal && (
        <CitySelectorModal
          cities={cities}
          selectedCity={selectedCity}
          lang={lang}
          onSelectCity={(city) => void handleChangeCity(city)}
          onClose={() => setShowCityModal(false)}
        />
      )}

      {showNotificationsModal && hasActiveAttendance && (
        <NotificationsModal
          notifications={eligibleNotifications}
          readIds={readNotifIds}
          selectedCity={selectedCity}
          onMarkRead={(id) => {
            if (isVerifiedSignedIn && firebaseUser) void markNotificationRead(firebaseUser.uid, id);
          }}
          onClose={() => setShowNotificationsModal(false)}
        />
      )}
      {pendingLeaveAction && (
        <div
          className="fixed inset-0 z-50 bg-[#043D2E]/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPendingLeaveAction(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="discard-event-title"
            className="bg-[#FFFDF8] w-full max-w-md rounded-2xl border border-[#BD984B]/50 shadow-2xl p-5 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h2 id="discard-event-title" className="text-lg font-bold text-[#075B45]">
                Discard unsaved changes?
              </h2>
              <p className="text-xs sm:text-sm text-[#4E5B61] leading-relaxed">
                You have unsaved details in this form. Leaving now will discard your changes.
              </p>
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPendingLeaveAction(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-sm font-semibold text-[#263238] hover:bg-[#F2ECE0] cursor-pointer transition-colors"
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={() => {
                  const action = pendingLeaveAction;
                  setPendingLeaveAction(null);
                  isEventFormDirtyRef.current = false;
                  isBusinessAdDirtyRef.current = false;
                  isSupportCommunityDirtyRef.current = false;
                  action();
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-red-700 text-white text-sm font-semibold hover:bg-red-800 cursor-pointer transition-colors"
              >
                Discard Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const mainContent = adminDashboardView || appTree;

  const hasMapsKey = Boolean(initialMapsApiKey.trim());

  return (
    <MapsApiAvailabilityContext.Provider value={hasMapsKey}>
      {hasMapsKey ? (
        <APIProvider apiKey={initialMapsApiKey.trim()} language="en" region="IN">
          {mainContent}
        </APIProvider>
      ) : (
        mainContent
      )}
    </MapsApiAvailabilityContext.Provider>
  );
}
