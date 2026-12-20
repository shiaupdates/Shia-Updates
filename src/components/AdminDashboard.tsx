import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Bell,
  Building2,
  Calendar,
  ChevronRight,
  Clock,
  CreditCard,
  ExternalLink,
  Eye,
  FileText,
  Flag,
  Globe2,
  HeartHandshake,
  History,
  Home,
  Image as ImageIcon,
  LayoutDashboard,
  Link2,
  Lock,
  LogOut,
  MapPin,
  Menu,
  Mic,
  MoonStar,
  Package,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Store,
  Tags,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type {
  AdminActivityLogRecord,
  AdminCmsPageRecord,
  AdminManagedPlatformSettings,
  AdminModulePermissionKey,
  AdminNotificationCampaign,
  AdminPanelRole,
  AdminRoleRecord,
  AppSettings,
  BusinessProfile,
  BusinessPromotionListing,
  BusinessPromotionPackage,
  BusinessPromotionPaymentRecord,
  BusinessPromotionPricingRule,
  BusinessStatus,
  CityItem,
  CleanupExpiredResult,
  CommunityEvent,
  DonationCampaign,
  DonationRecord,
  EventCategory,
  EventSubcategory,
  ExpiredListingStat,
  ExtendedPaymentMethod,
  HijriMonthStartRecord,
  InteqalAnnouncement,
  LanguageCode,
  ListingReport,
  ModerationHistoryEntry,
  OrganizerProfile,
  PaymentTransactionRecord,
  PreacherProfile,
  PricingRuleRecord,
  PromotionApprovalStatus,
  PromotionPlacementOption,
  PromotionalBanner,
  RolePermissionMatrixRecord,
  ShiaOccasionItem,
  TransactionStatus,
  UserProfile,
  WorldwideLocationNode,
} from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import { resolveEffectiveAdminRole } from '../data/adminSeedData';
import {
  addDaysToDateStr,
  getTodayDateStr,
  sanitizeExternalBannerUrl,
} from '../utils/formatters';
import { isEventEnded } from '../utils/eventExpiry';
import { getIstTodayDateStr } from '../utils/eventDateValidation';
import {
  formatIstDateTimeLabel,
  getInteqalExpiryMs,
  getInteqalLifecycleState,
} from '../utils/inteqalExpiry';
import {
  extractInteqalDeceasedInfo,
  getDeceasedGenderLabel,
  resolveInteqalCardImage,
} from '../utils/deceasedPerson';
import {
  fetchPrivateContactsMap,
  migrateLegacyListingsContactPrivacy,
} from '../services/firestoreService';
import {
  getContactVisibilityLabel,
  normalizeContactVisibility,
} from '../utils/contactPrivacy';
import { UniversalImageUploader } from './UniversalImageUploader';
import { HijriAdminSection } from './HijriAdminSection';
import { AdminOverviewSection } from './admin/AdminOverviewSection';
import { AdminEventsSection, type EventFilterTab } from './admin/AdminEventsSection';
import {
  AdminActivitySection,
  AdminCategoriesSection,
} from './admin/AdminCategoriesActivitySection';
import {
  AdminOrganizersSection,
  AdminPreachersSection,
  AdminUsersDirectorySection,
} from './admin/AdminUsersOrganizersSection';
import { AdminLocationsMapSection } from './admin/AdminLocationsMapSection';
import {
  AdminMasterFinancialDashboard,
  AdminPaymentsSection,
  AdminPricingSection,
  AdminRevenueReportsSection,
} from './admin/AdminFinanceSection';
import {
  AdminBusinessPromotionSection,
  type BusinessPromotionTab,
} from './admin/AdminBusinessPromotionSection';
import {
  AdminDonationsSection,
  type DonationSectionTab,
} from './admin/AdminDonationsSection';
import {
  AdminActivityLogsSection,
  AdminCmsSection,
  AdminNotificationsSection,
  AdminRolesSecuritySection,
  AdminSettingsSection,
} from './admin/AdminOperationsSection';
import { AdminReportsSection } from './admin/AdminReportsSection';
import {
  canRoleAccessModule,
  StatusIndicator,
  type FullAdminSection,
} from './admin/AdminShared';
import { DeleteConfirmationDialog } from './DeleteConfirmationDialog';

export type AdminSection =
  | FullAdminSection
  | 'banners'
  | 'cities'
  | 'donations'
  | 'pending_approvals'
  | 'listing_mode';

const FINANCIAL_ONLY_SECTIONS = new Set<AdminSection>([
  'financial_overview',
  'event_revenue',
  'promotion_revenue',
  'donation_collections',
  'payments',
  'refunds',
  'invoices',
  'pricing',
  'reports',
  'promotion_pricing',
  'promotion_payments',
  'donation_dashboard',
  'donation_records',
  'donor_management',
  'donation_campaigns',
  'donation_receipts',
  'donation_reports',
  'donations',
]);

interface AdminDashboardProps {
  lang: LanguageCode;
  onChangeLang?: (next: LanguageCode) => void;
  adminUid: string;
  currentAdminName?: string;
  currentAdminEmail?: string;
  isPlatformOwner?: boolean;
  adminRecords?: AdminRoleRecord[];
  events: CommunityEvent[];
  categories: EventCategory[];
  cities: CityItem[];
  banners: PromotionalBanner[];
  users: UserProfile[];
  donations: DonationRecord[];
  inteqalAnnouncements: InteqalAnnouncement[];
  expiredListingStats?: ExpiredListingStat[];
  listingReports?: ListingReport[];
  moderationHistory?: ModerationHistoryEntry[];
  hijriMonthStarts?: HijriMonthStartRecord[];
  shiaOccasionOverrides?: ShiaOccasionItem[];
  appSettings: AppSettings | null;
  initialSection?: AdminSection;
  // Extended Worldwide Admin Datasets
  organizers?: OrganizerProfile[];
  preachers?: PreacherProfile[];
  worldwideLocations?: WorldwideLocationNode[];
  pricingRules?: PricingRuleRecord[];
  transactions?: PaymentTransactionRecord[];
  businesses?: BusinessProfile[];
  businessPromotions?: BusinessPromotionListing[];
  promotionPlacements?: PromotionPlacementOption[];
  promotionPackages?: BusinessPromotionPackage[];
  promotionPricingRules?: BusinessPromotionPricingRule[];
  promotionPayments?: BusinessPromotionPaymentRecord[];
  donationCampaigns?: DonationCampaign[];
  cmsPages?: AdminCmsPageRecord[];
  campaigns?: AdminNotificationCampaign[];
  activityLogs?: AdminActivityLogRecord[];
  rolePermissions?: RolePermissionMatrixRecord[];
  platformSettings?: AdminManagedPlatformSettings;
  // Action Handlers
  onExitAdmin: () => void;
  onGoToHome?: () => void;
  onLogout?: () => void;
  onCreateEvent?: () => void;
  onEditEvent?: (ev: CommunityEvent) => void;
  onEditInteqal?: (item: InteqalAnnouncement) => void;
  onSaveFullEvent?: (
    payload: Omit<
      CommunityEvent,
      'yesCount' | 'noCount' | 'maybeCount' | 'totalResponses' | 'createdAt' | 'updatedAt'
    >,
    isNew: boolean
  ) => Promise<void>;
  onExtendListing?: (ev: CommunityEvent, extraDays: number) => Promise<void>;
  onSaveCategory: (cat: Omit<EventCategory, 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  onSaveSubcategories: (categoryId: string, subcategories: EventSubcategory[]) => Promise<void>;
  onRenameSubcategory: (
    categoryId: string,
    subcategories: EventSubcategory[],
    oldName: string,
    newName: string,
    syncEvents: boolean
  ) => Promise<number>;
  onDeleteSubcategory: (
    categoryId: string,
    remainingSubcategories: EventSubcategory[],
    deletedName: string,
    reassignToName?: string
  ) => Promise<number>;
  onSaveCity: (city: Omit<CityItem, 'createdAt'>, isNew: boolean) => Promise<void>;
  onUpdateEventModeration: (
    eventId: string,
    updates: Partial<Pick<CommunityEvent, 'status' | 'moderationStatus' | 'rejectionReason'>>
  ) => Promise<void>;
  onDeleteEvent: (eventId: string) => Promise<void>;
  onCleanupExpired?: () => Promise<CleanupExpiredResult>;
  onUpdateBanner: (
    bannerId: string,
    updates: Partial<
      Pick<
        PromotionalBanner,
        | 'status'
        | 'startDate'
        | 'endDate'
        | 'placement'
        | 'linkUrl'
        | 'title'
        | 'subtitle'
        | 'businessName'
        | 'imageUrl'
        | 'mobileImageUrl'
        | 'desktopImageUrl'
      >
    >
  ) => Promise<void>;
  onCreateCommunityBanner: (
    input: Omit<PromotionalBanner, 'id' | 'status' | 'clicks' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteBanner: (bannerId: string) => Promise<void>;
  onUpdateUserRole: (uid: string, role: UserProfile['role'], isActive: boolean) => Promise<void>;
  onUpdateUserLimit?: (uid: string, dailySubmissionLimit: number) => Promise<void>;
  onToggleVerifiedOrganizer?: (uid: string, verified: boolean) => Promise<void>;
  onUpdateInteqalStatus: (announcementId: string, status: InteqalAnnouncement['status']) => Promise<void>;
  onModerateInteqal?: (
    announcementId: string,
    moderationStatus: 'approved' | 'rejected'
  ) => Promise<void>;
  onDeleteInteqal: (announcementId: string) => Promise<void>;
  onResolveListingReport?: (input: {
    targetType: 'event' | 'inteqal';
    targetId: string;
    action: 'hide' | 'delete' | 'dismiss';
    resolutionNote?: string;
  }) => Promise<void>;
  onSaveHijriMonthStart?: (
    input: Omit<HijriMonthStartRecord, 'id' | 'updatedByUid' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteHijriMonthStart?: (monthId: string) => Promise<void>;
  onSaveShiaOccasion?: (
    input: Omit<ShiaOccasionItem, 'updatedByUid' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteShiaOccasion?: (occasion: ShiaOccasionItem, isBuiltInDefault: boolean) => Promise<void>;
  onBroadcastNotification: (input: {
    targetUid: string;
    city: string;
    title: string;
    message: string;
    type: 'announcement';
  }) => Promise<void>;
  onSaveSettings: (settings: Omit<AppSettings, 'updatedAt'>) => Promise<void>;
  onSaveOrganizer?: (
    input: Omit<OrganizerProfile, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<void>;
  onDeleteOrganizer?: (id: string) => Promise<void>;
  onToggleOrganizerVerified?: (org: OrganizerProfile, verified: boolean) => Promise<void>;
  onSavePreacher?: (
    input: Omit<PreacherProfile, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<void>;
  onDeletePreacher?: (id: string) => Promise<void>;
  onSaveLocation?: (
    input: Omit<WorldwideLocationNode, 'id' | 'createdAt'> & { id?: string }
  ) => Promise<void>;
  onDeleteLocation?: (id: string) => Promise<void>;
  onSavePricingRule?: (rule: PricingRuleRecord) => Promise<void>;
  onUpdateTransactionStatus?: (
    txn: PaymentTransactionRecord,
    nextStatus: TransactionStatus,
    refundReason?: string
  ) => Promise<void>;
  onSaveBusiness?: (
    input: Omit<BusinessProfile, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<void>;
  onUpdateBusinessStatus?: (business: BusinessProfile, status: BusinessStatus) => Promise<void>;
  onSaveBusinessPromotion?: (
    input: Omit<BusinessPromotionListing, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<void>;
  onUpdateBusinessPromotionStatus?: (
    promotion: BusinessPromotionListing,
    approvalStatus: PromotionApprovalStatus,
    paymentStatus?: BusinessPromotionListing['paymentStatus']
  ) => Promise<void>;
  onSavePromotionPlacement?: (placement: PromotionPlacementOption) => Promise<void>;
  onSavePromotionPackage?: (
    pkg: Omit<BusinessPromotionPackage, 'id' | 'updatedAt'> & { id?: string }
  ) => Promise<void>;
  onSavePromotionPricingRule?: (rule: BusinessPromotionPricingRule) => Promise<void>;
  onRecordPromotionPayment?: (input: {
    business: BusinessProfile;
    promotion: BusinessPromotionListing;
    packageName: string;
    amount: number;
    currency: BusinessPromotionPaymentRecord['currency'];
    paymentMethod: ExtendedPaymentMethod;
    paymentGateway: BusinessPromotionPaymentRecord['paymentGateway'];
    transactionRef: string;
    isManualOffline?: boolean;
    offlineReferenceNotes?: string;
    autoActivatePromotion?: boolean;
  }) => Promise<void>;
  onSaveDonationCampaign?: (
    input: Omit<DonationCampaign, 'id' | 'createdAt'> & { id?: string }
  ) => Promise<void>;
  onSaveDonationRecord?: (
    input: Omit<DonationRecord, 'id' | 'receiptNumber' | 'createdAt'> & { id?: string }
  ) => Promise<void>;
  onRefundDonation?: (donation: DonationRecord, reason: string) => Promise<void>;
  onSaveCmsPage?: (page: AdminCmsPageRecord) => Promise<void>;
  onSendCampaign?: (
    input: Omit<AdminNotificationCampaign, 'id' | 'createdAt'>
  ) => Promise<void>;
  onSaveRolePermission?: (record: RolePermissionMatrixRecord) => Promise<void>;
  onSavePlatformSettings?: (next: AdminManagedPlatformSettings) => void;
  onRecordActivityLog?: (input: {
    action: string;
    module: AdminModulePermissionKey | 'auth';
    targetLabel?: string;
    details: string;
  }) => Promise<void>;
}

const SECTION_LABELS: Record<AdminSection, string> = {
  overview: 'Dashboard',
  events: 'Event Management',
  private_events: 'Private Events',
  reported_listings: 'Reports',
  categories: 'Event Categories',
  activity: 'Registrations & Activity',
  inteqal: 'Inteqal Listings',
  hijriCalendar: 'Hijri Calendar',
  banners: 'Promotional Banners',
  users: 'Users Directory',
  organizers: 'Organizers',
  preachers: 'Preachers Database',
  locations: 'Locations & Event Map',
  cities: 'Locations & Event Map',
  financial_overview: 'Financial Overview',
  event_revenue: 'Event Listing Revenue',
  promotion_revenue: 'Business Promotion Revenue',
  donation_collections: 'Donation Collections',
  payments: 'All Transactions',
  refunds: 'Refund Management',
  invoices: 'Invoices & Receipts',
  pricing: 'Event Listing Pricing',
  reports: 'Financial Reports',
  business_dashboard: 'Business Promotion Dashboard',
  business_directory: 'Business Directory',
  business_listings: 'Business Listings',
  active_promotions: 'Active Promotions',
  promotion_packages: 'Promotion Packages',
  promotion_pricing: 'Promotion Pricing',
  promotion_payments: 'Promotion Payments',
  donation_dashboard: 'Donation Dashboard',
  donation_records: 'Donation Records',
  donor_management: 'Donor Management',
  donation_campaigns: 'Donation Campaigns',
  donation_receipts: 'Donation Receipts',
  donation_reports: 'Donation Reports',
  donations: 'Donation Dashboard',
  notifications: 'Notification Centre',
  cms: 'Content Management (CMS)',
  admins: 'Admin & Role Matrix',
  settings: 'System Settings',
  logs: 'Activity & Security Logs',
  pending_approvals: 'Pending Approvals',
  listing_mode: 'Listing Mode',
};

export function AdminDashboard({
  lang,
  onChangeLang,
  adminUid,
  currentAdminName = 'Platform Admin',
  currentAdminEmail = '',
  isPlatformOwner = false,
  adminRecords = [],
  events,
  categories,
  cities,
  banners,
  users,
  donations,
  inteqalAnnouncements,
  expiredListingStats = [],
  listingReports = [],
  moderationHistory = [],
  hijriMonthStarts = [],
  shiaOccasionOverrides = [],
  appSettings,
  initialSection = 'overview',
  organizers = [],
  preachers = [],
  worldwideLocations = [],
  pricingRules = [],
  transactions = [],
  businesses = [],
  businessPromotions = [],
  promotionPlacements = [],
  promotionPackages = [],
  promotionPricingRules = [],
  promotionPayments = [],
  donationCampaigns = [],
  cmsPages = [],
  campaigns = [],
  activityLogs = [],
  rolePermissions = [],
  platformSettings,
  onExitAdmin,
  onGoToHome,
  onLogout,
  onCreateEvent,
  onEditEvent,
  onEditInteqal,
  onSaveFullEvent,
  onExtendListing,
  onSaveCategory,
  onSaveSubcategories,
  onRenameSubcategory,
  onDeleteSubcategory,
  onSaveCity,
  onUpdateEventModeration,
  onDeleteEvent,
  onCleanupExpired,
  onUpdateBanner,
  onCreateCommunityBanner,
  onDeleteBanner,
  onUpdateUserRole,
  onUpdateUserLimit,
  onToggleVerifiedOrganizer,
  onUpdateInteqalStatus,
  onModerateInteqal,
  onDeleteInteqal,
  onResolveListingReport,
  onSaveHijriMonthStart,
  onDeleteHijriMonthStart,
  onSaveShiaOccasion,
  onDeleteShiaOccasion,
  onSaveSettings,
  onSaveOrganizer,
  onDeleteOrganizer,
  onToggleOrganizerVerified,
  onSavePreacher,
  onDeletePreacher,
  onSaveLocation,
  onDeleteLocation,
  onSavePricingRule,
  onUpdateTransactionStatus,
  onSaveBusiness,
  onUpdateBusinessStatus,
  onSaveBusinessPromotion,
  onUpdateBusinessPromotionStatus,
  onSavePromotionPlacement,
  onSavePromotionPackage,
  onSavePromotionPricingRule,
  onRecordPromotionPayment,
  onSaveDonationCampaign,
  onSaveDonationRecord,
  onRefundDonation,
  onSaveCmsPage,
  onSendCampaign,
  onSaveRolePermission,
  onSavePlatformSettings,
  onRecordActivityLog,
}: AdminDashboardProps) {
  const t = TRANSLATIONS[lang];
  const todayStr = getTodayDateStr();

  const normalizeInitial = (s: AdminSection): AdminSection => {
    if (s === 'cities') return 'locations';
    if (s === 'donations') return 'donation_dashboard';
    if (s === 'pending_approvals') return 'events';
    if (s === 'listing_mode') return 'settings';
    return s;
  };

  const [section, setSection] = useState<AdminSection>(normalizeInitial(initialSection));
  const [initialEventsTab, setInitialEventsTab] = useState<EventFilterTab>(() =>
    initialSection === 'pending_approvals' ? 'pending' : 'all'
  );
  const [eventsTabSyncKey, setEventsTabSyncKey] = useState(0);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [dateRangeFilter, setDateRangeFilter] = useState<'7d' | '30d' | '90d' | 'all'>('30d');
  const [globalQuery, setGlobalQuery] = useState('');
  const [bellOpen, setBellOpen] = useState(false);

  // Active Role & Owner Preview Switcher
  const baseRole = resolveEffectiveAdminRole(isPlatformOwner);
  const [previewRole, setPreviewRole] = useState<AdminPanelRole>(baseRole);
  const activeRole: AdminPanelRole = isPlatformOwner ? previewRole : baseRole;

  const canViewFinancials = useMemo(() => {
    if (activeRole === 'organizer') return false;
    const roleEntry = rolePermissions.find((r) => r.id === activeRole);
    if (roleEntry) return Boolean(roleEntry.canAccessFinancials);
    return activeRole === 'owner' || activeRole === 'super_admin' || activeRole === 'admin';
  }, [activeRole, rolePermissions]);

  // Event Deep-Links into Events Screen
  const [selectedEventForDetails, setSelectedEventForDetails] = useState<CommunityEvent | null>(null);
  const [eventViewTrigger, setEventViewTrigger] = useState<'list' | 'create'>('list');
  const [confirmDeletePrivateEv, setConfirmDeletePrivateEv] = useState<CommunityEvent | null>(null);

  // Legacy Inteqal inspector state
  const [inspectedInteqalId, setInspectedInteqalId] = useState<string | null>(null);
  const [confirmDeleteInteqalId, setConfirmDeleteInteqalId] = useState<string | null>(null);
  const [inteqalContactsMap, setInteqalContactsMap] = useState<Record<string, string>>({});

  useEffect(() => {
    void migrateLegacyListingsContactPrivacy();
  }, []);

  useEffect(() => {
    let active = true;
    const rows = inteqalAnnouncements.map((item) => ({
      id: item.id,
      legacyContact: item.applicantContact,
    }));
    void fetchPrivateContactsMap('inteqal', rows).then((map) => {
      if (active) setInteqalContactsMap(map);
    });
    return () => {
      active = false;
    };
  }, [inteqalAnnouncements]);

  // Banner composer state (1080x1080 1:1 Mobile + optional 2:1 Desktop)
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSubtitle, setBannerSubtitle] = useState('');
  const [bannerBusinessName, setBannerBusinessName] = useState('');
  const [bannerType, setBannerType] = useState<'community' | 'announcement' | 'sponsored'>('sponsored');
  const [bannerCity, setBannerCity] = useState(cities[0]?.name || 'Mumbai');
  const [bannerLinkUrl, setBannerLinkUrl] = useState('');
  const [bannerLinkError, setBannerLinkError] = useState<string | null>(null);
  const [bannerMobileImage, setBannerMobileImage] = useState('');
  const [bannerDesktopImage, setBannerDesktopImage] = useState('');
  const [bannerImageError, setBannerImageError] = useState<string | null>(null);
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [editingBannerTitle, setEditingBannerTitle] = useState('');
  const [editingBannerSubtitle, setEditingBannerSubtitle] = useState('');
  const [editingBannerBusinessName, setEditingBannerBusinessName] = useState('');
  const [editingBannerLinkValue, setEditingBannerLinkValue] = useState('');
  const [editingBannerMobileImage, setEditingBannerMobileImage] = useState('');
  const [editingBannerDesktopImage, setEditingBannerDesktopImage] = useState('');
  const [editingBannerError, setEditingBannerError] = useState<string | null>(null);
  const [savingBannerEdit, setSavingBannerEdit] = useState(false);

  // Date-range filtered public events for dashboard/reports when not 'all'
  const dateScopedEvents = useMemo(() => {
    const publicEvents = events.filter((e) => e.visibility !== 'private');
    if (dateRangeFilter === 'all') return publicEvents;
    const days = dateRangeFilter === '7d' ? 7 : dateRangeFilter === '30d' ? 30 : 90;
    const cutoff = addDaysToDateStr(todayStr, -days);
    const nowMs = Date.now();
    return publicEvents.filter((e) => e.eventDate >= cutoff || !isEventEnded(e, nowMs));
  }, [events, dateRangeFilter, todayStr]);

  // Ensure organizer preview cannot remain parked on restricted financial screens
  useEffect(() => {
    if (!canViewFinancials && FINANCIAL_ONLY_SECTIONS.has(section)) {
      setSection('overview');
    }
  }, [canViewFinancials, section]);

  const navigateTo = (next: AdminSection) => {
    if (!canViewFinancials && FINANCIAL_ONLY_SECTIONS.has(next)) {
      return;
    }
    setSection(next);
    setMobileNavOpen(false);
    setGlobalQuery('');
  };

  // Global Search Results across modules
  const globalMatches = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{
      id: string;
      kind: string;
      label: string;
      sub: string;
      onClick: () => void;
    }> = [];

    for (const ev of events) {
      if (ev.visibility === 'private') continue;
      if (
        `${ev.title} ${ev.city || ''} ${ev.organizerName || ''} ${ev.categoryName}`
          .toLowerCase()
          .includes(q)
      ) {
        results.push({
          id: `ev_${ev.id}`,
          kind: 'Event',
          label: ev.title,
          sub: `${ev.city ? `${ev.city} · ` : ''}${ev.eventDate}`,
          onClick: () => {
            setSelectedEventForDetails(ev);
            setEventViewTrigger('list');
            navigateTo('events');
          },
        });
      }
      if (results.length >= 4) break;
    }

    for (const u of users) {
      if (`${u.displayName} ${u.email || ''} ${u.city}`.toLowerCase().includes(q)) {
        results.push({
          id: `usr_${u.uid}`,
          kind: 'User',
          label: u.displayName,
          sub: `${u.city} · ${u.role}`,
          onClick: () => navigateTo('users'),
        });
      }
      if (results.length >= 7) break;
    }

    for (const org of organizers) {
      if (`${org.organizationName} ${org.name} ${org.city}`.toLowerCase().includes(q)) {
        results.push({
          id: `org_${org.id}`,
          kind: 'Organizer',
          label: org.organizationName,
          sub: `${org.city}, ${org.country}`,
          onClick: () => navigateTo('organizers'),
        });
      }
      if (results.length >= 10) break;
    }

    for (const pr of preachers) {
      if (`${pr.name} ${pr.city} ${pr.country}`.toLowerCase().includes(q)) {
        results.push({
          id: `pr_${pr.id}`,
          kind: 'Preacher',
          label: pr.name,
          sub: `${pr.city}, ${pr.country}`,
          onClick: () => navigateTo('preachers'),
        });
      }
      if (results.length >= 12) break;
    }

    if (canViewFinancials) {
      for (const txn of transactions) {
        if (`${txn.invoiceNumber} ${txn.transactionRef} ${txn.userName}`.toLowerCase().includes(q)) {
          results.push({
            id: `txn_${txn.id}`,
            kind: 'Invoice',
            label: txn.invoiceNumber,
            sub: `${txn.userName} · ${txn.status}`,
            onClick: () => navigateTo('payments'),
          });
        }
        if (results.length >= 15) break;
      }
    }

    return results;
  }, [globalQuery, events, users, organizers, preachers, transactions, canViewFinancials]);

  const expiringSoonCount = useMemo(() => {
    const next7 = addDaysToDateStr(todayStr, 7);
    return events.filter((e) => {
      const end = e.endDate || e.eventDate;
      return e.status === 'published' && end >= todayStr && end <= next7;
    }).length;
  }, [events, todayStr]);

  const pendingBannersCount = useMemo(
    () => banners.filter((b) => b.status === 'pending').length,
    [banners]
  );

  const pendingEventsCount = useMemo(
    () => events.filter((e) => e.status !== 'draft' && e.moderationStatus === 'pending').length,
    [events]
  );

  const pendingInteqalCount = useMemo(
    () =>
      inteqalAnnouncements.filter(
        (i) => i.moderationStatus === 'pending' && i.status !== 'archived'
      ).length,
    [inteqalAnnouncements]
  );

  const openReportsCount = useMemo(
    () => listingReports.filter((r) => r.status === 'open').length,
    [listingReports]
  );

  const privateEvents = useMemo(
    () =>
      events
        .filter((e) => e.visibility === 'private')
        .sort((a, b) => (b.eventDate || '').localeCompare(a.eventDate || '')),
    [events]
  );

  const istTodayStr = getIstTodayDateStr();

  const todaysEventsCount = useMemo(
    () =>
      events.filter(
        (e) =>
          e.visibility !== 'private' &&
          e.status !== 'draft' &&
          e.status !== 'cancelled' &&
          e.eventDate <= istTodayStr &&
          (e.endDate || e.eventDate) >= istTodayStr
      ).length,
    [events, istTodayStr]
  );

  const todaysReportsCount = useMemo(() => {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return listingReports.filter((r) => {
      const raw = r.createdAt as unknown;
      let ms = 0;
      if (raw && typeof raw === 'object' && 'toMillis' in raw && typeof (raw as { toMillis: () => number }).toMillis === 'function') {
        ms = (raw as { toMillis: () => number }).toMillis();
      } else if (raw && typeof raw === 'object' && 'seconds' in raw && typeof (raw as { seconds: number }).seconds === 'number') {
        ms = (raw as { seconds: number }).seconds * 1000;
      } else if (typeof raw === 'string' || typeof raw === 'number' || raw instanceof Date) {
        const parsed = new Date(raw).getTime();
        ms = Number.isNaN(parsed) ? 0 : parsed;
      }
      if (!ms) return false;
      return formatter.format(new Date(ms)) === istTodayStr;
    }).length;
  }, [listingReports, istTodayStr]);

  const totalPendingApprovals = pendingEventsCount + pendingInteqalCount;

  const sortedInteqalAnnouncements = useMemo(
    () =>
      [...inteqalAnnouncements].sort((a, b) => {
        const aPending = a.moderationStatus === 'pending' && a.status !== 'archived' ? 1 : 0;
        const bPending = b.moderationStatus === 'pending' && b.status !== 'archived' ? 1 : 0;
        if (bPending !== aPending) return bPending - aPending;
        const aUrgent = a.isUrgent ? 1 : 0;
        const bUrgent = b.isUrgent ? 1 : 0;
        if (bUrgent !== aUrgent) return bUrgent - aUrgent;
        return 0;
      }),
    [inteqalAnnouncements]
  );

  const navGroups: Array<{
    heading: string;
    items: Array<{
      id: AdminSection;
      label: string;
      icon: typeof LayoutDashboard;
      badge?: number;
      financialOnly?: boolean;
      moduleKey?: AdminModulePermissionKey;
    }>;
  }> = [
    {
      heading: 'Overview',
      items: [
        { id: 'overview', label: 'Dashboard', icon: LayoutDashboard, moduleKey: 'dashboard' },
      ],
    },
    {
      heading: 'Events & Discovery',
      items: [
        {
          id: 'events',
          label: 'Event Management',
          icon: Calendar,
          badge:
            pendingEventsCount + pendingInteqalCount > 0
              ? pendingEventsCount + pendingInteqalCount
              : events.filter((e) => e.visibility !== 'private').length,
          moduleKey: 'events',
        },
        {
          id: 'private_events',
          label: 'Private Events',
          icon: Lock,
          badge: privateEvents.length || undefined,
          moduleKey: 'events',
        },
        { id: 'categories', label: 'Event Categories', icon: Tags, moduleKey: 'categories' },
        { id: 'activity', label: 'Registrations & Activity', icon: Activity, moduleKey: 'activity' },
        {
          id: 'inteqal',
          label: 'Inteqal Listings',
          icon: HeartHandshake,
          badge: pendingInteqalCount > 0 ? pendingInteqalCount : inteqalAnnouncements.length,
        },
        {
          id: 'reported_listings',
          label: 'Reports',
          icon: Flag,
          badge: openReportsCount || undefined,
          moduleKey: 'events',
        },
        { id: 'hijriCalendar', label: 'Hijri Calendar', icon: MoonStar },
        { id: 'banners', label: 'Promotional Banners', icon: ImageIcon, badge: pendingBannersCount || undefined },
      ],
    },
    {
      heading: 'Community & Geography',
      items: [
        { id: 'users', label: 'Users', icon: Users, moduleKey: 'users' },
        { id: 'organizers', label: 'Organizers', icon: Building2, moduleKey: 'organizers' },
        { id: 'preachers', label: 'Preachers', icon: Mic, moduleKey: 'preachers' },
        { id: 'locations', label: 'Locations & Map', icon: Globe2, moduleKey: 'locations' },
      ],
    },
    {
      heading: 'REVENUE & PAYMENTS',
      items: [
        { id: 'financial_overview', label: 'Financial Overview', icon: Wallet, financialOnly: true, moduleKey: 'reports' },
        { id: 'event_revenue', label: 'Event Listing Revenue', icon: Calendar, financialOnly: true, moduleKey: 'reports' },
        { id: 'promotion_revenue', label: 'Business Promotion Revenue', icon: Store, financialOnly: true, moduleKey: 'reports' },
        { id: 'donation_collections', label: 'Donation Collections', icon: HeartHandshake, financialOnly: true, moduleKey: 'donations' },
        { id: 'payments', label: 'All Transactions', icon: CreditCard, financialOnly: true, moduleKey: 'payments' },
        { id: 'refunds', label: 'Refund Management', icon: RotateCcw, financialOnly: true, moduleKey: 'payments' },
        { id: 'invoices', label: 'Invoices & Receipts', icon: Receipt, financialOnly: true, moduleKey: 'payments' },
        { id: 'pricing', label: 'Event Listing Pricing', icon: TrendingUp, financialOnly: true, moduleKey: 'pricing' },
        { id: 'reports', label: 'Financial Reports', icon: FileText, financialOnly: true, moduleKey: 'reports' },
      ],
    },
    {
      heading: 'BUSINESS PROMOTION',
      items: [
        { id: 'business_dashboard', label: 'Business Dashboard', icon: Store, moduleKey: 'businesses' },
        { id: 'business_directory', label: 'Business Directory', icon: Building2, badge: businesses.length || undefined, moduleKey: 'businesses' },
        { id: 'business_listings', label: 'Business Listings', icon: Sparkles, moduleKey: 'businesses' },
        { id: 'active_promotions', label: 'Active Promotions', icon: MapPin, moduleKey: 'businesses' },
        { id: 'promotion_packages', label: 'Promotion Packages', icon: Package, moduleKey: 'businesses' },
        { id: 'promotion_pricing', label: 'Promotion Pricing', icon: TrendingUp, financialOnly: true, moduleKey: 'pricing' },
        { id: 'promotion_payments', label: 'Promotion Payments', icon: CreditCard, financialOnly: true, moduleKey: 'payments' },
      ],
    },
    {
      heading: 'SUPPORT THE COMMUNITY',
      items: [
        { id: 'donation_dashboard', label: 'Donation Dashboard', icon: HeartHandshake, financialOnly: true, moduleKey: 'donations' },
        { id: 'donation_records', label: 'Donation Records', icon: CreditCard, badge: donations.length || undefined, financialOnly: true, moduleKey: 'donations' },
        { id: 'donor_management', label: 'Donor Management', icon: Users, financialOnly: true, moduleKey: 'donations' },
        { id: 'donation_campaigns', label: 'Donation Campaigns', icon: Sparkles, financialOnly: true, moduleKey: 'donations' },
        { id: 'donation_receipts', label: 'Donation Receipts', icon: Receipt, financialOnly: true, moduleKey: 'donations' },
        { id: 'donation_reports', label: 'Donation Reports', icon: FileText, financialOnly: true, moduleKey: 'donations' },
      ],
    },
    {
      heading: 'Platform & Security',
      items: [
        { id: 'notifications', label: 'Notifications', icon: Bell, moduleKey: 'notifications' },
        { id: 'cms', label: 'Content Management', icon: FileText, moduleKey: 'cms' },
        { id: 'admins', label: 'Admin Management', icon: ShieldCheck, moduleKey: 'admins' },
        { id: 'settings', label: 'Settings', icon: Settings, moduleKey: 'settings' },
        { id: 'logs', label: 'Activity Logs', icon: History, moduleKey: 'logs' },
      ],
    },
  ];

  const handleAddBannerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bannerTitle.trim()) return;
    setBannerLinkError(null);
    setBannerImageError(null);
    if (!bannerMobileImage) {
      setBannerImageError('Please upload a 1:1 square mobile banner (1080×1080 WebP < 150 KB).');
      return;
    }
    let normalizedLinkUrl: string | undefined;
    if (bannerLinkUrl.trim()) {
      const safe = sanitizeExternalBannerUrl(bannerLinkUrl);
      if (!safe) {
        setBannerLinkError('Please enter a valid external URL (https://...).');
        return;
      }
      normalizedLinkUrl = safe;
    }
    await onCreateCommunityBanner({
      title: bannerTitle.trim(),
      subtitle: bannerSubtitle.trim(),
      ...(bannerBusinessName.trim() ? { businessName: bannerBusinessName.trim() } : {}),
      type: bannerType,
      imageUrl: bannerMobileImage,
      mobileImageUrl: bannerMobileImage,
      ...(bannerDesktopImage ? { desktopImageUrl: bannerDesktopImage } : {}),
      ...(normalizedLinkUrl ? { linkUrl: normalizedLinkUrl } : {}),
      city: bannerCity,
      startDate: todayStr,
      endDate: addDaysToDateStr(todayStr, 30),
      durationDays: 30,
      placement: 'home_carousel',
      submittedByUid: adminUid,
    });
    void onRecordActivityLog?.({
      action: 'Published Promotional Banner',
      module: 'cms',
      targetLabel: bannerTitle.trim(),
      details: `Published ${bannerType} banner for ${bannerCity}.`,
    });
    setBannerTitle('');
    setBannerSubtitle('');
    setBannerBusinessName('');
    setBannerLinkUrl('');
    setBannerMobileImage('');
    setBannerDesktopImage('');
  };

  const handleSaveBannerEdit = async (bannerId: string) => {
    setEditingBannerError(null);
    if (!editingBannerTitle.trim()) {
      setEditingBannerError('Banner headline is required.');
      return;
    }
    if (!editingBannerMobileImage) {
      setEditingBannerError('1:1 mobile banner image is required.');
      return;
    }
    const trimmedLink = editingBannerLinkValue.trim();
    let nextLinkUrl = '';
    if (trimmedLink) {
      const safe = sanitizeExternalBannerUrl(trimmedLink);
      if (!safe) {
        setEditingBannerError('Please enter a valid external URL (https://...).');
        return;
      }
      nextLinkUrl = safe;
    }
    setSavingBannerEdit(true);
    try {
      await onUpdateBanner(bannerId, {
        title: editingBannerTitle.trim(),
        subtitle: editingBannerSubtitle.trim(),
        businessName: editingBannerBusinessName.trim(),
        linkUrl: nextLinkUrl,
        imageUrl: editingBannerMobileImage,
        mobileImageUrl: editingBannerMobileImage,
        desktopImageUrl: editingBannerDesktopImage,
      });
      setEditingBannerId(null);
    } catch (err) {
      setEditingBannerError(err instanceof Error ? err.message : 'Unable to save banner updates.');
    } finally {
      setSavingBannerEdit(false);
    }
  };

  const inspectedInteqal = useMemo(
    () =>
      inspectedInteqalId
        ? inteqalAnnouncements.find((item) => item.id === inspectedInteqalId) || null
        : null,
    [inteqalAnnouncements, inspectedInteqalId]
  );

  const activeBreadcrumbs = SECTION_LABELS[section] || 'Dashboard';

  return (
    <div className="min-h-screen bg-[#FAF8F1] text-[#252525] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#053B2B] text-[#FAF8F1] border-r border-[#C5A04A]/25">
        <div className="islamic-lattice-bg px-5 py-4 border-b border-white/10">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-[#E9C97B]">
                Worldwide Admin
              </div>
              <div className="text-lg font-bold tracking-tight text-white">Shia Updates</div>
            </div>
            <button
              type="button"
              onClick={onExitAdmin}
              title="Back to Public App"
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-[#FAF8F1] flex items-center justify-center cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {navGroups.map((group) => {
            const visibleItems = group.items.filter((item) => {
              if (item.financialOnly && !canViewFinancials) return false;
              if (item.moduleKey && rolePermissions.length > 0) {
                return canRoleAccessModule(activeRole, item.moduleKey, rolePermissions, 'view');
              }
              return true;
            });
            if (visibleItems.length === 0) return null;
            return (
              <div key={group.heading} className="space-y-1">
                <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-[#FAF8F1]/55">
                  {group.heading}
                </div>
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateTo(item.id)}
                      className={`w-full px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#075C43] text-white border border-[#C5A04A]/50 shadow-xs'
                          : 'text-[#FAF8F1]/80 hover:bg-white/8 hover:text-white'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5 truncate">
                        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#E9C97B]' : ''}`} />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {typeof item.badge === 'number' && item.badge > 0 && (
                        <span className="text-[11px] font-bold tabular-nums text-[#E9C97B]">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-1.5">
          <button
            type="button"
            onClick={onExitAdmin}
            className="w-full h-9 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#E9C97B]" />
            <span>Back to Discovery App</span>
          </button>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="w-full h-9 px-3 rounded-xl hover:bg-red-500/20 text-xs font-medium text-[#FAF8F1]/85 flex items-center gap-2 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 lg:hidden flex"
          onClick={() => setMobileNavOpen(false)}
        >
          <div
            className="w-72 bg-[#053B2B] text-[#FAF8F1] h-full overflow-y-auto p-4 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[#E9C97B] font-bold">
                  Worldwide Admin
                </div>
                <div className="text-base font-bold text-white">Shia Updates</div>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {navGroups.map((group) => {
              const visibleItems = group.items.filter((item) => {
                if (item.financialOnly && !canViewFinancials) return false;
                if (item.moduleKey && rolePermissions.length > 0) {
                  return canRoleAccessModule(activeRole, item.moduleKey, rolePermissions, 'view');
                }
                return true;
              });
              if (visibleItems.length === 0) return null;
              return (
                <div key={group.heading} className="space-y-1">
                  <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-[#FAF8F1]/55">
                    {group.heading}
                  </div>
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const active = section === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateTo(item.id)}
                        className={`w-full px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-2.5 ${
                          active ? 'bg-[#075C43] text-white' : 'text-[#FAF8F1]/80'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              );
            })}

            <div className="pt-3 border-t border-white/10 space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  (onGoToHome ?? onExitAdmin)();
                }}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#075C43] border border-[#C5A04A]/50 text-xs font-semibold text-white flex items-center justify-center gap-2 cursor-pointer hover:bg-[#096E50] transition-colors"
              >
                <Home className="w-4 h-4 text-[#E9C97B] shrink-0" />
                <span>Shia Updates</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top SaaS Navigation Header */}
        <header className="sticky top-0 z-30 bg-white border-b border-[#E5DFCF] px-4 sm:px-6 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Left: Mobile menu + Breadcrumbs + Mobile App Home Button */}
            <div className="flex items-center justify-between gap-2 w-full lg:w-auto min-w-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(true)}
                  aria-label="Open Navigation"
                  className="lg:hidden w-9 h-9 rounded-lg border border-[#E5DFCF] flex items-center justify-center text-[#252525] shrink-0"
                >
                  <Menu className="w-4 h-4" />
                </button>
                <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs min-w-0">
                  <button
                    type="button"
                    onClick={() => navigateTo('overview')}
                    className="font-semibold text-[#5B666B] hover:text-[#075C43] cursor-pointer shrink-0"
                  >
                    Admin
                  </button>
                  <ChevronRight className="w-3.5 h-3.5 text-[#C5A04A] shrink-0" />
                  <span className="font-bold text-[#252525] truncate">{activeBreadcrumbs}</span>
                </nav>
              </div>

              <button
                type="button"
                onClick={() => (onGoToHome ?? onExitAdmin)()}
                className="lg:hidden min-h-[38px] px-3 py-1.5 rounded-xl bg-[#075C43] border border-[#C5A04A]/50 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 shadow-xs hover:bg-[#054635] cursor-pointer transition-colors"
              >
                <Home className="w-3.5 h-3.5 text-[#E9C97B] shrink-0" />
                <span>Shia Updates</span>
              </button>
            </div>

            {/* Center: Global Search */}
            <div className="relative flex-1 max-w-md min-w-[200px]">
              <Search className="w-4 h-4 text-[#5B666B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Global search events, users, organizers, invoices..."
                className="w-full h-9 pl-9 pr-8 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs text-[#252525] focus:outline-none focus:border-[#075C43]"
              />
              {globalQuery && (
                <button
                  type="button"
                  onClick={() => setGlobalQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5B666B] hover:text-[#252525]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {globalMatches.length > 0 && (
                <div className="absolute left-0 right-0 top-11 z-40 bg-white rounded-xl border border-[#E5DFCF] shadow-xl divide-y divide-[#EFECE2] max-h-72 overflow-y-auto">
                  {globalMatches.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={m.onClick}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-[#FAF8F1] flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#252525] truncate">
                          {m.label}
                        </div>
                        <div className="text-[11px] text-[#5B666B] truncate">{m.sub}</div>
                      </div>
                      <span className="text-[10px] font-bold uppercase text-[#075C43] shrink-0">
                        {m.kind}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Date Range, Language, Notifications, Role Switcher */}
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Dashboard Date Range"
                value={dateRangeFilter}
                onChange={(e) =>
                  setDateRangeFilter(e.target.value as '7d' | '30d' | '90d' | 'all')
                }
                className="h-9 px-2.5 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1] text-xs font-medium text-[#252525]"
              >
                <option value="7d">Last 7 Days</option>
                <option value="30d">Last 30 Days</option>
                <option value="90d">Last 90 Days</option>
                <option value="all">All Time</option>
              </select>

              {onChangeLang && (
                <select
                  aria-label="Admin Language"
                  value={lang}
                  onChange={(e) => onChangeLang(e.target.value as LanguageCode)}
                  className="h-9 px-2 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1] text-xs font-semibold text-[#252525] uppercase"
                >
                  <option value="en">EN</option>
                  <option value="ur">UR</option>
                  <option value="hinglish">HINGLISH</option>
                </select>
              )}

              {/* Notification Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setBellOpen((o) => !o)}
                  aria-label="Admin Notifications"
                  className="w-9 h-9 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1] hover:bg-[#EFECE2] flex items-center justify-center relative cursor-pointer"
                >
                  <Bell className="w-4 h-4 text-[#075C43]" />
                  {(expiringSoonCount > 0 || pendingBannersCount > 0 || pendingInteqalCount > 0 || openReportsCount > 0) && (
                    <span className="w-2 h-2 rounded-full bg-[#C5A04A] absolute top-1.5 right-1.5" />
                  )}
                </button>
                {bellOpen && (
                  <div className="absolute right-0 top-11 z-40 w-72 bg-white rounded-2xl border border-[#E5DFCF] shadow-xl p-3 space-y-2 text-xs">
                    <div className="font-bold text-[#252525] border-b border-[#EFECE2] pb-2">
                      Operational Alerts
                    </div>
                    {openReportsCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setBellOpen(false);
                          navigateTo('reported_listings');
                        }}
                        className="w-full text-left p-2 rounded-lg bg-amber-50 hover:bg-amber-100/70 cursor-pointer"
                      >
                        <div className="font-semibold text-amber-900 tabular-nums">
                          {openReportsCount} open community report{openReportsCount === 1 ? '' : 's'}
                        </div>
                        <div className="text-[11px] text-[#5B666B]">Review reported listings</div>
                      </button>
                    )}
                    {pendingInteqalCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setBellOpen(false);
                          navigateTo('inteqal');
                        }}
                        className="w-full text-left p-2 rounded-lg bg-red-50/70 hover:bg-red-50 cursor-pointer"
                      >
                        <div className="font-semibold text-red-700 tabular-nums">
                          Urgent: {pendingInteqalCount} Inteqal pending approval
                        </div>
                        <div className="text-[11px] text-[#5B666B]">Review & publish immediately</div>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setBellOpen(false);
                        navigateTo('events');
                      }}
                      className="w-full text-left p-2 rounded-lg hover:bg-[#FAF8F1] cursor-pointer"
                    >
                      <div className="font-semibold text-[#075C43] tabular-nums">
                        {expiringSoonCount} listings expiring within 7 days
                      </div>
                      <div className="text-[11px] text-[#5B666B]">Review & extend durations</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBellOpen(false);
                        navigateTo('banners');
                      }}
                      className="w-full text-left p-2 rounded-lg hover:bg-[#FAF8F1] cursor-pointer"
                    >
                      <div className="font-semibold text-[#9A7729] tabular-nums">
                        {pendingBannersCount} banner approvals pending
                      </div>
                      <div className="text-[11px] text-[#5B666B]">Inspect promotional requests</div>
                    </button>
                  </div>
                )}
              </div>

              {/* Active Role Switcher (allows Owner to verify Organizer RBAC scoping live) */}
              {isPlatformOwner && (
                <select
                  aria-label="Preview Admin Role"
                  value={activeRole}
                  onChange={(e) => setPreviewRole(e.target.value as AdminPanelRole)}
                  className="h-9 px-2.5 rounded-lg border border-[#C5A04A]/60 bg-[#FAF8F1] text-xs font-semibold text-[#075C43]"
                  title="Preview Role Access & Financial Restrictions"
                >
                  <option value="owner">Role: Owner</option>
                  <option value="super_admin">Role: Super Admin</option>
                  <option value="admin">Role: Admin</option>
                  <option value="organizer">Preview: Organizer (No Finance)</option>
                </select>
              )}

              <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-[#E5DFCF]">
                <div className="w-8 h-8 rounded-full bg-[#075C43] text-white text-xs font-bold flex items-center justify-center">
                  {currentAdminName.slice(0, 2).toUpperCase()}
                </div>
                <div className="text-left leading-tight">
                  <div className="text-xs font-bold text-[#252525] max-w-[110px] truncate">
                    {currentAdminName}
                  </div>
                  <div className="text-[10px] text-[#5B666B] uppercase">
                    {activeRole.replace('_', ' ')}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Active Workspace Canvas */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-5">
          {/* Top Summary Strip: Pending approvals, Aaj ke events, Total users, Aaj ki reports */}
          <section aria-label="Admin Summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              data-testid="admin-summary-pending"
              onClick={() => {
                setSelectedEventForDetails(null);
                setEventViewTrigger('list');
                setInitialEventsTab('pending');
                setEventsTabSyncKey((k) => k + 1);
                navigateTo('events');
              }}
              className={`bg-white rounded-2xl border p-3.5 text-left transition-all cursor-pointer hover:border-[#075C43]/50 hover:shadow-xs ${
                section === 'events' && initialEventsTab === 'pending'
                  ? 'border-[#075C43] ring-1 ring-[#075C43]/25'
                  : 'border-[#E5DFCF]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#5B666B]">Pending approvals</span>
                <Clock className="w-4 h-4 text-amber-600 shrink-0" />
              </div>
              <div className="mt-1.5 text-2xl font-bold text-[#252525] tabular-nums">
                {totalPendingApprovals}
              </div>
              <div className="mt-0.5 text-[11px] text-[#5B666B] truncate">
                {pendingEventsCount} events · {pendingInteqalCount} inteqal
              </div>
            </button>

            <button
              type="button"
              data-testid="admin-summary-today-events"
              onClick={() => {
                setSelectedEventForDetails(null);
                setEventViewTrigger('list');
                setInitialEventsTab('today');
                setEventsTabSyncKey((k) => k + 1);
                navigateTo('events');
              }}
              className={`bg-white rounded-2xl border p-3.5 text-left transition-all cursor-pointer hover:border-[#075C43]/50 hover:shadow-xs ${
                section === 'events' && initialEventsTab === 'today'
                  ? 'border-[#075C43] ring-1 ring-[#075C43]/25'
                  : 'border-[#E5DFCF]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#5B666B]">Aaj ke events</span>
                <Calendar className="w-4 h-4 text-[#075C43] shrink-0" />
              </div>
              <div className="mt-1.5 text-2xl font-bold text-[#075C43] tabular-nums">
                {todaysEventsCount}
              </div>
              <div className="mt-0.5 text-[11px] text-[#5B666B] truncate">
                Aaj ke live aur scheduled events
              </div>
            </button>

            <button
              type="button"
              data-testid="admin-summary-users"
              onClick={() => navigateTo('users')}
              className={`bg-white rounded-2xl border p-3.5 text-left transition-all cursor-pointer hover:border-[#075C43]/50 hover:shadow-xs ${
                section === 'users'
                  ? 'border-[#075C43] ring-1 ring-[#075C43]/25'
                  : 'border-[#E5DFCF]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#5B666B]">Total users</span>
                <Users className="w-4 h-4 text-[#075C43] shrink-0" />
              </div>
              <div className="mt-1.5 text-2xl font-bold text-[#252525] tabular-nums">
                {users.length}
              </div>
              <div className="mt-0.5 text-[11px] text-[#5B666B] truncate">
                Registered community accounts
              </div>
            </button>

            <button
              type="button"
              data-testid="admin-summary-today-reports"
              onClick={() => navigateTo('reported_listings')}
              className={`bg-white rounded-2xl border p-3.5 text-left transition-all cursor-pointer hover:border-[#075C43]/50 hover:shadow-xs ${
                section === 'reported_listings'
                  ? 'border-[#075C43] ring-1 ring-[#075C43]/25'
                  : 'border-[#E5DFCF]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#5B666B]">Aaj ki reports</span>
                <Flag className="w-4 h-4 text-red-700 shrink-0" />
              </div>
              <div className="mt-1.5 text-2xl font-bold text-red-700 tabular-nums">
                {todaysReportsCount}
              </div>
              <div className="mt-0.5 text-[11px] text-[#5B666B] truncate">
                {openReportsCount} open review queue
              </div>
            </button>
          </section>

          {section === 'overview' && (
            <AdminOverviewSection
              activeRole={activeRole}
              canViewFinancials={canViewFinancials}
              events={dateScopedEvents}
              categories={categories}
              users={users}
              organizers={organizers}
              preachers={preachers}
              transactions={transactions}
              donations={donations}
              activityLogs={activityLogs}
              onNavigate={(target) => navigateTo(target)}
              onQuickCreateEvent={() => {
                setEventViewTrigger('create');
                setSelectedEventForDetails(null);
                setEventsTabSyncKey((k) => k + 1);
                navigateTo('events');
              }}
              onOpenEventDetails={(ev) => {
                setSelectedEventForDetails(ev);
                setEventViewTrigger('list');
                setEventsTabSyncKey((k) => k + 1);
                navigateTo('events');
              }}
            />
          )}

          {section === 'events' && (
            <AdminEventsSection
              events={events}
              categories={categories}
              cities={cities}
              organizers={organizers}
              preachers={preachers}
              pricingRules={pricingRules}
              inteqalAnnouncements={inteqalAnnouncements}
              expiredListingStats={expiredListingStats}
              adminUid={adminUid}
              canViewFinancials={canViewFinancials}
              initialViewMode={eventViewTrigger}
              initialStatusTab={initialEventsTab}
              statusSyncKey={eventsTabSyncKey}
              selectedEventForDetails={selectedEventForDetails}
              onClearSelectedDetails={() => setSelectedEventForDetails(null)}
              onModerateInteqal={onModerateInteqal}
              onCleanupExpired={onCleanupExpired}
              onSaveFullEvent={async (payload, isNew) => {
                if (onSaveFullEvent) {
                  await onSaveFullEvent(payload, isNew);
                }
                void onRecordActivityLog?.({
                  action: isNew ? 'Created Event Listing' : 'Edited Event Details',
                  module: 'events',
                  targetLabel: payload.title,
                  details: `${isNew ? 'Published' : 'Updated'} ${payload.categoryName} in ${payload.city}, ${payload.country || 'India'}.`,
                });
              }}
              onUpdateModeration={async (eventId, updates) => {
                await onUpdateEventModeration(eventId, updates);
                void onRecordActivityLog?.({
                  action: 'Updated Event Moderation',
                  module: 'events',
                  targetLabel: eventId,
                  details: `Set ${Object.entries(updates)
                    .map(([k, v]) => `${k}=${v}`)
                    .join(', ')}.`,
                });
              }}
              onExtendListing={async (ev, extraDays) => {
                if (onExtendListing) {
                  await onExtendListing(ev, extraDays);
                }
                void onRecordActivityLog?.({
                  action: 'Extended Event Listing Duration',
                  module: 'events',
                  targetLabel: ev.title,
                  details: `Extended listing validity by +${extraDays} days.`,
                });
              }}
              onDeleteEvent={async (eventId) => {
                await onDeleteEvent(eventId);
                void onRecordActivityLog?.({
                  action: 'Deleted Event',
                  module: 'events',
                  targetLabel: eventId,
                  details: 'Removed event listing from platform.',
                });
              }}
              onOpenLegacyForm={onCreateEvent ? () => onCreateEvent() : undefined}
            />
          )}

          {section === 'private_events' && (
            <section
              aria-label="Private Events"
              className="bg-white rounded-2xl border border-[#E5DFCF] overflow-hidden"
            >
              <div className="p-4 sm:p-5 border-b border-[#F1ECE0] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#FAF8F1] border border-[#E5DFCF] flex items-center justify-center text-[#075C43] shrink-0">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-[#252525]">
                      Private Events (Khaas Dawat)
                    </h2>
                    <p className="text-xs text-[#5B666B]">
                      Invited-only listings. Shown minimally here so admin inspects only when needed.
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#4E5B61] tabular-nums">
                  {privateEvents.length} total
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#FAF8F1] border-b border-[#E5DFCF] text-[#5B666B] font-semibold">
                      <th className="py-3 px-4">Name</th>
                      <th className="py-3 px-3">Organizer</th>
                      <th className="py-3 px-3">Date</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1ECE0]">
                    {privateEvents.map((ev) => {
                      const isHidden = ev.status === 'cancelled';
                      const isPendingReview = ev.moderationStatus === 'pending';
                      const isRejected = ev.moderationStatus === 'rejected';
                      const isLinkOff = ev.inviteLinkActive === false;
                      const statusLabel = isHidden
                        ? 'Hidden'
                        : isPendingReview
                        ? 'Pending Review'
                        : isRejected
                        ? 'Rejected'
                        : isLinkOff
                        ? 'Link Band'
                        : 'Live';
                      const statusTone: 'emerald' | 'gold' | 'red' | 'slate' = isHidden || isRejected
                        ? 'red'
                        : isPendingReview || isLinkOff
                        ? 'gold'
                        : 'emerald';

                      return (
                        <tr key={ev.id} className="hover:bg-[#FAF8F1]/60 transition-colors">
                          <td className="py-3 px-4 font-semibold text-[#252525]">
                            <span className="inline-flex items-center gap-1.5">
                              <Lock className="w-3.5 h-3.5 text-[#5B666B] shrink-0" />
                              <span>{ev.title}</span>
                            </span>
                          </td>
                          <td className="py-3 px-3 text-[#252525]">
                            {ev.organizerName || ev.organizerId || '—'}
                          </td>
                          <td className="py-3 px-3 text-[#4E5B61] tabular-nums">
                            {ev.eventDate || '—'}
                          </td>
                          <td className="py-3 px-3">
                            <StatusIndicator label={statusLabel} tone={statusTone} />
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedEventForDetails(ev);
                                  setEventViewTrigger('list');
                                  navigateTo('events');
                                }}
                                className="h-7 px-2.5 rounded-lg border border-[#E5DFCF] bg-white hover:bg-[#FAF8F1] text-[#075C43] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Eye className="w-3 h-3" />
                                <span>View</span>
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  const nextUpdates = isHidden
                                    ? { status: 'published' as const, moderationStatus: 'private_live' as const }
                                    : { status: 'cancelled' as const };
                                  await onUpdateEventModeration(ev.id, nextUpdates);
                                  void onRecordActivityLog?.({
                                    action: isHidden ? 'Restored Private Event' : 'Hid Private Event',
                                    module: 'events',
                                    targetLabel: ev.title,
                                    details: isHidden
                                      ? 'Restored private event to live status.'
                                      : 'Hidden private event from invite access.',
                                  });
                                }}
                                className={`h-7 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                                  isHidden
                                    ? 'border-[#075C43]/30 bg-[#075C43]/10 text-[#075C43] hover:bg-[#075C43]/15'
                                    : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                }`}
                              >
                                {isHidden ? 'Restore' : 'Hide'}
                              </button>
                              <button
                                type="button"
                                title="Delete Private Event"
                                onClick={() => setConfirmDeletePrivateEv(ev)}
                                className="h-7 px-2 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 inline-flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {privateEvents.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-[#5B666B]">
                          Abhi koi private event (Khaas Dawat) nahi hai.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {section === 'reported_listings' && (
            <AdminReportsSection
              reports={listingReports}
              events={events}
              inteqalAnnouncements={inteqalAnnouncements}
              onResolveReport={async (input) => {
                if (onResolveListingReport) {
                  await onResolveListingReport(input);
                }
                void onRecordActivityLog?.({
                  action: `Resolved Listing Reports (${input.action})`,
                  module: 'events',
                  targetLabel: `${input.targetType}:${input.targetId}`,
                  details: `Admin chose "${input.action}" on reported listing.${input.resolutionNote ? ` Note: ${input.resolutionNote}` : ''}`,
                });
              }}
              onOpenEvent={(ev) => {
                setSelectedEventForDetails(ev);
                setEventViewTrigger('list');
                navigateTo('events');
              }}
            />
          )}

          {section === 'categories' && (
            <AdminCategoriesSection
              categories={categories}
              events={events}
              canViewFinancials={canViewFinancials}
              onSaveCategory={async (cat, isNew) => {
                await onSaveCategory(cat, isNew);
                void onRecordActivityLog?.({
                  action: isNew ? 'Created Event Category' : 'Updated Event Category',
                  module: 'categories',
                  targetLabel: cat.name,
                  details: `Saved category configuration (${cat.name}).`,
                });
              }}
              onSaveSubcategories={onSaveSubcategories}
              onRenameSubcategory={onRenameSubcategory}
              onDeleteSubcategory={onDeleteSubcategory}
            />
          )}

          {section === 'activity' && (
            <AdminActivitySection
              events={events}
              categories={categories}
              onToggleAttendanceEnabled={
                onSaveFullEvent
                  ? async (ev) => {
                      await onSaveFullEvent(
                        {
                          ...ev,
                          attendanceEnabled: ev.attendanceEnabled === false ? true : false,
                        },
                        false
                      );
                    }
                  : undefined
              }
            />
          )}

          {section === 'users' && (
            <AdminUsersDirectorySection
              users={users}
              events={events}
              transactions={transactions}
              isPlatformOwner={isPlatformOwner}
              canViewFinancials={canViewFinancials}
              onUpdateUserRole={async (uid, role, isActive) => {
                await onUpdateUserRole(uid, role, isActive);
                void onRecordActivityLog?.({
                  action: 'Updated User Account Role/Status',
                  module: 'users',
                  targetLabel: uid,
                  details: `Set role=${role}, active=${isActive}.`,
                });
              }}
              onUpdateUserLimit={
                onUpdateUserLimit
                  ? async (uid, dailySubmissionLimit) => {
                      await onUpdateUserLimit(uid, dailySubmissionLimit);
                      void onRecordActivityLog?.({
                        action: 'Updated User Daily Limit',
                        module: 'users',
                        targetLabel: uid,
                        details: `Set dailySubmissionLimit=${dailySubmissionLimit}.`,
                      });
                    }
                  : undefined
              }
              onToggleVerifiedOrganizer={
                onToggleVerifiedOrganizer
                  ? async (uid, verified) => {
                      await onToggleVerifiedOrganizer(uid, verified);
                      void onRecordActivityLog?.({
                        action: verified ? 'Marked User Verified Organizer' : 'Removed Verified Organizer',
                        module: 'users',
                        targetLabel: uid,
                        details: `isVerifiedOrganizer=${verified}.`,
                      });
                    }
                  : undefined
              }
              onOpenEventDetails={(ev) => {
                setSelectedEventForDetails(ev);
                navigateTo('events');
              }}
            />
          )}

          {section === 'organizers' && (
            <AdminOrganizersSection
              organizers={organizers}
              events={events}
              users={users}
              onSaveOrganizer={async (input) => {
                if (onSaveOrganizer) await onSaveOrganizer(input);
                void onRecordActivityLog?.({
                  action: input.id ? 'Updated Organizer Profile' : 'Added Organizer',
                  module: 'organizers',
                  targetLabel: input.organizationName,
                  details: `${input.city}, ${input.country} (${input.status}, verified=${Boolean(input.verified)}).`,
                });
              }}
              onDeleteOrganizer={async (id) => {
                if (onDeleteOrganizer) await onDeleteOrganizer(id);
                void onRecordActivityLog?.({
                  action: 'Deleted Organizer',
                  module: 'organizers',
                  targetLabel: id,
                  details: 'Removed organizer profile.',
                });
              }}
              onToggleOrganizerVerified={
                onToggleOrganizerVerified
                  ? async (org, verified) => {
                      await onToggleOrganizerVerified(org, verified);
                      void onRecordActivityLog?.({
                        action: verified ? 'Verified Masjid / Anjuman' : 'Removed Masjid / Anjuman Verification',
                        module: 'organizers',
                        targetLabel: org.organizationName,
                        details: `verified=${verified}.`,
                      });
                    }
                  : undefined
              }
              onOpenEventDetails={(ev) => {
                setSelectedEventForDetails(ev);
                navigateTo('events');
              }}
            />
          )}

          {section === 'preachers' && (
            <AdminPreachersSection
              preachers={preachers}
              events={events}
              onSavePreacher={async (input) => {
                if (onSavePreacher) await onSavePreacher(input);
                void onRecordActivityLog?.({
                  action: input.id ? 'Updated Preacher Profile' : 'Added Preacher',
                  module: 'preachers',
                  targetLabel: input.name,
                  details: `${input.city}, ${input.country}.`,
                });
              }}
              onDeletePreacher={async (id) => {
                if (onDeletePreacher) await onDeletePreacher(id);
              }}
            />
          )}

          {(section === 'locations' || section === 'cities') && (
            <AdminLocationsMapSection
              locations={worldwideLocations}
              cities={cities}
              events={events}
              categories={categories}
              onSaveLocation={async (input) => {
                if (onSaveLocation) await onSaveLocation(input);
                void onRecordActivityLog?.({
                  action: 'Saved Worldwide Location',
                  module: 'locations',
                  targetLabel: input.venueName,
                  details: `${input.area}, ${input.city}, ${input.country}.`,
                });
              }}
              onDeleteLocation={async (id) => {
                if (onDeleteLocation) await onDeleteLocation(id);
              }}
              onSaveCity={onSaveCity}
              onOpenEventDetails={(ev) => {
                setSelectedEventForDetails(ev);
                navigateTo('events');
              }}
            />
          )}

          {(section === 'financial_overview' ||
            section === 'event_revenue' ||
            section === 'promotion_revenue' ||
            section === 'donation_collections') && (
            <AdminMasterFinancialDashboard
              activeTab={section}
              onSelectTab={(tab) => navigateTo(tab)}
              canViewFinancials={canViewFinancials}
              events={events}
              inteqalAnnouncements={inteqalAnnouncements}
              transactions={transactions}
              promotionPayments={promotionPayments}
              donations={donations}
              onOpenDonationsModule={() => navigateTo('donation_dashboard')}
              onOpenBusinessPayments={() => navigateTo('promotion_payments')}
            />
          )}

          {(section === 'payments' || section === 'refunds' || section === 'invoices') && (
            <AdminPaymentsSection
              mode={section === 'refunds' ? 'refunds' : section === 'invoices' ? 'invoices' : 'all'}
              canViewFinancials={canViewFinancials}
              transactions={transactions}
              donations={donations}
              onUpdateTransactionStatus={async (txn, nextStatus, reason) => {
                if (onUpdateTransactionStatus) {
                  await onUpdateTransactionStatus(txn, nextStatus, reason);
                }
                void onRecordActivityLog?.({
                  action: nextStatus === 'refunded' ? 'Processed Payment Refund' : 'Updated Transaction',
                  module: 'payments',
                  targetLabel: txn.invoiceNumber,
                  details: `${nextStatus.toUpperCase()}: ${reason || txn.transactionRef}`,
                });
              }}
            />
          )}

          {section === 'pricing' && (
            <AdminPricingSection
              canViewFinancials={canViewFinancials}
              pricingRules={pricingRules}
              categories={categories}
              onSavePricingRule={async (rule) => {
                if (onSavePricingRule) await onSavePricingRule(rule);
                void onRecordActivityLog?.({
                  action: 'Updated Pricing Rule',
                  module: 'pricing',
                  targetLabel: rule.categoryName,
                  details: `1-day fee ₹${rule.pricePerDayInr}, discount ${rule.discountPercent || 0}%.`,
                });
              }}
            />
          )}

          {section === 'reports' && (
            <AdminRevenueReportsSection
              canViewFinancials={canViewFinancials}
              events={events}
              categories={categories}
              users={users}
              organizers={organizers}
              transactions={transactions}
              donations={donations}
              inteqalAnnouncements={inteqalAnnouncements}
              promotionPayments={promotionPayments}
            />
          )}

          {(section === 'business_dashboard' ||
            section === 'business_directory' ||
            section === 'business_listings' ||
            section === 'active_promotions' ||
            section === 'promotion_packages' ||
            section === 'promotion_pricing' ||
            section === 'promotion_payments') && (
            <AdminBusinessPromotionSection
              activeTab={section as BusinessPromotionTab}
              onSelectTab={(tab) => navigateTo(tab)}
              canViewFinancials={canViewFinancials}
              businesses={businesses}
              promotions={businessPromotions}
              placements={promotionPlacements}
              packages={promotionPackages}
              pricingRules={promotionPricingRules}
              promotionPayments={promotionPayments}
              onSaveBusiness={async (input) => {
                if (onSaveBusiness) await onSaveBusiness(input);
              }}
              onUpdateBusinessStatus={async (biz, status) => {
                if (onUpdateBusinessStatus) await onUpdateBusinessStatus(biz, status);
              }}
              onSavePromotion={async (input) => {
                if (onSaveBusinessPromotion) await onSaveBusinessPromotion(input);
              }}
              onUpdatePromotionStatus={async (promo, approvalStatus, paymentStatus) => {
                if (onUpdateBusinessPromotionStatus) {
                  await onUpdateBusinessPromotionStatus(promo, approvalStatus, paymentStatus);
                }
              }}
              onSavePlacement={async (placement) => {
                if (onSavePromotionPlacement) await onSavePromotionPlacement(placement);
              }}
              onSavePackage={async (pkg) => {
                if (onSavePromotionPackage) await onSavePromotionPackage(pkg);
              }}
              onSavePricingRule={async (rule) => {
                if (onSavePromotionPricingRule) await onSavePromotionPricingRule(rule);
              }}
              onRecordPromotionPayment={async (input) => {
                if (onRecordPromotionPayment) await onRecordPromotionPayment(input);
              }}
              onRecordActivityLog={onRecordActivityLog}
            />
          )}

          {(section === 'donation_dashboard' ||
            section === 'donation_records' ||
            section === 'donor_management' ||
            section === 'donation_campaigns' ||
            section === 'donation_receipts' ||
            section === 'donation_reports' ||
            section === 'donations') && (
            <AdminDonationsSection
              activeTab={
                (section === 'donations' ? 'donation_dashboard' : section) as DonationSectionTab
              }
              onSelectTab={(tab) => navigateTo(tab)}
              canViewFinancials={canViewFinancials}
              donations={donations}
              campaigns={donationCampaigns}
              events={events}
              onSaveCampaign={async (input) => {
                if (onSaveDonationCampaign) await onSaveDonationCampaign(input);
              }}
              onSaveDonation={async (input) => {
                if (onSaveDonationRecord) await onSaveDonationRecord(input);
              }}
              onRefundDonation={async (don, reason) => {
                if (onRefundDonation) await onRefundDonation(don, reason);
              }}
              onRecordActivityLog={onRecordActivityLog}
            />
          )}

          {section === 'notifications' && (
            <AdminNotificationsSection
              campaigns={campaigns}
              events={events}
              categories={categories}
              onSendCampaign={async (input) => {
                if (onSendCampaign) await onSendCampaign(input);
                void onRecordActivityLog?.({
                  action: 'Sent Notification Campaign',
                  module: 'notifications',
                  targetLabel: input.title,
                  details: `Target: ${input.targetCountry} (${input.targetAudience}).`,
                });
              }}
            />
          )}

          {section === 'cms' && (
            <AdminCmsSection
              pages={cmsPages}
              currentAdminName={currentAdminName}
              onSavePage={async (page) => {
                if (onSaveCmsPage) await onSaveCmsPage(page);
                void onRecordActivityLog?.({
                  action: 'Updated CMS Page',
                  module: 'cms',
                  targetLabel: page.title,
                  details: `Published=${page.isPublished}.`,
                });
              }}
            />
          )}

          {section === 'admins' && (
            <AdminRolesSecuritySection
              users={users}
              adminRecords={adminRecords}
              rolePermissions={rolePermissions}
              isPlatformOwner={isPlatformOwner}
              onUpdateUserRole={async (uid, role, isActive) => {
                await onUpdateUserRole(uid, role, isActive);
                void onRecordActivityLog?.({
                  action: 'Modified Admin Privilege',
                  module: 'admins',
                  targetLabel: uid,
                  details: `Role changed to ${role}.`,
                });
              }}
              onSaveRolePermission={async (record) => {
                if (onSaveRolePermission) await onSaveRolePermission(record);
                void onRecordActivityLog?.({
                  action: 'Updated Role Permission Matrix',
                  module: 'admins',
                  targetLabel: record.label,
                  details: 'Adjusted module CRUD matrix.',
                });
              }}
            />
          )}

          {section === 'settings' && platformSettings && (
            <AdminSettingsSection
              appSettings={appSettings}
              platformSettings={platformSettings}
              cities={cities}
              currentAdminName={currentAdminName}
              currentAdminEmail={currentAdminEmail}
              activeRole={activeRole}
              onSaveAppSettings={async (next) => {
                await onSaveSettings(next);
                void onRecordActivityLog?.({
                  action: 'Updated System Settings',
                  module: 'settings',
                  targetLabel: 'Platform Config',
                  details: `Mode=${next.listingMode || 'free'}, ListingPrice=₹${next.paidListingPlaceholderPriceInr ?? next.eventPublishingFeeInr}, MonthlyPlan=₹${next.paidMonthlyPlanPriceInr ?? 999}, Retention=${next.pastEventRetentionDays}d.`,
                });
              }}
              onSavePlatformSettings={(next) => {
                onSavePlatformSettings?.(next);
              }}
            />
          )}

          {section === 'logs' && <AdminActivityLogsSection logs={activityLogs} />}

          {/* Preserved Legacy Inteqal Moderation Section */}
          {section === 'inteqal' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-[#252525]">
                    {t.admin.inteqal}
                  </h1>
                  <p className="text-xs text-[#5B666B] mt-0.5">
                    Moderate 24-hour bereavement & Namaz-e-Janaza announcements.
                  </p>
                </div>
                {onEditEvent && (
                  <button
                    type="button"
                    onClick={() => navigateTo('events')}
                    className="h-9 px-3 rounded-lg border border-[#E5DFCF] bg-white text-xs font-semibold text-[#075C43] cursor-pointer"
                  >
                    Open Event Listings
                  </button>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-[#E5DFCF] overflow-hidden shadow-xs">
                {inteqalAnnouncements.length === 0 ? (
                  <div className="p-8 text-center text-sm text-[#5B666B]">
                    {t.inteqal.noListings}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left tabular-nums">
                      <thead className="bg-[#FAF8F1] border-b border-[#E5DFCF] text-[11px] uppercase tracking-wider text-[#5B666B]">
                        <tr>
                          <th className="py-3 px-4 font-semibold">Deceased</th>
                          <th className="py-3 px-4 font-semibold">Burial & Kabrastan</th>
                          <th className="py-3 px-4 font-semibold">Applicant</th>
                          {canViewFinancials && (
                            <th className="py-3 px-4 font-semibold">Payment</th>
                          )}
                          <th className="py-3 px-4 font-semibold">Status</th>
                          <th className="py-3 px-4 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFECE2]">
                        {sortedInteqalAnnouncements.map((item) => {
                          const lifecycle = getInteqalLifecycleState(item);
                          const expiryMs = getInteqalExpiryMs(item);
                          const deceasedInfo = extractInteqalDeceasedInfo(item, lang);
                          const img = resolveInteqalCardImage(item);
                          const deceasedSubline =
                            deceasedInfo.relationshipLabel ||
                            deceasedInfo.legacyNeutralFatherLabel;
                          const isPendingMod =
                            item.moderationStatus === 'pending' && item.status !== 'archived';
                          return (
                            <tr key={item.id} className="hover:bg-[#FAF8F1]/65 align-top">
                              <td className="py-3 px-4">
                                <div className="flex items-start gap-2.5">
                                  <div className="w-12 aspect-[3/4] rounded-lg border border-slate-200 bg-slate-100 overflow-hidden shrink-0">
                                    {img.cardSrc ? (
                                      <img
                                        src={img.cardSrc}
                                        alt={deceasedInfo.name || item.deceasedName}
                                        loading="lazy"
                                        className="w-full h-full object-cover object-top"
                                      />
                                    ) : (
                                      <div className="w-full h-full flex items-center justify-center text-[10px] font-semibold text-slate-400">
                                        3:4
                                      </div>
                                    )}
                                  </div>
                                  <div className="min-w-0 space-y-0.5">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {item.isUrgent && isPendingMod && (
                                        <span className="px-1.5 py-0.5 rounded bg-red-50 border border-red-200 text-red-700 text-[10px] font-bold uppercase">
                                          Urgent
                                        </span>
                                      )}
                                      <span className="font-semibold text-[#252525]">
                                        {deceasedInfo.name || item.deceasedName}
                                      </span>
                                    </div>
                                    {deceasedSubline && (
                                      <div className="text-xs font-medium text-[#075C43]">
                                        {deceasedSubline}
                                      </div>
                                    )}
                                    <div className="text-[11px] text-[#5B666B]">
                                      {[
                                        deceasedInfo.gender
                                          ? getDeceasedGenderLabel(deceasedInfo.gender, lang)
                                          : '',
                                        item.age?.trim() || '',
                                      ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-4 text-xs text-[#5B666B]">
                                <div className="font-medium text-[#252525]">
                                  {item.burialDate} · {item.burialTime}
                                </div>
                                {item.janazaPlace && (
                                  <div className="text-[11px] text-[#4E5B61]">
                                    Janaza: {item.janazaPlace}
                                  </div>
                                )}
                                <div>
                                  {item.graveyardName}, {item.city}
                                </div>
                                {expiryMs !== null && (
                                  <div className="text-[11px] mt-0.5">
                                    Expires: {formatIstDateTimeLabel(expiryMs)}
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-4 text-xs text-[#5B666B]">
                                <div className="font-medium text-[#252525]">
                                  {item.applicantName} ({item.applicantRelation})
                                </div>
                                <div className="tabular-nums">
                                  {inteqalContactsMap[item.id] || item.applicantContact || '—'}
                                </div>
                              </td>
                              {canViewFinancials && (
                                <td className="py-3 px-4 text-xs">
                                  <div className="font-semibold text-[#075C43]">
                                    ₹{item.paymentAmountInr ?? 0} · {(item.paymentMethod || 'free').toUpperCase()}
                                  </div>
                                  <div className="font-mono text-[#5B666B]">
                                    {item.paymentReference}
                                  </div>
                                </td>
                              )}
                              <td className="py-3 px-4 text-xs font-semibold uppercase space-y-1">
                                <div
                                  className={
                                    isPendingMod
                                      ? 'text-amber-700'
                                      : item.moderationStatus === 'rejected'
                                      ? 'text-red-700'
                                      : lifecycle === 'active' || lifecycle === 'upcoming'
                                      ? 'text-[#075C43]'
                                      : lifecycle === 'expired'
                                      ? 'text-red-700'
                                      : 'text-[#5B666B]'
                                  }
                                >
                                  {isPendingMod
                                    ? 'Pending'
                                    : item.moderationStatus === 'rejected'
                                    ? 'Rejected'
                                    : lifecycle}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-right">
                                <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                  {onModerateInteqal &&
                                    (isPendingMod || item.moderationStatus === 'rejected') && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => void onModerateInteqal(item.id, 'approved')}
                                          className="h-8 px-2.5 rounded-lg bg-[#075C43] hover:bg-[#054635] text-white text-xs font-semibold cursor-pointer"
                                        >
                                          Approve
                                        </button>
                                        {item.moderationStatus !== 'rejected' && (
                                          <button
                                            type="button"
                                            onClick={() => void onModerateInteqal(item.id, 'rejected')}
                                            className="h-8 px-2.5 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-semibold cursor-pointer"
                                          >
                                            Reject
                                          </button>
                                        )}
                                      </>
                                    )}
                                  <button
                                    type="button"
                                    onClick={() => setInspectedInteqalId(item.id)}
                                    className="h-8 px-2.5 rounded-lg border border-[#E5DFCF] bg-white text-xs font-medium text-[#075C43] inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>Details</span>
                                  </button>
                                  {onEditInteqal && (
                                    <button
                                      type="button"
                                      onClick={() => onEditInteqal(item)}
                                      className="h-8 px-2.5 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1] text-xs font-medium text-[#252525] inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Pencil className="w-3 h-3" />
                                      <span>{t.actions.edit}</span>
                                    </button>
                                  )}
                                  {item.status !== 'archived' ? (
                                    <button
                                      type="button"
                                      onClick={() => void onUpdateInteqalStatus(item.id, 'archived')}
                                      className="h-8 px-2.5 rounded-lg border border-[#E5DFCF] bg-white text-xs text-[#252525] cursor-pointer"
                                    >
                                      Archive
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => void onUpdateInteqalStatus(item.id, 'published')}
                                      className="h-8 px-2.5 rounded-lg bg-[#075C43] text-white text-xs cursor-pointer"
                                    >
                                      Republish
                                    </button>
                                  )}
                                  {confirmDeleteInteqalId === item.id ? (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await onDeleteInteqal(item.id);
                                        setConfirmDeleteInteqalId(null);
                                      }}
                                      className="h-8 px-2.5 rounded-lg bg-red-700 text-white text-xs font-semibold cursor-pointer"
                                    >
                                      Confirm Delete
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteInteqalId(item.id)}
                                      className="h-8 w-8 rounded-lg text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Preserved Hijri Calendar Hilal Administration */}
          {section === 'hijriCalendar' && onSaveHijriMonthStart && onDeleteHijriMonthStart && (
            <HijriAdminSection
              records={hijriMonthStarts}
              shiaOccasionOverrides={shiaOccasionOverrides}
              onSaveMonthStart={onSaveHijriMonthStart}
              onDeleteMonthStart={onDeleteHijriMonthStart}
              onSaveShiaOccasion={onSaveShiaOccasion}
              onDeleteShiaOccasion={onDeleteShiaOccasion}
            />
          )}

          {/* Promotional Banners & Sponsorship Moderation */}
          {section === 'banners' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-[#252525]">
                  Promotional Banners & Ads
                </h1>
                <p className="text-xs text-[#5B666B] mt-0.5">
                  Home carousel displays 3–5 active banners (1:1 1080×1080 mobile square, optional 2:1 desktop image).
                </p>
              </div>

              <form
                onSubmit={handleAddBannerSubmit}
                className="bg-white rounded-2xl border border-[#E5DFCF] p-5 space-y-4 text-sm shadow-xs"
              >
                <div className="text-base font-bold text-[#075C43]">
                  Publish Home Banner / Sponsored Ad
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={bannerBusinessName}
                    onChange={(e) => setBannerBusinessName(e.target.value)}
                    placeholder="Brand / Business Name (optional)"
                    maxLength={120}
                    className="h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={bannerTitle}
                    onChange={(e) => setBannerTitle(e.target.value)}
                    placeholder="Banner Headline / Offer *"
                    maxLength={120}
                    className="h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
                  />
                  <input
                    type="text"
                    value={bannerSubtitle}
                    onChange={(e) => setBannerSubtitle(e.target.value)}
                    placeholder="1-Line Offer / Subtitle"
                    maxLength={220}
                    className="sm:col-span-2 h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
                  />
                  <select
                    value={bannerType}
                    onChange={(e) =>
                      setBannerType(e.target.value as 'community' | 'announcement' | 'sponsored')
                    }
                    className="h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs"
                  >
                    <option value="sponsored">Sponsored Advertisement</option>
                    <option value="community">Community Graphic</option>
                    <option value="announcement">Announcement</option>
                  </select>
                  <select
                    value={bannerCity}
                    onChange={(e) => setBannerCity(e.target.value)}
                    className="h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs"
                  >
                    {cities.map((c) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                  <div className="sm:col-span-2 space-y-1">
                    <input
                      type="text"
                      value={bannerLinkUrl}
                      onChange={(e) => {
                        setBannerLinkUrl(e.target.value);
                        if (bannerLinkError) setBannerLinkError(null);
                      }}
                      placeholder="Destination URL (https://...)"
                      className="w-full h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs"
                    />
                    {bannerLinkError && <p className="text-xs text-red-700">{bannerLinkError}</p>}
                  </div>
                  <div>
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
                      label="Mobile Square Banner (1:1 · 1080×1080 WebP < 150 KB)"
                      required
                      ctaLabel="Upload 1:1 Mobile Banner"
                      changeLabel="Change Mobile Banner"
                      hint="Fixed 1:1 square crop (1080×1080 WebP under 150 KB)"
                      value={bannerMobileImage}
                      externalError={bannerImageError}
                      onChange={(url) => {
                        setBannerMobileImage(url);
                        setBannerImageError(null);
                      }}
                      onRemove={() => setBannerMobileImage('')}
                    />
                  </div>
                  <div>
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
                      label="Desktop / Tablet Banner (Optional · 2:1 WebP < 150 KB)"
                      ctaLabel="Upload Optional 2:1 Desktop Banner"
                      changeLabel="Change Desktop Banner"
                      hint="Optional 2:1 landscape crop. Agar khali chhodein to 1:1 mobile image center-crop hokar use hogi."
                      value={bannerDesktopImage}
                      onChange={(url) => setBannerDesktopImage(url)}
                      onRemove={() => setBannerDesktopImage('')}
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="h-10 px-4 rounded-xl bg-[#075C43] text-white hover:bg-[#054635] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Publish Banner</span>
                </button>
              </form>

              <div className="bg-white rounded-2xl border border-[#E5DFCF] divide-y divide-[#EFECE2] shadow-xs">
                {banners.map((b) => {
                  const safeDestUrl = sanitizeExternalBannerUrl(b.linkUrl);
                  const isEditingBanner = editingBannerId === b.id;
                  const mobilePreview = b.mobileImageUrl || b.imageUrl;
                  return (
                    <div key={b.id} className="p-4 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          {mobilePreview && (
                            <img
                              src={mobilePreview}
                              alt={b.title}
                              loading="lazy"
                              className="w-14 h-14 rounded-xl object-cover border border-[#E5DFCF] shrink-0 bg-[#043D2E]"
                            />
                          )}
                          <div className="min-w-0 space-y-0.5">
                            <div className="text-xs font-semibold text-[#9A7729]">
                              {b.type.toUpperCase()} · {b.city} · {b.clicks} clicks
                              {b.desktopImageUrl ? ' · 2:1 Desktop' : ' · 1:1 Auto Center'}
                            </div>
                            <div className="font-bold text-sm text-[#252525] truncate">
                              {b.businessName ? `${b.businessName} — ${b.title}` : b.title}
                            </div>
                            <div className="text-xs text-[#5B666B]">
                              {b.startDate} to {b.endDate} · Status: {b.status}
                            </div>
                            {safeDestUrl && (
                              <div className="text-xs flex items-center gap-1.5 text-[#075C43]">
                                <Link2 className="w-3.5 h-3.5 shrink-0" />
                                <a
                                  href={safeDestUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="hover:underline truncate inline-flex items-center gap-1"
                                >
                                  <span className="truncate">{safeDestUrl}</span>
                                  <ExternalLink className="w-3 h-3 shrink-0" />
                                </a>
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              if (isEditingBanner) {
                                setEditingBannerId(null);
                              } else {
                                setEditingBannerId(b.id);
                                setEditingBannerTitle(b.title || '');
                                setEditingBannerSubtitle(b.subtitle || '');
                                setEditingBannerBusinessName(b.businessName || '');
                                setEditingBannerLinkValue(b.linkUrl || '');
                                setEditingBannerMobileImage(b.mobileImageUrl || b.imageUrl || '');
                                setEditingBannerDesktopImage(b.desktopImageUrl || '');
                                setEditingBannerError(null);
                              }
                            }}
                            className="h-8 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1] text-xs font-medium text-[#075C43] cursor-pointer"
                          >
                            {isEditingBanner ? 'Cancel' : 'Edit Banner'}
                          </button>
                          {b.status !== 'active' ? (
                            <button
                              type="button"
                              onClick={() => void onUpdateBanner(b.id, { status: 'active' })}
                              className="h-8 px-3 rounded-lg bg-[#075C43] text-white text-xs font-semibold cursor-pointer"
                            >
                              Activate
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void onUpdateBanner(b.id, { status: 'inactive' })}
                              className="h-8 px-3 rounded-lg border border-[#E5DFCF] text-xs cursor-pointer"
                            >
                              Deactivate
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void onDeleteBanner(b.id)}
                            className="h-8 w-8 rounded-lg text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      {isEditingBanner && (
                        <div className="p-3.5 rounded-xl bg-[#FAF8F1] border border-[#E5DFCF] space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <input
                              type="text"
                              value={editingBannerBusinessName}
                              onChange={(e) => setEditingBannerBusinessName(e.target.value)}
                              placeholder="Brand / Business Name"
                              maxLength={120}
                              className="h-9 px-3 rounded-lg border border-[#E5DFCF] bg-white text-xs"
                            />
                            <input
                              type="text"
                              value={editingBannerTitle}
                              onChange={(e) => setEditingBannerTitle(e.target.value)}
                              placeholder="Banner Headline *"
                              maxLength={120}
                              className="h-9 px-3 rounded-lg border border-[#E5DFCF] bg-white text-xs"
                            />
                            <input
                              type="text"
                              value={editingBannerSubtitle}
                              onChange={(e) => setEditingBannerSubtitle(e.target.value)}
                              placeholder="1-Line Offer / Subtitle"
                              maxLength={220}
                              className="h-9 px-3 rounded-lg border border-[#E5DFCF] bg-white text-xs"
                            />
                            <input
                              type="text"
                              value={editingBannerLinkValue}
                              onChange={(e) => setEditingBannerLinkValue(e.target.value)}
                              placeholder="Destination URL (https://...)"
                              className="h-9 px-3 rounded-lg border border-[#E5DFCF] bg-white text-xs"
                            />
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <UniversalImageUploader
                              preset="homeBannerMobile"
                              targetWidth={1080}
                              targetHeight={1080}
                              aspectRatio={1}
                              maxByteSize={148 * 1024}
                              outputFormat="image/webp"
                              label="Mobile Square Banner (1:1 · 1080×1080)"
                              required
                              value={editingBannerMobileImage}
                              onChange={(url) => setEditingBannerMobileImage(url)}
                              onRemove={() => setEditingBannerMobileImage('')}
                            />
                            <UniversalImageUploader
                              preset="homeBannerDesktop"
                              targetWidth={1200}
                              targetHeight={600}
                              aspectRatio={2}
                              maxByteSize={148 * 1024}
                              outputFormat="image/webp"
                              label="Desktop Banner (Optional · 2:1)"
                              value={editingBannerDesktopImage}
                              onChange={(url) => setEditingBannerDesktopImage(url)}
                              onRemove={() => setEditingBannerDesktopImage('')}
                            />
                          </div>
                          {editingBannerError && (
                            <p className="text-xs text-red-700 font-medium">{editingBannerError}</p>
                          )}
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              disabled={savingBannerEdit}
                              onClick={() => void handleSaveBannerEdit(b.id)}
                              className="h-9 px-4 rounded-lg bg-[#075C43] text-white text-xs font-semibold cursor-pointer disabled:opacity-55"
                            >
                              {savingBannerEdit ? 'Saving...' : 'Save Banner Changes'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Inteqal Inspector Modal */}
      {inspectedInteqal && (() => {
        const deceasedInfo = extractInteqalDeceasedInfo(inspectedInteqal, lang);
        const img = resolveInteqalCardImage(inspectedInteqal);
        const photoSrc = img.detailSrc || img.cardSrc;
        const itemLogs = moderationHistory.filter(
          (entry) => entry.targetType === 'inteqal' && entry.targetId === inspectedInteqal.id
        );
        return (
          <div
            className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setInspectedInteqalId(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto"
            >
              <div className="flex items-start gap-3.5 border-b border-slate-200 pb-3.5">
                <div className="w-20 aspect-[3/4] rounded-xl border border-slate-200 bg-slate-100 overflow-hidden shrink-0">
                  {photoSrc ? (
                    <img
                      src={photoSrc}
                      alt={deceasedInfo.name || inspectedInteqal.deceasedName}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400 text-[11px] text-center p-1">
                      No Photo
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#075C43]">
                      <span>Inteqal Announcement</span>
                      {inspectedInteqal.isUrgent && (
                        <span className="px-1.5 py-0.5 rounded bg-red-50 border border-red-200 text-red-700 text-[10px]">
                          Urgent
                        </span>
                      )}
                    </div>
                    <h2 className="text-lg font-bold text-[#252525] break-words">
                      {deceasedInfo.name || inspectedInteqal.deceasedName}
                    </h2>
                    <div className="text-xs text-slate-500">
                      {deceasedInfo.relationshipLabel || deceasedInfo.legacyNeutralFatherLabel || '—'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectedInteqalId(null)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="text-xs space-y-1.5 text-slate-600">
                {inspectedInteqal.inteqalDate && (
                  <div>
                    <strong className="text-[#252525]">Inteqal Date:</strong>{' '}
                    {inspectedInteqal.inteqalDate}
                  </div>
                )}
                <div>
                  <strong className="text-[#252525]">Namaz-e-Janaza:</strong>{' '}
                  {inspectedInteqal.burialDate} · {inspectedInteqal.burialTime}
                  {inspectedInteqal.janazaPlace ? ` · ${inspectedInteqal.janazaPlace}` : ''}
                </div>
                <div>
                  <strong className="text-[#252525]">Kabrastan:</strong>{' '}
                  {inspectedInteqal.graveyardName}, {inspectedInteqal.city}
                </div>
                <div>
                  <strong className="text-[#252525]">Applicant:</strong>{' '}
                  {inspectedInteqal.applicantName} (
                  <span className="tabular-nums">
                    {inteqalContactsMap[inspectedInteqal.id] || inspectedInteqal.applicantContact || '—'}
                  </span>
                  )
                </div>
                <div>
                  <strong className="text-[#252525]">Contact Privacy:</strong>{' '}
                  {getContactVisibilityLabel(normalizeContactVisibility(inspectedInteqal), lang)}
                </div>
              </div>
              {itemLogs.length > 0 && (
                <div className="text-xs space-y-1 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <div className="font-bold text-[#075C43]">Moderation Trail</div>
                  {itemLogs.map((l) => (
                    <div key={l.id} className="text-slate-600">
                      {l.action}: {l.changesSummary}
                    </div>
                  ))}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                {onEditInteqal && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = inspectedInteqal;
                      setInspectedInteqalId(null);
                      onEditInteqal(target);
                    }}
                    className="h-9 px-4 rounded-xl bg-[#075C43] text-white text-xs font-semibold cursor-pointer"
                  >
                    Edit Inteqal
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setInspectedInteqalId(null)}
                  className="h-9 px-4 rounded-xl border border-[#E5DFCF] text-xs font-medium cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}
      {/* Private Event Delete Confirmation */}
      {confirmDeletePrivateEv && (
        <DeleteConfirmationDialog
          isOpen={true}
          title="Delete Private Event"
          itemTitle={confirmDeletePrivateEv.title}
          description={`Organizer: ${confirmDeletePrivateEv.organizerName || '—'} · Date: ${confirmDeletePrivateEv.eventDate}. This permanently deletes the private event.`}
          onCancel={() => setConfirmDeletePrivateEv(null)}
          onConfirm={async () => {
            const target = confirmDeletePrivateEv;
            await onDeleteEvent(target.id);
            void onRecordActivityLog?.({
              action: 'Deleted Private Event',
              module: 'events',
              targetLabel: target.title,
              details: `Deleted private event ${target.id}.`,
            });
            setConfirmDeletePrivateEv(null);
          }}
        />
      )}
    </div>
  );
}
