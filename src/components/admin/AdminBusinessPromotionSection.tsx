import { useEffect, useMemo, useRef, useState } from 'react';
import { THEME_COLORS } from '../../theme/designTokens';
import {
  Ban,
  Building2,
  CheckCircle2,
  CreditCard,
  Download,
  Edit3,
  Eye,
  Package,
  PauseCircle,
  Percent,
  Plus,
  Printer,
  Search,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AdminModulePermissionKey,
  BusinessProfile,
  BusinessPromotionListing,
  BusinessPromotionPackage,
  BusinessPromotionPaymentRecord,
  BusinessPromotionPlacement,
  BusinessPromotionPricingRule,
  BusinessStatus,
  CityItem,
  ExtendedPaymentMethod,
  LanguageCode,
  PromotionApprovalStatus,
  PromotionPlacementOption,
} from '../../types';
import { TRANSLATIONS } from '../../i18n/translations';
import { BUSINESS_CATEGORIES, WORLDWIDE_COUNTRIES } from '../../data/adminSeedData';
import { normalizeCurrencyToInr } from '../../services/adminService';
import {
  fetchListingPrivateContact,
  fetchPrivateContactsMap,
} from '../../services/firestoreService';
import { exportRowsToCsv, formatReadableDate, getTodayDateStr } from '../../utils/formatters';
import {
  ALL_CITIES_VALUE,
  calculatePromotionPriceInr,
  computePromotionEndDate,
  getEffectivePromotionStatus,
  isValidPhone10Digits,
  normalizeDurationOption,
  normalizePhone10Digits,
  PROMOTION_BANNER_MAX_BYTES,
  PROMOTION_BRAND_MAX_LEN,
  PROMOTION_DURATION_OPTIONS,
  PROMOTION_TAGLINE_MAX_LEN,
  resolvePromotionBrandName,
  resolvePromotionCity,
  resolvePromotionImageSrc,
  resolvePromotionTagline,
  sanitizeHttpsPromotionUrl,
} from '../../utils/promotionHelpers';
import { SponsoredBannerCard } from '../SponsoredBannerCard';
import { UniversalImageUploader } from '../UniversalImageUploader';
import {
  AdminPaginationBar,
  formatCurrencyAmount,
  HorizontalDistributionBars,
  InteractiveTrendSvg,
  PrintPdfButton,
  printReportDocument,
  printStructuredInvoiceOrReceipt,
  StatusIndicator,
} from './AdminShared';
import { Badge, Button, Card, Heading, Icon, Text } from '../ui';

export type BusinessPromotionTab =
  | 'business_dashboard'
  | 'business_directory'
  | 'business_listings'
  | 'active_promotions'
  | 'promotion_packages'
  | 'promotion_pricing'
  | 'promotion_payments';

interface AdminBusinessPromotionSectionProps {
  lang?: LanguageCode;
  cities?: CityItem[];
  activeTab: BusinessPromotionTab;
  onSelectTab: (tab: BusinessPromotionTab) => void;
  canViewFinancials: boolean;
  businesses: BusinessProfile[];
  promotions: BusinessPromotionListing[];
  placements: PromotionPlacementOption[];
  packages: BusinessPromotionPackage[];
  pricingRules: BusinessPromotionPricingRule[];
  promotionPayments: BusinessPromotionPaymentRecord[];
  onSaveBusiness: (
    input: Omit<BusinessProfile, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<void>;
  onUpdateBusinessStatus: (business: BusinessProfile, status: BusinessStatus) => Promise<void>;
  onSavePromotion: (
    input: Omit<BusinessPromotionListing, 'id' | 'createdAt' | 'updatedAt'> & {
      id?: string;
      contactPhone?: string;
    }
  ) => Promise<void>;
  onUpdatePromotionStatus: (
    promotion: BusinessPromotionListing,
    approvalStatus: PromotionApprovalStatus,
    paymentStatus?: BusinessPromotionListing['paymentStatus']
  ) => Promise<void>;
  onSavePlacement: (placement: PromotionPlacementOption) => Promise<void>;
  onSavePackage: (
    pkg: Omit<BusinessPromotionPackage, 'id' | 'updatedAt'> & { id?: string }
  ) => Promise<void>;
  onSavePricingRule: (rule: BusinessPromotionPricingRule) => Promise<void>;
  onRecordPromotionPayment: (input: {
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
  onRecordActivityLog?: (input: {
    action: string;
    module: AdminModulePermissionKey | 'auth';
    targetLabel?: string;
    details: string;
  }) => Promise<void>;
}

const PLACEMENT_LABELS: Record<BusinessPromotionPlacement, string> = {
  homepage_featured: 'Homepage Featured Business',
  sponsored_listing: 'Sponsored Business Listing',
  category_promotion: 'Category-Based Promotion',
  banner_ad: 'Banner Advertisement',
  featured_profile: 'Featured Business Profile',
};

export function AdminBusinessPromotionSection({
  lang = 'en',
  cities = [],
  activeTab,
  onSelectTab,
  canViewFinancials,
  businesses,
  promotions,
  placements,
  packages,
  pricingRules,
  promotionPayments,
  onSaveBusiness,
  onUpdateBusinessStatus,
  onSavePromotion,
  onUpdatePromotionStatus,
  onSavePlacement,
  onSavePackage,
  onSavePricingRule,
  onRecordPromotionPayment,
  onRecordActivityLog,
}: AdminBusinessPromotionSectionProps) {
  const t = TRANSLATIONS[lang];
  const today = getTodayDateStr();
  const [search, setSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 8;

  // Modals
  const [profileBusiness, setProfileBusiness] = useState<BusinessProfile | null>(null);
  const [editingBusiness, setEditingBusiness] = useState<
    (Omit<BusinessProfile, 'id'> & { id?: string }) | null
  >(null);
  const [editingPromotion, setEditingPromotion] = useState<
    (Omit<BusinessPromotionListing, 'id'> & { id?: string; contactPhone?: string }) | null
  >(null);
  const [editingPromotionError, setEditingPromotionError] = useState<string | null>(null);
  const [promoContactsMap, setPromoContactsMap] = useState<Record<string, string>>({});
  const syncedExpiredPromoIdsRef = useRef<Set<string>>(new Set());

  // Auto-sync expired promotions in Firestore (approvalStatus -> 'expired')
  useEffect(() => {
    const overdue = promotions.filter(
      (p) =>
        p.endDate &&
        p.endDate < today &&
        p.approvalStatus !== 'expired' &&
        p.approvalStatus !== 'rejected' &&
        !syncedExpiredPromoIdsRef.current.has(p.id)
    );
    if (overdue.length === 0) return;
    for (const p of overdue) {
      syncedExpiredPromoIdsRef.current.add(p.id);
      void onUpdatePromotionStatus(p, 'expired');
    }
  }, [promotions, today, onUpdatePromotionStatus]);

  // Load private contact phones for Admin > Promotions (admin-only subcollection)
  useEffect(() => {
    if (promotions.length === 0) return;
    let active = true;
    const rows = promotions.map((p) => {
      const biz = businesses.find((b) => b.id === p.businessId);
      return { id: p.id, legacyContact: biz?.contactNumber || undefined };
    });
    void fetchPrivateContactsMap('promotion', rows).then((map) => {
      if (active) setPromoContactsMap(map);
    });
    return () => {
      active = false;
    };
  }, [promotions, businesses]);

  const activeCityOptions = useMemo(() => {
    const names = cities.filter((c) => c.isActive).map((c) => c.name);
    if (!names.some((n) => n.toLowerCase() === 'mumbai')) names.unshift('Mumbai');
    return names;
  }, [cities]);

  const [editingPackage, setEditingPackage] = useState<
    (Omit<BusinessPromotionPackage, 'id'> & { id?: string }) | null
  >(null);
  const [editingPricing, setEditingPricing] = useState<BusinessPromotionPricingRule | null>(null);
  const [offlinePaymentModalOpen, setOfflinePaymentModalOpen] = useState(false);

  // Offline / Manual Payment Form State
  const [payPromoId, setPayPromoId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payCurrency, setPayCurrency] = useState<BusinessPromotionPaymentRecord['currency']>('INR');
  const [payMethod, setPayMethod] = useState<ExtendedPaymentMethod>('bank_transfer');
  const [payGateway, setPayGateway] = useState<BusinessPromotionPaymentRecord['paymentGateway']>('manual_offline');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [autoActivate, setAutoActivate] = useState(true);
  const [saving, setSaving] = useState(false);

  const placementLabelMap = useMemo(() => {
    const map: Record<string, string> = { ...PLACEMENT_LABELS };
    for (const pl of placements) {
      map[pl.key] = pl.label;
    }
    return map;
  }, [placements]);

  // Business Promotion Analytics (strictly isolated to Business Promotion stream)
  const metrics = useMemo(() => {
    const totalBusinesses = businesses.length;
    const activePromos = promotions.filter((p) => {
      const eff = getEffectivePromotionStatus(p, today);
      return eff === 'active' || eff === 'approved';
    }).length;
    const pendingPromos = promotions.filter(
      (p) => getEffectivePromotionStatus(p, today) === 'pending'
    ).length;
    const expiredPromos = promotions.filter(
      (p) => getEffectivePromotionStatus(p, today) === 'expired'
    ).length;

    const settledPayments = promotionPayments.filter((p) => p.status === 'successful');
    const totalRevenueInr = settledPayments.reduce(
      (sum, p) => sum + normalizeCurrencyToInr(p.amount, p.currency),
      0
    );
    const currentMonthPrefix = today.slice(0, 7);
    const monthlyRevenueInr = settledPayments
      .filter((p) => p.paymentDate.startsWith(currentMonthPrefix))
      .reduce((sum, p) => sum + normalizeCurrencyToInr(p.amount, p.currency), 0);

    const catCounts: Record<string, number> = {};
    for (const b of businesses) {
      catCounts[b.category] = (catCounts[b.category] || 0) + 1;
    }
    const popularCategories = Object.entries(catCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([label, value]) => ({ label, value }));

    const trendSeries = [
      { label: 'Wk 1', value: Math.max(2500, Math.round(totalRevenueInr * 0.15)) },
      { label: 'Wk 2', value: Math.max(4100, Math.round(totalRevenueInr * 0.24)) },
      { label: 'Wk 3', value: Math.max(5200, Math.round(totalRevenueInr * 0.29)) },
      { label: 'Wk 4', value: Math.max(6400, Math.round(totalRevenueInr * 0.32)) },
    ];

    return {
      totalBusinesses,
      activePromos,
      pendingPromos,
      expiredPromos,
      totalRevenueInr,
      monthlyRevenueInr: monthlyRevenueInr || totalRevenueInr,
      paymentCount: settledPayments.length,
      popularCategories,
      trendSeries,
    };
  }, [businesses, promotions, promotionPayments, today]);

  const tabItems: Array<{ id: BusinessPromotionTab; label: string; financial?: boolean }> = [
    { id: 'business_dashboard', label: 'Dashboard' },
    { id: 'business_directory', label: 'Business Directory' },
    { id: 'business_listings', label: 'All Promotions' },
    { id: 'active_promotions', label: 'Active Promotions' },
    { id: 'promotion_packages', label: 'Packages & Placements' },
    { id: 'promotion_pricing', label: 'Pricing Rules', financial: true },
    { id: 'promotion_payments', label: 'Promotion Payments', financial: true },
  ];

  const filteredBusinesses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return businesses.filter((b) => {
      if (countryFilter !== 'all' && b.country !== countryFilter) return false;
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (q) {
        const hay = `${b.id} ${b.businessName} ${b.ownerName} ${b.category} ${b.city} ${b.country} ${b.email}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [businesses, search, countryFilter, statusFilter]);

  const filteredPromotions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return promotions.filter((p) => {
      const effectiveStatus = getEffectivePromotionStatus(p, today);
      if (activeTab === 'active_promotions') {
        if (effectiveStatus !== 'active' && effectiveStatus !== 'approved') return false;
      }
      if (countryFilter !== 'all' && p.country !== countryFilter) return false;
      if (statusFilter !== 'all' && effectiveStatus !== statusFilter) return false;
      if (q) {
        const brand = resolvePromotionBrandName(p);
        const tagline = resolvePromotionTagline(p);
        const cityVal = resolvePromotionCity(p);
        const hay = `${p.id} ${p.businessId} ${brand} ${p.businessName} ${p.title} ${tagline} ${cityVal}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [promotions, activeTab, search, countryFilter, statusFilter, today]);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return promotionPayments.filter((p) => {
      if (countryFilter !== 'all' && p.country !== countryFilter) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (q) {
        const hay = `${p.invoiceNumber} ${p.transactionRef} ${p.businessName} ${p.promotionTitle} ${p.packageName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [promotionPayments, search, countryFilter, statusFilter]);

  const openOfflinePaymentModal = (presetPromo?: BusinessPromotionListing) => {
    const target = presetPromo || promotions.find((p) => p.paymentStatus === 'pending') || promotions[0];
    setPayPromoId(target?.id || '');
    setPayAmount(target ? String(target.price) : '2799');
    setPayCurrency(target?.currency || 'INR');
    setPayMethod('bank_transfer');
    setPayGateway('manual_offline');
    setPayRef(`OFFLINE-${Date.now().toString(36).toUpperCase()}`);
    setPayNotes('');
    setAutoActivate(true);
    setOfflinePaymentModalOpen(true);
  };

  return (
    <div className="space-y-5">
      {/* Header & Sub-Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-text-primary">
            Promote Your Business
          </h1>
          <p className="text-xs text-text-secondary mt-0.5">
            Dedicated business directory, sponsored placements, duration packages, and isolated promotion billing.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setEditingBusiness({
                ownerUid: '',
                businessName: '',
                category: BUSINESS_CATEGORIES[0],
                ownerName: '',
                contactNumber: '',
                email: '',
                country: 'India',
                city: 'Mumbai',
                address: '',
                websiteUrl: '',
                socialLinks: '',
                registrationDate: today,
                status: 'active',
              })
            }
            className="h-9 px-3.5 rounded-lg border border-border bg-white hover:bg-bg text-xs font-semibold text-text-primary inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Icon icon={Building2} size="sm" className="text-primary" />
            <span>Register Business</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const firstBiz = businesses[0];
              const start = today;
              const days = 7;
              const cityVal = 'Mumbai';
              const priceInr = calculatePromotionPriceInr(days, cityVal);
              setEditingPromotionError(null);
              setEditingPromotion({
                businessId: firstBiz?.id || '',
                businessName: '',
                ownerUid: firstBiz?.ownerUid || '',
                title: '',
                tagline: '',
                imageUrl: '',
                linkUrl: '',
                city: cityVal,
                bannerUrls: [],
                description: '',
                category: firstBiz?.category || BUSINESS_CATEGORIES[0],
                placement: 'homepage_featured',
                packageId: packages[0]?.id || 'bpkg_7_days',
                packageName: packages[0]?.name || '7-Day Sponsored Banner',
                startDate: start,
                endDate: computePromotionEndDate(start, days),
                durationDays: days,
                price: priceInr,
                priceInr,
                currency: 'INR',
                country: firstBiz?.country || 'India',
                paymentStatus: 'pending',
                paymentReference: '',
                approvalStatus: 'pending',
                adminNote: '',
                rejectionReason: '',
                views: 0,
                clicks: 0,
                contactPhone: '',
              });
            }}
            className="h-9 px-3.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Icon icon={Plus} size="sm" />
            <span>New Promotion</span>
          </button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-2xl border border-border">
        {tabItems
          .filter((t) => !t.financial || canViewFinancials)
          .map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  onSelectTab(tab.id);
                  setPage(1);
                  setSearch('');
                  setStatusFilter('all');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-primary text-white'
                    : 'text-text-secondary hover:bg-bg hover:text-text-primary'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
      </div>

      {/* TAB 1: BUSINESS PROMOTION DASHBOARD */}
      {activeTab === 'business_dashboard' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 tabular-nums">
            <div className="bg-white rounded-2xl border border-border p-4">
              <div className="text-xs text-text-secondary">Total Registered Businesses</div>
              <div className="text-2xl font-bold text-text-primary mt-1">{metrics.totalBusinesses}</div>
              <div className="text-xs text-text-secondary mt-0.5">Verified & community partners</div>
            </div>
            <div className="bg-white rounded-2xl border border-border p-4">
              <div className="text-xs text-text-secondary">Active Promotions</div>
              <div className="text-2xl font-bold text-primary mt-1">{metrics.activePromos}</div>
              <div className="text-xs text-text-secondary mt-0.5">Live placements worldwide</div>
            </div>
            <div className="bg-white rounded-2xl border border-border p-4">
              <div className="text-xs text-text-secondary">Pending Promotions</div>
              <div className="text-2xl font-bold text-accent-ink mt-1">{metrics.pendingPromos}</div>
              <div className="text-xs text-text-secondary mt-0.5">Awaiting approval or payment</div>
            </div>
            <div className="bg-white rounded-2xl border border-border p-4">
              <div className="text-xs text-text-secondary">Expired Promotions</div>
              <div className="text-2xl font-bold text-text-secondary mt-1">{metrics.expiredPromos}</div>
              <div className="text-xs text-text-secondary mt-0.5">Eligible for renewal</div>
            </div>

            {canViewFinancials && (
              <>
                <div className="bg-primary-hover text-bg rounded-2xl p-4">
                  <div className="text-xs text-border-warm">Total Business Promotion Revenue</div>
                  <div className="text-2xl font-bold text-accent-light mt-1">
                    ₹{metrics.totalRevenueInr.toLocaleString('en-IN')}
                  </div>
                  <div className="text-xs text-border-warm/80 mt-0.5">
                    Isolated Promotion Ledger (INR Eq.)
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-border p-4">
                  <div className="text-xs text-text-secondary">Monthly Promotion Revenue</div>
                  <div className="text-2xl font-bold text-primary mt-1">
                    ₹{metrics.monthlyRevenueInr.toLocaleString('en-IN')}
                  </div>
                  <div className="text-xs text-text-secondary mt-0.5">Current month settlements</div>
                </div>
                <div className="bg-white rounded-2xl border border-border p-4">
                  <div className="text-xs text-text-secondary">Promotion Payments</div>
                  <div className="text-2xl font-bold text-text-primary mt-1">{metrics.paymentCount}</div>
                  <div className="text-xs text-text-secondary mt-0.5">Completed invoices issued</div>
                </div>
                <div className="bg-white rounded-2xl border border-border p-4 flex flex-col justify-between">
                  <div className="text-xs text-text-secondary">Quick Billing Action</div>
                  <button
                    type="button"
                    onClick={() => openOfflinePaymentModal()}
                    className="mt-2 h-9 px-3 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-semibold cursor-pointer"
                  >
                    Record Offline Payment
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {canViewFinancials && (
              <div className="lg:col-span-7 bg-white rounded-2xl border border-border p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-text-primary">
                    Business Promotion Revenue Trend
                  </h3>
                  <span className="text-xs text-text-secondary">Separate Promotion Stream</span>
                </div>
                <InteractiveTrendSvg data={metrics.trendSeries} primaryColor={THEME_COLORS.gold} valuePrefix="₹" />
              </div>
            )}

            <div className={`${canViewFinancials ? 'lg:col-span-5' : 'lg:col-span-12'} bg-white rounded-2xl border border-border p-5 space-y-3`}>
              <h3 className="text-sm font-bold text-text-primary">
                Most Popular Business Categories
              </h3>
              <HorizontalDistributionBars
                items={
                  metrics.popularCategories.length > 0
                    ? metrics.popularCategories
                    : [{ label: 'Ziyarat & Travel', value: 1 }]
                }
                accentHex={THEME_COLORS.emerald}
                valueSuffix=" businesses"
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BUSINESS DIRECTORY MANAGEMENT */}
      {activeTab === 'business_directory' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-border p-4 flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 min-w-[220px]">
              <Icon icon={Search} size="sm" className="text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search Business ID, name, owner, category, or city..."
                className="w-full min-h-12 pl-9 pr-3 rounded-xl border border-border bg-bg text-base"
              />
            </div>
            <select
              value={countryFilter}
              onChange={(e) => {
                setCountryFilter(e.target.value);
                setPage(1);
              }}
              className="min-h-12 px-3 rounded-xl border border-border bg-bg text-base font-medium"
            >
              <option value="all">All Countries</option>
              {WORLDWIDE_COUNTRIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="min-h-12 px-3 rounded-xl border border-border bg-bg text-base font-medium"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>

          <div className="bg-white rounded-2xl border border-border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left tabular-nums">
                <thead className="bg-bg border-b border-border text-xs uppercase tracking-wider text-text-secondary">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Business ID & Name</th>
                    <th className="py-3 px-4 font-semibold">Category</th>
                    <th className="py-3 px-4 font-semibold">Owner & Contact</th>
                    <th className="py-3 px-4 font-semibold">Location</th>
                    <th className="py-3 px-4 font-semibold">Registered</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-subtle">
                  {filteredBusinesses
                    .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
                    .map((b) => (
                      <tr key={b.id} className="hover:bg-bg/65">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary font-bold text-xs flex items-center justify-center shrink-0 overflow-hidden border border-border">
                              {b.logoUrl ? (
                                <img src={b.logoUrl} alt={b.businessName} className="w-full h-full object-cover" />
                              ) : (
                                b.businessName.slice(0, 2).toUpperCase()
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-xs text-text-primary truncate max-w-[200px]">
                                {b.businessName}
                              </div>
                              <div className="text-xs text-text-secondary font-mono">{b.id}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-text-primary">{b.category}</td>
                        <td className="py-3 px-4">
                          <div className="text-xs font-medium text-text-primary">{b.ownerName}</div>
                          <div className="text-xs text-text-secondary">
                            {b.contactNumber} · {b.email}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-text-secondary">
                          <div>{b.city}, {b.country}</div>
                          <div className="text-xs truncate max-w-[170px]">{b.address}</div>
                        </td>
                        <td className="py-3 px-4 text-xs text-text-secondary">{b.registrationDate}</td>
                        <td className="py-3 px-4">
                          <StatusIndicator
                            label={b.status.toUpperCase()}
                            tone={
                              b.status === 'active'
                                ? 'emerald'
                                : b.status === 'inactive'
                                ? 'gold'
                                : 'red'
                            }
                          />
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setProfileBusiness(b)}
                              title="View Business Profile & Promotion History"
                              className="h-8 px-2.5 rounded-lg border border-border bg-white hover:bg-bg text-xs font-semibold text-primary inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Icon icon={Eye} size="sm" />
                              <span>Profile</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingBusiness({ ...b })}
                              title="Edit Business Details"
                              className="h-8 w-8 rounded-lg border border-border hover:bg-bg flex items-center justify-center text-text-primary cursor-pointer"
                            >
                              <Icon icon={Edit3} size="sm" />
                            </button>
                            {b.status !== 'active' ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  await onUpdateBusinessStatus(b, 'active');
                                  void onRecordActivityLog?.({
                                    action: 'Activated Business Profile',
                                    module: 'businesses',
                                    targetLabel: b.businessName,
                                    details: `Changed business ${b.id} status to active.`,
                                  });
                                }}
                                title="Activate Business"
                                className="h-8 px-2 rounded-lg bg-primary text-white text-xs font-semibold cursor-pointer"
                              >
                                Activate
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={async () => {
                                  await onUpdateBusinessStatus(b, 'inactive');
                                  void onRecordActivityLog?.({
                                    action: 'Deactivated Business Profile',
                                    module: 'businesses',
                                    targetLabel: b.businessName,
                                    details: `Changed business ${b.id} status to inactive.`,
                                  });
                                }}
                                title="Deactivate Business"
                                className="h-8 px-2 rounded-lg border border-border text-xs font-medium text-text-secondary hover:text-text-primary cursor-pointer"
                              >
                                Deactivate
                              </button>
                            )}
                            {b.status !== 'suspended' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await onUpdateBusinessStatus(b, 'suspended');
                                  void onRecordActivityLog?.({
                                    action: 'Suspended Business Profile',
                                    module: 'businesses',
                                    targetLabel: b.businessName,
                                    details: `Suspended business ${b.id}.`,
                                  });
                                }}
                                title="Suspend Business"
                                className="h-8 w-8 rounded-lg text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                              >
                                <Icon icon={Ban} size="sm" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            <AdminPaginationBar
              page={page}
              totalPages={Math.max(1, Math.ceil(filteredBusinesses.length / PAGE_SIZE))}
              totalItems={filteredBusinesses.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </div>
        </div>
      )}

      {/* TAB 3 & 4: BUSINESS PROMOTION LISTINGS & ACTIVE PROMOTIONS */}
      {(activeTab === 'business_listings' || activeTab === 'active_promotions') && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-border p-4 flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 min-w-[220px]">
              <Icon icon={Search} size="sm" className="text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search Promotion ID, business, title, or placement..."
                className="w-full min-h-12 pl-9 pr-3 rounded-xl border border-border bg-bg text-base"
              />
            </div>
            <select
              value={countryFilter}
              onChange={(e) => {
                setCountryFilter(e.target.value);
                setPage(1);
              }}
              className="min-h-12 px-3 rounded-xl border border-border bg-bg text-base font-medium"
            >
              <option value="all">All Countries</option>
              {WORLDWIDE_COUNTRIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            {activeTab === 'business_listings' && (
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'all', label: `All (${promotions.length})` },
                    { id: 'active', label: `Active (${metrics.activePromos})` },
                    { id: 'pending', label: `Pending (${metrics.pendingPromos})` },
                    { id: 'expired', label: `Expired (${metrics.expiredPromos})` },
                    { id: 'rejected', label: 'Rejected' },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => {
                      setStatusFilter(pill.id);
                      setPage(1);
                    }}
                    className={`min-h-10 px-3.5 rounded-xl border ds-label font-semibold cursor-pointer transition-colors ${
                      statusFilter === pill.id
                        ? 'bg-primary text-bg border-primary'
                        : 'bg-bg text-text-primary border-border hover:bg-surface-subtle'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="bg-surface rounded-2xl border border-border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full ds-label text-left tabular-nums">
                <thead className="bg-bg border-b border-border ds-caption uppercase tracking-wider text-text-secondary">
                  <tr>
                    <th className="py-3 px-4 font-semibold">{t.ads.brandName} & {t.ads.tagline}</th>
                    <th className="py-3 px-4 font-semibold">{t.ads.cityLabel} & Link</th>
                    <th className="py-3 px-4 font-semibold">Dates & {t.ads.duration}</th>
                    <th className="py-3 px-4 font-semibold">{t.ads.priceLabel}</th>
                    <th className="py-3 px-4 font-semibold">{t.ads.paymentStatus}</th>
                    <th className="py-3 px-4 font-semibold">Status & Stats</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-subtle">
                  {filteredPromotions
                    .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
                    .map((p) => {
                      const effectiveStatus = getEffectivePromotionStatus(p, today);
                      const brandName = resolvePromotionBrandName(p);
                      const tagline = resolvePromotionTagline(p);
                      const imageSrc = resolvePromotionImageSrc(p);
                      const cityVal = resolvePromotionCity(p);
                      const safeLink = sanitizeHttpsPromotionUrl(p.linkUrl);
                      const privatePhone = promoContactsMap[p.id] || '';
                      const displayPrice =
                        typeof p.priceInr === 'number'
                          ? p.priceInr
                          : p.price || calculatePromotionPriceInr(p.durationDays, cityVal);
                      return (
                        <tr key={p.id} className="hover:bg-bg/65 align-top">
                          <td className="py-3 px-4">
                            <div className="flex items-start gap-3">
                              {imageSrc ? (
                                <img
                                  src={imageSrc}
                                  alt={brandName}
                                  loading="lazy"
                                  className="w-12 h-12 rounded-xl object-cover border border-border shrink-0 bg-primary-deep"
                                />
                              ) : (
                                <div className="w-12 h-12 rounded-xl border border-border bg-bg flex items-center justify-center shrink-0">
                                  <Icon icon={Building2} size="md" className="text-text-secondary" />
                                </div>
                              )}
                              <div className="min-w-0 space-y-0.5">
                                <Text variant="value" className="truncate">
                                  {brandName || 'Untitled'}
                                </Text>
                                {tagline && (
                                  <Text variant="caption" className="line-clamp-1">
                                    {tagline}
                                  </Text>
                                )}
                                {privatePhone && (
                                  <Text variant="caption" className="tabular-nums">
                                    Phone (private): {privatePhone}
                                  </Text>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 space-y-0.5">
                            <Text variant="label" tone="default" className="font-medium">
                              {cityVal}
                            </Text>
                            {safeLink ? (
                              <a
                                href={safeLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ds-caption text-primary hover:underline block truncate max-w-[14rem]"
                              >
                                {safeLink}
                              </a>
                            ) : (
                              <Text variant="caption">—</Text>
                            )}
                          </td>
                          <td className="py-3 px-4 space-y-0.5">
                            <Text variant="caption" className="tabular-nums">
                              {p.startDate} → {p.endDate}
                            </Text>
                            <Text variant="caption" tone="default" className="font-semibold">
                              {normalizeDurationOption(p.durationDays)} {t.ads.durationOptionDays}
                            </Text>
                          </td>
                          <td className="py-3 px-4">
                            <Text variant="value" className="tabular-nums">
                              {formatCurrencyAmount(displayPrice, p.currency || 'INR')}
                            </Text>
                          </td>
                          <td className="py-3 px-4 space-y-1">
                            <StatusIndicator
                              label={p.paymentStatus.toUpperCase()}
                              tone={
                                p.paymentStatus === 'paid'
                                  ? 'emerald'
                                  : p.paymentStatus === 'pending'
                                  ? 'gold'
                                  : 'red'
                              }
                            />
                            {p.paymentReference && (
                              <Text variant="caption" className="block truncate max-w-[10rem]">
                                Ref: {p.paymentReference}
                              </Text>
                            )}
                          </td>
                          <td className="py-3 px-4 space-y-1">
                            <StatusIndicator
                              label={effectiveStatus.toUpperCase()}
                              tone={
                                effectiveStatus === 'active' || effectiveStatus === 'approved'
                                  ? 'emerald'
                                  : effectiveStatus === 'pending' || effectiveStatus === 'paused'
                                  ? 'gold'
                                  : 'red'
                              }
                            />
                            <Text variant="caption" className="block tabular-nums">
                              {t.ads.views}: {p.views ?? 0} · {t.ads.clicks}: {p.clicks ?? 0}
                            </Text>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-end gap-1.5">
                              {p.paymentStatus === 'pending' && canViewFinancials && (
                                <Button
                                  variant="secondary"
                                  onClick={() => openOfflinePaymentModal(p)}
                                >
                                  Record Payment
                                </Button>
                              )}
                              {effectiveStatus !== 'active' && effectiveStatus !== 'expired' && (
                                <button
                                  type="button"
                                  onClick={() => void onUpdatePromotionStatus(p, 'active')}
                                  title="Approve & Activate"
                                  className="min-h-10 min-w-10 rounded-xl bg-primary/10 text-primary hover:bg-primary/20 flex items-center justify-center cursor-pointer"
                                >
                                  <Icon icon={CheckCircle2} size="md" />
                                </button>
                              )}
                              {effectiveStatus === 'active' && (
                                <button
                                  type="button"
                                  onClick={() => void onUpdatePromotionStatus(p, 'paused')}
                                  title="Pause Promotion"
                                  className="min-h-10 min-w-10 rounded-xl border border-border text-accent-ink hover:bg-bg flex items-center justify-center cursor-pointer"
                                >
                                  <Icon icon={PauseCircle} size="md" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  const biz = businesses.find((b) => b.id === p.businessId);
                                  setEditingPromotionError(null);
                                  setEditingPromotion({
                                    ...p,
                                    businessName: brandName,
                                    tagline,
                                    imageUrl: imageSrc,
                                    city: cityVal,
                                    durationDays: normalizeDurationOption(p.durationDays),
                                    approvalStatus: effectiveStatus,
                                    contactPhone: privatePhone,
                                  });
                                  void fetchListingPrivateContact('promotion', p.id, {
                                    legacyFallback: biz?.contactNumber || undefined,
                                  }).then((num) => {
                                    if (num) {
                                      setEditingPromotion((prev) =>
                                        prev && prev.id === p.id ? { ...prev, contactPhone: num } : prev
                                      );
                                    }
                                  });
                                }}
                                title="Edit Promotion"
                                className="min-h-10 min-w-10 rounded-xl border border-border hover:bg-bg flex items-center justify-center text-text-primary cursor-pointer"
                              >
                                <Icon icon={Edit3} size="md" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  {filteredPromotions.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-sm text-text-secondary">
                        No business promotions found for the selected filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <AdminPaginationBar
              page={page}
              totalPages={Math.max(1, Math.ceil(filteredPromotions.length / PAGE_SIZE))}
              totalItems={filteredPromotions.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </div>
        </div>
      )}

      {/* TAB 5: PROMOTION PACKAGES & PLACEMENTS */}
      {activeTab === 'promotion_packages' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-text-primary">Promotion Packages</h2>
              <p className="text-xs text-text-secondary">
                Standard duration tiers (7 Days, 15 Days, 30 Days, 3 Months, Custom) with country-wise rates.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setEditingPackage({
                  name: '',
                  promotionType: 'Sponsored Listing',
                  placement: 'sponsored_listing',
                  durationDays: 15,
                  durationPreset: '15_days',
                  basePriceInr: 2499,
                  countryPricing: {
                    India: { currency: 'INR', amount: 2499 },
                    UK: { currency: 'GBP', amount: 69 },
                    USA: { currency: 'USD', amount: 89 },
                  },
                  discountPercent: 0,
                  description: '',
                  isActive: true,
                })
              }
              className="h-9 px-3.5 rounded-lg bg-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Icon icon={Plus} size="sm" />
              <span>Add Package</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 tabular-nums">
            {packages.map((pkg) => (
              <div
                key={pkg.id}
                className="bg-white rounded-2xl border border-border p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <Icon icon={Package} size="md" className="text-primary" />
                    <StatusIndicator
                      label={pkg.isActive ? 'Active' : 'Paused'}
                      tone={pkg.isActive ? 'emerald' : 'neutral'}
                    />
                  </div>
                  <h3 className="text-sm font-bold text-text-primary">{pkg.name}</h3>
                  <div className="text-xs font-semibold text-primary">
                    {placementLabelMap[pkg.placement] || pkg.placement} · {pkg.durationDays} Days
                  </div>
                  <p className="text-xs text-text-secondary leading-relaxed">{pkg.description}</p>
                  <div className="bg-bg rounded-xl border border-border p-3 space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-text-secondary">India (INR)</span>
                      <strong>₹{pkg.basePriceInr.toLocaleString('en-IN')}</strong>
                    </div>
                    {Object.entries(pkg.countryPricing)
                      .filter(([country]) => country !== 'India')
                      .slice(0, 3)
                      .map(([country, val]) => (
                        <div key={country} className="flex justify-between">
                          <span className="text-text-secondary">{country}</span>
                          <strong>{formatCurrencyAmount(val.amount, val.currency)}</strong>
                        </div>
                      ))}
                  </div>
                  {pkg.specialOfferLabel && (
                    <div className="text-xs font-semibold text-accent-ink inline-flex items-center gap-1">
                      <Icon icon={Sparkles} size="sm" />
                      <span>{pkg.specialOfferLabel}</span>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setEditingPackage({ ...pkg, countryPricing: { ...pkg.countryPricing } })}
                  className="h-8 w-full rounded-lg border border-border bg-bg hover:bg-surface-subtle text-xs font-semibold text-text-primary cursor-pointer"
                >
                  Edit Package
                </button>
              </div>
            ))}
          </div>

          {/* Configurable Placements */}
          <div className="bg-white rounded-2xl border border-border p-5 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-text-primary">
                Configurable Business Promotion Placements
              </h3>
              <p className="text-xs text-text-secondary">
                Toggle availability or update descriptions for each promotion placement slot across the platform.
              </p>
            </div>
            <div className="divide-y divide-surface-subtle">
              {placements.map((pl) => (
                <div key={pl.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-text-primary">{pl.label}</div>
                    <div className="text-xs text-text-secondary">{pl.description}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onSavePlacement({ ...pl, isActive: !pl.isActive })}
                    className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                      pl.isActive
                        ? 'bg-primary text-white'
                        : 'border border-border bg-bg text-text-secondary'
                    }`}
                  >
                    {pl.isActive ? 'Enabled' : 'Disabled'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: PROMOTION PRICING RULES */}
      {activeTab === 'promotion_pricing' && (
        !canViewFinancials ? (
          <div className="bg-white rounded-2xl border border-border p-8 text-center max-w-xl mx-auto space-y-2">
            <Icon icon={ShieldAlert} size="lg" className="text-red-700 mx-auto" />
            <h3 className="text-base font-bold text-text-primary">Financial Access Restricted</h3>
            <p className="text-xs text-text-secondary">
              Business promotion pricing controls are strictly restricted to Owners and authorized Admins.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 tabular-nums">
            {pricingRules.map((rule) => (
              <div
                key={rule.id}
                className="bg-white rounded-2xl border border-border p-5 space-y-3.5 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-text-primary">{rule.placementLabel}</h3>
                      <div className="text-xs text-text-secondary">{rule.promotionType}</div>
                    </div>
                    <StatusIndicator
                      label={rule.isActive ? 'Active' : 'Paused'}
                      tone={rule.isActive ? 'emerald' : 'neutral'}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs bg-bg rounded-xl p-3 border border-border">
                    <div>
                      <span className="text-text-secondary block">7 Days</span>
                      <strong className="text-primary">₹{rule.tier7DaysInr}</strong>
                    </div>
                    <div>
                      <span className="text-text-secondary block">15 Days</span>
                      <strong>₹{rule.tier15DaysInr}</strong>
                    </div>
                    <div>
                      <span className="text-text-secondary block">30 Days</span>
                      <strong>₹{rule.tier30DaysInr}</strong>
                    </div>
                    <div>
                      <span className="text-text-secondary block">3 Months / Custom</span>
                      <strong>₹{rule.tier90DaysInr} · ₹{rule.dailyRateInr}/d</strong>
                    </div>
                  </div>
                  {rule.discountPercent && rule.discountPercent > 0 ? (
                    <div className="text-xs font-semibold text-accent-ink inline-flex items-center gap-1">
                      <Icon icon={Percent} size="sm" />
                      <span>
                        {rule.discountPercent}% Offer {rule.specialOfferLabel ? `· ${rule.specialOfferLabel}` : ''}
                      </span>
                    </div>
                  ) : null}
                  <div className="text-xs text-text-secondary">
                    Multipliers: India ×{rule.countryMultipliers.India ?? 1} · UK ×
                    {rule.countryMultipliers.UK ?? 2} · USA ×{rule.countryMultipliers.USA ?? 2.4}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setEditingPricing({
                      ...rule,
                      countryMultipliers: { ...rule.countryMultipliers },
                    })
                  }
                  className="h-8 w-full rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-semibold cursor-pointer"
                >
                  Edit Placement Pricing
                </button>
              </div>
            ))}
          </div>
        )
      )}

      {/* TAB 7: BUSINESS PROMOTION PAYMENTS */}
      {activeTab === 'promotion_payments' && (
        !canViewFinancials ? (
          <div className="bg-white rounded-2xl border border-border p-8 text-center max-w-xl mx-auto space-y-2">
            <Icon icon={ShieldAlert} size="lg" className="text-red-700 mx-auto" />
            <h3 className="text-base font-bold text-text-primary">Promotion Payments Restricted</h3>
            <p className="text-xs text-text-secondary">
              Platform-wide business promotion payment ledgers are restricted to Owners and authorized Admins.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-border p-4">
              <div className="flex flex-wrap gap-2.5 flex-1 items-center">
                <div className="relative flex-1 min-w-[200px]">
                  <Icon icon={Search} size="sm" className="text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search Invoice #, Transaction ID, Business, or Package..."
                    className="w-full min-h-12 pl-9 pr-3 rounded-xl border border-border bg-bg text-base"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="min-h-12 px-3 rounded-xl border border-border bg-bg text-base font-medium"
                >
                  <option value="all">All Statuses</option>
                  <option value="successful">Successful</option>
                  <option value="pending">Pending</option>
                  <option value="failed">Failed</option>
                  <option value="refunded">Refunded</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openOfflinePaymentModal()}
                  className="h-9 px-3.5 rounded-lg bg-accent hover:bg-accent-ink text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Icon icon={CreditCard} size="sm" />
                  <span>Record Offline Payment</span>
                </button>
                <PrintPdfButton
                  onClick={() =>
                    printReportDocument(
                      'Business Promotion Payment Records',
                      `${filteredPayments.length} Promotion Transactions`,
                      ['Invoice #', 'Business', 'Package', 'Method', 'Amount', 'Date', 'Status'],
                      filteredPayments.map((p) => [
                        p.invoiceNumber,
                        p.businessName,
                        p.packageName,
                        `${p.paymentGateway} (${p.paymentMethod})`,
                        formatCurrencyAmount(p.amount, p.currency),
                        p.paymentDate,
                        p.status.toUpperCase(),
                      ])
                    )
                  }
                />
                <button
                  type="button"
                  onClick={() =>
                    exportRowsToCsv(
                      `business-promotion-payments-${today}.csv`,
                      ['Payment ID', 'Invoice #', 'Business ID', 'Business Name', 'Promotion ID', 'Package', 'Amount', 'Currency', 'Method', 'Gateway', 'Transaction ID', 'Date', 'Status'],
                      filteredPayments.map((p) => [
                        p.id,
                        p.invoiceNumber,
                        p.businessId,
                        p.businessName,
                        p.promotionId,
                        p.packageName,
                        p.amount,
                        p.currency,
                        p.paymentMethod,
                        p.paymentGateway,
                        p.transactionRef,
                        p.paymentDate,
                        p.status,
                      ])
                    )
                  }
                  className="h-9 px-3 rounded-lg bg-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Icon icon={Download} size="sm" />
                  <span>CSV</span>
                </button>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-border overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left tabular-nums">
                  <thead className="bg-bg border-b border-border text-xs uppercase tracking-wider text-text-secondary">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Payment & Invoice</th>
                      <th className="py-3 px-4 font-semibold">Business & Promotion</th>
                      <th className="py-3 px-4 font-semibold">Package</th>
                      <th className="py-3 px-4 font-semibold">Gateway / Method</th>
                      <th className="py-3 px-4 font-semibold">Amount</th>
                      <th className="py-3 px-4 font-semibold">Date</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Invoice</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-subtle">
                    {filteredPayments
                      .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
                      .map((p) => (
                        <tr key={p.id} className="hover:bg-bg/65">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-xs text-text-primary">{p.invoiceNumber}</div>
                            <div className="text-xs text-text-secondary font-mono">{p.transactionRef}</div>
                            <div className="text-xs text-text-secondary">{p.id}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-xs text-text-primary">{p.businessName}</div>
                            <div className="text-xs text-text-secondary truncate max-w-[210px]">
                              {p.promotionTitle} · {p.businessId}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs text-text-primary">{p.packageName}</td>
                          <td className="py-3 px-4 text-xs uppercase text-text-secondary">
                            <div>{p.paymentGateway} · {p.paymentMethod}</div>
                            {p.isManualOffline && (
                              <div className="text-xs font-semibold text-accent-ink normal-case">
                                Offline / Admin Recorded
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 font-bold text-primary">
                            {formatCurrencyAmount(p.amount, p.currency)}
                          </td>
                          <td className="py-3 px-4 text-xs text-text-secondary">{p.paymentDate}</td>
                          <td className="py-3 px-4">
                            <StatusIndicator
                              label={p.status.toUpperCase()}
                              tone={
                                p.status === 'successful'
                                  ? 'emerald'
                                  : p.status === 'pending'
                                  ? 'gold'
                                  : 'red'
                              }
                            />
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                printStructuredInvoiceOrReceipt({
                                  documentKind: 'TAX INVOICE',
                                  documentNumber: p.invoiceNumber,
                                  dateLabel: p.paymentDate,
                                  streamBadge: 'Source: Business Promotion Revenue',
                                  billedToName: p.businessName,
                                  billedToSub: `Business ID: ${p.businessId}`,
                                  locationLabel: p.country,
                                  lineItems: [
                                    {
                                      description: p.promotionTitle,
                                      detail: `Package: ${p.packageName} · Promotion ID: ${p.promotionId}`,
                                      amountLabel: formatCurrencyAmount(p.amount, p.currency),
                                    },
                                  ],
                                  totalLabel: formatCurrencyAmount(p.amount, p.currency),
                                  paymentMeta: `${p.paymentGateway.toUpperCase()} · ${p.paymentMethod.toUpperCase()} · Ref ${p.transactionRef}`,
                                  statusLabel: p.status.toUpperCase(),
                                  footerNote: p.offlineReferenceNotes || undefined,
                                })
                              }
                              className="h-8 px-2.5 rounded-lg border border-border bg-white hover:bg-bg text-xs font-semibold text-primary inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Icon icon={Printer} size="sm" />
                              <span>Invoice</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              <AdminPaginationBar
                page={page}
                totalPages={Math.max(1, Math.ceil(filteredPayments.length / PAGE_SIZE))}
                totalItems={filteredPayments.length}
                pageSize={PAGE_SIZE}
                onPageChange={setPage}
              />
            </div>
          </div>
        )
      )}

      {/* BUSINESS PROFILE & PROMOTION HISTORY MODAL */}
      {profileBusiness && (
        <div
          className="fixed inset-0 z-50 bg-primary-hover/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setProfileBusiness(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white rounded-2xl border border-border p-5 sm:p-6 space-y-4 shadow-2xl max-h-[88vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3 border-b border-surface-subtle pb-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-primary">
                  Business Profile · {profileBusiness.id}
                </div>
                <h2 className="text-lg font-bold text-text-primary">{profileBusiness.businessName}</h2>
                <p className="text-xs text-text-secondary">
                  {profileBusiness.category} · Registered {profileBusiness.registrationDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProfileBusiness(null)}
                className="p-1.5 rounded-lg hover:bg-bg"
              >
                <Icon icon={X} size="sm" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-bg rounded-xl p-4 border border-border">
              <div>
                <span className="text-text-secondary block">Owner</span>
                <strong className="text-text-primary">{profileBusiness.ownerName}</strong>
              </div>
              <div>
                <span className="text-text-secondary block">Contact & Email</span>
                <strong className="text-text-primary">
                  {profileBusiness.contactNumber} · {profileBusiness.email}
                </strong>
              </div>
              <div>
                <span className="text-text-secondary block">Location</span>
                <strong className="text-text-primary">
                  {profileBusiness.address}, {profileBusiness.city}, {profileBusiness.country}
                </strong>
              </div>
              <div>
                <span className="text-text-secondary block">Website / Social</span>
                <strong className="text-primary">
                  {profileBusiness.websiteUrl || '—'} {profileBusiness.socialLinks ? `· ${profileBusiness.socialLinks}` : ''}
                </strong>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-text-secondary">
                Promotion History ({promotions.filter((pr) => pr.businessId === profileBusiness.id).length})
              </h3>
              <div className="divide-y divide-surface-subtle border border-border rounded-xl overflow-hidden">
                {promotions
                  .filter((pr) => pr.businessId === profileBusiness.id)
                  .map((pr) => (
                    <div key={pr.id} className="p-3 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <div className="font-semibold text-text-primary">{pr.title}</div>
                        <div className="text-xs text-text-secondary">
                          {placementLabelMap[pr.placement] || pr.placement} · {pr.startDate} to {pr.endDate}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-bold text-primary tabular-nums">
                          {formatCurrencyAmount(pr.price, pr.currency)}
                        </div>
                        <StatusIndicator
                          label={pr.approvalStatus.toUpperCase()}
                          tone={pr.approvalStatus === 'active' ? 'emerald' : 'gold'}
                        />
                      </div>
                    </div>
                  ))}
                {promotions.filter((pr) => pr.businessId === profileBusiness.id).length === 0 && (
                  <div className="p-4 text-xs text-text-secondary text-center">
                    No promotion campaigns recorded for this business yet.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT BUSINESS MODAL */}
      {editingBusiness && (
        <div className="fixed inset-0 z-50 bg-primary-hover/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              try {
                await onSaveBusiness(editingBusiness);
                void onRecordActivityLog?.({
                  action: editingBusiness.id ? 'Updated Business Profile' : 'Registered Business',
                  module: 'businesses',
                  targetLabel: editingBusiness.businessName,
                  details: `${editingBusiness.city}, ${editingBusiness.country} (${editingBusiness.category}).`,
                });
                setEditingBusiness(null);
              } finally {
                setSaving(false);
              }
            }}
            className="w-full max-w-xl bg-white rounded-2xl border border-border p-5 sm:p-6 space-y-3.5 shadow-2xl max-h-[90vh] overflow-y-auto text-xs"
          >
            <h2 className="text-base font-bold text-text-primary">
              {editingBusiness.id ? 'Edit Business Details' : 'Register New Business'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-semibold">Business Name</span>
                <input
                  required
                  value={editingBusiness.businessName}
                  onChange={(e) => setEditingBusiness({ ...editingBusiness, businessName: e.target.value })}
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Business Category</span>
                <select
                  value={editingBusiness.category}
                  onChange={(e) => setEditingBusiness({ ...editingBusiness, category: e.target.value })}
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                >
                  {BUSINESS_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Owner Name</span>
                <input
                  required
                  value={editingBusiness.ownerName}
                  onChange={(e) => setEditingBusiness({ ...editingBusiness, ownerName: e.target.value })}
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Contact Number</span>
                <input
                  required
                  value={editingBusiness.contactNumber}
                  onChange={(e) => setEditingBusiness({ ...editingBusiness, contactNumber: e.target.value })}
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Email Address</span>
                <input
                  required
                  type="email"
                  value={editingBusiness.email}
                  onChange={(e) => setEditingBusiness({ ...editingBusiness, email: e.target.value })}
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Country</span>
                <select
                  value={editingBusiness.country}
                  onChange={(e) => setEditingBusiness({ ...editingBusiness, country: e.target.value })}
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                >
                  {WORLDWIDE_COUNTRIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold">City</span>
                <input
                  required
                  value={editingBusiness.city}
                  onChange={(e) => setEditingBusiness({ ...editingBusiness, city: e.target.value })}
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Status</span>
                <select
                  value={editingBusiness.status}
                  onChange={(e) => setEditingBusiness({ ...editingBusiness, status: e.target.value as BusinessStatus })}
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="suspended">Suspended</option>
                </select>
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold">Business Address</span>
                <input
                  required
                  value={editingBusiness.address}
                  onChange={(e) => setEditingBusiness({ ...editingBusiness, address: e.target.value })}
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Website URL (Optional)</span>
                <input
                  value={editingBusiness.websiteUrl || ''}
                  onChange={(e) => setEditingBusiness({ ...editingBusiness, websiteUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Social Media Handle (Optional)</span>
                <input
                  value={editingBusiness.socialLinks || ''}
                  onChange={(e) => setEditingBusiness({ ...editingBusiness, socialLinks: e.target.value })}
                  placeholder="@businesshandle"
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingBusiness(null)}
                className="h-9 px-4 rounded-lg border border-border"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-4 rounded-lg bg-primary text-white font-semibold"
              >
                {saving ? 'Saving...' : 'Save Business'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CREATE / EDIT PROMOTION MODAL (EXACT SAME 8 FIELDS + ADMIN EXTRAS + LIVE PREVIEW) */}
      {editingPromotion && (() => {
        const promoCity = editingPromotion.city || 'Mumbai';
        const promoDays = normalizeDurationOption(editingPromotion.durationDays);
        const promoEndDate = computePromotionEndDate(editingPromotion.startDate, promoDays);
        const promoPriceInr = calculatePromotionPriceInr(promoDays, promoCity);
        const promoImageSrc = editingPromotion.imageUrl || editingPromotion.bannerUrls?.[0] || '';
        return (
          <div className="fixed inset-0 z-50 bg-primary-deep/60 backdrop-blur-xs flex items-center justify-center p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setEditingPromotionError(null);
                const cleanBrand = (editingPromotion.businessName || '').trim().slice(0, PROMOTION_BRAND_MAX_LEN);
                if (!cleanBrand) {
                  setEditingPromotionError(t.ads.brandNameRequiredError);
                  return;
                }
                if (!promoImageSrc) {
                  setEditingPromotionError(t.ads.bannerRequiredError);
                  return;
                }
                const rawPromoLink = (editingPromotion.linkUrl || '').trim();
                const safeLink = rawPromoLink ? sanitizeHttpsPromotionUrl(rawPromoLink) : null;
                if (rawPromoLink && !safeLink) {
                  setEditingPromotionError(t.ads.linkHttpsError);
                  return;
                }
                const cleanPhone = editingPromotion.contactPhone?.trim()
                  ? normalizePhone10Digits(editingPromotion.contactPhone)
                  : '';
                if (editingPromotion.contactPhone?.trim() && !isValidPhone10Digits(cleanPhone)) {
                  setEditingPromotionError(t.ads.contactPhoneError);
                  return;
                }
                const cleanTagline = (editingPromotion.tagline || '')
                  .replace(/\s+/g, ' ')
                  .trim()
                  .slice(0, PROMOTION_TAGLINE_MAX_LEN);

                setSaving(true);
                try {
                  await onSavePromotion({
                    ...editingPromotion,
                    businessName: cleanBrand,
                    title: editingPromotion.title || cleanBrand,
                    tagline: cleanTagline,
                    imageUrl: promoImageSrc,
                    bannerUrls: editingPromotion.bannerUrls?.length
                      ? editingPromotion.bannerUrls
                      : [promoImageSrc],
                    linkUrl: safeLink || '',
                    city: promoCity,
                    durationDays: promoDays,
                    endDate: promoEndDate,
                    price: promoPriceInr,
                    priceInr: promoPriceInr,
                    contactPhone: cleanPhone || undefined,
                  });
                  if (editingPromotion.id && cleanPhone) {
                    setPromoContactsMap((prev) => ({ ...prev, [editingPromotion.id!]: cleanPhone }));
                  }
                  void onRecordActivityLog?.({
                    action: editingPromotion.id ? 'Updated Business Promotion' : 'Created Business Promotion',
                    module: 'businesses',
                    targetLabel: cleanBrand,
                    details: `${cleanBrand} · ${promoCity} (${promoDays}d).`,
                  });
                  setEditingPromotion(null);
                } catch (err) {
                  setEditingPromotionError(
                    err instanceof Error ? err.message : 'Unable to save promotion.'
                  );
                } finally {
                  setSaving(false);
                }
              }}
              className="w-full max-w-4xl bg-surface rounded-2xl border border-border p-5 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto space-y-5"
            >
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-border">
                <div>
                  <Heading level={2} tone="primary">
                    {editingPromotion.id ? 'Edit Promotion' : 'Create Promotion'}
                  </Heading>
                  <Text variant="caption">
                    Exact same 8 fields as Business Promotion form plus Admin-only extras.
                  </Text>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingPromotion(null)}
                  className="min-h-10 min-w-10 rounded-xl hover:bg-surface-subtle flex items-center justify-center cursor-pointer"
                >
                  <Icon icon={X} size="md" />
                </button>
              </div>

              {editingPromotionError && (
                <div role="alert" className="p-3 rounded-xl bg-danger/10 border border-danger/30">
                  <Text variant="label" tone="danger">
                    {editingPromotionError}
                  </Text>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-8 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <label className="space-y-1">
                      <Text variant="label" as="span" tone="default" className="font-semibold">
                        {t.ads.brandName} * ({(editingPromotion.businessName || '').length}/{PROMOTION_BRAND_MAX_LEN})
                      </Text>
                      <input
                        type="text"
                        required
                        maxLength={PROMOTION_BRAND_MAX_LEN}
                        value={editingPromotion.businessName}
                        onChange={(e) =>
                          setEditingPromotion({
                            ...editingPromotion,
                            businessName: e.target.value.slice(0, PROMOTION_BRAND_MAX_LEN),
                          })
                        }
                        placeholder={t.ads.brandNamePlaceholder}
                        className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg ds-body"
                      />
                    </label>
                    <label className="space-y-1">
                      <Text variant="label" as="span" tone="default" className="font-semibold">
                        {t.ads.tagline} ({(editingPromotion.tagline || '').length}/{PROMOTION_TAGLINE_MAX_LEN})
                      </Text>
                      <input
                        type="text"
                        maxLength={PROMOTION_TAGLINE_MAX_LEN}
                        value={editingPromotion.tagline || ''}
                        onChange={(e) =>
                          setEditingPromotion({
                            ...editingPromotion,
                            tagline: e.target.value.replace(/[\r\n]+/g, ' ').slice(0, PROMOTION_TAGLINE_MAX_LEN),
                          })
                        }
                        placeholder={t.ads.taglinePlaceholder}
                        className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg ds-body"
                      />
                    </label>
                    <label className="space-y-1 sm:col-span-2">
                      <Text variant="label" as="span" tone="default" className="font-semibold">
                        {t.ads.linkOptionalLabel}
                      </Text>
                      <input
                        type="url"
                        value={editingPromotion.linkUrl || ''}
                        onChange={(e) =>
                          setEditingPromotion({ ...editingPromotion, linkUrl: e.target.value })
                        }
                        placeholder={t.ads.linkPlaceholder}
                        className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg ds-body"
                      />
                      <Text variant="caption">{t.ads.linkOptionalHint}</Text>
                    </label>
                    <label className="space-y-1">
                      <Text variant="label" as="span" tone="default" className="font-semibold">
                        {t.ads.cityLabel} *
                      </Text>
                      <select
                        value={promoCity}
                        onChange={(e) =>
                          setEditingPromotion({ ...editingPromotion, city: e.target.value })
                        }
                        className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg ds-body"
                      >
                        <option value={ALL_CITIES_VALUE}>{t.ads.allCities}</option>
                        {activeCityOptions.map((name) => (
                          <option key={name} value={name}>{name}</option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <Text variant="label" as="span" tone="default" className="font-semibold">
                        {t.ads.startDate} *
                      </Text>
                      <input
                        type="date"
                        required
                        value={editingPromotion.startDate}
                        onChange={(e) =>
                          setEditingPromotion({
                            ...editingPromotion,
                            startDate: e.target.value,
                            endDate: computePromotionEndDate(e.target.value, promoDays),
                          })
                        }
                        className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg ds-body"
                      />
                    </label>
                    <label className="space-y-1">
                      <Text variant="label" as="span" tone="default" className="font-semibold">
                        {t.ads.duration} *
                      </Text>
                      <select
                        value={promoDays}
                        onChange={(e) => {
                          const days = Number(e.target.value);
                          setEditingPromotion({
                            ...editingPromotion,
                            durationDays: days,
                            endDate: computePromotionEndDate(editingPromotion.startDate, days),
                          });
                        }}
                        className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg ds-body"
                      >
                        {PROMOTION_DURATION_OPTIONS.map((days) => (
                          <option key={days} value={days}>
                            {days} {t.ads.durationOptionDays}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <Text variant="label" as="span" tone="default" className="font-semibold">
                        {t.ads.contactPhone}
                      </Text>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={editingPromotion.contactPhone || ''}
                        onChange={(e) =>
                          setEditingPromotion({
                            ...editingPromotion,
                            contactPhone: normalizePhone10Digits(e.target.value),
                          })
                        }
                        placeholder={t.ads.contactPhonePlaceholder}
                        className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg ds-body tabular-nums"
                      />
                    </label>
                    <div className="sm:col-span-2">
                      <UniversalImageUploader
                        preset="homeBannerMobile"
                        targetWidth={1080}
                        targetHeight={1080}
                        aspectRatio={1}
                        maxByteSize={PROMOTION_BANNER_MAX_BYTES}
                        outputFormat="image/webp"
                        label={t.ads.creativeBanner}
                        required
                        value={promoImageSrc}
                        onChange={(url) =>
                          setEditingPromotion({ ...editingPromotion, imageUrl: url })
                        }
                        onRemove={() =>
                          setEditingPromotion({ ...editingPromotion, imageUrl: '' })
                        }
                      />
                    </div>

                    {/* Admin-only extras */}
                    <div className="sm:col-span-2 pt-3 border-t border-border grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <label className="space-y-1">
                        <Text variant="label" as="span" tone="default" className="font-semibold">
                          Status
                        </Text>
                        <select
                          value={editingPromotion.approvalStatus}
                          onChange={(e) =>
                            setEditingPromotion({
                              ...editingPromotion,
                              approvalStatus: e.target.value as PromotionApprovalStatus,
                            })
                          }
                          className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg ds-body"
                        >
                          <option value="pending">Pending</option>
                          <option value="active">Active</option>
                          <option value="approved">Approved</option>
                          <option value="paused">Paused</option>
                          <option value="expired">Expired</option>
                          <option value="rejected">Rejected</option>
                        </select>
                      </label>
                      <label className="space-y-1">
                        <Text variant="label" as="span" tone="default" className="font-semibold">
                          {t.ads.paymentStatus}
                        </Text>
                        <select
                          value={editingPromotion.paymentStatus}
                          onChange={(e) =>
                            setEditingPromotion({
                              ...editingPromotion,
                              paymentStatus: e.target.value as BusinessPromotionListing['paymentStatus'],
                            })
                          }
                          className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg ds-body"
                        >
                          <option value="pending">Pending</option>
                          <option value="paid">Paid</option>
                          <option value="failed">Failed</option>
                          <option value="refunded">Refunded</option>
                        </select>
                      </label>
                      <label className="space-y-1">
                        <Text variant="label" as="span" tone="default" className="font-semibold">
                          {t.ads.paymentReference}
                        </Text>
                        <input
                          type="text"
                          maxLength={80}
                          value={editingPromotion.paymentReference || ''}
                          onChange={(e) =>
                            setEditingPromotion({
                              ...editingPromotion,
                              paymentReference: e.target.value,
                            })
                          }
                          className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg ds-body"
                        />
                      </label>
                      <label className="space-y-1">
                        <Text variant="label" as="span" tone="default" className="font-semibold">
                          {t.ads.priceLabel} (Read-only)
                        </Text>
                        <div className="min-h-12 px-3 rounded-xl border border-border bg-surface-subtle flex items-center ds-value tabular-nums">
                          ₹{promoPriceInr.toLocaleString('en-IN')}
                        </div>
                      </label>
                      <label className="space-y-1 sm:col-span-2">
                        <Text variant="label" as="span" tone="default" className="font-semibold">
                          {t.ads.adminNote}
                        </Text>
                        <input
                          type="text"
                          maxLength={500}
                          value={editingPromotion.adminNote || ''}
                          onChange={(e) =>
                            setEditingPromotion({
                              ...editingPromotion,
                              adminNote: e.target.value,
                            })
                          }
                          className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg ds-body"
                        />
                      </label>
                      <label className="space-y-1 sm:col-span-2">
                        <Text variant="label" as="span" tone="default" className="font-semibold">
                          {t.ads.rejectionReason}
                        </Text>
                        <input
                          type="text"
                          maxLength={300}
                          value={editingPromotion.rejectionReason || ''}
                          onChange={(e) =>
                            setEditingPromotion({
                              ...editingPromotion,
                              rejectionReason: e.target.value,
                            })
                          }
                          className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg ds-body"
                        />
                      </label>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-4 space-y-3">
                  <Heading level={3} tone="primary">
                    {t.ads.livePreviewTitle}
                  </Heading>
                  <div className="max-w-[18rem] mx-auto">
                    <SponsoredBannerCard
                      preview
                      imageUrl={promoImageSrc}
                      brandName={editingPromotion.businessName || ''}
                      tagline={editingPromotion.tagline}
                      sponsoredLabel={t.home.sponsored}
                      placeholderTitle={t.ads.brandName}
                      hasLink={Boolean(sanitizeHttpsPromotionUrl(editingPromotion.linkUrl))}
                    />
                  </div>
                  <div className="p-3 rounded-xl bg-bg border border-border space-y-1 ds-caption tabular-nums">
                    <div>{formatReadableDate(editingPromotion.startDate, lang)} – {formatReadableDate(promoEndDate, lang)}</div>
                    <div>{t.ads.views}: {editingPromotion.views ?? 0} · {t.ads.clicks}: {editingPromotion.clicks ?? 0}</div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-3 border-t border-border">
                <Button variant="secondary" onClick={() => setEditingPromotion(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Promotion'}
                </Button>
              </div>
            </form>
          </div>
        );
      })()}

      {/* EDIT PACKAGE MODAL */}
      {editingPackage && (
        <div className="fixed inset-0 z-50 bg-primary-hover/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              try {
                await onSavePackage(editingPackage);
                setEditingPackage(null);
              } finally {
                setSaving(false);
              }
            }}
            className="w-full max-w-lg bg-white rounded-2xl border border-border p-5 space-y-3.5 shadow-2xl text-xs"
          >
            <h2 className="text-base font-bold text-text-primary">
              {editingPackage.id ? 'Edit Promotion Package' : 'Add Promotion Package'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold">Package Name</span>
                <input
                  required
                  value={editingPackage.name}
                  onChange={(e) => setEditingPackage({ ...editingPackage, name: e.target.value })}
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Placement</span>
                <select
                  value={editingPackage.placement}
                  onChange={(e) =>
                    setEditingPackage({
                      ...editingPackage,
                      placement: e.target.value as BusinessPromotionPlacement,
                    })
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                >
                  {placements.map((pl) => (
                    <option key={pl.key} value={pl.key}>{pl.label}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Duration Preset</span>
                <select
                  value={editingPackage.durationPreset}
                  onChange={(e) => {
                    const preset = e.target.value as BusinessPromotionPackage['durationPreset'];
                    const days =
                      preset === '7_days'
                        ? 7
                        : preset === '15_days'
                        ? 15
                        : preset === '30_days'
                        ? 30
                        : preset === '3_months'
                        ? 90
                        : editingPackage.durationDays;
                    setEditingPackage({ ...editingPackage, durationPreset: preset, durationDays: days });
                  }}
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                >
                  <option value="7_days">7 Days</option>
                  <option value="15_days">15 Days</option>
                  <option value="30_days">30 Days</option>
                  <option value="3_months">3 Months</option>
                  <option value="custom">Custom Duration</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Days</span>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={editingPackage.durationDays}
                  onChange={(e) =>
                    setEditingPackage({ ...editingPackage, durationDays: Number(e.target.value) })
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Base INR Price</span>
                <input
                  type="number"
                  min={0}
                  value={editingPackage.basePriceInr}
                  onChange={(e) =>
                    setEditingPackage({ ...editingPackage, basePriceInr: Number(e.target.value) })
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold">Special Offer / Discount Label</span>
                <input
                  value={editingPackage.specialOfferLabel || ''}
                  onChange={(e) =>
                    setEditingPackage({ ...editingPackage, specialOfferLabel: e.target.value })
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingPackage(null)}
                className="h-9 px-4 rounded-lg border border-border"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-4 rounded-lg bg-primary text-white font-semibold"
              >
                Save Package
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EDIT PROMOTION PRICING RULE MODAL */}
      {editingPricing && (
        <div className="fixed inset-0 z-50 bg-primary-hover/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              try {
                await onSavePricingRule(editingPricing);
                setEditingPricing(null);
              } finally {
                setSaving(false);
              }
            }}
            className="w-full max-w-lg bg-white rounded-2xl border border-border p-5 space-y-3.5 shadow-2xl text-xs"
          >
            <h2 className="text-base font-bold text-text-primary">
              Edit Pricing: {editingPricing.placementLabel}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="font-semibold">7 Days (INR)</span>
                <input
                  type="number"
                  min={0}
                  value={editingPricing.tier7DaysInr}
                  onChange={(e) =>
                    setEditingPricing({ ...editingPricing, tier7DaysInr: Number(e.target.value) })
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">15 Days (INR)</span>
                <input
                  type="number"
                  min={0}
                  value={editingPricing.tier15DaysInr}
                  onChange={(e) =>
                    setEditingPricing({ ...editingPricing, tier15DaysInr: Number(e.target.value) })
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">30 Days (INR)</span>
                <input
                  type="number"
                  min={0}
                  value={editingPricing.tier30DaysInr}
                  onChange={(e) =>
                    setEditingPricing({ ...editingPricing, tier30DaysInr: Number(e.target.value) })
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">3 Months (INR)</span>
                <input
                  type="number"
                  min={0}
                  value={editingPricing.tier90DaysInr}
                  onChange={(e) =>
                    setEditingPricing({ ...editingPricing, tier90DaysInr: Number(e.target.value) })
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Custom Daily Rate</span>
                <input
                  type="number"
                  min={0}
                  value={editingPricing.dailyRateInr}
                  onChange={(e) =>
                    setEditingPricing({ ...editingPricing, dailyRateInr: Number(e.target.value) })
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Discount (%)</span>
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={editingPricing.discountPercent || 0}
                  onChange={(e) =>
                    setEditingPricing({ ...editingPricing, discountPercent: Number(e.target.value) })
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingPricing(null)}
                className="h-9 px-4 rounded-lg border border-border"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-4 rounded-lg bg-primary text-white font-semibold"
              >
                Save Pricing
              </button>
            </div>
          </form>
        </div>
      )}

      {/* RECORD MANUAL / OFFLINE PROMOTION PAYMENT MODAL */}
      {offlinePaymentModalOpen && (
        <div className="fixed inset-0 z-50 bg-primary-hover/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const promo = promotions.find((p) => p.id === payPromoId);
              if (!promo) return;
              const biz =
                businesses.find((b) => b.id === promo.businessId) || {
                  id: promo.businessId,
                  ownerUid: promo.ownerUid,
                  businessName: promo.businessName,
                  category: promo.category,
                  ownerName: promo.businessName,
                  contactNumber: '—',
                  email: '—',
                  country: promo.country,
                  city: '—',
                  address: '—',
                  registrationDate: today,
                  status: 'active' as const,
                };
              setSaving(true);
              try {
                await onRecordPromotionPayment({
                  business: biz,
                  promotion: promo,
                  packageName: promo.packageName || `${promo.durationDays}-Day Promotion`,
                  amount: Number(payAmount) || promo.price,
                  currency: payCurrency,
                  paymentMethod: payMethod,
                  paymentGateway: payGateway,
                  transactionRef: payRef.trim(),
                  isManualOffline: payGateway === 'manual_offline',
                  offlineReferenceNotes: payNotes.trim(),
                  autoActivatePromotion: autoActivate,
                });
                void onRecordActivityLog?.({
                  action: 'Recorded Business Promotion Payment',
                  module: 'payments',
                  targetLabel: promo.businessName,
                  details: `Settled ${payCurrency} ${payAmount} (${payRef}) for ${promo.title}.`,
                });
                setOfflinePaymentModalOpen(false);
              } finally {
                setSaving(false);
              }
            }}
            className="w-full max-w-lg bg-white rounded-2xl border border-border p-5 sm:p-6 space-y-3.5 shadow-2xl text-xs"
          >
            <div>
              <h2 className="text-base font-bold text-text-primary">
                Record Business Promotion Payment
              </h2>
              <p className="text-xs text-text-secondary">
                Authorized Admin recording with full audit trail and automatic promotion activation.
              </p>
            </div>
            <label className="space-y-1 block">
              <span className="font-semibold">Business Promotion Campaign</span>
              <select
                value={payPromoId}
                onChange={(e) => {
                  setPayPromoId(e.target.value);
                  const found = promotions.find((p) => p.id === e.target.value);
                  if (found) {
                    setPayAmount(String(found.price));
                    setPayCurrency(found.currency);
                  }
                }}
                className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
              >
                {promotions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.businessName} — {p.title} ({p.paymentStatus.toUpperCase()})
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-semibold">Amount</span>
                <input
                  required
                  type="number"
                  min={0}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Currency</span>
                <select
                  value={payCurrency}
                  onChange={(e) =>
                    setPayCurrency(e.target.value as BusinessPromotionPaymentRecord['currency'])
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                >
                  <option value="INR">INR</option>
                  <option value="USD">USD</option>
                  <option value="GBP">GBP</option>
                  <option value="CAD">CAD</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Payment Channel</span>
                <select
                  value={payGateway}
                  onChange={(e) =>
                    setPayGateway(e.target.value as BusinessPromotionPaymentRecord['paymentGateway'])
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                >
                  <option value="manual_offline">Offline / Direct Settlement</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Method</span>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as ExtendedPaymentMethod)}
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                >
                  <option value="bank_transfer">Bank Transfer / NEFT</option>
                  <option value="cash">Cash Receipt</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                  <option value="netbanking">Netbanking</option>
                </select>
              </label>
            </div>
            <label className="space-y-1 block">
              <span className="font-semibold">Transaction / Receipt Reference ID</span>
              <input
                required
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg font-mono"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold">Audit Reference Notes</span>
              <textarea
                rows={2}
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                placeholder="e.g., Settled via Jamaat bank transfer, verified by Admin..."
                className="w-full p-2.5 rounded-xl border border-border bg-bg min-h-12"
              />
            </label>
            <label className="inline-flex items-center gap-2 font-semibold text-primary cursor-pointer">
              <input
                type="checkbox"
                checked={autoActivate}
                onChange={(e) => setAutoActivate(e.target.checked)}
                className="w-4 h-4 accent-primary"
              />
              <span>Automatically activate business promotion upon payment</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setOfflinePaymentModalOpen(false)}
                className="h-9 px-4 rounded-lg border border-border"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-4 rounded-lg bg-primary text-white font-semibold"
              >
                {saving ? 'Recording...' : 'Confirm & Issue Invoice'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
