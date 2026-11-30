import { useMemo, useState } from 'react';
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
  ExtendedPaymentMethod,
  PromotionApprovalStatus,
  PromotionPlacementOption,
} from '../../types';
import { BUSINESS_CATEGORIES, WORLDWIDE_COUNTRIES } from '../../data/adminSeedData';
import { normalizeCurrencyToInr } from '../../services/adminService';
import { addDaysToDateStr, exportRowsToCsv, getTodayDateStr } from '../../utils/formatters';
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

export type BusinessPromotionTab =
  | 'business_dashboard'
  | 'business_directory'
  | 'business_listings'
  | 'active_promotions'
  | 'promotion_packages'
  | 'promotion_pricing'
  | 'promotion_payments';

interface AdminBusinessPromotionSectionProps {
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
    input: Omit<BusinessPromotionListing, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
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
    (Omit<BusinessPromotionListing, 'id'> & { id?: string }) | null
  >(null);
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
    const activePromos = promotions.filter(
      (p) => p.approvalStatus === 'active' || (p.approvalStatus === 'approved' && p.endDate >= today)
    ).length;
    const pendingPromos = promotions.filter((p) => p.approvalStatus === 'pending').length;
    const expiredPromos = promotions.filter(
      (p) => p.approvalStatus === 'expired' || p.endDate < today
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
      if (activeTab === 'active_promotions') {
        const isLive = (p.approvalStatus === 'active' || p.approvalStatus === 'approved') && p.endDate >= today;
        if (!isLive) return false;
      }
      if (countryFilter !== 'all' && p.country !== countryFilter) return false;
      if (statusFilter !== 'all' && p.approvalStatus !== statusFilter) return false;
      if (q) {
        const hay = `${p.id} ${p.businessId} ${p.businessName} ${p.title} ${p.category} ${p.placement}`.toLowerCase();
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
          <h1 className="text-xl sm:text-2xl font-bold text-[#252525]">
            Promote Your Business
          </h1>
          <p className="text-xs text-[#5B666B] mt-0.5">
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
            className="h-9 px-3.5 rounded-lg border border-[#E5DFCF] bg-white hover:bg-[#FAF8F1] text-xs font-semibold text-[#252525] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Building2 className="w-3.5 h-3.5 text-[#075C43]" />
            <span>Register Business</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const firstBiz = businesses[0];
              setEditingPromotion({
                businessId: firstBiz?.id || '',
                businessName: firstBiz?.businessName || '',
                ownerUid: firstBiz?.ownerUid || '',
                title: '',
                bannerUrls: [],
                description: '',
                category: firstBiz?.category || BUSINESS_CATEGORIES[0],
                placement: 'homepage_featured',
                packageId: packages[2]?.id || 'bpkg_30_days',
                packageName: packages[2]?.name || '30-Day Homepage Featured',
                startDate: today,
                endDate: addDaysToDateStr(today, 30),
                durationDays: 30,
                price: 4999,
                currency: 'INR',
                country: firstBiz?.country || 'India',
                paymentStatus: 'pending',
                approvalStatus: 'pending',
              });
            }}
            className="h-9 px-3.5 rounded-lg bg-[#075C43] hover:bg-[#054635] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Promotion</span>
          </button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-2xl border border-[#E5DFCF]">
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
                    ? 'bg-[#075C43] text-white'
                    : 'text-[#5B666B] hover:bg-[#FAF8F1] hover:text-[#252525]'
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
            <div className="bg-white rounded-2xl border border-[#E5DFCF] p-4">
              <div className="text-xs text-[#5B666B]">Total Registered Businesses</div>
              <div className="text-2xl font-bold text-[#252525] mt-1">{metrics.totalBusinesses}</div>
              <div className="text-[11px] text-[#5B666B] mt-0.5">Verified & community partners</div>
            </div>
            <div className="bg-white rounded-2xl border border-[#E5DFCF] p-4">
              <div className="text-xs text-[#5B666B]">Active Promotions</div>
              <div className="text-2xl font-bold text-[#075C43] mt-1">{metrics.activePromos}</div>
              <div className="text-[11px] text-[#5B666B] mt-0.5">Live placements worldwide</div>
            </div>
            <div className="bg-white rounded-2xl border border-[#E5DFCF] p-4">
              <div className="text-xs text-[#5B666B]">Pending Promotions</div>
              <div className="text-2xl font-bold text-[#9A7729] mt-1">{metrics.pendingPromos}</div>
              <div className="text-[11px] text-[#5B666B] mt-0.5">Awaiting approval or payment</div>
            </div>
            <div className="bg-white rounded-2xl border border-[#E5DFCF] p-4">
              <div className="text-xs text-[#5B666B]">Expired Promotions</div>
              <div className="text-2xl font-bold text-[#5B666B] mt-1">{metrics.expiredPromos}</div>
              <div className="text-[11px] text-[#5B666B] mt-0.5">Eligible for renewal</div>
            </div>

            {canViewFinancials && (
              <>
                <div className="bg-[#053B2B] text-[#FAF8F1] rounded-2xl p-4">
                  <div className="text-xs text-[#E5DFCF]">Total Business Promotion Revenue</div>
                  <div className="text-2xl font-bold text-[#F3D88B] mt-1">
                    ₹{metrics.totalRevenueInr.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] text-[#E5DFCF]/80 mt-0.5">
                    Isolated Promotion Ledger (INR Eq.)
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-[#E5DFCF] p-4">
                  <div className="text-xs text-[#5B666B]">Monthly Promotion Revenue</div>
                  <div className="text-2xl font-bold text-[#075C43] mt-1">
                    ₹{metrics.monthlyRevenueInr.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] text-[#5B666B] mt-0.5">Current month settlements</div>
                </div>
                <div className="bg-white rounded-2xl border border-[#E5DFCF] p-4">
                  <div className="text-xs text-[#5B666B]">Promotion Payments</div>
                  <div className="text-2xl font-bold text-[#252525] mt-1">{metrics.paymentCount}</div>
                  <div className="text-[11px] text-[#5B666B] mt-0.5">Completed invoices issued</div>
                </div>
                <div className="bg-white rounded-2xl border border-[#E5DFCF] p-4 flex flex-col justify-between">
                  <div className="text-xs text-[#5B666B]">Quick Billing Action</div>
                  <button
                    type="button"
                    onClick={() => openOfflinePaymentModal()}
                    className="mt-2 h-9 px-3 rounded-xl bg-[#075C43] hover:bg-[#054635] text-white text-xs font-semibold cursor-pointer"
                  >
                    Record Offline Payment
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {canViewFinancials && (
              <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E5DFCF] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#252525]">
                    Business Promotion Revenue Trend
                  </h3>
                  <span className="text-[11px] text-[#5B666B]">Separate Promotion Stream</span>
                </div>
                <InteractiveTrendSvg data={metrics.trendSeries} primaryColor="#C5A04A" valuePrefix="₹" />
              </div>
            )}

            <div className={`${canViewFinancials ? 'lg:col-span-5' : 'lg:col-span-12'} bg-white rounded-2xl border border-[#E5DFCF] p-5 space-y-3`}>
              <h3 className="text-sm font-bold text-[#252525]">
                Most Popular Business Categories
              </h3>
              <HorizontalDistributionBars
                items={
                  metrics.popularCategories.length > 0
                    ? metrics.popularCategories
                    : [{ label: 'Ziyarat & Travel', value: 1 }]
                }
                accentHex="#075C43"
                valueSuffix=" businesses"
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BUSINESS DIRECTORY MANAGEMENT */}
      {activeTab === 'business_directory' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-[#E5DFCF] p-4 flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-[#5B666B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search Business ID, name, owner, category, or city..."
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
              />
            </div>
            <select
              value={countryFilter}
              onChange={(e) => {
                setCountryFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs font-medium"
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
              className="h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs font-medium"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>

          <div className="bg-white rounded-2xl border border-[#E5DFCF] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left tabular-nums">
                <thead className="bg-[#FAF8F1] border-b border-[#E5DFCF] text-[11px] uppercase tracking-wider text-[#5B666B]">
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
                <tbody className="divide-y divide-[#EFECE2]">
                  {filteredBusinesses
                    .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
                    .map((b) => (
                      <tr key={b.id} className="hover:bg-[#FAF8F1]/65">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-xl bg-[#075C43]/10 text-[#075C43] font-bold text-xs flex items-center justify-center shrink-0 overflow-hidden border border-[#E5DFCF]">
                              {b.logoUrl ? (
                                <img src={b.logoUrl} alt={b.businessName} className="w-full h-full object-cover" />
                              ) : (
                                b.businessName.slice(0, 2).toUpperCase()
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-xs text-[#252525] truncate max-w-[200px]">
                                {b.businessName}
                              </div>
                              <div className="text-[11px] text-[#5B666B] font-mono">{b.id}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#252525]">{b.category}</td>
                        <td className="py-3 px-4">
                          <div className="text-xs font-medium text-[#252525]">{b.ownerName}</div>
                          <div className="text-[11px] text-[#5B666B]">
                            {b.contactNumber} · {b.email}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#5B666B]">
                          <div>{b.city}, {b.country}</div>
                          <div className="text-[11px] truncate max-w-[170px]">{b.address}</div>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#5B666B]">{b.registrationDate}</td>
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
                              className="h-8 px-2.5 rounded-lg border border-[#E5DFCF] bg-white hover:bg-[#FAF8F1] text-xs font-semibold text-[#075C43] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Profile</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingBusiness({ ...b })}
                              title="Edit Business Details"
                              className="h-8 w-8 rounded-lg border border-[#E5DFCF] hover:bg-[#FAF8F1] flex items-center justify-center text-[#252525] cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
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
                                className="h-8 px-2 rounded-lg bg-[#075C43] text-white text-[11px] font-semibold cursor-pointer"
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
                                className="h-8 px-2 rounded-lg border border-[#E5DFCF] text-[11px] font-medium text-[#5B666B] hover:text-[#252525] cursor-pointer"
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
                                <Ban className="w-3.5 h-3.5" />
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
          <div className="bg-white rounded-2xl border border-[#E5DFCF] p-4 flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-[#5B666B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search Promotion ID, business, title, or placement..."
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
              />
            </div>
            <select
              value={countryFilter}
              onChange={(e) => {
                setCountryFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs font-medium"
            >
              <option value="all">All Countries</option>
              {WORLDWIDE_COUNTRIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            {activeTab === 'business_listings' && (
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs font-medium"
              >
                <option value="all">All Approval States</option>
                <option value="active">Active</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="paused">Paused</option>
                <option value="expired">Expired</option>
                <option value="rejected">Rejected</option>
              </select>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-[#E5DFCF] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left tabular-nums">
                <thead className="bg-[#FAF8F1] border-b border-[#E5DFCF] text-[11px] uppercase tracking-wider text-[#5B666B]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Promotion & Business</th>
                    <th className="py-3 px-4 font-semibold">Placement</th>
                    <th className="py-3 px-4 font-semibold">Schedule & Duration</th>
                    <th className="py-3 px-4 font-semibold">Price</th>
                    <th className="py-3 px-4 font-semibold">Payment</th>
                    <th className="py-3 px-4 font-semibold">Publishing</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE2]">
                  {filteredPromotions
                    .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
                    .map((p) => (
                      <tr key={p.id} className="hover:bg-[#FAF8F1]/65">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-xs text-[#252525]">{p.title}</div>
                          <div className="text-[11px] text-[#5B666B]">
                            {p.businessName} · <span className="font-mono">{p.id}</span>
                          </div>
                          <div className="text-[11px] text-[#5B666B]">
                            {p.category} · {p.country}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs font-medium text-[#075C43]">
                          {placementLabelMap[p.placement] || p.placement}
                        </td>
                        <td className="py-3 px-4 text-xs text-[#5B666B]">
                          <div>{p.startDate} → {p.endDate}</div>
                          <div className="text-[11px] font-semibold text-[#252525]">
                            {p.durationDays} Days
                          </div>
                        </td>
                        <td className="py-3 px-4 font-bold text-xs text-[#252525]">
                          {formatCurrencyAmount(p.price, p.currency)}
                        </td>
                        <td className="py-3 px-4">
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
                        </td>
                        <td className="py-3 px-4">
                          <StatusIndicator
                            label={p.approvalStatus.toUpperCase()}
                            tone={
                              p.approvalStatus === 'active' || p.approvalStatus === 'approved'
                                ? 'emerald'
                                : p.approvalStatus === 'pending' || p.approvalStatus === 'paused'
                                ? 'gold'
                                : 'red'
                            }
                          />
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            {p.paymentStatus === 'pending' && canViewFinancials && (
                              <button
                                type="button"
                                onClick={() => openOfflinePaymentModal(p)}
                                className="h-8 px-2.5 rounded-lg bg-[#C5A04A] hover:bg-[#b28f3d] text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Record Payment
                              </button>
                            )}
                            {p.approvalStatus !== 'active' && (
                              <button
                                type="button"
                                onClick={() => void onUpdatePromotionStatus(p, 'active')}
                                title="Approve & Activate"
                                className="h-8 w-8 rounded-lg bg-[#075C43]/10 text-[#075C43] hover:bg-[#075C43]/20 flex items-center justify-center cursor-pointer"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </button>
                            )}
                            {p.approvalStatus === 'active' && (
                              <button
                                type="button"
                                onClick={() => void onUpdatePromotionStatus(p, 'paused')}
                                title="Pause Promotion"
                                className="h-8 w-8 rounded-lg border border-[#E5DFCF] text-[#9A7729] hover:bg-[#FAF8F1] flex items-center justify-center cursor-pointer"
                              >
                                <PauseCircle className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setEditingPromotion({ ...p })}
                              title="Edit Promotion"
                              className="h-8 w-8 rounded-lg border border-[#E5DFCF] hover:bg-[#FAF8F1] flex items-center justify-center text-[#252525] cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  {filteredPromotions.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-sm text-[#5B666B]">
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
              <h2 className="text-base font-bold text-[#252525]">Promotion Packages</h2>
              <p className="text-xs text-[#5B666B]">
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
              className="h-9 px-3.5 rounded-lg bg-[#075C43] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Package</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 tabular-nums">
            {packages.map((pkg) => (
              <div
                key={pkg.id}
                className="bg-white rounded-2xl border border-[#E5DFCF] p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <Package className="w-5 h-5 text-[#075C43]" />
                    <StatusIndicator
                      label={pkg.isActive ? 'Active' : 'Paused'}
                      tone={pkg.isActive ? 'emerald' : 'neutral'}
                    />
                  </div>
                  <h3 className="text-sm font-bold text-[#252525]">{pkg.name}</h3>
                  <div className="text-xs font-semibold text-[#075C43]">
                    {placementLabelMap[pkg.placement] || pkg.placement} · {pkg.durationDays} Days
                  </div>
                  <p className="text-xs text-[#5B666B] leading-relaxed">{pkg.description}</p>
                  <div className="bg-[#FAF8F1] rounded-xl border border-[#E5DFCF] p-3 space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#5B666B]">India (INR)</span>
                      <strong>₹{pkg.basePriceInr.toLocaleString('en-IN')}</strong>
                    </div>
                    {Object.entries(pkg.countryPricing)
                      .filter(([country]) => country !== 'India')
                      .slice(0, 3)
                      .map(([country, val]) => (
                        <div key={country} className="flex justify-between">
                          <span className="text-[#5B666B]">{country}</span>
                          <strong>{formatCurrencyAmount(val.amount, val.currency)}</strong>
                        </div>
                      ))}
                  </div>
                  {pkg.specialOfferLabel && (
                    <div className="text-[11px] font-semibold text-[#9A7729] inline-flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{pkg.specialOfferLabel}</span>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setEditingPackage({ ...pkg, countryPricing: { ...pkg.countryPricing } })}
                  className="h-8 w-full rounded-lg border border-[#E5DFCF] bg-[#FAF8F1] hover:bg-[#EFECE2] text-xs font-semibold text-[#252525] cursor-pointer"
                >
                  Edit Package
                </button>
              </div>
            ))}
          </div>

          {/* Configurable Placements */}
          <div className="bg-white rounded-2xl border border-[#E5DFCF] p-5 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-[#252525]">
                Configurable Business Promotion Placements
              </h3>
              <p className="text-xs text-[#5B666B]">
                Toggle availability or update descriptions for each promotion placement slot across the platform.
              </p>
            </div>
            <div className="divide-y divide-[#EFECE2]">
              {placements.map((pl) => (
                <div key={pl.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[#252525]">{pl.label}</div>
                    <div className="text-[11px] text-[#5B666B]">{pl.description}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onSavePlacement({ ...pl, isActive: !pl.isActive })}
                    className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                      pl.isActive
                        ? 'bg-[#075C43] text-white'
                        : 'border border-[#E5DFCF] bg-[#FAF8F1] text-[#5B666B]'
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
          <div className="bg-white rounded-2xl border border-[#E5DFCF] p-8 text-center max-w-xl mx-auto space-y-2">
            <ShieldAlert className="w-8 h-8 text-red-700 mx-auto" />
            <h3 className="text-base font-bold text-[#252525]">Financial Access Restricted</h3>
            <p className="text-xs text-[#5B666B]">
              Business promotion pricing controls are strictly restricted to Owners and authorized Admins.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 tabular-nums">
            {pricingRules.map((rule) => (
              <div
                key={rule.id}
                className="bg-white rounded-2xl border border-[#E5DFCF] p-5 space-y-3.5 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#252525]">{rule.placementLabel}</h3>
                      <div className="text-xs text-[#5B666B]">{rule.promotionType}</div>
                    </div>
                    <StatusIndicator
                      label={rule.isActive ? 'Active' : 'Paused'}
                      tone={rule.isActive ? 'emerald' : 'neutral'}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs bg-[#FAF8F1] rounded-xl p-3 border border-[#E5DFCF]">
                    <div>
                      <span className="text-[#5B666B] block">7 Days</span>
                      <strong className="text-[#075C43]">₹{rule.tier7DaysInr}</strong>
                    </div>
                    <div>
                      <span className="text-[#5B666B] block">15 Days</span>
                      <strong>₹{rule.tier15DaysInr}</strong>
                    </div>
                    <div>
                      <span className="text-[#5B666B] block">30 Days</span>
                      <strong>₹{rule.tier30DaysInr}</strong>
                    </div>
                    <div>
                      <span className="text-[#5B666B] block">3 Months / Custom</span>
                      <strong>₹{rule.tier90DaysInr} · ₹{rule.dailyRateInr}/d</strong>
                    </div>
                  </div>
                  {rule.discountPercent && rule.discountPercent > 0 ? (
                    <div className="text-xs font-semibold text-[#9A7729] inline-flex items-center gap-1">
                      <Percent className="w-3.5 h-3.5" />
                      <span>
                        {rule.discountPercent}% Offer {rule.specialOfferLabel ? `· ${rule.specialOfferLabel}` : ''}
                      </span>
                    </div>
                  ) : null}
                  <div className="text-[11px] text-[#5B666B]">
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
                  className="h-8 w-full rounded-lg bg-[#075C43] hover:bg-[#054635] text-white text-xs font-semibold cursor-pointer"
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
          <div className="bg-white rounded-2xl border border-[#E5DFCF] p-8 text-center max-w-xl mx-auto space-y-2">
            <ShieldAlert className="w-8 h-8 text-red-700 mx-auto" />
            <h3 className="text-base font-bold text-[#252525]">Promotion Payments Restricted</h3>
            <p className="text-xs text-[#5B666B]">
              Platform-wide business promotion payment ledgers are restricted to Owners and authorized Admins.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-[#E5DFCF] p-4">
              <div className="flex flex-wrap gap-2.5 flex-1 items-center">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-[#5B666B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search Invoice #, Transaction ID, Business, or Package..."
                    className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-sm"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="h-10 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs font-medium"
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
                  className="h-9 px-3.5 rounded-lg bg-[#C5A04A] hover:bg-[#b08d3c] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CreditCard className="w-3.5 h-3.5" />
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
                  className="h-9 px-3 rounded-lg bg-[#075C43] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E5DFCF] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left tabular-nums">
                  <thead className="bg-[#FAF8F1] border-b border-[#E5DFCF] text-[11px] uppercase tracking-wider text-[#5B666B]">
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
                  <tbody className="divide-y divide-[#EFECE2]">
                    {filteredPayments
                      .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
                      .map((p) => (
                        <tr key={p.id} className="hover:bg-[#FAF8F1]/65">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-xs text-[#252525]">{p.invoiceNumber}</div>
                            <div className="text-[11px] text-[#5B666B] font-mono">{p.transactionRef}</div>
                            <div className="text-[10px] text-[#5B666B]">{p.id}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-xs text-[#252525]">{p.businessName}</div>
                            <div className="text-[11px] text-[#5B666B] truncate max-w-[210px]">
                              {p.promotionTitle} · {p.businessId}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs text-[#252525]">{p.packageName}</td>
                          <td className="py-3 px-4 text-xs uppercase text-[#5B666B]">
                            <div>{p.paymentGateway} · {p.paymentMethod}</div>
                            {p.isManualOffline && (
                              <div className="text-[10px] font-semibold text-[#9A7729] normal-case">
                                Offline / Admin Recorded
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 font-bold text-[#075C43]">
                            {formatCurrencyAmount(p.amount, p.currency)}
                          </td>
                          <td className="py-3 px-4 text-xs text-[#5B666B]">{p.paymentDate}</td>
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
                              className="h-8 px-2.5 rounded-lg border border-[#E5DFCF] bg-white hover:bg-[#FAF8F1] text-xs font-semibold text-[#075C43] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" />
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
          className="fixed inset-0 z-50 bg-[#053B2B]/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setProfileBusiness(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white rounded-2xl border border-[#E5DFCF] p-5 sm:p-6 space-y-4 shadow-2xl max-h-[88vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#EFECE2] pb-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#075C43]">
                  Business Profile · {profileBusiness.id}
                </div>
                <h2 className="text-lg font-bold text-[#252525]">{profileBusiness.businessName}</h2>
                <p className="text-xs text-[#5B666B]">
                  {profileBusiness.category} · Registered {profileBusiness.registrationDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProfileBusiness(null)}
                className="p-1.5 rounded-lg hover:bg-[#FAF8F1]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#FAF8F1] rounded-xl p-4 border border-[#E5DFCF]">
              <div>
                <span className="text-[#5B666B] block">Owner</span>
                <strong className="text-[#252525]">{profileBusiness.ownerName}</strong>
              </div>
              <div>
                <span className="text-[#5B666B] block">Contact & Email</span>
                <strong className="text-[#252525]">
                  {profileBusiness.contactNumber} · {profileBusiness.email}
                </strong>
              </div>
              <div>
                <span className="text-[#5B666B] block">Location</span>
                <strong className="text-[#252525]">
                  {profileBusiness.address}, {profileBusiness.city}, {profileBusiness.country}
                </strong>
              </div>
              <div>
                <span className="text-[#5B666B] block">Website / Social</span>
                <strong className="text-[#075C43]">
                  {profileBusiness.websiteUrl || '—'} {profileBusiness.socialLinks ? `· ${profileBusiness.socialLinks}` : ''}
                </strong>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#5B666B]">
                Promotion History ({promotions.filter((pr) => pr.businessId === profileBusiness.id).length})
              </h3>
              <div className="divide-y divide-[#EFECE2] border border-[#E5DFCF] rounded-xl overflow-hidden">
                {promotions
                  .filter((pr) => pr.businessId === profileBusiness.id)
                  .map((pr) => (
                    <div key={pr.id} className="p-3 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <div className="font-semibold text-[#252525]">{pr.title}</div>
                        <div className="text-[11px] text-[#5B666B]">
                          {placementLabelMap[pr.placement] || pr.placement} · {pr.startDate} to {pr.endDate}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-bold text-[#075C43] tabular-nums">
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
                  <div className="p-4 text-xs text-[#5B666B] text-center">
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
        <div className="fixed inset-0 z-50 bg-[#053B2B]/55 backdrop-blur-xs flex items-center justify-center p-4">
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
            className="w-full max-w-xl bg-white rounded-2xl border border-[#E5DFCF] p-5 sm:p-6 space-y-3.5 shadow-2xl max-h-[90vh] overflow-y-auto text-xs"
          >
            <h2 className="text-base font-bold text-[#252525]">
              {editingBusiness.id ? 'Edit Business Details' : 'Register New Business'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-semibold">Business Name</span>
                <input
                  required
                  value={editingBusiness.businessName}
                  onChange={(e) => setEditingBusiness({ ...editingBusiness, businessName: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Business Category</span>
                <select
                  value={editingBusiness.category}
                  onChange={(e) => setEditingBusiness({ ...editingBusiness, category: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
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
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Contact Number</span>
                <input
                  required
                  value={editingBusiness.contactNumber}
                  onChange={(e) => setEditingBusiness({ ...editingBusiness, contactNumber: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Email Address</span>
                <input
                  required
                  type="email"
                  value={editingBusiness.email}
                  onChange={(e) => setEditingBusiness({ ...editingBusiness, email: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Country</span>
                <select
                  value={editingBusiness.country}
                  onChange={(e) => setEditingBusiness({ ...editingBusiness, country: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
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
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Status</span>
                <select
                  value={editingBusiness.status}
                  onChange={(e) => setEditingBusiness({ ...editingBusiness, status: e.target.value as BusinessStatus })}
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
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
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Website URL</span>
                <input
                  value={editingBusiness.websiteUrl || ''}
                  onChange={(e) => setEditingBusiness({ ...editingBusiness, websiteUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Social Media Handle</span>
                <input
                  value={editingBusiness.socialLinks || ''}
                  onChange={(e) => setEditingBusiness({ ...editingBusiness, socialLinks: e.target.value })}
                  placeholder="@businesshandle"
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingBusiness(null)}
                className="h-9 px-4 rounded-lg border border-[#E5DFCF]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-4 rounded-lg bg-[#075C43] text-white font-semibold"
              >
                {saving ? 'Saving...' : 'Save Business'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CREATE / EDIT PROMOTION MODAL */}
      {editingPromotion && (
        <div className="fixed inset-0 z-50 bg-[#053B2B]/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              try {
                await onSavePromotion(editingPromotion);
                void onRecordActivityLog?.({
                  action: editingPromotion.id ? 'Updated Business Promotion' : 'Created Business Promotion',
                  module: 'businesses',
                  targetLabel: editingPromotion.title,
                  details: `${editingPromotion.businessName} · ${editingPromotion.placement} (${editingPromotion.durationDays}d).`,
                });
                setEditingPromotion(null);
              } finally {
                setSaving(false);
              }
            }}
            className="w-full max-w-xl bg-white rounded-2xl border border-[#E5DFCF] p-5 sm:p-6 space-y-3.5 shadow-2xl max-h-[90vh] overflow-y-auto text-xs"
          >
            <h2 className="text-base font-bold text-[#252525]">
              {editingPromotion.id ? 'Edit Promotion Campaign' : 'Create Business Promotion'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold">Select Business</span>
                <select
                  value={editingPromotion.businessId}
                  onChange={(e) => {
                    const biz = businesses.find((b) => b.id === e.target.value);
                    if (biz) {
                      setEditingPromotion({
                        ...editingPromotion,
                        businessId: biz.id,
                        businessName: biz.businessName,
                        ownerUid: biz.ownerUid,
                        category: biz.category,
                        country: biz.country,
                      });
                    }
                  }}
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
                >
                  {businesses.map((b) => (
                    <option key={b.id} value={b.id}>{b.businessName} ({b.city})</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold">Promotion Title</span>
                <input
                  required
                  value={editingPromotion.title}
                  onChange={(e) => setEditingPromotion({ ...editingPromotion, title: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Placement</span>
                <select
                  value={editingPromotion.placement}
                  onChange={(e) =>
                    setEditingPromotion({
                      ...editingPromotion,
                      placement: e.target.value as BusinessPromotionPlacement,
                    })
                  }
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
                >
                  {placements.map((pl) => (
                    <option key={pl.key} value={pl.key}>{pl.label}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Duration (Days)</span>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={editingPromotion.durationDays}
                  onChange={(e) => {
                    const days = Math.max(1, Number(e.target.value));
                    setEditingPromotion({
                      ...editingPromotion,
                      durationDays: days,
                      endDate: addDaysToDateStr(editingPromotion.startDate, days),
                    });
                  }}
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Start Date</span>
                <input
                  type="date"
                  value={editingPromotion.startDate}
                  onChange={(e) =>
                    setEditingPromotion({
                      ...editingPromotion,
                      startDate: e.target.value,
                      endDate: addDaysToDateStr(e.target.value, editingPromotion.durationDays),
                    })
                  }
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Price ({editingPromotion.currency})</span>
                <input
                  type="number"
                  min={0}
                  value={editingPromotion.price}
                  onChange={(e) => setEditingPromotion({ ...editingPromotion, price: Number(e.target.value) })}
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold">Description</span>
                <textarea
                  rows={3}
                  required
                  value={editingPromotion.description}
                  onChange={(e) => setEditingPromotion({ ...editingPromotion, description: e.target.value })}
                  className="w-full p-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingPromotion(null)}
                className="h-9 px-4 rounded-lg border border-[#E5DFCF]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-4 rounded-lg bg-[#075C43] text-white font-semibold"
              >
                {saving ? 'Saving...' : 'Save Promotion'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EDIT PACKAGE MODAL */}
      {editingPackage && (
        <div className="fixed inset-0 z-50 bg-[#053B2B]/55 backdrop-blur-xs flex items-center justify-center p-4">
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
            className="w-full max-w-lg bg-white rounded-2xl border border-[#E5DFCF] p-5 space-y-3.5 shadow-2xl text-xs"
          >
            <h2 className="text-base font-bold text-[#252525]">
              {editingPackage.id ? 'Edit Promotion Package' : 'Add Promotion Package'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold">Package Name</span>
                <input
                  required
                  value={editingPackage.name}
                  onChange={(e) => setEditingPackage({ ...editingPackage, name: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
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
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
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
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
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
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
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
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold">Special Offer / Discount Label</span>
                <input
                  value={editingPackage.specialOfferLabel || ''}
                  onChange={(e) =>
                    setEditingPackage({ ...editingPackage, specialOfferLabel: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingPackage(null)}
                className="h-9 px-4 rounded-lg border border-[#E5DFCF]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-4 rounded-lg bg-[#075C43] text-white font-semibold"
              >
                Save Package
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EDIT PROMOTION PRICING RULE MODAL */}
      {editingPricing && (
        <div className="fixed inset-0 z-50 bg-[#053B2B]/55 backdrop-blur-xs flex items-center justify-center p-4">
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
            className="w-full max-w-lg bg-white rounded-2xl border border-[#E5DFCF] p-5 space-y-3.5 shadow-2xl text-xs"
          >
            <h2 className="text-base font-bold text-[#252525]">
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
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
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
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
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
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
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
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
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
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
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
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingPricing(null)}
                className="h-9 px-4 rounded-lg border border-[#E5DFCF]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-4 rounded-lg bg-[#075C43] text-white font-semibold"
              >
                Save Pricing
              </button>
            </div>
          </form>
        </div>
      )}

      {/* RECORD MANUAL / OFFLINE PROMOTION PAYMENT MODAL */}
      {offlinePaymentModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#053B2B]/55 backdrop-blur-xs flex items-center justify-center p-4">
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
            className="w-full max-w-lg bg-white rounded-2xl border border-[#E5DFCF] p-5 sm:p-6 space-y-3.5 shadow-2xl text-xs"
          >
            <div>
              <h2 className="text-base font-bold text-[#252525]">
                Record Business Promotion Payment
              </h2>
              <p className="text-[11px] text-[#5B666B]">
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
                className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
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
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Currency</span>
                <select
                  value={payCurrency}
                  onChange={(e) =>
                    setPayCurrency(e.target.value as BusinessPromotionPaymentRecord['currency'])
                  }
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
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
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
                >
                  <option value="manual_offline">Offline / Manual Settlement</option>
                  <option value="razorpay">Razorpay</option>
                  <option value="stripe">Stripe</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Method</span>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as ExtendedPaymentMethod)}
                  className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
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
                className="w-full h-9 px-3 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1] font-mono"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold">Audit Reference Notes</span>
              <textarea
                rows={2}
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                placeholder="e.g., Settled via Jamaat bank transfer, verified by Admin..."
                className="w-full p-2.5 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1]"
              />
            </label>
            <label className="inline-flex items-center gap-2 font-semibold text-[#075C43] cursor-pointer">
              <input
                type="checkbox"
                checked={autoActivate}
                onChange={(e) => setAutoActivate(e.target.checked)}
                className="w-4 h-4 accent-[#075C43]"
              />
              <span>Automatically activate business promotion upon payment</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setOfflinePaymentModalOpen(false)}
                className="h-9 px-4 rounded-lg border border-[#E5DFCF]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-4 rounded-lg bg-[#075C43] text-white font-semibold"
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
