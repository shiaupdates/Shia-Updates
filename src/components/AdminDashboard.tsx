import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Bell,
  Building2,
  Calendar,
  CalendarDays,
  ChevronRight,
  CreditCard,
  ExternalLink,
  Eye,
  FileText,
  Globe2,
  HeartHandshake,
  History,
  Home,
  Image as ImageIcon,
  LayoutDashboard,
  Link2,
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
  CommunityEvent,
  DonationCampaign,
  DonationRecord,
  EventCategory,
  EventSubcategory,
  ExtendedPaymentMethod,
  HijriMonthStartRecord,
  InteqalAnnouncement,
  LanguageCode,
  ModerationHistoryEntry,
  OrganizerProfile,
  PaymentTransactionRecord,
  PreacherProfile,
  PricingRuleRecord,
  PromotionApprovalStatus,
  PromotionPlacementOption,
  PromotionalBanner,
  RolePermissionMatrixRecord,
  TransactionStatus,
  UserProfile,
  WorldwideLocationNode,
} from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import { POSTER_PRESETS } from '../data/seedData';
import { resolveEffectiveAdminRole } from '../data/adminSeedData';
import {
  addDaysToDateStr,
  getTodayDateStr,
  isPastEvent,
  sanitizeExternalBannerUrl,
} from '../utils/formatters';
import {
  formatIstDateTimeLabel,
  getInteqalExpiryMs,
  getInteqalLifecycleState,
} from '../utils/inteqalExpiry';
import {
  extractInteqalDeceasedInfo,
  getDeceasedGenderLabel,
} from '../utils/deceasedPerson';
import { UniversalImageUploader } from './UniversalImageUploader';
import { HijriAdminSection } from './HijriAdminSection';
import { AdminOverviewSection } from './admin/AdminOverviewSection';
import { AdminEventsSection } from './admin/AdminEventsSection';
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
import { canRoleAccessModule, type FullAdminSection } from './admin/AdminShared';

export type AdminSection =
  | FullAdminSection
  | 'banners'
  | 'cities'
  | 'donations';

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
  moderationHistory?: ModerationHistoryEntry[];
  hijriMonthStarts?: HijriMonthStartRecord[];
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
    updates: Partial<Pick<CommunityEvent, 'status' | 'moderationStatus'>>
  ) => Promise<void>;
  onDeleteEvent: (eventId: string) => Promise<void>;
  onUpdateBanner: (
    bannerId: string,
    updates: Partial<Pick<PromotionalBanner, 'status' | 'startDate' | 'endDate' | 'placement' | 'linkUrl'>>
  ) => Promise<void>;
  onCreateCommunityBanner: (
    input: Omit<PromotionalBanner, 'id' | 'status' | 'clicks' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteBanner: (bannerId: string) => Promise<void>;
  onUpdateUserRole: (uid: string, role: UserProfile['role'], isActive: boolean) => Promise<void>;
  onUpdateInteqalStatus: (announcementId: string, status: InteqalAnnouncement['status']) => Promise<void>;
  onDeleteInteqal: (announcementId: string) => Promise<void>;
  onSaveHijriMonthStart?: (
    input: Omit<HijriMonthStartRecord, 'id' | 'updatedByUid' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteHijriMonthStart?: (monthId: string) => Promise<void>;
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
  moderationHistory = [],
  hijriMonthStarts = [],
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
  onUpdateBanner,
  onCreateCommunityBanner,
  onDeleteBanner,
  onUpdateUserRole,
  onUpdateInteqalStatus,
  onDeleteInteqal,
  onSaveHijriMonthStart,
  onDeleteHijriMonthStart,
  onSaveSettings,
  onSaveOrganizer,
  onDeleteOrganizer,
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
    return s;
  };

  const [section, setSection] = useState<AdminSection>(normalizeInitial(initialSection));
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

  // Legacy Inteqal inspector state
  const [inspectedInteqalId, setInspectedInteqalId] = useState<string | null>(null);
  const [confirmDeleteInteqalId, setConfirmDeleteInteqalId] = useState<string | null>(null);

  // Legacy Banner composer state
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSubtitle, setBannerSubtitle] = useState('');
  const [bannerType, setBannerType] = useState<'community' | 'announcement' | 'sponsored'>('community');
  const [bannerCity, setBannerCity] = useState(cities[0]?.name || 'Mumbai');
  const [bannerLinkUrl, setBannerLinkUrl] = useState('');
  const [bannerLinkError, setBannerLinkError] = useState<string | null>(null);
  const [bannerImage, setBannerImage] = useState(POSTER_PRESETS[0].url);
  const [editingBannerLinkId, setEditingBannerLinkId] = useState<string | null>(null);
  const [editingBannerLinkValue, setEditingBannerLinkValue] = useState('');
  const [editingBannerLinkError, setEditingBannerLinkError] = useState<string | null>(null);
  const [savingBannerLink, setSavingBannerLink] = useState(false);

  // Date-range filtered events for dashboard/reports when not 'all'
  const dateScopedEvents = useMemo(() => {
    if (dateRangeFilter === 'all') return events;
    const days = dateRangeFilter === '7d' ? 7 : dateRangeFilter === '30d' ? 30 : 90;
    const cutoff = addDaysToDateStr(todayStr, -days);
    return events.filter((e) => e.eventDate >= cutoff || !isPastEvent(e, todayStr));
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
        { id: 'events', label: 'Event Management', icon: Calendar, badge: events.length, moduleKey: 'events' },
        { id: 'categories', label: 'Event Categories', icon: Tags, moduleKey: 'categories' },
        { id: 'activity', label: 'Registrations & Activity', icon: Activity, moduleKey: 'activity' },
        { id: 'inteqal', label: 'Inteqal Listings', icon: HeartHandshake, badge: inteqalAnnouncements.length },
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
      type: bannerType,
      imageUrl: bannerImage || POSTER_PRESETS[0].url,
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
    setBannerLinkUrl('');
    setBannerImage(POSTER_PRESETS[0].url);
  };

  const handleSaveBannerLink = async (bannerId: string) => {
    setEditingBannerLinkError(null);
    const trimmed = editingBannerLinkValue.trim();
    let nextLinkUrl = '';
    if (trimmed) {
      const safe = sanitizeExternalBannerUrl(trimmed);
      if (!safe) {
        setEditingBannerLinkError('Please enter a valid external URL.');
        return;
      }
      nextLinkUrl = safe;
    }
    setSavingBannerLink(true);
    try {
      await onUpdateBanner(bannerId, { linkUrl: nextLinkUrl });
      setEditingBannerLinkId(null);
    } finally {
      setSavingBannerLink(false);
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
                  <option value="hi">HI</option>
                  <option value="ur">UR</option>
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
                  {(expiringSoonCount > 0 || pendingBannersCount > 0) && (
                    <span className="w-2 h-2 rounded-full bg-[#C5A04A] absolute top-1.5 right-1.5" />
                  )}
                </button>
                {bellOpen && (
                  <div className="absolute right-0 top-11 z-40 w-72 bg-white rounded-2xl border border-[#E5DFCF] shadow-xl p-3 space-y-2 text-xs">
                    <div className="font-bold text-[#252525] border-b border-[#EFECE2] pb-2">
                      Operational Alerts
                    </div>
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
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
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
                navigateTo('events');
              }}
              onOpenEventDetails={(ev) => {
                setSelectedEventForDetails(ev);
                setEventViewTrigger('list');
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
              adminUid={adminUid}
              canViewFinancials={canViewFinancials}
              initialViewMode={eventViewTrigger}
              selectedEventForDetails={selectedEventForDetails}
              onClearSelectedDetails={() => setSelectedEventForDetails(null)}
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
              onSaveOrganizer={async (input) => {
                if (onSaveOrganizer) await onSaveOrganizer(input);
                void onRecordActivityLog?.({
                  action: input.id ? 'Updated Organizer Profile' : 'Added Organizer',
                  module: 'organizers',
                  targetLabel: input.organizationName,
                  details: `${input.city}, ${input.country} (${input.status}).`,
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
                  details: `Retention=${next.pastEventRetentionDays}d, BaseFee=₹${next.eventPublishingFeeInr}.`,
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
                        {inteqalAnnouncements.map((item) => {
                          const lifecycle = getInteqalLifecycleState(item);
                          const expiryMs = getInteqalExpiryMs(item);
                          const deceasedInfo = extractInteqalDeceasedInfo(item, lang);
                          const deceasedSubline =
                            deceasedInfo.relationshipLabel ||
                            deceasedInfo.legacyNeutralFatherLabel;
                          return (
                            <tr key={item.id} className="hover:bg-[#FAF8F1]/65 align-top">
                              <td className="py-3 px-4">
                                <div className="flex items-start gap-2.5">
                                  {deceasedInfo.photoUrl && (
                                    <div className="w-10 h-12 rounded-lg border border-[#E5DFCF] overflow-hidden shrink-0">
                                      <img
                                        src={deceasedInfo.photoUrl}
                                        alt={deceasedInfo.name || item.deceasedName}
                                        className="w-full h-full object-cover object-top"
                                      />
                                    </div>
                                  )}
                                  <div className="min-w-0 space-y-0.5">
                                    <div className="font-semibold text-[#252525]">
                                      {deceasedInfo.name || item.deceasedName}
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
                                <div>{item.applicantContact}</div>
                              </td>
                              {canViewFinancials && (
                                <td className="py-3 px-4 text-xs">
                                  <div className="font-semibold text-[#075C43]">
                                    ₹{item.paymentAmountInr} · {item.paymentMethod.toUpperCase()}
                                  </div>
                                  <div className="font-mono text-[#5B666B]">
                                    {item.paymentReference}
                                  </div>
                                </td>
                              )}
                              <td className="py-3 px-4 text-xs font-semibold uppercase">
                                <span
                                  className={
                                    lifecycle === 'active' || lifecycle === 'upcoming'
                                      ? 'text-[#075C43]'
                                      : lifecycle === 'expired'
                                      ? 'text-red-700'
                                      : 'text-[#5B666B]'
                                  }
                                >
                                  {lifecycle}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right">
                                <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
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
              onSaveMonthStart={onSaveHijriMonthStart}
              onDeleteMonthStart={onDeleteHijriMonthStart}
            />
          )}

          {/* Preserved Promotional Banners & Sponsorship Moderation */}
          {section === 'banners' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-[#252525]">
                  Promotional Banners & Ads
                </h1>
                <p className="text-xs text-[#5B666B] mt-0.5">
                  Publish home-carousel announcements and moderate community business advertisements.
                </p>
              </div>

              <form
                onSubmit={handleAddBannerSubmit}
                className="bg-white rounded-2xl border border-[#E5DFCF] p-5 space-y-4 text-sm shadow-xs"
              >
                <div className="text-base font-bold text-[#075C43]">
                  Publish Community Banner / Announcement
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={bannerTitle}
                    onChange={(e) => setBannerTitle(e.target.value)}
                    placeholder="Banner Headline"
                    className="h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
                  />
                  <input
                    type="text"
                    value={bannerSubtitle}
                    onChange={(e) => setBannerSubtitle(e.target.value)}
                    placeholder="Subtitle"
                    className="h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
                  />
                  <select
                    value={bannerType}
                    onChange={(e) =>
                      setBannerType(e.target.value as 'community' | 'announcement' | 'sponsored')
                    }
                    className="h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs"
                  >
                    <option value="community">Community Graphic</option>
                    <option value="announcement">Announcement</option>
                    <option value="sponsored">Sponsored Advertisement</option>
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
                  <div className="sm:col-span-2">
                    <UniversalImageUploader
                      preset="adminBanner"
                      targetWidth={1200}
                      targetHeight={675}
                      aspectRatio={16 / 9}
                      maxFileSizeMb={25}
                      acceptedFormats={['image/png', 'image/jpeg', 'image/webp']}
                      outputFormat="image/jpeg"
                      compressionQuality={0.9}
                      label="Banner Image"
                      required
                      ctaLabel="Upload Custom Banner Image"
                      changeLabel="Change Banner"
                      value={bannerImage}
                      onChange={(url) => setBannerImage(url)}
                      onRemove={() => setBannerImage('')}
                      quickPresets={POSTER_PRESETS}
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
                  const isEditingLink = editingBannerLinkId === b.id;
                  return (
                    <div key={b.id} className="p-4 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-xs font-semibold text-[#9A7729]">
                            {b.type.toUpperCase()} · {b.city} · {b.clicks} clicks
                          </div>
                          <div className="font-bold text-sm text-[#252525]">{b.title}</div>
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
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              if (isEditingLink) {
                                setEditingBannerLinkId(null);
                              } else {
                                setEditingBannerLinkId(b.id);
                                setEditingBannerLinkValue(b.linkUrl || '');
                              }
                            }}
                            className="h-8 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1] text-xs font-medium text-[#075C43] cursor-pointer"
                          >
                            {isEditingLink ? 'Cancel' : 'Edit Link'}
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
                      {isEditingLink && (
                        <div className="flex gap-2 pt-1">
                          <input
                            type="text"
                            value={editingBannerLinkValue}
                            onChange={(e) => setEditingBannerLinkValue(e.target.value)}
                            placeholder="https://..."
                            className="flex-1 h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1] text-xs"
                          />
                          <button
                            type="button"
                            disabled={savingBannerLink}
                            onClick={() => void handleSaveBannerLink(b.id)}
                            className="h-9 px-4 rounded-lg bg-[#075C43] text-white text-xs font-semibold cursor-pointer"
                          >
                            Save Link
                          </button>
                          {editingBannerLinkError && (
                            <span className="text-xs text-red-700">{editingBannerLinkError}</span>
                          )}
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
        const itemLogs = moderationHistory.filter(
          (entry) => entry.targetType === 'inteqal' && entry.targetId === inspectedInteqal.id
        );
        return (
          <div
            className="fixed inset-0 z-50 bg-[#053B2B]/55 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setInspectedInteqalId(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white rounded-2xl border border-[#E5DFCF] p-5 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto"
            >
              <div className="flex items-start justify-between gap-2 border-b border-[#EFECE2] pb-3">
                <div>
                  <div className="text-xs font-semibold text-[#075C43]">Inteqal Announcement</div>
                  <h2 className="text-lg font-bold text-[#252525]">
                    {deceasedInfo.name || inspectedInteqal.deceasedName}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedInteqalId(null)}
                  className="p-1.5 rounded-lg hover:bg-[#FAF8F1]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="text-xs space-y-1.5 text-[#5B666B]">
                <div>
                  <strong className="text-[#252525]">Relation:</strong>{' '}
                  {deceasedInfo.relationshipLabel || deceasedInfo.legacyNeutralFatherLabel || '—'}
                </div>
                <div>
                  <strong className="text-[#252525]">Janaza:</strong>{' '}
                  {inspectedInteqal.burialDate} · {inspectedInteqal.burialTime}
                </div>
                <div>
                  <strong className="text-[#252525]">Kabrastan:</strong>{' '}
                  {inspectedInteqal.graveyardName}, {inspectedInteqal.city}
                </div>
                <div>
                  <strong className="text-[#252525]">Applicant:</strong>{' '}
                  {inspectedInteqal.applicantName} ({inspectedInteqal.applicantContact})
                </div>
              </div>
              {itemLogs.length > 0 && (
                <div className="text-xs space-y-1 bg-[#FAF8F1] p-3 rounded-xl border border-[#E5DFCF]">
                  <div className="font-bold text-[#075C43]">Moderation Trail</div>
                  {itemLogs.map((l) => (
                    <div key={l.id} className="text-[#5B666B]">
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
    </div>
  );
}
