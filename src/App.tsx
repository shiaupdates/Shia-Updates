import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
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
  Calendar,
  CheckCircle2,
  ChevronDown,
  Home,
  Loader2,
  Lock,
  LogIn,
  Mail,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  User as UserIcon,
  WifiOff,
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
  CalendarDigitMode,
  CityItem,
  CommunityEvent,
  CommunityNotification,
  ContactRequestRecord,
  DonationCampaign,
  DonationRecord,
  EventAttendance,
  EventCategory,
  ExpiredListingStat,
  HijriMonthStartRecord,
  InteqalAnnouncement,
  LanguageCode,
  ListingReport,
  MainTab,
  ModerationHistoryEntry,
  OrganizerProfile,
  PaymentTransactionRecord,
  PreacherProfile,
  PricingRuleRecord,
  PromotionPlacementOption,
  PromotionalBanner,
  RolePermissionMatrixRecord,
  ShiaOccasionItem,
  UserGender,
  UserGeoLocation,
  UserPrivateInfo,
  UserProfile,
  WorldwideLocationNode,
} from './types';
import { TRANSLATIONS } from './i18n/translations';
import { getDeceasedRelationshipLabel, isFatehaCategoryEvent } from './utils/deceasedPerson';
import { getEventSubcategoryLabel, normalizeCategoryList } from './utils/categoryMigration';
import {
  getCityCoordinates,
  getTodayDateStr,
  isEventWithinRadius,
  matchNearestIndianCity,
  MAX_EVENT_RADIUS_KM,
} from './utils/formatters';
import { isInteqalPubliclyActive } from './utils/inteqalExpiry';
import {
  backfillRemindersForAttendances,
  evaluateDueEventReminders,
  getScheduledRemindersCount,
  getStoredEventRemindersEnabled,
  getStoredLocalReadReminderIds,
  markLocalReminderRead,
  setStoredEventRemindersEnabled,
  syncReminderForAttendance,
} from './utils/eventReminders';
import {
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
  parsePrivateInviteTokenFromLocation,
  type DetailKind,
  type DetailRoute,
} from './utils/routing';
import { generatePrivateInviteToken, isPrivateEvent } from './utils/privateInvite';
import {
  resolveAppHeaderConfig,
  type AuthScreenMode,
  type ProfileSubPage,
} from './utils/headerConfig';
import {
  computeActivityIndicator,
  getSeenActivityKeys,
  markActivityKeysSeen,
} from './utils/activityIndicator';
import {
  isContactPrivacyNoticePending,
  markContactPrivacyNoticeSeen,
} from './utils/contactPrivacy';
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
  adminDeleteShiaOccasion,
  adminDeleteSubcategoryWithReassignment,
  adminRenameSubcategoryAndSyncEvents,
  adminResolveListingReport,
  adminSaveAppSettings,
  adminSaveCategory,
  adminSaveCategorySubcategories,
  adminSaveCity,
  adminSaveHijriMonthStart,
  adminSaveShiaOccasion,
  adminUpdateBanner,
  adminUpdateEventModeration,
  adminUpdateInteqalModeration,
  adminUpdateInteqalStatus,
  adminUpdateUserLimit,
  adminUpdateUserRole,
  adminSetUserVerifiedOrganizer,
  checkUserAccessRole,
  cleanupExpiredListingsAndMedia,
  createOrUpdateUserProfile,
  deleteCommunityEvent,
  deleteInteqalAnnouncement,
  deleteOwnUserAccountData,
  fetchBannerById,
  fetchEventById,
  fetchEventsByIds,
  fetchInteqalById,
  fetchUserProfileAndPrivate,
  invalidateUserAccessRoleCache,
  invalidateUserProfileCache,
  markNotificationRead,
  migrateLegacyEventsToCanonicalCategories,
  migrateOwnLegacyContactPrivacy,
  processWeeklyRecurringEvents,
  publishCityNotification,
  recordBannerClick,
  recordModerationHistory,
  regeneratePrivateInviteLink,
  replyToContactRequest,
  resolveAndJoinPrivateInvite,
  saveCommunityEvent,
  seedInitialFirestoreData,
  setPrivateInviteLinkActive,
  submitBusinessAdRequest,
  submitDonation,
  submitEventAttendance,
  submitInteqalAnnouncement,
  submitListingReport,
  subscribeActiveBanners,
  subscribeAdminsList,
  subscribeAllBannersAdmin,
  subscribeAllEventsAdmin,
  subscribeAllInteqalAdmin,
  subscribeAllUsersAdmin,
  subscribeAppSettings,
  subscribeCategories,
  subscribeCities,
  subscribeExpiredListingStatsAdmin,
  subscribeHijriMonthStarts,
  subscribeIncomingContactRequests,
  subscribeListingReportsAdmin,
  subscribeModerationHistoryAdmin,
  subscribeNotifications,
  subscribeOrganizerEvents,
  subscribeOutgoingContactRequests,
  subscribePublicBusinesses,
  subscribePublicEvents,
  subscribePublishedInteqalAnnouncements,
  subscribeReadNotifications,
  subscribeShiaOccasions,
  subscribeTodaySubmissionCount,
  subscribeUserAttendance,
  subscribeUserBanners,
  subscribeUserDonations,
  subscribeUserInteqalAnnouncements,
  syncPlatformOwnerUserRole,
  updateInteqalAnnouncement,
  updateUserDisplayPreferences,
} from './services/firestoreService';
import {
  adminExtendEventListing,
  adminSaveFullEventDetails,
  adminSetOrganizerVerified,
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
import {
  DEFAULT_PLATFORM_SETTINGS,
  INITIAL_BUSINESS_PROFILES,
  resolveEffectiveAdminRole,
} from './data/adminSeedData';
import { HomeView } from './components/HomeView';
import { DesktopTopNav, type DesktopNavActiveSection } from './components/DesktopTopNav';
import { DesktopFooter } from './components/DesktopFooter';
import { ExploreView } from './components/ExploreView';
import { MyEventsView, type MyEventsSubTab } from './components/MyEventsView';
import { ProfileView } from './components/ProfileView';
import { EventDetailView, EventHeaderMenu } from './components/EventDetailView';
import type { RawPhotoHandoff } from './components/InteqalAnnouncementForm';
import { InteqalDetailView, InteqalHeaderMenu } from './components/InteqalViews';
import { ContactRequestModal, type ContactRequestTarget } from './components/ContactRequestModal';
import { BannerDetailView } from './components/PromoCarousel';
import type { AdminSection } from './components/AdminDashboard';

const CalendarView = lazy(() =>
  import('./components/CalendarView').then((m) => ({ default: m.CalendarView }))
);
const EventFormModal = lazy(() =>
  import('./components/EventFormModal').then((m) => ({ default: m.EventFormModal }))
);
const InteqalAnnouncementForm = lazy(() =>
  import('./components/InteqalAnnouncementForm').then((m) => ({
    default: m.InteqalAnnouncementForm,
  }))
);
const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
import { WelcomeScreen } from './components/WelcomeScreen';
import {
  CitySelectorModal,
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
import { PWAInstallPrompt } from './components/PWAInstallPrompt';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  getViewedBannerById,
  getViewedEventById,
  getViewedInteqalById,
  saveViewedBanner,
  saveViewedEvent,
  saveViewedInteqal,
} from './utils/offlineListingsCache';
import { Icon } from './components/ui';
import {
  appToFirestoreTextSize,
  firestoreToAppTextSize,
  parseStoredAppTextSize,
  STORAGE_TEXT_SIZE_KEY,
  type AppTextSize,
} from './utils/textSize';

const STORAGE_LANG_KEY = 'shia_updates_lang';
const STORAGE_CITY_KEY = 'shia_updates_city';
const STORAGE_LOCATION_MODE_KEY = 'shia_updates_location_mode';
const STORAGE_RADIUS_KM_KEY = 'shia_updates_radius_km';
const STORAGE_DIGIT_MODE_KEY = 'shia_updates_cal_digits';
const STORAGE_SHOW_HIJRI_KEY = 'shia_updates_cal_hijri';
const STORAGE_AUTH_HINT_KEY = 'shia_updates_logged_in_hint';

type AdminCollectionKey =
  | 'events'
  | 'banners'
  | 'donations'
  | 'users'
  | 'admins'
  | 'inteqal'
  | 'expiredListingStats'
  | 'reports'
  | 'moderationHistory'
  | 'organizers'
  | 'preachers'
  | 'worldwideLocations'
  | 'pricingRules'
  | 'transactions'
  | 'businesses'
  | 'businessPromotions'
  | 'promotionPlacements'
  | 'promotionPackages'
  | 'promotionPricingRules'
  | 'promotionPayments'
  | 'donationCampaigns'
  | 'cmsPages'
  | 'notificationCampaigns'
  | 'activityLogs'
  | 'rolePermissions';

const ADMIN_DEFAULT_LIMITS: Record<AdminCollectionKey, number> = {
  events: 300,
  banners: 150,
  donations: 200,
  users: 300,
  admins: 100,
  inteqal: 150,
  expiredListingStats: 200,
  reports: 200,
  moderationHistory: 150,
  organizers: 200,
  preachers: 200,
  worldwideLocations: 200,
  pricingRules: 200,
  transactions: 200,
  businesses: 200,
  businessPromotions: 200,
  promotionPlacements: 100,
  promotionPackages: 100,
  promotionPricingRules: 100,
  promotionPayments: 200,
  donationCampaigns: 100,
  cmsPages: 100,
  notificationCampaigns: 100,
  activityLogs: 200,
  rolePermissions: 100,
};

const ADMIN_COLLECTION_LABELS: Record<AdminCollectionKey, string> = {
  events: 'Events',
  banners: 'Banners',
  donations: 'Donations',
  users: 'Users',
  admins: 'Admins',
  inteqal: 'Inteqal',
  expiredListingStats: 'Expired Stats',
  reports: 'Reports',
  moderationHistory: 'Moderation Logs',
  organizers: 'Organizers',
  preachers: 'Preachers',
  worldwideLocations: 'Locations',
  pricingRules: 'Pricing Rules',
  transactions: 'Transactions',
  businesses: 'Businesses',
  businessPromotions: 'Promotions',
  promotionPlacements: 'Placements',
  promotionPackages: 'Packages',
  promotionPricingRules: 'Promo Pricing',
  promotionPayments: 'Promo Payments',
  donationCampaigns: 'Campaigns',
  cmsPages: 'CMS Pages',
  notificationCampaigns: 'Notifications',
  activityLogs: 'Activity Logs',
  rolePermissions: 'Permissions',
};

function getAdminCollectionsForSection(section: AdminSection): AdminCollectionKey[] {
  switch (section) {
    case 'overview':
      return [
        'events',
        'inteqal',
        'users',
        'reports',
        'organizers',
        'preachers',
        'transactions',
        'donations',
        'activityLogs',
      ];
    case 'events':
    case 'pending_approvals':
      return [
        'events',
        'organizers',
        'preachers',
        'pricingRules',
        'inteqal',
        'expiredListingStats',
        'moderationHistory',
      ];
    case 'private_events':
      return ['events', 'moderationHistory'];
    case 'reported_listings':
      return ['reports', 'events', 'inteqal', 'moderationHistory'];
    case 'categories':
    case 'activity':
      return ['events'];
    case 'inteqal':
      return ['inteqal', 'moderationHistory'];
    case 'hijriCalendar':
    case 'settings':
    case 'listing_mode':
      return [];
    case 'banners':
      return ['banners'];
    case 'users':
      return ['users', 'events', 'transactions'];
    case 'organizers':
      return ['organizers', 'events', 'users'];
    case 'preachers':
      return ['preachers', 'events'];
    case 'locations':
    case 'cities':
      return ['worldwideLocations', 'events'];
    case 'financial_overview':
    case 'event_revenue':
    case 'promotion_revenue':
    case 'donation_collections':
      return ['events', 'inteqal', 'transactions', 'promotionPayments', 'donations'];
    case 'payments':
    case 'refunds':
    case 'invoices':
      return ['transactions', 'donations'];
    case 'pricing':
      return ['pricingRules'];
    case 'reports':
      return [
        'events',
        'users',
        'organizers',
        'transactions',
        'donations',
        'inteqal',
        'promotionPayments',
      ];
    case 'business_dashboard':
    case 'business_directory':
    case 'business_listings':
    case 'active_promotions':
    case 'promotion_packages':
    case 'promotion_pricing':
    case 'promotion_payments':
      return [
        'businesses',
        'businessPromotions',
        'promotionPlacements',
        'promotionPackages',
        'promotionPricingRules',
        'promotionPayments',
      ];
    case 'donation_dashboard':
    case 'donation_records':
    case 'donor_management':
    case 'donation_campaigns':
    case 'donation_receipts':
    case 'donation_reports':
    case 'donations':
      return ['donations', 'donationCampaigns', 'events'];
    case 'notifications':
      return ['notificationCampaigns', 'events'];
    case 'cms':
      return ['cmsPages'];
    case 'admins':
      return ['users', 'admins', 'rolePermissions'];
    case 'logs':
      return ['activityLogs'];
    default:
      return ['events'];
  }
}

export default function App({ initialMapsApiKey = '' }: { initialMapsApiKey?: string }) {
  const isOnline = useOnlineStatus();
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
    return saved === 'hi' || saved === 'ur' || saved === 'hinglish' ? saved : 'en';
  });
  const [selectedCity, setSelectedCity] = useState<string>(
    () => localStorage.getItem(STORAGE_CITY_KEY) || 'Mumbai'
  );
  const [radiusKm, setRadiusKm] = useState<number>(() => {
    const raw = Number(localStorage.getItem(STORAGE_RADIUS_KM_KEY));
    if (Number.isFinite(raw) && raw >= 10 && raw <= 200) {
      return Math.round(raw);
    }
    return MAX_EVENT_RADIUS_KM;
  });
  const [audienceFilter, setAudienceFilter] = useState<AudienceFilter>('all');
  const [textSize, setTextSize] = useState<AppTextSize>(() => {
    try {
      return parseStoredAppTextSize(localStorage.getItem(STORAGE_TEXT_SIZE_KEY));
    } catch {
      return 'small';
    }
  });
  const [calendarDigitMode, setCalendarDigitMode] = useState<CalendarDigitMode>(() => {
    const saved = localStorage.getItem(STORAGE_DIGIT_MODE_KEY);
    return saved === 'english' ? 'english' : 'urdu';
  });
  const [calendarShowHijri, setCalendarShowHijri] = useState<boolean>(() => {
    const saved = localStorage.getItem(STORAGE_SHOW_HIJRI_KEY);
    return saved === 'false' ? false : true;
  });

  // Live Firestore Data (falls back smoothly to starter catalog if DB is unseeded yet)
  const [liveEvents, setLiveEvents] = useState<CommunityEvent[]>([]);
  const [organizerEvents, setOrganizerEvents] = useState<CommunityEvent[]>([]);
  const [adminEvents, setAdminEvents] = useState<CommunityEvent[]>([]);
  const [liveCategories, setLiveCategories] = useState<EventCategory[]>([]);
  const [liveCities, setLiveCities] = useState<CityItem[]>([]);
  const [liveBanners, setLiveBanners] = useState<PromotionalBanner[]>([]);
  const [publicBusinesses, setPublicBusinesses] = useState<BusinessProfile[]>([]);
  const [userBanners, setUserBanners] = useState<PromotionalBanner[]>([]);
  const [adminBanners, setAdminBanners] = useState<PromotionalBanner[]>([]);
  const [userAttendanceDocs, setUserAttendanceDocs] = useState<Record<string, EventAttendance>>({});
  const [notifications, setNotifications] = useState<CommunityNotification[]>([]);
  const [readNotifIds, setReadNotifIds] = useState<Set<string>>(new Set());
  const [eventRemindersEnabled, setEventRemindersEnabled] = useState<boolean>(() =>
    getStoredEventRemindersEnabled()
  );
  const [dueReminderNotifs, setDueReminderNotifs] = useState<CommunityNotification[]>([]);
  const [localReadReminderIds, setLocalReadReminderIds] = useState<Set<string>>(() =>
    getStoredLocalReadReminderIds()
  );
  const [scheduledReminderCount, setScheduledReminderCount] = useState<number>(() =>
    getScheduledRemindersCount()
  );
  const [incomingContactRequests, setIncomingContactRequests] = useState<ContactRequestRecord[]>([]);
  const [outgoingContactRequests, setOutgoingContactRequests] = useState<ContactRequestRecord[]>([]);
  const [contactRequestTarget, setContactRequestTarget] = useState<ContactRequestTarget | null>(null);
  const [showContactPrivacyNotice, setShowContactPrivacyNotice] = useState(false);
  const ownContactMigrationStateRef = useRef<{ uid: string; hadListings: boolean } | null>(null);
  const sessionMountTimeRef = useRef<number>(Date.now());
  const [userDonations, setUserDonations] = useState<DonationRecord[]>([]);
  const [adminDonations, setAdminDonations] = useState<DonationRecord[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminRecords, setAdminRecords] = useState<AdminRoleRecord[]>([]);
  const [inteqalAnnouncements, setInteqalAnnouncements] = useState<InteqalAnnouncement[]>([]);
  const [userInteqalAnnouncements, setUserInteqalAnnouncements] = useState<InteqalAnnouncement[]>([]);
  const [adminInteqalAnnouncements, setAdminInteqalAnnouncements] = useState<InteqalAnnouncement[]>([]);
  const [expiredListingStats, setExpiredListingStats] = useState<ExpiredListingStat[]>([]);
  const [adminListingReports, setAdminListingReports] = useState<ListingReport[]>([]);
  const [moderationHistory, setModerationHistory] = useState<ModerationHistoryEntry[]>([]);
  const [hijriMonthStarts, setHijriMonthStarts] = useState<HijriMonthStartRecord[]>([]);
  const [shiaOccasionOverrides, setShiaOccasionOverrides] = useState<ShiaOccasionItem[]>([]);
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
  const [myEventsSubTab, setMyEventsSubTab] = useState<MyEventsSubTab>('my-events');
  const [profileSubPage, setProfileSubPage] = useState<ProfileSubPage>('main');
  const [seenActivityKeys, setSeenActivityKeys] = useState<Set<string>>(() =>
    getSeenActivityKeys(null)
  );

  const [showAdminDashboard, setShowAdminDashboard] = useState(false);
  const [adminInitialSection, setAdminInitialSection] = useState<AdminSection>('overview');
  const [adminActiveSection, setAdminActiveSection] = useState<AdminSection>('overview');
  const [adminLimits, setAdminLimits] = useState<Partial<Record<AdminCollectionKey, number>>>({});
  const [adminRawCounts, setAdminRawCounts] = useState<
    Partial<Record<AdminCollectionKey, number>>
  >({});
  const adminActiveUnsubsRef = useRef<
    Partial<Record<AdminCollectionKey, { unsub: () => void; limit: number }>>
  >({});
  const [showInteqalForm, setShowInteqalForm] = useState(false);
  const [editingInteqal, setEditingInteqal] = useState<InteqalAnnouncement | null>(null);
  const [pendingInteqalStartStep, setPendingInteqalStartStep] = useState<1 | 2>(1);
  const [pendingInteqalRawPhoto, setPendingInteqalRawPhoto] = useState<RawPhotoHandoff | null>(null);
  const [pendingEventSwitchState, setPendingEventSwitchState] = useState<{
    categoryId: string;
    rawPhoto?: RawPhotoHandoff | null;
  } | null>(null);
  const legacyMigrationRanRef = useRef(false);
  const [recentPublishedInteqalRef, setRecentPublishedInteqalRef] = useState<string | null>(null);
  const [detailRoute, setDetailRoute] = useState<DetailRoute | null>(() => {
    try {
      return parseDetailRouteFromLocation(window.location.pathname, window.location.search);
    } catch {
      return null;
    }
  });
  const [pendingInviteToken, setPendingInviteToken] = useState<string | null>(() => {
    try {
      return parsePrivateInviteTokenFromLocation(window.location.pathname, window.location.search);
    } catch {
      return null;
    }
  });
  const [invitedPrivateEvents, setInvitedPrivateEvents] = useState<Record<string, CommunityEvent>>({});
  const [attendedPrivateEvents, setAttendedPrivateEvents] = useState<CommunityEvent[]>([]);
  const [resolvingInvite, setResolvingInvite] = useState(false);
  const [inviteGateError, setInviteGateError] = useState<string | null>(null);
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
  const [repostSourceEvent, setRepostSourceEvent] = useState<CommunityEvent | null>(null);
  const [createEventInitialDate, setCreateEventInitialDate] = useState<string | undefined>(undefined);
  const weeklyRolloverProcessedRef = useRef<Set<string>>(new Set());
  const [dailySubmissionCount, setDailySubmissionCount] = useState(0);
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
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('login');
  const [authScreenMode, setAuthScreenMode] = useState<AuthScreenMode>('login');
  const [guestBypassWelcome, setGuestBypassWelcome] = useState(false);
  const [authHintLoggedIn] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_AUTH_HINT_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [pendingManualProfile, setPendingManualProfile] = useState<PendingManualProfile | null>(null);
  const [verifyBannerMsg, setVerifyBannerMsg] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [eventUpdateToast, setEventUpdateToast] = useState<string | null>(null);
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationMode, setLocationMode] = useState<'gps' | 'city'>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_LOCATION_MODE_KEY);
      return saved === 'gps' ? 'gps' : 'city';
    } catch {
      return 'city';
    }
  });
  const [locatingGps, setLocatingGps] = useState(false);

  const t = TRANSLATIONS[lang];

  // Apply RTL & HTML lang attribute whenever language changes
  useEffect(() => {
    document.documentElement.lang = lang === 'hinglish' ? 'hi-Latn' : lang;
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
    localStorage.setItem(STORAGE_LANG_KEY, lang);
  }, [lang]);

  useEffect(() => {
    localStorage.setItem(STORAGE_CITY_KEY, selectedCity);
  }, [selectedCity]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LOCATION_MODE_KEY, locationMode);
    } catch {
      // Ignore storage errors
    }
  }, [locationMode]);

  useEffect(() => {
    localStorage.setItem(STORAGE_RADIUS_KM_KEY, String(radiusKm));
  }, [radiusKm]);

  useLayoutEffect(() => {
    document.documentElement.dataset.textScale = textSize;
    try {
      localStorage.setItem(STORAGE_TEXT_SIZE_KEY, textSize);
    } catch {
      // Ignore storage quota / privacy mode failures
    }
  }, [textSize]);

  useEffect(() => {
    localStorage.setItem(STORAGE_DIGIT_MODE_KEY, calendarDigitMode);
  }, [calendarDigitMode]);

  useEffect(() => {
    localStorage.setItem(STORAGE_SHOW_HIJRI_KEY, String(calendarShowHijri));
  }, [calendarShowHijri]);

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
              // Map Firestore value ('normal'|'large'|'xlarge', missing -> Small) to UI size
              setTextSize(firestoreToAppTextSize(profile.textSizePreference));
              if (
                profile.calendarDigitMode === 'urdu' ||
                profile.calendarDigitMode === 'english'
              ) {
                setCalendarDigitMode(profile.calendarDigitMode);
              }
              if (typeof profile.calendarShowHijri === 'boolean') {
                setCalendarShowHijri(profile.calendarShowHijri);
              }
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
            // Map Firestore value ('normal'|'large'|'xlarge', missing -> Small) to UI size
            setTextSize(firestoreToAppTextSize(profile.textSizePreference));
            if (
              profile.calendarDigitMode === 'urdu' ||
              profile.calendarDigitMode === 'english'
            ) {
              setCalendarDigitMode(profile.calendarDigitMode);
            }
            if (typeof profile.calendarShowHijri === 'boolean') {
              setCalendarShowHijri(profile.calendarShowHijri);
            }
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
                preferredAudience: 'all',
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
      try {
        if (user) {
          localStorage.setItem(STORAGE_AUTH_HINT_KEY, '1');
        } else {
          localStorage.removeItem(STORAGE_AUTH_HINT_KEY);
        }
      } catch {
        // Ignore storage errors
      }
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
        invalidateUserAccessRoleCache();
        invalidateUserProfileCache();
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
      subscribeShiaOccasions(setShiaOccasionOverrides),
      subscribeAppSettings(setAppSettings),
      subscribePublicBusinesses(setPublicBusinesses),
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

  const verifiedAuthUid =
    authReady && firebaseUser && isFirebaseUserVerified(firebaseUser)
      ? firebaseUser.uid
      : null;

  // Authenticated Verified User Subscriptions (keyed strictly by UID + verified status to prevent re-subscription on token refresh)
  useEffect(() => {
    if (!verifiedAuthUid) {
      setOrganizerEvents([]);
      setUserInteqalAnnouncements([]);
      setUserAttendanceDocs({});
      setNotifications([]);
      setReadNotifIds(new Set());
      setUserDonations([]);
      setUserBanners([]);
      setDailySubmissionCount(0);
      setInvitedPrivateEvents({});
      setAttendedPrivateEvents([]);
      setIncomingContactRequests([]);
      setOutgoingContactRequests([]);
      setShowContactPrivacyNotice(false);
      ownContactMigrationStateRef.current = null;
      return;
    }
    const uid = verifiedAuthUid;
    const unsubs = [
      subscribeOrganizerEvents(uid, setOrganizerEvents),
      subscribeUserInteqalAnnouncements(uid, setUserInteqalAnnouncements),
      subscribeUserAttendance(uid, setUserAttendanceDocs),
      subscribeNotifications(uid, setNotifications),
      subscribeReadNotifications(uid, setReadNotifIds),
      subscribeUserDonations(uid, setUserDonations),
      subscribeUserBanners(uid, setUserBanners),
      subscribeTodaySubmissionCount(uid, setDailySubmissionCount),
      subscribeIncomingContactRequests(uid, setIncomingContactRequests),
      subscribeOutgoingContactRequests(uid, setOutgoingContactRequests),
    ];
    return () => unsubs.forEach((u) => u());
  }, [verifiedAuthUid]);

  // One-time owner migration of legacy listings to hidden contact privacy + notice
  useEffect(() => {
    if (!verifiedAuthUid || !publicEventsLoaded || !inteqalLoaded) {
      return;
    }
    const uid = verifiedAuthUid;
    const mergedEventsMap = new Map<string, CommunityEvent>();
    for (const ev of liveEvents) mergedEventsMap.set(ev.id, ev);
    for (const ev of organizerEvents) mergedEventsMap.set(ev.id, ev);
    const mergedInteqalMap = new Map<string, InteqalAnnouncement>();
    for (const item of inteqalAnnouncements) mergedInteqalMap.set(item.id, item);
    for (const item of userInteqalAnnouncements) mergedInteqalMap.set(item.id, item);

    const ownedEvents = Array.from(mergedEventsMap.values()).filter(
      (ev) => ev.organizerId === uid || ev.userId === uid || ev.createdBy === uid
    );
    const ownedInteqal = Array.from(mergedInteqalMap.values()).filter(
      (item) => item.submittedByUid === uid
    );

    const hasLegacyOrPreExisting =
      ownedEvents.some((ev) => {
        const needsMigration =
          !ev.contactVisibility ||
          (typeof ev.contactNumber === 'string' && ev.contactNumber.trim().length > 0) ||
          typeof ev.showContactPublicly === 'boolean';
        if (needsMigration) return true;
        const createdMs =
          ev.createdAt instanceof Date
            ? ev.createdAt.getTime()
            : typeof (ev.createdAt as { toDate?: () => Date } | undefined)?.toDate === 'function'
            ? (ev.createdAt as { toDate: () => Date }).toDate().getTime()
            : 0;
        return createdMs > 0 && createdMs < sessionMountTimeRef.current - 5000;
      }) ||
      ownedInteqal.some((item) => {
        const needsMigration =
          !item.contactVisibility ||
          (typeof item.applicantContact === 'string' && item.applicantContact.trim().length > 0) ||
          typeof item.showContactPublicly === 'boolean';
        if (needsMigration) return true;
        const createdMs =
          item.createdAt instanceof Date
            ? item.createdAt.getTime()
            : typeof (item.createdAt as { toDate?: () => Date } | undefined)?.toDate === 'function'
            ? (item.createdAt as { toDate: () => Date }).toDate().getTime()
            : 0;
        return createdMs > 0 && createdMs < sessionMountTimeRef.current - 5000;
      });

    const prev = ownContactMigrationStateRef.current;
    if (prev && prev.uid === uid && (prev.hadListings || !hasLegacyOrPreExisting)) {
      return;
    }

    ownContactMigrationStateRef.current = { uid, hadListings: hasLegacyOrPreExisting };
    if (!hasLegacyOrPreExisting) return;

    let cancelled = false;
    void migrateOwnLegacyContactPrivacy(uid, ownedEvents, ownedInteqal).then(() => {
      if (!cancelled) {
        setShowContactPrivacyNotice(isContactPrivacyNoticePending(uid));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    verifiedAuthUid,
    publicEventsLoaded,
    inteqalLoaded,
    liveEvents,
    organizerEvents,
    inteqalAnnouncements,
    userInteqalAnnouncements,
  ]);

  const handleAdminSectionChange = useCallback((next: AdminSection) => {
    setAdminActiveSection(next);
  }, []);

  const handleLoadMoreAdminCollection = useCallback((key: string) => {
    const colKey = key as AdminCollectionKey;
    if (!(colKey in ADMIN_DEFAULT_LIMITS)) return;
    setAdminLimits((prev) => ({
      ...prev,
      [colKey]: (prev[colKey] ?? ADMIN_DEFAULT_LIMITS[colKey]) + 200,
    }));
  }, []);

  // Cleanup all active Admin listeners on unmount
  useEffect(() => {
    const activeMap = adminActiveUnsubsRef.current;
    return () => {
      (Object.keys(activeMap) as AdminCollectionKey[]).forEach((key) => {
        activeMap[key]?.unsub();
        delete activeMap[key];
      });
    };
  }, []);

  // Admin Subscriptions — lazy-loaded strictly for the active Admin section with diff-based cleanup
  useEffect(() => {
    const activeMap = adminActiveUnsubsRef.current;
    if (!verifiedAuthUid || !isAdmin || !showAdminDashboard) {
      (Object.keys(activeMap) as AdminCollectionKey[]).forEach((key) => {
        activeMap[key]?.unsub();
        delete activeMap[key];
      });
      setAdminEvents([]);
      setAdminBanners([]);
      setAdminDonations([]);
      setAdminUsers([]);
      setAdminRecords([]);
      setAdminInteqalAnnouncements([]);
      setExpiredListingStats([]);
      setAdminListingReports([]);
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
      setAdminLimits({});
      setAdminRawCounts({});
      return;
    }

    const needed = new Set<AdminCollectionKey>(
      getAdminCollectionsForSection(adminActiveSection)
    );

    // Unsubscribe listeners no longer required for the active section
    (Object.keys(activeMap) as AdminCollectionKey[]).forEach((key) => {
      if (!needed.has(key)) {
        activeMap[key]?.unsub();
        delete activeMap[key];
      }
    });

    const recordRawCount = (key: AdminCollectionKey) => (count: number) => {
      setAdminRawCounts((prev) => (prev[key] === count ? prev : { ...prev, [key]: count }));
    };

    const subscribeByKey = (
      key: AdminCollectionKey,
      maxLimit: number
    ): (() => void) => {
      const opts = { maxLimit, onRawCount: recordRawCount(key) };
      switch (key) {
        case 'events':
          return subscribeAllEventsAdmin(setAdminEvents, opts);
        case 'banners':
          return subscribeAllBannersAdmin(setAdminBanners, opts);
        case 'donations':
          return subscribeDonationsAdminMerged(setAdminDonations, opts);
        case 'users':
          return subscribeAllUsersAdmin(setAdminUsers, opts);
        case 'admins':
          return subscribeAdminsList(setAdminRecords, opts);
        case 'inteqal':
          return subscribeAllInteqalAdmin(setAdminInteqalAnnouncements, opts);
        case 'expiredListingStats':
          return subscribeExpiredListingStatsAdmin(setExpiredListingStats, opts);
        case 'reports':
          return subscribeListingReportsAdmin(setAdminListingReports, opts);
        case 'moderationHistory':
          return subscribeModerationHistoryAdmin(setModerationHistory, opts);
        case 'organizers':
          return subscribeOrganizersAdmin(setAdminOrganizers, opts);
        case 'preachers':
          return subscribePreachersAdmin(setAdminPreachers, opts);
        case 'worldwideLocations':
          return subscribeWorldwideLocationsAdmin(setAdminWorldwideLocations, opts);
        case 'pricingRules':
          return subscribePricingRulesAdmin(setAdminPricingRules, opts);
        case 'transactions':
          return subscribeTransactionsAdmin(setAdminTransactions, opts);
        case 'businesses':
          return subscribeBusinessesAdmin(setAdminBusinesses, opts);
        case 'businessPromotions':
          return subscribeBusinessPromotionsAdmin(setAdminBusinessPromotions, opts);
        case 'promotionPlacements':
          return subscribePromotionPlacementsAdmin(setAdminPromotionPlacements, opts);
        case 'promotionPackages':
          return subscribePromotionPackagesAdmin(setAdminPromotionPackages, opts);
        case 'promotionPricingRules':
          return subscribePromotionPricingAdmin(setAdminPromotionPricingRules, opts);
        case 'promotionPayments':
          return subscribePromotionPaymentsAdmin(setAdminPromotionPayments, opts);
        case 'donationCampaigns':
          return subscribeDonationCampaignsAdmin(setAdminDonationCampaigns, opts);
        case 'cmsPages':
          return subscribeCmsPagesAdmin(setAdminCmsPages, opts);
        case 'notificationCampaigns':
          return subscribeNotificationCampaignsAdmin(setAdminCampaigns, opts);
        case 'activityLogs':
          return subscribeAdminActivityLogs(setAdminActivityLogs, opts);
        case 'rolePermissions':
          return subscribeRolePermissionsAdmin(setAdminRolePermissions, opts);
      }
    };

    // Attach newly needed listeners or re-attach only the listener whose limit expanded
    needed.forEach((key) => {
      const desiredLimit = adminLimits[key] ?? ADMIN_DEFAULT_LIMITS[key];
      const existing = activeMap[key];
      if (existing && existing.limit === desiredLimit) {
        return;
      }
      if (existing) {
        existing.unsub();
      }
      activeMap[key] = {
        limit: desiredLimit,
        unsub: subscribeByKey(key, desiredLimit),
      };
    });
  }, [verifiedAuthUid, isAdmin, showAdminDashboard, adminActiveSection, adminLimits]);

  // Run one-time non-destructive legacy event migration when admin opens dashboard (7-day persisted cooldown)
  useEffect(() => {
    if (!verifiedAuthUid || !isAdmin || !showAdminDashboard || legacyMigrationRanRef.current) {
      return;
    }
    const MIGRATION_KEY = 'shia_updates_legacy_ev_migration_v1_at';
    const MIGRATION_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
    try {
      const lastRun = Number(localStorage.getItem(MIGRATION_KEY) || '0');
      if (Number.isFinite(lastRun) && lastRun > 0 && Date.now() - lastRun < MIGRATION_COOLDOWN_MS) {
        legacyMigrationRanRef.current = true;
        return;
      }
    } catch {
      // Ignore storage errors
    }
    legacyMigrationRanRef.current = true;
    void migrateLegacyEventsToCanonicalCategories()
      .then(() => {
        try {
          localStorage.setItem(MIGRATION_KEY, String(Date.now()));
        } catch {
          // Ignore storage errors
        }
      })
      .catch(() => {
        // Allow retry if transient error
        legacyMigrationRanRef.current = false;
      });
  }, [verifiedAuthUid, isAdmin, showAdminDashboard]);

  // Effective Data (Live Firestore or Starter Preview when DB is not yet seeded by admin)
  const categories = useMemo(
    () => normalizeCategoryList(liveCategories.length > 0 ? liveCategories : INITIAL_CATEGORIES),
    [liveCategories]
  );
  const cities = liveCities.length > 0 ? liveCities : INITIAL_CITIES;
  const starterEvents = useMemo(() => buildStarterEvents(), []);
  const starterBanners = useMemo(() => buildStarterBanners(), []);
  const events = liveEvents.length > 0 ? liveEvents : starterEvents;
  const isDatabaseSeeded = liveCategories.length > 0 || liveCities.length > 0;
  const banners =
    liveBanners.length > 0 ? liveBanners : isDatabaseSeeded && bannersLoaded ? [] : starterBanners;
  const activeCommunityBusinesses = useMemo(
    () =>
      (publicBusinesses.length > 0 ? publicBusinesses : INITIAL_BUSINESS_PROFILES).filter(
        (b) => b.status === 'active'
      ),
    [publicBusinesses]
  );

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

  // Only auto-detect GPS on mount if user hasn't explicitly chosen a city (or saved GPS mode)
  useEffect(() => {
    try {
      const savedCity = localStorage.getItem(STORAGE_CITY_KEY);
      const savedMode = localStorage.getItem(STORAGE_LOCATION_MODE_KEY);
      if (savedMode === 'city' || (savedCity && savedMode !== 'gps')) {
        return;
      }
    } catch {
      // Ignore storage errors
    }
    handleDetectUserGps();
  }, [handleDetectUserGps]);

  const gpsNearestCity = useMemo(() => {
    if (!gpsCoords) return null;
    return matchNearestIndianCity(
      gpsCoords.lat,
      gpsCoords.lng,
      cities.map((c) => c.name)
    );
  }, [gpsCoords, cities]);

  const userLocation = useMemo<UserGeoLocation>(() => {
    if (locationMode === 'gps' && gpsCoords && gpsNearestCity) {
      return {
        lat: gpsCoords.lat,
        lng: gpsCoords.lng,
        source: 'gps',
        label: `${t.location.gpsActive} (${gpsNearestCity})`,
      };
    }
    const cityCoords = getCityCoordinates(selectedCity) || { lat: 19.076, lng: 72.8777 };
    return {
      lat: cityCoords.lat,
      lng: cityCoords.lng,
      source: 'city',
      label: selectedCity,
    };
  }, [locationMode, gpsCoords, gpsNearestCity, selectedCity, t.location.gpsActive]);

  const activeHeaderCityName =
    locationMode === 'gps' && gpsNearestCity ? gpsNearestCity : selectedCity || 'Mumbai';

  // Only events within selected radius of the user's current location can be viewed in feeds
  const radiusEvents = useMemo(() => {
    return events.filter((ev) => isEventWithinRadius(ev, userLocation, radiusKm));
  }, [events, userLocation, radiusKm]);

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

  useEffect(() => {
    if (!isVerifiedSignedIn) {
      setAttendedPrivateEvents([]);
      return;
    }
    const knownPublicOrOwnIds = new Set<string>();
    for (const ev of events) knownPublicOrOwnIds.add(ev.id);
    for (const ev of organizerEvents) knownPublicOrOwnIds.add(ev.id);
    const missingIds = Object.keys(userAttendanceDocs).filter((id) => !knownPublicOrOwnIds.has(id));
    if (missingIds.length === 0) {
      setAttendedPrivateEvents([]);
      return;
    }
    let cancelled = false;
    void fetchEventsByIds(missingIds).then((fetched) => {
      if (!cancelled) {
        setAttendedPrivateEvents(fetched);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isVerifiedSignedIn, events, organizerEvents, userAttendanceDocs]);

  const allUserActivityEvents = useMemo(() => {
    const byId = new Map<string, CommunityEvent>();
    for (const ev of events) byId.set(ev.id, ev);
    for (const ev of attendedPrivateEvents) byId.set(ev.id, ev);
    for (const ev of Object.values(invitedPrivateEvents)) byId.set(ev.id, ev);
    return Array.from(byId.values());
  }, [events, attendedPrivateEvents, invitedPrivateEvents]);

  const rolloverSourceEvents = useMemo(() => {
    const byId = new Map<string, CommunityEvent>();
    for (const ev of events) byId.set(ev.id, ev);
    for (const ev of organizerEvents) byId.set(ev.id, ev);
    for (const ev of adminEvents) byId.set(ev.id, ev);
    return Array.from(byId.values());
  }, [events, organizerEvents, adminEvents]);

  useEffect(() => {
    if (!authReady || !isVerifiedSignedIn || !firebaseUser || rolloverSourceEvents.length === 0) {
      return;
    }
    void processWeeklyRecurringEvents(
      rolloverSourceEvents,
      firebaseUser.uid,
      isAdmin,
      weeklyRolloverProcessedRef.current
    );
  }, [authReady, isVerifiedSignedIn, firebaseUser, isAdmin, rolloverSourceEvents]);

  useEffect(() => {
    if (userPrivateInfo && typeof userPrivateInfo.eventReminders === 'boolean') {
      setEventRemindersEnabled(userPrivateInfo.eventReminders);
      setStoredEventRemindersEnabled(userPrivateInfo.eventReminders);
    }
  }, [userPrivateInfo]);

  useEffect(() => {
    backfillRemindersForAttendances([...events, ...organizerEvents], userAttendanceMap);
    setScheduledReminderCount(getScheduledRemindersCount());
  }, [events, organizerEvents, userAttendanceMap]);

  useEffect(() => {
    const runCheck = () => {
      setDueReminderNotifs(evaluateDueEventReminders(eventRemindersEnabled, Date.now(), lang));
      setScheduledReminderCount(getScheduledRemindersCount());
    };
    runCheck();
    const timerId = window.setInterval(runCheck, 30_000);
    return () => window.clearInterval(timerId);
  }, [eventRemindersEnabled, userAttendanceMap, events, lang]);

  const handleToggleEventReminders = useCallback(
    async (next: boolean) => {
      setEventRemindersEnabled(next);
      setStoredEventRemindersEnabled(next);
      if (next && typeof Notification !== 'undefined' && Notification.permission === 'default') {
        try {
          await Notification.requestPermission();
        } catch {
          // Ignore Notification API permission errors
        }
      }
      setDueReminderNotifs(evaluateDueEventReminders(next, Date.now(), lang));
      setScheduledReminderCount(getScheduledRemindersCount());

      if (isVerifiedSignedIn && firebaseUser && userProfile) {
        const nextPrivate: UserPrivateInfo = {
          uid: firebaseUser.uid,
          email: userPrivateInfo?.email || firebaseUser.email || '',
          mobileNumber: userPrivateInfo?.mobileNumber || firebaseUser.phoneNumber || '',
          notificationsEnabled: userPrivateInfo?.notificationsEnabled ?? true,
          cityAlerts: userPrivateInfo?.cityAlerts ?? true,
          eventReminders: next,
          privacyShowProfileToOrganizers: userPrivateInfo?.privacyShowProfileToOrganizers ?? true,
          updatedAt: userPrivateInfo?.updatedAt || new Date(),
        };
        setUserPrivateInfo(nextPrivate);
        try {
          await createOrUpdateUserProfile(
            firebaseUser.uid,
            {
              displayName: userProfile.displayName,
              photoUrl: userProfile.photoUrl,
              city: userProfile.city,
              location: userProfile.location,
              preferredLanguage: userProfile.preferredLanguage,
              gender: userProfile.gender,
              dateOfBirth: userProfile.dateOfBirth,
              preferredAudience: userProfile.preferredAudience,
            },
            {
              email: nextPrivate.email,
              mobileNumber: nextPrivate.mobileNumber,
              notificationsEnabled: nextPrivate.notificationsEnabled,
              cityAlerts: nextPrivate.cityAlerts,
              eventReminders: next,
              privacyShowProfileToOrganizers: nextPrivate.privacyShowProfileToOrganizers,
            },
            false
          );
        } catch {
          // Non-fatal: local preference remains saved
        }
      }
    },
    [isVerifiedSignedIn, firebaseUser, userProfile, userPrivateInfo]
  );

  const eligibleNotifications = useMemo(() => {
    const privateEventIds = new Set<string>();
    for (const ev of organizerEvents) {
      if (isPrivateEvent(ev)) privateEventIds.add(ev.id);
    }
    for (const ev of attendedPrivateEvents) {
      if (isPrivateEvent(ev)) privateEventIds.add(ev.id);
    }
    for (const ev of Object.values(invitedPrivateEvents)) {
      if (isPrivateEvent(ev)) privateEventIds.add(ev.id);
    }
    for (const ev of adminEvents) {
      if (isPrivateEvent(ev)) privateEventIds.add(ev.id);
    }

    const serverEligible =
      isVerifiedSignedIn && firebaseUser
        ? notifications.filter((n) => {
            if (n.eventId && privateEventIds.has(n.eventId)) {
              return false;
            }
            if (n.targetUid === firebaseUser.uid) {
              return true;
            }
            if (!hasActiveAttendance) return false;
            const cityMatches =
              !n.city || n.city === 'All' || n.city.toLowerCase() === selectedCity.toLowerCase();
            if (!cityMatches) return false;
            if (n.eventId) {
              return attendingYesOrMaybeEventIds.has(n.eventId);
            }
            return true;
          })
        : [];
    return [...dueReminderNotifs, ...serverEligible];
  }, [
    isVerifiedSignedIn,
    firebaseUser,
    hasActiveAttendance,
    notifications,
    dueReminderNotifs,
    selectedCity,
    attendingYesOrMaybeEventIds,
    organizerEvents,
    attendedPrivateEvents,
    invitedPrivateEvents,
    adminEvents,
  ]);

  const mergedReadNotifIds = useMemo(
    () => new Set<string>([...readNotifIds, ...localReadReminderIds]),
    [readNotifIds, localReadReminderIds]
  );

  const unreadNotifCount = useMemo(() => {
    return eligibleNotifications.filter((n) => !mergedReadNotifIds.has(n.id)).length;
  }, [eligibleNotifications, mergedReadNotifIds]);

  useEffect(() => {
    setSeenActivityKeys(getSeenActivityKeys(firebaseUser?.uid));
  }, [firebaseUser?.uid]);

  const activityIndicator = useMemo(
    () =>
      computeActivityIndicator({
        isSignedIn: isVerifiedSignedIn,
        notifications: eligibleNotifications,
        readNotificationIds: mergedReadNotifIds,
        organizerEvents,
        userInteqalAnnouncements,
        pendingIncomingRequestIds: incomingContactRequests
          .filter((req) => req.status === 'pending')
          .map((req) => req.id),
        seenKeys: seenActivityKeys,
      }),
    [
      isVerifiedSignedIn,
      eligibleNotifications,
      mergedReadNotifIds,
      organizerEvents,
      userInteqalAnnouncements,
      incomingContactRequests,
      seenActivityKeys,
    ]
  );

  useEffect(() => {
    if (
      activeTab === 'profile' &&
      profileSubPage === 'activity' &&
      activityIndicator.color !== null &&
      activityIndicator.currentKeys.length > 0
    ) {
      const nextSeen = markActivityKeysSeen(firebaseUser?.uid, activityIndicator.currentKeys);
      setSeenActivityKeys(nextSeen);
    }
  }, [
    activeTab,
    profileSubPage,
    activityIndicator.color,
    activityIndicator.currentKeys,
    firebaseUser?.uid,
  ]);

  const categoryMap = useMemo(() => {
    const m: Record<string, EventCategory> = {};
    for (const c of categories) m[c.id] = c;
    return m;
  }, [categories]);

  // Resolve active full-page detail entities and keep them synchronized with live Firestore & offline viewed cache
  const activeSelectedEvent = useMemo(() => {
    if (detailRoute?.kind !== 'event') return null;
    const id = detailRoute.id;
    const candidate =
      events.find((e) => e.id === id) ||
      organizerEvents.find((e) => e.id === id) ||
      attendedPrivateEvents.find((e) => e.id === id) ||
      invitedPrivateEvents[id] ||
      adminEvents.find((e) => e.id === id) ||
      (directFetchedEvent?.id === id ? directFetchedEvent : null) ||
      (selectedEventSnapshot?.id === id ? selectedEventSnapshot : null) ||
      getViewedEventById(id);
    if (!candidate) return null;
    if (isPrivateEvent(candidate) && !isVerifiedSignedIn) {
      return null;
    }
    return candidate;
  }, [
    detailRoute,
    events,
    organizerEvents,
    attendedPrivateEvents,
    invitedPrivateEvents,
    adminEvents,
    directFetchedEvent,
    selectedEventSnapshot,
    isVerifiedSignedIn,
  ]);

  const activeSelectedInteqal = useMemo(() => {
    if (detailRoute?.kind !== 'inteqal') return null;
    const id = detailRoute.id;
    const candidate =
      inteqalAnnouncements.find((item) => item.id === id) ||
      userInteqalAnnouncements.find((item) => item.id === id) ||
      adminInteqalAnnouncements.find((item) => item.id === id) ||
      (directFetchedInteqal?.id === id ? directFetchedInteqal : null) ||
      (selectedInteqalSnapshot?.id === id ? selectedInteqalSnapshot : null) ||
      getViewedInteqalById(id);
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
      (selectedBannerSnapshot?.id === id ? selectedBannerSnapshot : null) ||
      getViewedBannerById(id)
    );
  }, [detailRoute, banners, userBanners, adminBanners, directFetchedBanner, selectedBannerSnapshot]);

  // Persist every viewed public listing locally so it reopens even without internet (never cache private events)
  useEffect(() => {
    if (activeSelectedEvent && !isPrivateEvent(activeSelectedEvent)) {
      saveViewedEvent(activeSelectedEvent);
    }
  }, [activeSelectedEvent]);

  useEffect(() => {
    if (activeSelectedInteqal) {
      saveViewedInteqal(activeSelectedInteqal);
    }
  }, [activeSelectedInteqal]);

  useEffect(() => {
    if (activeSelectedBanner) {
      saveViewedBanner(activeSelectedBanner);
    }
  }, [activeSelectedBanner]);

  useEffect(() => {
    if (!isOnline) {
      setPublicEventsLoaded(true);
      setBannersLoaded(true);
      setInteqalLoaded(true);
    }
  }, [isOnline]);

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
          if (!cancelled && found && (!isPrivateEvent(found) || isVerifiedSignedIn)) {
            setDirectFetchedEvent(found);
          }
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
    isVerifiedSignedIn,
    activeSelectedEvent,
    activeSelectedInteqal,
    activeSelectedBanner,
  ]);

  // Resolve Khaas Dawat private invite links strictly after verified sign-in
  useEffect(() => {
    if (!pendingInviteToken) {
      setResolvingInvite(false);
      return;
    }
    if (!authReady || !isVerifiedSignedIn) {
      setResolvingInvite(false);
      return;
    }
    let cancelled = false;
    setResolvingInvite(true);
    setInviteGateError(null);
    void resolveAndJoinPrivateInvite(pendingInviteToken)
      .then((ev) => {
        if (cancelled) return;
        setInvitedPrivateEvents((prev) => ({ ...prev, [ev.id]: ev }));
        setSelectedEventSnapshot(ev);
        setDirectFetchedEvent(ev);
        setPendingInviteToken(null);
        setInviteGateError(null);
        setDetailRoute({ kind: 'event', id: ev.id });
        try {
          window.history.replaceState(
            {
              view: 'detail',
              tab: activeTab,
              exploreCategory: exploreCategoryFilter,
              myEventsSubTab,
              detailKind: 'event',
              detailId: ev.id,
              fromInternalList: false,
            },
            '',
            buildDetailPath('event', ev.id)
          );
        } catch {
          // Ignore history restrictions
        }
        window.scrollTo({ top: 0, behavior: 'auto' });
      })
      .catch(() => {
        if (cancelled) return;
        setInviteGateError(t.privateInvite.invalidDefaultError);
      })
      .finally(() => {
        if (!cancelled) setResolvingInvite(false);
      });

    return () => {
      cancelled = true;
    };
  }, [pendingInviteToken, authReady, isVerifiedSignedIn, activeTab, exploreCategoryFilter, myEventsSubTab]);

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
        profileSubPage?: ProfileSubPage;
        exploreCategory?: string;
        myEventsSubTab?: MyEventsSubTab;
        scrollY?: number;
      } | null;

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

      const nextInviteToken = parsePrivateInviteTokenFromLocation(
        nextPath,
        window.location.search
      );
      setPendingInviteToken(nextInviteToken);
      if (nextInviteToken) {
        setInviteGateError(null);
      }

      isEventFormDirtyRef.current = false;
      setShowEventForm(false);
      setEditingEvent(null);
      setCreateEventInitialDate(undefined);
      setPendingEditEventId(null);
      setPendingEventSwitchState((prev) => {
        if (prev?.rawPhoto?.isObjectUrl && prev.rawPhoto.src) {
          URL.revokeObjectURL(prev.rawPhoto.src);
        }
        return null;
      });
      isBusinessAdDirtyRef.current = false;
      setShowBusinessAdPage(false);
      isSupportCommunityDirtyRef.current = false;
      setShowSupportCommunityPage(false);

      const nextRoute = nextInviteToken
        ? null
        : parseDetailRouteFromLocation(window.location.pathname, window.location.search);
      setDetailRoute(nextRoute);

      if (!nextRoute) {
        setSelectedEventSnapshot(null);
        setSelectedInteqalSnapshot(null);
        setSelectedBannerSnapshot(null);
        const isFormView = state?.view === 'inteqal_form';
        setShowInteqalForm(isFormView);
        if (!isFormView) {
          setEditingInteqal(null);
          setPendingInteqalStartStep(1);
          setPendingInteqalRawPhoto((prev) => {
            if (prev?.isObjectUrl && prev.src) {
              URL.revokeObjectURL(prev.src);
            }
            return null;
          });
        }
        setActiveTab(state?.tab ?? 'home');
        setProfileSubPage((state?.tab ?? 'home') === 'profile' ? state?.profileSubPage ?? 'main' : 'main');
        setExploreCategoryFilter(state?.exploreCategory ?? 'all');
        if (state?.myEventsSubTab) {
          setMyEventsSubTab(state.myEventsSubTab);
        } else if ((state?.tab ?? 'home') !== 'my-events') {
          setMyEventsSubTab('my-events');
        }
        pendingScrollRestoreRef.current = typeof state?.scrollY === 'number' ? state.scrollY : 0;
      } else {
        setShowInteqalForm(false);
        setEditingInteqal(null);
        setPendingInteqalStartStep(1);
        setPendingInteqalRawPhoto((prev) => {
          if (prev?.isObjectUrl && prev.src) {
            URL.revokeObjectURL(prev.src);
          }
          return null;
        });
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

  const activeInteqalAnnouncements = useMemo(
    () => inteqalAnnouncements.filter((item) => isInteqalPubliclyActive(item)),
    [inteqalAnnouncements]
  );

  const handleSelectInteqalById = useCallback(
    (inteqalId: string) => {
      const targetId = inteqalId.trim();
      if (!targetId) return;
      const found =
        inteqalAnnouncements.find((item) => item.id === targetId) ||
        userInteqalAnnouncements.find((item) => item.id === targetId) ||
        adminInteqalAnnouncements.find((item) => item.id === targetId);
      if (found) {
        handleOpenInteqalDetail(found);
        return;
      }
      setSelectedInteqalSnapshot(null);
      setDirectFetchedInteqal(null);
      openDetailRoute('inteqal', targetId);
    },
    [
      inteqalAnnouncements,
      userInteqalAnnouncements,
      adminInteqalAnnouncements,
      handleOpenInteqalDetail,
      openDetailRoute,
    ]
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

  const executeNavigateToTab = useCallback(
    (nextTab: MainTab, opts?: { exploreCategory?: string; myEventsSubTab?: MyEventsSubTab }) => {
      setPendingInviteToken(null);
      setInviteGateError(null);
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
          ? opts?.myEventsSubTab ?? (activeTab === 'my-events' ? myEventsSubTab : 'my-events')
          : 'my-events';

      const changedView =
        pendingInviteToken !== null ||
        detailRoute !== null ||
        showInteqalForm ||
        showEventForm ||
        showBusinessAdPage ||
        showSupportCommunityPage ||
        nextTab !== activeTab ||
        profileSubPage !== 'main' ||
        (nextTab === 'explore' && nextExploreCategory !== exploreCategoryFilter) ||
        (nextTab === 'my-events' && nextMyEventsSubTab !== myEventsSubTab);

      setExploreCategoryFilter(nextExploreCategory);
      setMyEventsSubTab(nextMyEventsSubTab);
      setProfileSubPage('main');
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
              profileSubPage: 'main',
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
      profileSubPage,
      pendingInviteToken,
      detailRoute,
      exploreCategoryFilter,
      myEventsSubTab,
      showInteqalForm,
      showEventForm,
      showBusinessAdPage,
      showSupportCommunityPage,
    ]
  );

  const handleProfileSubPageChange = useCallback(
    (next: ProfileSubPage) => {
      if (next === profileSubPage) return;
      if (next === 'activity' && activityIndicator.currentKeys.length > 0) {
        const nextSeen = markActivityKeysSeen(firebaseUser?.uid, activityIndicator.currentKeys);
        setSeenActivityKeys(nextSeen);
      }
      try {
        if (profileSubPage === 'main' && next !== 'main') {
          window.history.pushState(
            {
              view: 'list',
              tab: 'profile',
              profileSubPage: next,
              exploreCategory: exploreCategoryFilter,
              myEventsSubTab,
              fromInternalList: true,
              scrollY: 0,
            },
            '',
            '/'
          );
        } else {
          const existingState =
            window.history.state && typeof window.history.state === 'object'
              ? (window.history.state as Record<string, unknown>)
              : {};
          window.history.replaceState(
            {
              ...existingState,
              view: 'list',
              tab: 'profile',
              profileSubPage: next,
            },
            '',
            window.location.pathname + window.location.search
          );
        }
      } catch {
        // Ignore history API errors
      }
      setProfileSubPage(next);
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [
      profileSubPage,
      activityIndicator.currentKeys,
      firebaseUser?.uid,
      exploreCategoryFilter,
      myEventsSubTab,
    ]
  );

  const handleDismissContactPrivacyNotice = useCallback(() => {
    markContactPrivacyNoticeSeen(firebaseUser?.uid);
    setShowContactPrivacyNotice(false);
  }, [firebaseUser?.uid]);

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

  const handleRequireAuth = (mode?: 'login' | 'register' | unknown) => {
    setAuthError(null);
    setAuthInitialMode(mode === 'register' ? 'register' : 'login');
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
    try {
      localStorage.removeItem(STORAGE_AUTH_HINT_KEY);
    } catch {
      // Ignore storage errors
    }
    setGuestBypassWelcome(false);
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
    try {
      if (providerIds.includes('password')) {
        if (!currentUser.email || !passwordForReauth) {
          throw new Error(t.profileUi.enterPasswordError);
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
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code || '')
          : '';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        throw new Error(t.profileUi.wrongCurrentPassword);
      }
      if (code === 'auth/too-many-requests') {
        throw new Error(t.profileUi.tooManyAttempts);
      }
      if (code === 'auth/requires-recent-login') {
        throw new Error(t.profileUi.reloginToDelete);
      }
      if (code === 'auth/popup-closed-by-user') {
        throw new Error(t.profileUi.googleVerifyCancelled);
      }
      throw err;
    }

    try {
      localStorage.removeItem(STORAGE_AUTH_HINT_KEY);
    } catch {
      // Ignore storage errors
    }
    setGuestBypassWelcome(false);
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
        preferredAudience: 'all',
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
            preferredAudience: userProfile.preferredAudience || 'all',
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

  const handleChangeTextSize = (nextSize: AppTextSize) => {
    setTextSize(nextSize);
    const firestoreValue = appToFirestoreTextSize(nextSize);
    setUserProfile((prev) => (prev ? { ...prev, textSizePreference: firestoreValue } : prev));
    if (firebaseUser && isFirebaseUserVerified(firebaseUser)) {
      void updateUserDisplayPreferences(firebaseUser.uid, {
        textSizePreference: firestoreValue,
      });
    }
  };

  const handleChangeCalendarDigitMode = (nextMode: CalendarDigitMode) => {
    setCalendarDigitMode(nextMode);
    setUserProfile((prev) => (prev ? { ...prev, calendarDigitMode: nextMode } : prev));
    if (firebaseUser && isFirebaseUserVerified(firebaseUser)) {
      void updateUserDisplayPreferences(firebaseUser.uid, { calendarDigitMode: nextMode });
    }
  };

  const handleChangeCalendarShowHijri = (nextShow: boolean) => {
    setCalendarShowHijri(nextShow);
    setUserProfile((prev) => (prev ? { ...prev, calendarShowHijri: nextShow } : prev));
    if (firebaseUser && isFirebaseUserVerified(firebaseUser)) {
      void updateUserDisplayPreferences(firebaseUser.uid, { calendarShowHijri: nextShow });
    }
  };

  const handleChangeCity = async (
    nextCity: string,
    nextMode: 'city' | 'gps' = 'city'
  ) => {
    setSelectedCity(nextCity);
    setLocationMode(nextMode);
    setUserProfile((prev) => (prev ? { ...prev, city: nextCity } : prev));
    try {
      localStorage.setItem(STORAGE_CITY_KEY, nextCity);
      localStorage.setItem(STORAGE_LOCATION_MODE_KEY, nextMode);
    } catch {
      // Ignore storage errors
    }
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
            preferredAudience: userProfile.preferredAudience || 'all',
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
      setPendingEventSwitchState((prev) => {
        if (prev?.rawPhoto?.isObjectUrl && prev.rawPhoto.src) {
          URL.revokeObjectURL(prev.rawPhoto.src);
        }
        return null;
      });
      setPendingInteqalStartStep(1);
      setPendingInteqalRawPhoto((prev) => {
        if (prev?.isObjectUrl && prev.src) {
          URL.revokeObjectURL(prev.src);
        }
        return null;
      });
      setEditingEvent(null);
      setRepostSourceEvent(null);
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
    setRepostSourceEvent(null);
    setCreateEventInitialDate(undefined);
    setShowEventForm(true);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleRepostEvent = (ev: CommunityEvent) => {
    if (!isVerifiedSignedIn || !firebaseUser) {
      handleRequireAuth();
      return;
    }
    const canManage =
      isAdmin || ev.createdBy === firebaseUser.uid || ev.organizerId === firebaseUser.uid;
    if (!canManage) {
      setAuthError('Only the event organizer or an Admin can repost this event.');
      return;
    }

    setPendingCreateEventAfterAuth(false);
    setShowAdminDashboard(false);
    setShowInteqalForm(false);
    setEditingInteqal(null);
    setPendingEditEventId(null);
    isBusinessAdDirtyRef.current = false;
    setShowBusinessAdPage(false);
    isSupportCommunityDirtyRef.current = false;
    setShowSupportCommunityPage(false);

    if (detailRoute !== null) {
      setDetailRoute(null);
      setSelectedEventSnapshot(null);
      setSelectedInteqalSnapshot(null);
      setSelectedBannerSnapshot(null);
    }

    try {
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

    isEventFormDirtyRef.current = false;
    setEditingEvent(null);
    setRepostSourceEvent(ev);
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
    setRepostSourceEvent(null);
    setCreateEventInitialDate(undefined);
    setPendingEditEventId(null);
    setPendingEventSwitchState((prev) => {
      if (prev?.rawPhoto?.isObjectUrl && prev.rawPhoto.src) {
        URL.revokeObjectURL(prev.rawPhoto.src);
      }
      return null;
    });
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
    setShowAdminDashboard(false);
    setShowInteqalForm(false);
    setEditingInteqal(null);
    isEventFormDirtyRef.current = false;
    setShowEventForm(false);
    setEditingEvent(null);
    setRepostSourceEvent(null);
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
    setShowAdminDashboard(false);
    setShowInteqalForm(false);
    setEditingInteqal(null);
    isEventFormDirtyRef.current = false;
    setShowEventForm(false);
    setEditingEvent(null);
    setRepostSourceEvent(null);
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
    setRepostSourceEvent(null);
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
    setPendingInteqalStartStep(1);
    setPendingEventSwitchState((prev) => {
      if (prev?.rawPhoto?.isObjectUrl && prev.rawPhoto.src) {
        URL.revokeObjectURL(prev.rawPhoto.src);
      }
      return null;
    });
    setShowInteqalForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const clearPendingInteqalRawPhoto = useCallback((preserveObjectUrl?: string) => {
    setPendingInteqalStartStep(1);
    setPendingInteqalRawPhoto((prev) => {
      if (prev?.isObjectUrl && prev.src && prev.src !== preserveObjectUrl) {
        URL.revokeObjectURL(prev.src);
      }
      return null;
    });
  }, []);

  const clearPendingEventSwitchState = useCallback((preserveObjectUrl?: string) => {
    setPendingEventSwitchState((prev) => {
      if (
        prev?.rawPhoto?.isObjectUrl &&
        prev.rawPhoto.src &&
        prev.rawPhoto.src !== preserveObjectUrl
      ) {
        URL.revokeObjectURL(prev.rawPhoto.src);
      }
      return null;
    });
  }, []);

  const handleCloseInteqalForm = useCallback(() => {
    const state = window.history.state as { view?: string; fromInternalList?: boolean } | null;
    if (state?.view === 'inteqal_form' && state?.fromInternalList) {
      window.history.back();
      return;
    }
    setShowInteqalForm(false);
    setEditingInteqal(null);
    clearPendingInteqalRawPhoto();
  }, [clearPendingInteqalRawPhoto]);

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
    if (activeTab === 'profile' && profileSubPage !== 'main') {
      const state = window.history.state as {
        fromInternalList?: boolean;
        profileSubPage?: ProfileSubPage;
      } | null;
      if (state?.fromInternalList && state?.profileSubPage && state.profileSubPage !== 'main') {
        window.history.back();
        return;
      }
      setProfileSubPage('main');
      window.scrollTo({ top: 0, behavior: 'auto' });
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
    profileSubPage,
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
        profileSubPage,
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
      profileSubPage,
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

  const isVerifiedOrganizerUser = Boolean(
    userProfile?.isVerifiedOrganizer && userProfile?.isActive !== false
  );
  const resolvedDailySubmissionLimit =
    typeof userProfile?.dailySubmissionLimit === 'number' &&
    userProfile.dailySubmissionLimit >= 1
      ? userProfile.dailySubmissionLimit
      : 3;

  const truncatedAdminCollections = useMemo(() => {
    if (!showAdminDashboard || !isAdmin) return [];
    return getAdminCollectionsForSection(adminActiveSection)
      .filter((key) => {
        const limitVal = adminLimits[key] ?? ADMIN_DEFAULT_LIMITS[key];
        const rawCount = adminRawCounts[key] ?? 0;
        return rawCount >= limitVal;
      })
      .map((key) => ({
        key,
        label: ADMIN_COLLECTION_LABELS[key],
        limit: adminLimits[key] ?? ADMIN_DEFAULT_LIMITS[key],
      }));
  }, [showAdminDashboard, isAdmin, adminActiveSection, adminLimits, adminRawCounts]);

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
        expiredListingStats={expiredListingStats}
        listingReports={adminListingReports}
        moderationHistory={moderationHistory}
        hijriMonthStarts={hijriMonthStarts}
        shiaOccasionOverrides={shiaOccasionOverrides}
        appSettings={appSettings}
        initialSection={adminInitialSection}
        onActiveSectionChange={handleAdminSectionChange}
        truncatedCollections={truncatedAdminCollections}
        onLoadMoreCollection={handleLoadMoreAdminCollection}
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
          setAdminActiveSection('overview');
        }}
        onGoToHome={() => {
          setShowAdminDashboard(false);
          setAdminInitialSection('overview');
          setAdminActiveSection('overview');
          navigateToTab('home');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onLogout={() => {
          setShowAdminDashboard(false);
          setAdminInitialSection('overview');
          setAdminActiveSection('overview');
          void handleSignOut();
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
        onCleanupExpired={cleanupExpiredListingsAndMedia}
        onUpdateBanner={adminUpdateBanner}
        onCreateCommunityBanner={(input) => submitBusinessAdRequest(input, true).then(() => undefined)}
        onDeleteBanner={adminDeleteBanner}
        onUpdateUserRole={adminUpdateUserRole}
        onUpdateUserLimit={adminUpdateUserLimit}
        onToggleVerifiedOrganizer={adminSetUserVerifiedOrganizer}
        onUpdateInteqalStatus={adminUpdateInteqalStatus}
        onModerateInteqal={adminUpdateInteqalModeration}
        onDeleteInteqal={adminDeleteInteqalAnnouncement}
        onResolveListingReport={adminResolveListingReport}
        onSaveHijriMonthStart={(input) => adminSaveHijriMonthStart(input, firebaseUser.uid)}
        onDeleteHijriMonthStart={adminDeleteHijriMonthStart}
        onSaveShiaOccasion={(input) => adminSaveShiaOccasion(input, firebaseUser.uid)}
        onDeleteShiaOccasion={(occasion, isBuiltInDefault) =>
          adminDeleteShiaOccasion(occasion, firebaseUser.uid, isBuiltInDefault)
        }
        onBroadcastNotification={publishCityNotification}
        onSaveSettings={adminSaveAppSettings}
        onSaveOrganizer={async (input) => {
          await saveOrganizerAdmin(input);
        }}
        onToggleOrganizerVerified={async (org, verified) => {
          await adminSetOrganizerVerified(org, verified);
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

  const showHeaderSubBack = Boolean(pendingInviteToken) || !headerConfig.isHome;
  const showHeaderLocationPill = Boolean(
    !pendingInviteToken &&
      !showEventForm &&
      !showInteqalForm &&
      !showBusinessAdPage &&
      !showSupportCommunityPage &&
      detailRoute === null &&
      (activeTab === 'home' || activeTab === 'explore')
  );

  const offlineBannerNode = !isOnline ? (
    <div
      role="status"
      data-testid="offline-banner"
      className="bg-slate-800 border-b border-slate-700 text-bg px-3 py-1.5 text-xs font-medium flex items-center justify-center gap-2 text-center"
    >
      <Icon icon={WifiOff} size="sm" className="text-amber-300" />
      <span>{t.commonMisc.offlineBanner}</span>
    </div>
  ) : null;

  const isDesktopOverlayActive =
    showEventForm ||
    showBusinessAdPage ||
    showSupportCommunityPage ||
    detailRoute !== null ||
    showInteqalForm;

  const desktopActiveSection: DesktopNavActiveSection = isDesktopOverlayActive
    ? 'none'
    : activeTab === 'home'
    ? 'home'
    : activeTab === 'calendar'
    ? 'calendar'
    : activeTab === 'explore'
    ? 'explore'
    : activeTab === 'profile'
    ? profileSubPage === 'help'
      ? 'about'
      : 'profile'
    : 'none';

  const scrollToElementWhenReady = (elementId: string) => {
    window.setTimeout(() => {
      document.getElementById(elementId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  };

  const handleDesktopNavigatePrayer = () => {
    if (isDesktopOverlayActive || activeTab !== 'home') {
      navigateToTab('home');
      scrollToElementWhenReady('desktop-prayer-section');
    } else {
      document
        .getElementById('desktop-prayer-section')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleDesktopNavigateAbout = () => {
    requestLeaveActiveForm(() => {
      executeNavigateToTab('profile');
      handleProfileSubPageChange('help');
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDesktopNavigateContact = () => {
    if (activeTab === 'profile' && profileSubPage === 'help' && !isDesktopOverlayActive) {
      document
        .getElementById('contact-section')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      requestLeaveActiveForm(() => {
        executeNavigateToTab('profile');
        handleProfileSubPageChange('help');
      });
      scrollToElementWhenReady('contact-section');
    }
  };

  const appTree = (
    <div className="min-h-screen bg-bg text-text-primary pb-24 lg:pb-0 flex flex-col">
      <div className="sticky top-0 z-40">
        {offlineBannerNode}
        {mapsQuotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center shadow-sm">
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
          <div className="bg-amber-50 border-b border-amber-200 text-amber-950 px-4 py-2.5 text-xs md:text-sm flex items-center justify-center gap-3 shadow-sm">
            <span className="text-center">
              Daily database read quota reached. Showing cached and preview listings until quota resets tomorrow.
            </span>
            <button
              type="button"
              onClick={() => setDismissedFirestoreQuotaBanner(true)}
              aria-label={t.actions.close}
              className="p-1 rounded-lg hover:bg-amber-200/60 text-amber-900 cursor-pointer shrink-0"
            >
              <Icon icon={X} size="sm" />
            </button>
          </div>
        )}
        {/* Desktop-only Single-Row Portal Top Navigation */}
        <DesktopTopNav
          lang={lang}
          activeSection={desktopActiveSection}
          activeCityName={activeHeaderCityName}
          radiusKm={radiusKm}
          isSignedIn={isVerifiedSignedIn}
          userDisplayName={userProfile?.displayName || firebaseUser?.displayName || undefined}
          unreadNotifCount={unreadNotifCount}
          activityDotColor={activityIndicator.color}
          onNavigateHome={() => {
            navigateToTab('home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onNavigateCalendar={() => {
            navigateToTab('calendar');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onNavigatePrayer={handleDesktopNavigatePrayer}
          onNavigateAbout={handleDesktopNavigateAbout}
          onNavigateContact={handleDesktopNavigateContact}
          onNavigateSearch={() => {
            navigateToTab('explore');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenCityModal={() => setShowCityModal(true)}
          onOpenAddEvent={() => {
            if (showEventForm && !editingEvent) return;
            handleOpenCreateEvent();
          }}
          onNavigateNotifications={() => {
            requestLeaveActiveForm(() => {
              executeNavigateToTab('profile');
              handleProfileSubPageChange('activity');
            });
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onNavigateProfile={() => {
            navigateToTab('profile');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
        {/* Unified Top Bar (Mobile/Tablet preserved verbatim; hidden on desktop lg+) */}
        <header className="lg:hidden bg-bg/95 backdrop-blur-md border-b border-accent/35 shadow-[0_2px_10px_-6px_rgba(7,91,69,0.12)]">
        <div className="max-w-[1200px] mx-auto px-3 sm:px-6 min-h-14 sm:min-h-16 py-2 flex items-center justify-between gap-3">
          {/* Left: Home Logo OR Back Arrow + Dynamic Page Title */}
          <div className="min-h-[44px] min-w-0 flex items-center gap-1.5 sm:gap-2.5">
            {showHeaderSubBack && (
              <button
                type="button"
                onClick={
                  pendingInviteToken
                    ? () => {
                        setPendingInviteToken(null);
                        setInviteGateError(null);
                        navigateToTab('home');
                      }
                    : handleHeaderBack
                }
                aria-label={t.actions.back}
                title={t.actions.back}
                className="w-12 h-12 min-w-12 min-h-12 bg-transparent border-0 text-primary hover:bg-surface-subtle active:opacity-70 flex items-center justify-center cursor-pointer transition-colors shrink-0 -ml-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-xl"
              >
                <Icon icon={ArrowLeft} size="lg" />
              </button>
            )}

            {headerConfig.isHome && !pendingInviteToken ? (
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                title="Shia Updates"
                className="min-h-12 min-w-0 flex items-center gap-2 ds-topbar-title text-primary cursor-pointer"
              >
                <img
                  src="/assets/shia-updates-logo-green.webp"
                  alt="Shia Updates"
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg object-contain shrink-0"
                />
                <span className="truncate">Shia Updates</span>
              </button>
            ) : (
              <h1 className="ds-topbar-title text-primary truncate">
                {pendingInviteToken ? t.privateInvite.badge : headerConfig.title}
              </h1>
            )}
          </div>

          {/* Right: Location & Radius Pill (Home & Search only) + Detail ⋮ Menu */}
          <div className="min-h-[44px] flex items-center gap-2 shrink-0">
            {detailRoute?.kind === 'event' && activeSelectedEvent && (
              <EventHeaderMenu
                event={activeSelectedEvent}
                lang={lang}
                isSignedIn={isVerifiedSignedIn}
                onRequireSignIn={() => handleRequireAuth('login')}
                onSubmitReport={async (reason, details) => {
                  const res = await submitListingReport({
                    targetType: 'event',
                    targetId: activeSelectedEvent.id,
                    targetTitle: activeSelectedEvent.title,
                    targetCity: activeSelectedEvent.city,
                    reason,
                    details,
                    reporterName: userProfile?.displayName || firebaseUser?.displayName || undefined,
                  });
                  if (res.autoFlaggedForReview) {
                    setEventUpdateToast(t.report.autoReviewToast);
                  }
                  return {
                    autoFlagged: res.autoFlaggedForReview,
                    reportCount: res.reportCount,
                  };
                }}
              />
            )}

            {detailRoute?.kind === 'inteqal' && activeSelectedInteqal && (
              <InteqalHeaderMenu
                item={activeSelectedInteqal}
                lang={lang}
                isPublisher={Boolean(
                  isVerifiedSignedIn &&
                    (isAdmin || firebaseUser?.uid === activeSelectedInteqal.submittedByUid)
                )}
                isAdmin={isAdmin}
                isSignedIn={isVerifiedSignedIn}
                onEdit={handleEditInteqal}
                onDelete={handleDeleteInteqal}
                onRequireSignIn={() => handleRequireAuth('login')}
                onNotify={(msg) => setEventUpdateToast(msg)}
                onSubmitReport={async (reason, details) => {
                  const res = await submitListingReport({
                    targetType: 'inteqal',
                    targetId: activeSelectedInteqal.id,
                    targetTitle: activeSelectedInteqal.deceasedName,
                    targetCity: activeSelectedInteqal.city,
                    reason,
                    details,
                    reporterName: userProfile?.displayName || firebaseUser?.displayName || undefined,
                  });
                  if (res.autoFlaggedForReview) {
                    setEventUpdateToast(t.report.autoReviewToast);
                  }
                  return {
                    autoFlagged: res.autoFlaggedForReview,
                    reportCount: res.reportCount,
                  };
                }}
              />
            )}

            {showHeaderLocationPill && (
              <button
                type="button"
                onClick={() => setShowCityModal(true)}
                aria-label={`Location: ${activeHeaderCityName}, ${radiusKm} km`}
                className="min-h-[40px] max-w-[165px] sm:max-w-[220px] px-3 sm:px-3.5 py-1.5 rounded-full border border-accent/50 bg-surface hover:border-primary hover:bg-surface-subtle text-xs sm:text-sm font-semibold text-primary inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-[0_1px_4px_-2px_rgba(7,91,69,0.12)] whitespace-nowrap"
              >
                <Icon icon={MapPin} size="sm" className="sm:w-4 sm:h-4 text-accent" />
                <span className="truncate">{activeHeaderCityName}</span>
                <Icon icon={ChevronDown} size="sm" className="text-accent-ink" />
              </button>
            )}
          </div>
        </div>
      </header>
      </div>

      {firebaseUser && !isFirebaseUserVerified(firebaseUser) && (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-3">
          <div className="p-4 rounded-2xl bg-surface border border-accent/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs">
            <div className="flex items-start gap-3">
              <Icon icon={Mail} size="md" className="text-accent mt-0.5" />
              <div className="space-y-0.5">
                <div className="text-sm font-semibold text-text-primary">
                  {t.auth.verifyTitle} ({firebaseUser.email})
                </div>
                <p className="text-xs text-text-secondary">{t.auth.verifyMessage}</p>
                {verifyBannerMsg && (
                  <p className="text-xs font-medium text-primary pt-1">{verifyBannerMsg}</p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleRefreshVerification()}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-primary text-bg text-xs font-semibold hover:bg-primary-hover inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
              >
                <Icon icon={RefreshCw} size="sm" />
                <span>{t.auth.refreshVerify}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleResendVerification()}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-accent/45 bg-bg text-xs font-medium text-text-primary hover:bg-surface-subtle cursor-pointer whitespace-nowrap transition-colors"
              >
                {t.auth.resendVerify}
              </button>
            </div>
          </div>
        </div>
      )}

      {authError && (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-3">
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between">
            <span>{authError}</span>
            <button type="button" onClick={() => setAuthError(null)} className="cursor-pointer">
              <Icon icon={X} size="sm" />
            </button>
          </div>
        </div>
      )}

      {eventUpdateToast && (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-3">
          <div
            role="status"
            className="p-3.5 rounded-xl bg-surface border border-primary/35 text-sm font-medium text-primary flex items-center justify-between gap-3 shadow-xs"
          >
            <div className="flex items-center gap-2">
              <Icon icon={CheckCircle2} size="sm" className="text-primary" />
              <span>{eventUpdateToast}</span>
            </div>
            <button
              type="button"
              onClick={() => setEventUpdateToast(null)}
              aria-label={t.actions.close}
              className="cursor-pointer text-primary hover:opacity-75"
            >
              <Icon icon={X} size="sm" />
            </button>
          </div>
        </div>
      )}

      {isVerifiedSignedIn &&
        showContactPrivacyNotice &&
        !showEventForm &&
        !showInteqalForm &&
        !showAdminDashboard && (
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-3">
            <div
              role="status"
              className="p-3.5 sm:p-4 rounded-xl bg-surface border border-accent/55 text-xs sm:text-sm text-text-primary flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
            >
              <div className="flex items-start gap-2.5">
                <Icon icon={Lock} size="sm" className="text-primary mt-0.5" />
                <div>
                  <div className="font-bold text-primary">
                    {t.contactPrivacy.privacyUpdateTitle}
                  </div>
                  <p className="text-xs text-text-secondary leading-relaxed mt-0.5">
                    {t.contactPrivacy.privacyUpdateBody}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() => {
                    handleDismissContactPrivacyNotice();
                    requestLeaveActiveForm(() => {
                      executeNavigateToTab('profile');
                      setProfileSubPage('activity');
                    });
                  }}
                  className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary-hover cursor-pointer"
                >
                  {t.contactPrivacy.viewListings}
                </button>
                <button
                  type="button"
                  onClick={handleDismissContactPrivacyNotice}
                  className="px-3 py-1.5 rounded-lg border border-accent/45 bg-bg text-xs font-semibold text-text-primary hover:bg-surface-subtle cursor-pointer"
                >
                  {t.contactPrivacy.gotIt}
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-[1200px] lg:max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-6 sm:pt-5 sm:pb-8 overflow-x-clip">
        {showHeaderSubBack && (
          <div className="hidden lg:flex items-center justify-between gap-4 pb-4 mb-5 border-b border-border">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={
                  pendingInviteToken
                    ? () => {
                        setPendingInviteToken(null);
                        setInviteGateError(null);
                        navigateToTab('home');
                      }
                    : handleHeaderBack
                }
                aria-label={t.actions.back}
                className="h-9 px-3 rounded-xl border border-border bg-surface hover:border-primary/50 hover:text-primary text-sm font-semibold text-text-primary inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
              >
                <Icon icon={ArrowLeft} size="sm" />
                <span>{t.actions.back}</span>
              </button>
              <h1 className="font-heading text-xl font-bold text-primary truncate">
                {pendingInviteToken ? t.privateInvite.badge : headerConfig.title}
              </h1>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {detailRoute?.kind === 'event' && activeSelectedEvent && (
                <EventHeaderMenu
                  event={activeSelectedEvent}
                  lang={lang}
                  isSignedIn={isVerifiedSignedIn}
                  onRequireSignIn={() => handleRequireAuth('login')}
                  onSubmitReport={async (reason, details) => {
                    const res = await submitListingReport({
                      targetType: 'event',
                      targetId: activeSelectedEvent.id,
                      targetTitle: activeSelectedEvent.title,
                      targetCity: activeSelectedEvent.city,
                      reason,
                      details,
                      reporterName: userProfile?.displayName || firebaseUser?.displayName || undefined,
                    });
                    if (res.autoFlaggedForReview) {
                      setEventUpdateToast(t.report.autoReviewToast);
                    }
                    return {
                      autoFlagged: res.autoFlaggedForReview,
                      reportCount: res.reportCount,
                    };
                  }}
                />
              )}

              {detailRoute?.kind === 'inteqal' && activeSelectedInteqal && (
                <InteqalHeaderMenu
                  item={activeSelectedInteqal}
                  lang={lang}
                  isPublisher={Boolean(
                    isVerifiedSignedIn &&
                      (isAdmin || firebaseUser?.uid === activeSelectedInteqal.submittedByUid)
                  )}
                  isAdmin={isAdmin}
                  isSignedIn={isVerifiedSignedIn}
                  onEdit={handleEditInteqal}
                  onDelete={handleDeleteInteqal}
                  onRequireSignIn={() => handleRequireAuth('login')}
                  onNotify={(msg) => setEventUpdateToast(msg)}
                  onSubmitReport={async (reason, details) => {
                    const res = await submitListingReport({
                      targetType: 'inteqal',
                      targetId: activeSelectedInteqal.id,
                      targetTitle: activeSelectedInteqal.deceasedName,
                      targetCity: activeSelectedInteqal.city,
                      reason,
                      details,
                      reporterName: userProfile?.displayName || firebaseUser?.displayName || undefined,
                    });
                    if (res.autoFlaggedForReview) {
                      setEventUpdateToast(t.report.autoReviewToast);
                    }
                    return {
                      autoFlagged: res.autoFlaggedForReview,
                      reportCount: res.reportCount,
                    };
                  }}
                />
              )}
            </div>
          </div>
        )}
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
        {pendingInviteToken ? (
          !authReady || resolvingInvite ? (
            <div className="max-w-xl mx-auto bg-surface rounded-3xl border border-accent/40 p-10 sm:p-12 text-center space-y-3 shadow-xs">
              <Icon icon={Loader2} size="lg" className="animate-spin text-primary mx-auto" />
              <p className="text-sm font-medium text-text-primary">{t.privateInvite.verifying}</p>
            </div>
          ) : !isVerifiedSignedIn ? (
            <div className="max-w-xl mx-auto bg-surface rounded-3xl border border-accent/45 p-7 sm:p-10 text-center space-y-5 shadow-xs">
              <div className="ds-icon-box bg-text-primary text-bg mx-auto shadow-xs">
                <Icon icon={Lock} size="md" className="text-accent" />
              </div>
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-subtle border border-accent/40 text-xs font-bold text-accent-ink">
                  <Icon icon={Lock} size="sm" />
                  <span>{t.privateInvite.privateBadgeFull}</span>
                </span>
                <h1 className="text-xl sm:text-2xl font-bold text-primary pt-1">
                  {t.privateInvite.loginRequiredTitle}
                </h1>
                <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
                  {t.privateInvite.loginRequiredDesc}
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleRequireAuth('login')}
                  className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-bg text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Icon icon={LogIn} size="sm" />
                  <span>{t.auth.loginButton}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRequireAuth('register')}
                  className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-xl border border-accent/55 bg-bg hover:bg-surface-subtle text-sm font-semibold text-text-primary cursor-pointer transition-colors"
                >
                  {t.auth.registerButton}
                </button>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setPendingInviteToken(null);
                    setInviteGateError(null);
                    navigateToTab('home');
                  }}
                  className="text-xs font-semibold text-text-secondary hover:text-primary underline cursor-pointer"
                >
                  {t.privateInvite.backToHome}
                </button>
              </div>
            </div>
          ) : (
            <div className="max-w-xl mx-auto bg-surface rounded-3xl border border-accent/45 p-7 sm:p-10 text-center space-y-4 shadow-xs">
              <div className="ds-icon-box bg-danger-soft border border-danger/25 text-danger mx-auto">
                <Icon icon={Lock} size="md" />
              </div>
              <h1 className="text-lg sm:text-xl font-bold text-text-primary">
                {t.privateInvite.invalidTitle}
              </h1>
              <p className="text-sm text-text-secondary">
                {inviteGateError || t.privateInvite.invalidDefaultError}
              </p>
              <button
                type="button"
                onClick={() => {
                  setPendingInviteToken(null);
                  setInviteGateError(null);
                  navigateToTab('home');
                }}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Icon icon={ArrowLeft} size="sm" />
                <span>{t.privateInvite.backToHome}</span>
              </button>
            </div>
          )
        ) : detailRoute?.kind === 'event' ? (
          activeSelectedEvent ? (
            <EventDetailView
              event={activeSelectedEvent}
              category={categoryMap[activeSelectedEvent.categoryId]}
              allEvents={radiusEvents}
              categories={categories}
              lang={lang}
              hijriMonthStarts={hijriMonthStarts}
              userLocation={userLocation}
              locatingGps={locatingGps}
              onUseCurrentGps={handleDetectUserGps}
              isSignedIn={isVerifiedSignedIn}
              currentUid={firebaseUser?.uid}
              canManage={isAdmin}
              userRsvp={userAttendanceMap[activeSelectedEvent.id]}
              userAttendanceMap={userAttendanceMap}
              outgoingContactRequests={outgoingContactRequests}
              onOpenContactRequest={setContactRequestTarget}
              onSelectEvent={handleOpenEventDetail}
              onViewSimilarAll={(catId) => {
                setDetailRoute(null);
                navigateToTab('explore', { exploreCategory: catId });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onEditEvent={handleEditEvent}
              onDeleteEvent={handleDeleteEvent}
              onSelectInteqalById={handleSelectInteqalById}
              onToggleInviteLinkActive={async (eventId, active) => {
                const res = await setPrivateInviteLinkActive(eventId, active);
                const patch = (prev: CommunityEvent | null) =>
                  prev && prev.id === eventId
                    ? { ...prev, privateToken: res.token, inviteLinkActive: res.active }
                    : prev;
                setSelectedEventSnapshot(patch);
                setDirectFetchedEvent(patch);
                setInvitedPrivateEvents((prev) =>
                  prev[eventId]
                    ? {
                        ...prev,
                        [eventId]: {
                          ...prev[eventId],
                          privateToken: res.token,
                          inviteLinkActive: res.active,
                        },
                      }
                    : prev
                );
              }}
              onRegenerateInviteLink={async (eventId) => {
                const nextToken = await regeneratePrivateInviteLink(eventId);
                const patch = (prev: CommunityEvent | null) =>
                  prev && prev.id === eventId
                    ? { ...prev, privateToken: nextToken, inviteLinkActive: true }
                    : prev;
                setSelectedEventSnapshot(patch);
                setDirectFetchedEvent(patch);
                setInvitedPrivateEvents((prev) =>
                  prev[eventId]
                    ? {
                        ...prev,
                        [eventId]: {
                          ...prev[eventId],
                          privateToken: nextToken,
                          inviteLinkActive: true,
                        },
                      }
                    : prev
                );
                return nextToken;
              }}
              onSwitchVisibility={async (ev, nextVisibility) => {
                const nextToken =
                  nextVisibility === 'private'
                    ? ev.privateToken && ev.privateToken.length >= 16
                      ? ev.privateToken
                      : generatePrivateInviteToken()
                    : ev.privateToken;
                await saveCommunityEvent(
                  {
                    ...ev,
                    visibility: nextVisibility,
                    privateToken: nextToken,
                    inviteLinkActive: nextVisibility === 'private',
                  },
                  false
                );
                const nextModerationStatus: CommunityEvent['moderationStatus'] =
                  nextVisibility === 'private' ? 'private_live' : 'pending';
                const updated: CommunityEvent = {
                  ...ev,
                  visibility: nextVisibility,
                  privateToken: nextToken,
                  inviteLinkActive: nextVisibility === 'private',
                  moderationStatus: nextModerationStatus,
                };
                setSelectedEventSnapshot(updated);
                setDirectFetchedEvent(updated);
                setEventUpdateToast(
                  nextVisibility === 'public'
                    ? t.privateInvite.switchedToPublicToast
                    : t.privateInvite.switchedToPrivateToast
                );
              }}
              onSubmitAttendance={async (eventId, status) => {
                if (!firebaseUser || !isFirebaseUserVerified(firebaseUser)) return;
                const target =
                  events.find((e) => e.id === eventId) ||
                  organizerEvents.find((e) => e.id === eventId) ||
                  attendedPrivateEvents.find((e) => e.id === eventId) ||
                  invitedPrivateEvents[eventId] ||
                  activeSelectedEvent;
                if (!target) {
                  throw new Error(t.location.outsideRadiusTitle);
                }
                if (!isPrivateEvent(target) && !isEventWithinRadius(target, userLocation, radiusKm)) {
                  throw new Error(t.location.outsideRadiusTitle);
                }
                await submitEventAttendance(
                  eventId,
                  firebaseUser.uid,
                  status,
                  userProfile?.displayName || firebaseUser.displayName || undefined
                );
                syncReminderForAttendance(target, status, eventRemindersEnabled);
                if (
                  (status === 'yes' || status === 'maybe') &&
                  eventRemindersEnabled &&
                  typeof Notification !== 'undefined' &&
                  Notification.permission === 'default'
                ) {
                  void Notification.requestPermission().catch(() => undefined);
                }
                setDueReminderNotifs(evaluateDueEventReminders(eventRemindersEnabled, Date.now(), lang));
                setScheduledReminderCount(getScheduledRemindersCount());
              }}
              onSubmitReport={async (reason, details) => {
                const res = await submitListingReport({
                  targetType: 'event',
                  targetId: activeSelectedEvent.id,
                  targetTitle: activeSelectedEvent.title,
                  targetCity: activeSelectedEvent.city,
                  reason,
                  details,
                  reporterName: userProfile?.displayName || firebaseUser?.displayName || undefined,
                });
                if (res.autoFlaggedForReview) {
                  setEventUpdateToast(t.report.autoReviewToast);
                }
                return {
                  autoFlagged: res.autoFlaggedForReview,
                  reportCount: res.reportCount,
                };
              }}
              onRequireSignIn={handleRequireAuth}
            />
          ) : !publicEventsLoaded || !authReady || directLookupSettledKey !== activeLookupKey ? (
            <div className="max-w-4xl mx-auto bg-surface rounded-3xl border border-accent/40 p-12 text-center space-y-3 shadow-xs">
              <Icon icon={Loader2} size="lg" className="animate-spin text-primary mx-auto" />
              <p className="text-sm text-text-secondary">Loading event details...</p>
            </div>
          ) : (
            <div className="max-w-2xl mx-auto bg-surface rounded-3xl border border-accent/40 p-8 sm:p-10 text-center space-y-4 shadow-xs">
              <h1 className="text-xl font-bold text-primary">Event not found</h1>
              <p className="text-sm text-text-secondary">
                This event listing may have been removed or is not publicly visible.
              </p>
              <button
                type="button"
                onClick={handleDetailBack}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Icon icon={ArrowLeft} size="sm" />
                <span>{t.actions.back}</span>
              </button>
            </div>
          )
        ) : detailRoute?.kind === 'inteqal' ? (
          activeSelectedInteqal ? (
            <InteqalDetailView
              item={activeSelectedInteqal}
              lang={lang}
              hijriMonthStarts={hijriMonthStarts}
              isPublisher={Boolean(
                isVerifiedSignedIn &&
                  (isAdmin || firebaseUser?.uid === activeSelectedInteqal.submittedByUid)
              )}
              isAdmin={isAdmin}
              isSignedIn={isVerifiedSignedIn}
              outgoingContactRequests={outgoingContactRequests}
              onOpenContactRequest={setContactRequestTarget}
              onRequireSignIn={() => handleRequireAuth('login')}
            />
          ) : !inteqalLoaded || !authReady || directLookupSettledKey !== activeLookupKey ? (
            <div className="max-w-3xl mx-auto bg-surface rounded-3xl border border-accent/40 p-12 text-center space-y-3 shadow-xs">
              <Icon icon={Loader2} size="lg" className="animate-spin text-primary mx-auto" />
              <p className="text-sm text-text-secondary">Loading Inteqal details...</p>
            </div>
          ) : (
            <div className="max-w-2xl mx-auto bg-surface rounded-3xl border border-accent/40 p-8 sm:p-10 text-center space-y-4 shadow-xs">
              <h1 className="text-xl font-bold text-primary">Inteqal unavailable</h1>
              <p className="text-sm text-text-secondary">
                This Inteqal listing may have expired or is no longer publicly visible.
              </p>
              <button
                type="button"
                onClick={handleDetailBack}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Icon icon={ArrowLeft} size="sm" />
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
            <div className="max-w-4xl mx-auto bg-surface rounded-3xl border border-accent/40 p-12 text-center space-y-3 shadow-xs">
              <Icon icon={Loader2} size="lg" className="animate-spin text-primary mx-auto" />
              <p className="text-sm text-text-secondary">Loading announcement...</p>
            </div>
          ) : (
            <div className="max-w-2xl mx-auto bg-surface rounded-3xl border border-accent/40 p-8 sm:p-10 text-center space-y-4 shadow-xs">
              <h1 className="text-xl font-bold text-primary">Listing not found</h1>
              <p className="text-sm text-text-secondary">
                This community banner or business promotion is no longer active.
              </p>
              <button
                type="button"
                onClick={handleDetailBack}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Icon icon={ArrowLeft} size="sm" />
                <span>{t.actions.back}</span>
              </button>
            </div>
          )
        ) : showEventForm ? (
          pendingEditEventId && !editingEvent && isVerifiedSignedIn ? (
            <div className="max-w-4xl mx-auto bg-surface rounded-3xl border border-accent/40 p-12 text-center space-y-3 shadow-xs">
              <Icon icon={Loader2} size="lg" className="animate-spin text-primary mx-auto" />
              <p className="text-sm text-text-secondary">{t.commonMisc.loadingEventForEdit}</p>
            </div>
          ) : (
            <Suspense
              fallback={
                <div className="max-w-4xl mx-auto bg-surface rounded-3xl border border-accent/40 p-12 text-center shadow-xs">
                  <Icon icon={Loader2} size="lg" className="animate-spin text-primary mx-auto" />
                </div>
              }
            >
              <EventFormModal
              key={
                editingEvent
                  ? `edit-${editingEvent.id}`
                  : repostSourceEvent
                  ? `repost-${repostSourceEvent.id}`
                  : pendingEventSwitchState
                  ? `create-${pendingEventSwitchState.categoryId}`
                  : 'create'
              }
              lang={lang}
              uid={firebaseUser?.uid || ''}
              isSignedIn={isVerifiedSignedIn}
              defaultOrganizerName={userProfile?.displayName || firebaseUser?.displayName || ''}
              defaultCity={selectedCity}
              categories={categories}
              cities={cities}
              appSettings={appSettings}
              activeInteqalAnnouncements={activeInteqalAnnouncements}
              editingEvent={editingEvent}
              repostSourceEvent={repostSourceEvent}
              initialEventDate={createEventInitialDate}
              initialCategoryId={pendingEventSwitchState?.categoryId}
              initialRawPhoto={pendingEventSwitchState?.rawPhoto ?? null}
              isPrivilegedManager={isAdmin}
              isVerifiedOrganizer={isVerifiedOrganizerUser}
              isBlockedUser={Boolean(userProfile && userProfile.isActive === false && !isAdmin)}
              dailySubmissionCount={dailySubmissionCount}
              maxDailySubmissions={resolvedDailySubmissionLimit}
              onRequireSignIn={handleRequireAuth}
              onDirtyChange={handleEventFormDirtyChange}
              onClose={() => requestLeaveActiveForm(handleCloseEventForm)}
              onViewMyListings={() => {
                isEventFormDirtyRef.current = false;
                setShowEventForm(false);
                setEditingEvent(null);
                setRepostSourceEvent(null);
                setCreateEventInitialDate(undefined);
                setPendingEditEventId(null);
                clearPendingEventSwitchState();
                executeNavigateToTab('my-events', { myEventsSubTab: 'pending' });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onBackToHome={() => {
                isEventFormDirtyRef.current = false;
                setShowEventForm(false);
                setEditingEvent(null);
                setRepostSourceEvent(null);
                setCreateEventInitialDate(undefined);
                setPendingEditEventId(null);
                clearPendingEventSwitchState();
                executeNavigateToTab('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onDeleteEvent={handleDeleteEvent}
              onRedirectToInteqalForm={(rawPhoto) => {
                isEventFormDirtyRef.current = false;
                setShowEventForm(false);
                setEditingEvent(null);
                setRepostSourceEvent(null);
                setCreateEventInitialDate(undefined);
                setPendingEditEventId(null);
                clearPendingEventSwitchState(rawPhoto?.src);
                setShowAdminDashboard(false);
                setDetailRoute(null);
                setPendingInteqalStartStep(rawPhoto ? 2 : 1);
                setPendingInteqalRawPhoto((prev) => {
                  if (prev?.isObjectUrl && prev.src && prev.src !== rawPhoto?.src) {
                    URL.revokeObjectURL(prev.src);
                  }
                  return rawPhoto || null;
                });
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

                const isPrivatePayload = payload.visibility === 'private';
                const switchingPrivateToPublic = Boolean(
                  !isNew && editingEvent?.visibility === 'private' && !isPrivatePayload
                );
                const staysLiveApprovedEdit = Boolean(
                  !isNew &&
                    editingEvent?.status !== 'draft' &&
                    !switchingPrivateToPublic &&
                    (editingEvent?.moderationStatus === 'approved' ||
                      (editingEvent?.moderationStatus === 'private_live' && isPrivatePayload))
                );

                if (isNew) {
                  setEventUpdateToast(
                    payload.status === 'published'
                      ? isPrivatePayload
                        ? t.eventForm.privateLiveTitle
                        : isAdmin
                        ? t.commonMisc.eventPublishedAdminToast
                        : isVerifiedOrganizerUser
                        ? t.commonMisc.eventPendingVerifiedToast
                        : 'Your listing has been submitted for approval (Pending).'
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
                    const effectiveSubLabel = getEventSubcategoryLabel(payload);
                    void recordModerationHistory({
                      targetType: 'event',
                      targetId: savedId,
                      targetTitle: payload.title,
                      categoryLabel: effectiveSubLabel
                        ? `${payload.categoryName} · ${effectiveSubLabel}`
                        : payload.categoryName,
                      action: 'edited_details',
                      changesSummary: `Admin updated event details (${payload.categoryName}${effectiveSubLabel ? ` / ${effectiveSubLabel}` : ''}${deceasedNote}).`,
                      actorName: userProfile?.displayName || firebaseUser.displayName || undefined,
                    });
                  }
                  setEventUpdateToast(
                    payload.status === 'draft'
                      ? draftToastMessage
                      : staysLiveApprovedEdit
                      ? 'Your changes have been saved and are live.'
                      : 'Your listing has been updated and is pending approval.'
                  );
                }

                isEventFormDirtyRef.current = false;

                if (payload.status === 'draft') {
                  setShowEventForm(false);
                  setEditingEvent(null);
                  setRepostSourceEvent(null);
                  setCreateEventInitialDate(undefined);
                  setPendingEditEventId(null);
                  clearPendingEventSwitchState();
                  setMyEventsSubTab('draft');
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
                        myEventsSubTab: 'draft',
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

                if (!staysLiveApprovedEdit) {
                  // Keep EventFormModal mounted so it transitions cleanly to the Pending or Khaas Dawat Invite confirmation screen.
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  return;
                }

                setShowEventForm(false);
                setEditingEvent(null);
                setRepostSourceEvent(null);
                setCreateEventInitialDate(undefined);
                setPendingEditEventId(null);
                clearPendingEventSwitchState();

                const optimisticEvent: CommunityEvent = {
                  ...payload,
                  id: savedId,
                  yesCount: editingEvent?.yesCount ?? 0,
                  noCount: editingEvent?.noCount ?? 0,
                  maybeCount: editingEvent?.maybeCount ?? 0,
                  totalResponses: editingEvent?.totalResponses ?? 0,
                  moderationStatus: isPrivatePayload ? 'private_live' : 'approved',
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
                const existingLocal =
                  organizerEvents.find((e) => e.id === savedId) ||
                  liveEvents.find((e) => e.id === savedId) ||
                  adminEvents.find((e) => e.id === savedId);
                if (existingLocal) {
                  setDirectFetchedEvent(existingLocal);
                } else {
                  void fetchEventById(savedId).then((ev) => {
                    if (ev) setDirectFetchedEvent(ev);
                  });
                }
                window.scrollTo({ top: 0, behavior: 'auto' });
              }}
              />
            </Suspense>
          )
        ) : showInteqalForm ? (
          <Suspense
            fallback={
              <div className="max-w-4xl mx-auto bg-surface rounded-3xl border border-slate-300 p-12 text-center shadow-xs">
                <Icon icon={Loader2} size="lg" className="animate-spin text-mourning mx-auto" />
              </div>
            }
          >
            <InteqalAnnouncementForm
            lang={lang}
            isSignedIn={isVerifiedSignedIn}
            uid={firebaseUser?.uid || ''}
            cities={cities}
            categories={categories}
            defaultCity={selectedCity}
            defaultApplicantName={userProfile?.displayName || firebaseUser?.displayName || ''}
            defaultApplicantContact={userPrivateInfo?.mobileNumber || ''}
            editingAnnouncement={editingInteqal}
            initialStartStep={pendingInteqalStartStep}
            initialRawPhoto={pendingInteqalRawPhoto}
            canManageAll={isAdmin}
            isVerifiedOrganizer={isVerifiedOrganizerUser}
            dailySubmissionCount={dailySubmissionCount}
            maxDailySubmissions={resolvedDailySubmissionLimit}
            onBack={handleCloseInteqalForm}
            onSwitchToEventForm={(targetCategoryId, rawPhoto) => {
              setEditingInteqal(null);
              setShowInteqalForm(false);
              clearPendingInteqalRawPhoto(rawPhoto?.src);
              setPendingEditEventId(null);
              setEditingEvent(null);
              setRepostSourceEvent(null);
              setCreateEventInitialDate(undefined);
              setShowAdminDashboard(false);
              setDetailRoute(null);
              isEventFormDirtyRef.current = false;
              setPendingEventSwitchState({
                categoryId: targetCategoryId,
                rawPhoto: rawPhoto || null,
              });
              try {
                window.history.replaceState(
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
                // Ignore history errors
              }
              setShowEventForm(true);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onBrowseInteqalSection={() => {
              clearPendingInteqalRawPhoto();
              navigateToTab('explore', { exploreCategory: 'cat_intaqal' });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onViewMyListings={() => {
              setEditingInteqal(null);
              setShowInteqalForm(false);
              clearPendingInteqalRawPhoto();
              executeNavigateToTab('my-events', { myEventsSubTab: 'pending' });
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
              clearPendingInteqalRawPhoto();
              if (wasEdit) {
                setSelectedInteqalSnapshot(record);
                setDirectFetchedInteqal(record);
                if (isInteqalPubliclyActive(record)) {
                  setEventUpdateToast(t.commonMisc.inteqalUpdatedActiveToast);
                  navigateToTab('explore', { exploreCategory: 'cat_intaqal' });
                } else {
                  setEventUpdateToast(t.commonMisc.inteqalUpdatedExpiredToast);
                  setMyEventsSubTab('my-events');
                  navigateToTab('my-events');
                }
              } else {
                setRecentPublishedInteqalRef(record.paymentReference);
                if (record.moderationStatus === 'approved' && isVerifiedOrganizerUser && !isAdmin) {
                  setEventUpdateToast(t.commonMisc.inteqalAutoApprovedToast);
                }
                navigateToTab('explore', { exploreCategory: 'cat_intaqal' });
              }
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            />
          </Suspense>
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
            businesses={activeCommunityBusinesses}
            inteqalAnnouncements={inteqalAnnouncements}
            hijriMonthStarts={hijriMonthStarts}
            lang={lang}
            selectedCity={selectedCity}
            userLocation={userLocation}
            radiusKm={radiusKm}
            locatingGps={locatingGps}
            onUseCurrentGps={handleDetectUserGps}
            onOpenBusinessAd={handleOpenPromoteBusiness}
            audienceFilter={audienceFilter}
            userAttendanceMap={userAttendanceMap}
            currentUid={firebaseUser?.uid}
            onOpenContactRequest={setContactRequestTarget}
            onAudienceChange={setAudienceFilter}
            onSelectEvent={handleOpenEventDetail}
            onSelectInteqal={handleOpenInteqalDetail}
            onSelectInteqalById={handleSelectInteqalById}
            onBannerClick={handleBannerAdClick}
            onBrowseCategory={(catId) => {
              navigateToTab('explore', { exploreCategory: catId });
              window.scrollTo({ top: 0, behavior: 'auto' });
            }}
            onViewAllEvents={() => {
              navigateToTab('explore', { exploreCategory: 'all' });
              window.scrollTo({ top: 0, behavior: 'auto' });
            }}
          />
        ) : activeTab === 'explore' ? (
          <ExploreView
            events={events}
            categories={categories}
            cities={cities}
            inteqalAnnouncements={inteqalAnnouncements}
            hijriMonthStarts={hijriMonthStarts}
            lang={lang}
            userLocation={userLocation}
            isLoadingEvents={!publicEventsLoaded}
            initialCategoryId={exploreCategoryFilter}
            categoryFilter={exploreCategoryFilter}
            onCategoryFilterChange={handleExploreCategoryChange}
            userAttendanceMap={userAttendanceMap}
            currentUid={firebaseUser?.uid}
            onOpenContactRequest={setContactRequestTarget}
            recentPublishedInteqalRef={recentPublishedInteqalRef}
            onDismissPublishedBanner={() => setRecentPublishedInteqalRef(null)}
            onSelectEvent={handleOpenEventDetail}
            onSelectInteqal={handleOpenInteqalDetail}
            onSelectInteqalById={handleSelectInteqalById}
          />
        ) : activeTab === 'calendar' ? (
          <Suspense
            fallback={
              <div className="max-w-5xl mx-auto bg-surface rounded-3xl border border-accent/40 p-12 text-center shadow-xs">
                <Icon icon={Loader2} size="lg" className="animate-spin text-primary mx-auto" />
              </div>
            }
          >
            <CalendarView
            events={radiusEvents}
            categories={categories}
            inteqalAnnouncements={inteqalAnnouncements}
            hijriMonthStarts={hijriMonthStarts}
            shiaOccasionOverrides={shiaOccasionOverrides}
            hijriCacheMeta={hijriCacheMeta}
            isAdmin={isAdmin}
            lang={lang}
            userLocation={userLocation}
            radiusKm={radiusKm}
            userAttendanceMap={userAttendanceMap}
            currentUid={firebaseUser?.uid}
            onOpenContactRequest={setContactRequestTarget}
            viewDate={calendarViewDate}
            onViewDateChange={setCalendarViewDate}
            selectedDate={calendarSelectedDate}
            onSelectedDateChange={setCalendarSelectedDate}
            categoryFilter={calendarCategoryFilter}
            onCategoryFilterChange={setCalendarCategoryFilter}
            digitMode={calendarDigitMode}
            onDigitModeChange={handleChangeCalendarDigitMode}
            showHijri={calendarShowHijri}
            onShowHijriChange={handleChangeCalendarShowHijri}
            onSelectEvent={handleOpenEventDetail}
            onSelectInteqal={handleOpenInteqalDetail}
            onSelectInteqalById={handleSelectInteqalById}
            onOpenAdminCalendar={() => {
              setAdminInitialSection('hijriCalendar');
              setAdminActiveSection('hijriCalendar');
              setShowAdminDashboard(true);
            }}
            />
          </Suspense>
        ) : activeTab === 'my-events' ? (
          <MyEventsView
            events={allUserActivityEvents}
            organizerEvents={organizerEvents}
            userInteqalAnnouncements={userInteqalAnnouncements}
            userBanners={userBanners}
            categories={categories}
            hijriMonthStarts={hijriMonthStarts}
            lang={lang}
            userLocation={userLocation}
            isSignedIn={isVerifiedSignedIn}
            currentUid={firebaseUser?.uid}
            isAdmin={isAdmin}
            userAttendanceMap={userAttendanceMap}
            onOpenContactRequest={setContactRequestTarget}
            subTab={myEventsSubTab}
            onSubTabChange={handleMyEventsSubTabChange}
            onSelectEvent={handleOpenEventDetail}
            onRepostEvent={handleRepostEvent}
            onSelectInteqal={handleOpenInteqalDetail}
            onSelectInteqalById={handleSelectInteqalById}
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
            authProviderIds={firebaseUser?.providerData.map((p) => p.providerId) || []}
            userPhoto={firebaseUser?.photoURL || undefined}
            profile={userProfile}
            privateInfo={userPrivateInfo}
            cities={cities}
            selectedCity={selectedCity}
            subPage={profileSubPage}
            onChangeSubPage={handleProfileSubPageChange}
            activityIndicator={activityIndicator}
            events={allUserActivityEvents}
            userListings={organizerEvents}
            userInteqalAnnouncements={userInteqalAnnouncements}
            userBanners={userBanners}
            categories={categories}
            hijriMonthStarts={hijriMonthStarts}
            userLocation={userLocation}
            userAttendanceMap={userAttendanceMap}
            pendingApprovalCount={
              isAdmin
                ? adminEvents.filter(
                    (e) => e.status !== 'draft' && e.moderationStatus === 'pending'
                  ).length
                : 0
            }
            notifications={eligibleNotifications}
            readNotificationIds={mergedReadNotifIds}
            incomingContactRequests={incomingContactRequests}
            outgoingContactRequests={outgoingContactRequests}
            onReplyContactRequest={replyToContactRequest}
            showContactPrivacyNotice={showContactPrivacyNotice}
            onDismissContactPrivacyNotice={handleDismissContactPrivacyNotice}
            eventRemindersEnabled={eventRemindersEnabled}
            scheduledReminderCount={scheduledReminderCount}
            onToggleEventReminders={handleToggleEventReminders}
            onMarkNotificationRead={(id) => {
              if (id.startsWith('rem_')) {
                markLocalReminderRead(id);
                setLocalReadReminderIds(getStoredLocalReadReminderIds());
                return;
              }
              if (isVerifiedSignedIn && firebaseUser) void markNotificationRead(firebaseUser.uid, id);
            }}
            onMarkAllNotificationsRead={() => {
              let touchedLocal = false;
              for (const n of eligibleNotifications) {
                if (mergedReadNotifIds.has(n.id)) continue;
                if (n.id.startsWith('rem_')) {
                  markLocalReminderRead(n.id);
                  touchedLocal = true;
                } else if (isVerifiedSignedIn && firebaseUser) {
                  void markNotificationRead(firebaseUser.uid, n.id);
                }
              }
              if (touchedLocal) {
                setLocalReadReminderIds(getStoredLocalReadReminderIds());
              }
              if (activityIndicator.currentKeys.length > 0) {
                const nextSeen = markActivityKeysSeen(firebaseUser?.uid, activityIndicator.currentKeys);
                setSeenActivityKeys(nextSeen);
              }
            }}
            textSize={textSize}
            onChangeTextSize={handleChangeTextSize}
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
              setAudienceFilter(prof.preferredAudience || 'all');
            }}
            onResendVerification={handleResendVerification}
            onRefreshVerification={handleRefreshVerification}
            onUpdateAuthEmail={handleUpdateAuthEmail}
            onSignIn={handleRequireAuth}
            onSignOut={handleSignOut}
            onDeleteAccount={handleDeleteAccount}
            onOpenDonation={handleOpenSupportCommunity}
            onOpenBusinessAd={handleOpenPromoteBusiness}
            onOpenAdminPanel={() => {
              setAdminInitialSection('overview');
              setAdminActiveSection('overview');
              setShowAdminDashboard(true);
            }}
            onSelectEvent={handleOpenEventDetail}
            onRepostEvent={handleRepostEvent}
            onSelectInteqal={handleOpenInteqalDetail}
            onSelectInteqalById={handleSelectInteqalById}
            supportEmail={adminPlatformSettings.supportEmail}
            cmsPages={adminCmsPages}
          />
        )}
        </div>
      </main>

      {/* Desktop-only Community Portal Footer */}
      <DesktopFooter
        lang={lang}
        activeCityName={activeHeaderCityName}
        supportEmail={adminPlatformSettings.supportEmail}
        onNavigateHome={() => {
          navigateToTab('home');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onNavigateCalendar={() => {
          navigateToTab('calendar');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onNavigateSearch={() => {
          navigateToTab('explore');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onNavigatePrayer={handleDesktopNavigatePrayer}
        onNavigateInteqal={() => {
          navigateToTab('explore', { exploreCategory: 'cat_intaqal' });
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenAddEvent={() => {
          if (showEventForm && !editingEvent) return;
          handleOpenCreateEvent();
        }}
        onOpenPromoteBusiness={handleOpenPromoteBusiness}
        onOpenDonate={handleOpenSupportCommunity}
        onNavigateAbout={handleDesktopNavigateAbout}
        onNavigateContact={handleDesktopNavigateContact}
      />

      {/* Unified Fixed Bottom Navigation Bar (Mobile & Tablet preserved verbatim; hidden on desktop lg+) */}
      <nav
        aria-label="Primary Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-bg/95 backdrop-blur-md border-t border-accent/40 shadow-[0_-4px_16px_-6px_rgba(7,91,69,0.14)]"
      >
        <div className="max-w-[1200px] mx-auto px-1 sm:px-6 grid grid-cols-5 min-h-[4rem] items-stretch">
          {/* 1. Home */}
          {(() => {
            const active =
              !showEventForm &&
              !showBusinessAdPage &&
              !showSupportCommunityPage &&
              detailRoute === null &&
              !showInteqalForm &&
              activeTab === 'home';
            return (
              <button
                type="button"
                data-compact-icon="true"
                onClick={() => navigateToTab('home')}
                className={`relative min-h-[48px] py-1.5 px-1 min-w-0 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                  active
                    ? 'text-primary font-semibold bg-primary/6'
                    : 'text-text-secondary hover:text-text-primary font-medium'
                }`}
              >
                {active && (
                  <span
                    className="absolute top-0 inset-x-3 h-[2.5px] rounded-b-full bg-accent"
                    aria-hidden="true"
                  />
                )}
                <Icon icon={Home} size="lg" />
                <span className="text-xs leading-tight tracking-tight text-center truncate max-w-full">
                  {t.nav.home}
                </span>
              </button>
            );
          })()}

          {/* 2. Calendar */}
          {(() => {
            const active =
              !showEventForm &&
              !showBusinessAdPage &&
              !showSupportCommunityPage &&
              detailRoute === null &&
              !showInteqalForm &&
              activeTab === 'calendar';
            return (
              <button
                type="button"
                data-compact-icon="true"
                onClick={() => navigateToTab('calendar')}
                className={`relative min-h-[48px] py-1.5 px-1 min-w-0 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                  active
                    ? 'text-primary font-semibold bg-primary/6'
                    : 'text-text-secondary hover:text-text-primary font-medium'
                }`}
              >
                {active && (
                  <span
                    className="absolute top-0 inset-x-3 h-[2.5px] rounded-b-full bg-accent"
                    aria-hidden="true"
                  />
                )}
                <Icon icon={Calendar} size="lg" />
                <span className="text-xs leading-tight tracking-tight text-center truncate max-w-full">
                  {t.nav.calendar}
                </span>
              </button>
            );
          })()}

          {/* 3. Center Raised "+" Add Event Button */}
          <div className="flex flex-col items-center justify-center pb-1">
            <button
              type="button"
              data-compact-icon="true"
              aria-label="Add Event"
              title="Add Event"
              onClick={() => {
                if (showEventForm && !editingEvent) return;
                handleOpenCreateEvent();
              }}
              className="group flex flex-col items-center justify-center cursor-pointer focus:outline-none"
            >
              <span
                className={`-mt-4 w-12 h-12 rounded-2xl bg-primary group-hover:bg-primary-hover border-2 border-accent text-white shadow-md flex items-center justify-center transition-transform group-active:scale-95 ${
                  showEventForm ? 'ring-2 ring-accent/45' : ''
                }`}
              >
                <Icon icon={Plus} size="lg" />
              </span>
              <span className="mt-0.5 text-xs leading-tight font-semibold text-primary tracking-tight">
                Add
              </span>
            </button>
          </div>

          {/* 4. Search */}
          {(() => {
            const active =
              !showEventForm &&
              !showBusinessAdPage &&
              !showSupportCommunityPage &&
              detailRoute === null &&
              !showInteqalForm &&
              activeTab === 'explore';
            return (
              <button
                type="button"
                data-compact-icon="true"
                onClick={() => navigateToTab('explore')}
                className={`relative min-h-[48px] py-1.5 px-1 min-w-0 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                  active
                    ? 'text-primary font-semibold bg-primary/6'
                    : 'text-text-secondary hover:text-text-primary font-medium'
                }`}
              >
                {active && (
                  <span
                    className="absolute top-0 inset-x-3 h-[2.5px] rounded-b-full bg-accent"
                    aria-hidden="true"
                  />
                )}
                <Icon icon={Search} size="lg" />
                <span className="text-xs leading-tight tracking-tight text-center truncate max-w-full">
                  {t.nav.explore}
                </span>
              </button>
            );
          })()}

          {/* 5. Profile (with Color-Coded Activity Dot: Green Approved / Red Rejected / Maroon Reminder) */}
          {(() => {
            const active =
              !showEventForm &&
              !showBusinessAdPage &&
              !showSupportCommunityPage &&
              detailRoute === null &&
              !showInteqalForm &&
              activeTab === 'profile';
            const dotColorClass =
              activityIndicator.color === 'red'
                ? 'bg-red-500'
                : activityIndicator.color === 'maroon'
                ? 'bg-maroon'
                : activityIndicator.color === 'green'
                ? 'bg-emerald-600'
                : null;
            return (
              <button
                type="button"
                data-compact-icon="true"
                aria-label={
                  activityIndicator.color !== null
                    ? `${t.nav.profile} (${unreadNotifCount > 0 ? `${unreadNotifCount} ` : ''}new activity)`
                    : t.nav.profile
                }
                onClick={() => navigateToTab('profile')}
                className={`relative min-h-[48px] py-1.5 px-1 min-w-0 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                  active
                    ? 'text-primary font-semibold bg-primary/6'
                    : 'text-text-secondary hover:text-text-primary font-medium'
                }`}
              >
                {active && (
                  <span
                    className="absolute top-0 inset-x-3 h-[2.5px] rounded-b-full bg-accent"
                    aria-hidden="true"
                  />
                )}
                <span className="relative inline-flex items-center justify-center">
                  <Icon icon={UserIcon} size="lg" />
                  {dotColorClass && (
                    <span
                      data-testid="profile-unread-dot"
                      className={`absolute -top-0.5 -right-1 w-2.5 h-2.5 rounded-full ${dotColorClass} ring-2 ring-bg`}
                      aria-hidden="true"
                    />
                  )}
                </span>
                <span className="text-xs leading-tight tracking-tight text-center truncate max-w-full">
                  {t.nav.profile}
                </span>
              </button>
            );
          })()}
        </div>
      </nav>

      <PWAInstallPrompt
        lang={lang}
        hidden={Boolean(
          showEventForm ||
            showInteqalForm ||
            showBusinessAdPage ||
            showSupportCommunityPage ||
            showOnboarding ||
            showAuthModal ||
            showCityModal ||
            contactRequestTarget
        )}
      />

      {/* Modals */}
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
          locationMode={locationMode}
          gpsCityName={gpsNearestCity}
          radiusKm={radiusKm}
          lang={lang}
          onSelectCity={(city) => void handleChangeCity(city, 'city')}
          onApplyLocation={({ city, useGps, gpsCoords: detectedCoords, radiusKm: nextRadius }) => {
            const clampedRadius = Math.min(200, Math.max(10, Math.round(nextRadius)));
            setRadiusKm(clampedRadius);
            if (useGps) {
              if (detectedCoords) {
                setGpsCoords(detectedCoords);
              }
              void handleChangeCity(city, 'gps');
            } else {
              void handleChangeCity(city, 'city');
            }
          }}
          onClose={() => setShowCityModal(false)}
        />
      )}
      {pendingLeaveAction && (
        <div
          className="fixed inset-0 z-50 bg-primary-deep/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPendingLeaveAction(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="discard-event-title"
            className="bg-surface w-full max-w-md rounded-2xl border border-accent/50 shadow-2xl p-5 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h2 id="discard-event-title" className="text-lg font-bold text-primary">
                Discard unsaved changes?
              </h2>
              <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
                You have unsaved details in this form. Leaving now will discard your changes.
              </p>
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPendingLeaveAction(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-accent/45 bg-bg text-sm font-semibold text-text-primary hover:bg-surface-subtle cursor-pointer transition-colors"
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

      <ContactRequestModal
        isOpen={Boolean(contactRequestTarget)}
        target={contactRequestTarget}
        isSignedIn={isVerifiedSignedIn}
        defaultSenderName={userProfile?.displayName || firebaseUser?.displayName || ''}
        existingRequests={outgoingContactRequests}
        onRequireSignIn={() => {
          setContactRequestTarget(null);
          handleRequireAuth('login');
        }}
        onClose={() => setContactRequestTarget(null)}
        lang={lang}
      />
    </div>
  );

  const showWelcomeScreen =
    !firebaseUser &&
    !guestBypassWelcome &&
    !pendingInviteToken &&
    detailRoute === null &&
    !showEventForm &&
    !showBusinessAdPage &&
    !showSupportCommunityPage &&
    !showInteqalForm &&
    (authReady || !authHintLoggedIn);

  const welcomeView = showWelcomeScreen ? (
    <WelcomeScreen
      lang={lang}
      onLogin={() => handleRequireAuth('login')}
      onSignUp={() => handleRequireAuth('register')}
      onBrowseAsGuest={() => {
        setGuestBypassWelcome(true);
        setActiveTab('home');
      }}
    />
  ) : null;

  const authModalOverlay = showAuthModal ? (
    <AuthModal
      key={authInitialMode}
      lang={lang}
      defaultCity={selectedCity}
      cities={cities}
      initialMode={authInitialMode}
      onScreenChange={setAuthScreenMode}
      onBrowseAsGuest={() => {
        setShowAuthModal(false);
        setAuthScreenMode('login');
        setPendingCreateEventAfterAuth(false);
        setGuestBypassWelcome(true);
        setActiveTab('home');
      }}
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
  ) : null;

  const mainContent = (
    <>
      {(adminDashboardView || welcomeView) && offlineBannerNode && (
        <div className="sticky top-0 z-50">{offlineBannerNode}</div>
      )}
      <Suspense
        fallback={
          <div className="min-h-screen bg-bg flex items-center justify-center p-6">
            <Icon icon={Loader2} size="lg" className="animate-spin text-primary" />
          </div>
        }
      >
        {adminDashboardView || welcomeView || appTree}
      </Suspense>
      {authModalOverlay}
    </>
  );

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
