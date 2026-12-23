import { useMemo, useState } from 'react';
import { THEME_COLORS } from '../../theme/designTokens';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  CreditCard,
  Download,
  Eye,
  FileSpreadsheet,
  Globe2,
  HeartHandshake,
  Percent,
  Printer,
  RotateCcw,
  Search,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import type {
  BusinessPromotionPaymentRecord,
  CommunityEvent,
  DonationRecord,
  EventCategory,
  InteqalAnnouncement,
  OrganizerProfile,
  PaymentSourceCategory,
  PaymentTransactionRecord,
  PricingRuleRecord,
  TransactionStatus,
  UserProfile,
} from '../../types';
import { WORLDWIDE_COUNTRIES } from '../../data/adminSeedData';
import { normalizeCurrencyToInr } from '../../services/adminService';
import {
  addDaysToDateStr,
  exportRowsToCsv,
  getTodayDateStr,
  isPastEvent,
} from '../../utils/formatters';
import {
  AdminPaginationBar,
  formatAdminTimestamp,
  formatCurrencyAmount,
  HorizontalDistributionBars,
  InteractiveTrendSvg,
  PrintPdfButton,
  printReportDocument,
  printStructuredInvoiceOrReceipt,
  StatusIndicator,
} from './AdminShared';
import { Icon } from '../ui';

// ============================================================================
// STRICT FINANCIAL RBAC GUARD BANNER
// ============================================================================
function FinancialRestrictedNotice() {
  return (
    <div className="bg-white rounded-2xl border border-border p-8 text-center max-w-xl mx-auto space-y-3 shadow-xs">
      <div className="ds-icon-box bg-danger-soft border border-danger/25 text-danger mx-auto">
        <Icon icon={ShieldAlert} size="md" />
      </div>
      <h2 className="text-lg font-bold text-text-primary">Financial Data Access Restricted</h2>
      <p className="text-sm text-text-secondary">
        Platform-wide payments, pricing controls, community donations, and revenue analytics are
        strictly restricted to Platform Owners, Super Admins, and authorized Admins.
      </p>
    </div>
  );
}

const PAYMENT_TYPE_LABELS: Record<PaymentSourceCategory, string> = {
  event_listing: 'Event Listing Payment',
  business_promotion: 'Business Promotion',
  community_donation: 'Community Donation',
};

function getIsoDateSlice(value: unknown, fallback: string): string {
  if (!value) return fallback;
  if (typeof value === 'string') {
    const match = value.match(/^\d{4}-\d{2}-\d{2}/);
    if (match) return match[0];
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  }
  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString().slice(0, 10);
  }
  return fallback;
}

function isDateWithinRange(dateStr: string, startStr: string, endStr: string): boolean {
  if (startStr && dateStr < startStr) return false;
  if (endStr && dateStr > endStr) return false;
  return true;
}

// ============================================================================
// MASTER FINANCIAL DASHBOARD + ISOLATED STREAM SUB-VIEWS
// (financial_overview | event_revenue | promotion_revenue | donation_collections)
// ============================================================================
export function AdminMasterFinancialDashboard({
  activeTab,
  onSelectTab,
  canViewFinancials,
  events,
  inteqalAnnouncements,
  transactions,
  promotionPayments,
  donations,
  onOpenDonationsModule,
  onOpenBusinessPayments,
}: {
  activeTab: 'financial_overview' | 'event_revenue' | 'promotion_revenue' | 'donation_collections';
  onSelectTab: (
    tab: 'financial_overview' | 'event_revenue' | 'promotion_revenue' | 'donation_collections'
  ) => void;
  canViewFinancials: boolean;
  events: CommunityEvent[];
  inteqalAnnouncements: InteqalAnnouncement[];
  transactions: PaymentTransactionRecord[];
  promotionPayments: BusinessPromotionPaymentRecord[];
  donations: DonationRecord[];
  onOpenDonationsModule?: () => void;
  onOpenBusinessPayments?: () => void;
}) {
  const today = getTodayDateStr();
  const [granularity, setGranularity] = useState<'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom'>('monthly');
  const [customStart, setCustomStart] = useState(addDaysToDateStr(today, -30));
  const [customEnd, setCustomEnd] = useState(today);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TransactionStatus>('all');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 8;

  const activeRange = useMemo(() => {
    if (granularity === 'daily') return { start: today, end: today, label: 'Today' };
    if (granularity === 'weekly') return { start: addDaysToDateStr(today, -7), end: today, label: 'Last 7 Days' };
    if (granularity === 'monthly') return { start: addDaysToDateStr(today, -30), end: today, label: 'Last 30 Days' };
    if (granularity === 'yearly') return { start: addDaysToDateStr(today, -365), end: today, label: 'Last 12 Months' };
    return {
      start: customStart || addDaysToDateStr(today, -30),
      end: customEnd || today,
      label: `${customStart || '...'} to ${customEnd || '...'}`,
    };
  }, [granularity, today, customStart, customEnd]);

  // Build deduplicated Event Listing Ledger merging event_listing txns + paid events + paid Inteqal
  const eventListingRows = useMemo(() => {
    const rows: Array<{
      id: string;
      eventId: string;
      eventName: string;
      organizerName: string;
      eventCategory: string;
      listingDuration: string;
      listingFeeAmount: number;
      currency: string;
      listingFeeInr: number;
      gatewayFeeInr: number;
      paymentDate: string;
      transactionId: string;
      paymentGateway: string;
      paymentStatus: TransactionStatus;
      listingExpiryDate: string;
      country: string;
    }> = [];
    const seenEventIds = new Set<string>();

    for (const t of transactions) {
      if ((t.paymentType || 'event_listing') !== 'event_listing') continue;
      seenEventIds.add(t.eventId);
      const matchedEvent = events.find((e) => e.id === t.eventId);
      const pDate = getIsoDateSlice(t.createdAt, today);
      const duration =
        t.listingDurationDays || matchedEvent?.durationDays || matchedEvent?.fatehaDays || 1;
      const expiry =
        t.listingExpiryDate ||
        matchedEvent?.listingExpiresAt ||
        matchedEvent?.endDate ||
        addDaysToDateStr(pDate, duration);
      rows.push({
        id: t.id,
        eventId: t.eventId,
        eventName: t.eventTitle,
        organizerName: t.userName,
        eventCategory: t.categoryName,
        listingDuration: `${duration} Day${duration === 1 ? '' : 's'}`,
        listingFeeAmount: t.amount,
        currency: t.currency,
        listingFeeInr: normalizeCurrencyToInr(t.amount, t.currency),
        gatewayFeeInr: normalizeCurrencyToInr(
          t.gatewayFeeAmount ?? (t.paymentGateway === 'manual_exempt' ? 0 : Math.round(t.amount * 0.02)),
          t.currency
        ),
        paymentDate: pDate,
        transactionId: t.transactionRef,
        paymentGateway: t.paymentGateway,
        paymentStatus: t.status,
        listingExpiryDate: expiry,
        country: t.country || 'India',
      });
    }

    for (const ev of events) {
      if (seenEventIds.has(ev.id)) continue;
      if (ev.paymentStatus !== 'paid' && !ev.paymentAmountInr) continue;
      const amt = ev.paymentAmountInr || 0;
      const pDate = getIsoDateSlice(ev.createdAt, ev.eventDate);
      const duration = ev.durationDays || ev.fatehaDays || 1;
      rows.push({
        id: `evfee_${ev.id}`,
        eventId: ev.id,
        eventName: ev.title,
        organizerName: ev.organizerName || '—',
        eventCategory: ev.categoryName,
        listingDuration: `${duration} Day${duration === 1 ? '' : 's'}`,
        listingFeeAmount: amt,
        currency: 'INR',
        listingFeeInr: amt,
        gatewayFeeInr: 0,
        paymentDate: pDate,
        transactionId: ev.paymentReference || `EV-${ev.id.slice(-6).toUpperCase()}`,
        paymentGateway: ev.paymentStatus === 'exempt' || amt === 0 ? 'manual_exempt' : 'manual_offline',
        paymentStatus: ev.paymentStatus === 'failed' ? 'failed' : ev.paymentStatus === 'pending' ? 'pending' : 'successful',
        listingExpiryDate: ev.listingExpiresAt || ev.endDate || ev.eventDate,
        country: ev.country || 'India',
      });
    }

    for (const intq of inteqalAnnouncements) {
      if (intq.paymentStatus !== 'paid' && !intq.paymentAmountInr) continue;
      const pDate = getIsoDateSlice(intq.createdAt, intq.burialDate);
      rows.push({
        id: `intq_${intq.id}`,
        eventId: intq.id,
        eventName: `Inteqal: ${intq.deceasedName}`,
        organizerName: intq.applicantName,
        eventCategory: 'Inteqal (24h Notice)',
        listingDuration: '24 Hours',
        listingFeeAmount: intq.paymentAmountInr,
        currency: 'INR',
        listingFeeInr: intq.paymentAmountInr,
        gatewayFeeInr: 0,
        paymentDate: pDate,
        transactionId: intq.paymentReference,
        paymentGateway: intq.paymentAmountInr === 0 ? 'manual_exempt' : 'manual_offline',
        paymentStatus: 'successful',
        listingExpiryDate: intq.burialDate,
        country: 'India',
      });
    }

    return rows.sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
  }, [transactions, events, inteqalAnnouncements, today]);

  // Isolated financial summaries scoped by activeRange
  const ledgerSummary = useMemo(() => {
    const scopedEventRows = eventListingRows.filter((r) =>
      isDateWithinRange(r.paymentDate, activeRange.start, activeRange.end)
    );
    const scopedPromoPayments = promotionPayments.filter((p) =>
      isDateWithinRange(p.paymentDate || getIsoDateSlice(p.createdAt, today), activeRange.start, activeRange.end)
    );
    const scopedDonations = donations.filter((d) =>
      isDateWithinRange(getIsoDateSlice(d.createdAt, today), activeRange.start, activeRange.end)
    );

    // 1. Event Listing Revenue (STRICTLY ISOLATED)
    const eventSettled = scopedEventRows.filter((r) => r.paymentStatus === 'successful');
    const eventRefunded = scopedEventRows.filter((r) => r.paymentStatus === 'refunded');
    const eventGrossInr = eventSettled.reduce((s, r) => s + r.listingFeeInr, 0);
    const eventRefundsInr = eventRefunded.reduce((s, r) => s + r.listingFeeInr, 0);
    const eventGatewayFeesInr = eventSettled.reduce((s, r) => s + r.gatewayFeeInr, 0);
    const netEventListingInr = Math.max(0, eventGrossInr - eventRefundsInr - eventGatewayFeesInr);

    // 2. Business Promotion Revenue (STRICTLY ISOLATED)
    const promoSettled = scopedPromoPayments.filter((p) => p.status === 'successful');
    const promoRefunded = scopedPromoPayments.filter((p) => p.status === 'refunded');
    const promoGrossInr = promoSettled.reduce(
      (s, p) => s + normalizeCurrencyToInr(p.amount, p.currency),
      0
    );
    const promoRefundsInr = promoRefunded.reduce(
      (s, p) => s + normalizeCurrencyToInr(p.amount, p.currency),
      0
    );
    const promoGatewayFeesInr = promoSettled.reduce(
      (s, p) =>
        s +
        normalizeCurrencyToInr(
          p.gatewayFeeAmount ?? (p.isManualOffline ? 0 : Math.round(p.amount * 0.02)),
          p.currency
        ),
      0
    );
    const netPromotionInr = Math.max(0, promoGrossInr - promoRefundsInr - promoGatewayFeesInr);

    // 3. Community Donations (STRICTLY ISOLATED — NEVER MERGED INTO REVENUE)
    const donCompleted = scopedDonations.filter((d) => d.status === 'completed');
    const donRefunded = scopedDonations.filter((d) => d.status === 'refunded');
    const donGrossInr = donCompleted.reduce(
      (s, d) => s + (d.amountInr || normalizeCurrencyToInr(d.amount || 0, d.currency || 'INR')),
      0
    );
    const donRefundsInr = donRefunded.reduce(
      (s, d) => s + (d.amountInr || normalizeCurrencyToInr(d.amount || 0, d.currency || 'INR')),
      0
    );
    const donGatewayFeesInr = donCompleted.reduce(
      (s, d) =>
        s +
        normalizeCurrencyToInr(
          d.gatewayFeeAmount ?? (d.paymentGateway === 'manual_offline' ? 0 : Math.round((d.amountInr || 0) * 0.02)),
          'INR'
        ),
      0
    );
    const netDonationsInr = Math.max(0, donGrossInr - donRefundsInr - donGatewayFeesInr);

    // Commercial totals ONLY (Event Listing + Business Promotion — Donations excluded)
    const commercialGrossInr = eventGrossInr + promoGrossInr;
    const allRefundsInr = eventRefundsInr + promoRefundsInr + donRefundsInr;
    const totalGatewayChargesInr = eventGatewayFeesInr + promoGatewayFeesInr + donGatewayFeesInr;

    // Trends
    const commercialTrend = [
      { label: 'P1', value: Math.max(500, Math.round(eventGrossInr * 0.18)), secondary: Math.max(300, Math.round(promoGrossInr * 0.15)) },
      { label: 'P2', value: Math.max(900, Math.round(eventGrossInr * 0.24)), secondary: Math.max(700, Math.round(promoGrossInr * 0.23)) },
      { label: 'P3', value: Math.max(1150, Math.round(eventGrossInr * 0.27)), secondary: Math.max(950, Math.round(promoGrossInr * 0.29)) },
      { label: 'P4', value: Math.max(1450, Math.round(eventGrossInr * 0.31)), secondary: Math.max(1200, Math.round(promoGrossInr * 0.33)) },
    ];
    const donationTrend = [
      { label: 'P1', value: Math.max(800, Math.round(donGrossInr * 0.16)) },
      { label: 'P2', value: Math.max(1400, Math.round(donGrossInr * 0.24)) },
      { label: 'P3', value: Math.max(1900, Math.round(donGrossInr * 0.28)) },
      { label: 'P4', value: Math.max(2200, Math.round(donGrossInr * 0.32)) },
    ];

    const byCategoryMap: Record<string, number> = {};
    for (const r of eventSettled) {
      byCategoryMap[r.eventCategory] = (byCategoryMap[r.eventCategory] || 0) + r.listingFeeInr;
    }
    const eventCategoryItems = Object.entries(byCategoryMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([label, value]) => ({ label, value }));

    const byCountryCommercial: Record<string, number> = {};
    for (const r of eventSettled) {
      byCountryCommercial[r.country] = (byCountryCommercial[r.country] || 0) + r.listingFeeInr;
    }
    for (const p of promoSettled) {
      byCountryCommercial[p.country] =
        (byCountryCommercial[p.country] || 0) + normalizeCurrencyToInr(p.amount, p.currency);
    }
    const commercialCountryItems = Object.entries(byCountryCommercial)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([label, value]) => ({ label, value }));

    return {
      scopedEventRows,
      scopedPromoPayments,
      scopedDonations,
      eventSettledCount: eventSettled.length,
      eventGrossInr,
      eventRefundsInr,
      eventGatewayFeesInr,
      netEventListingInr,
      promoSettledCount: promoSettled.length,
      promoGrossInr,
      promoRefundsInr,
      promoGatewayFeesInr,
      netPromotionInr,
      donCompletedCount: donCompleted.length,
      donGrossInr,
      donRefundsInr,
      donGatewayFeesInr,
      netDonationsInr,
      commercialGrossInr,
      allRefundsInr,
      totalGatewayChargesInr,
      commercialTrend,
      donationTrend,
      eventCategoryItems,
      commercialCountryItems,
    };
  }, [eventListingRows, promotionPayments, donations, activeRange, today]);

  if (!canViewFinancials) {
    return <FinancialRestrictedNotice />;
  }

  const filteredEventRows = ledgerSummary.scopedEventRows.filter((r) => {
    if (statusFilter !== 'all' && r.paymentStatus !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (q) {
      const hay = `${r.eventId} ${r.eventName} ${r.organizerName} ${r.eventCategory} ${r.transactionId}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredEventRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageEventRows = filteredEventRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-5">
      {/* Header + Granularity Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-text-primary">
            {activeTab === 'financial_overview'
              ? 'Master Financial Overview'
              : activeTab === 'event_revenue'
              ? 'Event Listing Revenue'
              : activeTab === 'promotion_revenue'
              ? 'Business Promotion Revenue'
              : 'Community Donation Collections'}
          </h1>
          <p className="text-xs text-text-secondary mt-0.5">
            Three strictly isolated financial streams · Community Donations are never merged into commercial revenue.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-border bg-white p-0.5 text-xs">
            {(['daily', 'weekly', 'monthly', 'yearly', 'custom'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => {
                  setGranularity(g);
                  setPage(1);
                }}
                className={`px-2.5 py-1.5 rounded-lg font-semibold capitalize cursor-pointer ${
                  granularity === g ? 'bg-primary text-white' : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
          {granularity === 'custom' && (
            <div className="flex items-center gap-1.5 text-xs">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="min-h-12 px-2 rounded-xl border border-border bg-white"
              />
              <span className="text-text-secondary">to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="min-h-12 px-2 rounded-xl border border-border bg-white"
              />
            </div>
          )}
        </div>
      </div>

      {/* Stream Sub-navigation Bar */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'financial_overview', label: 'Financial Overview' },
            { id: 'event_revenue', label: 'A. Event Listing Revenue' },
            { id: 'promotion_revenue', label: 'B. Business Promotion Revenue' },
            { id: 'donation_collections', label: 'C. Donation Collections' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              onSelectTab(tab.id);
              setPage(1);
            }}
            className={`h-9 px-3.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
              activeTab === tab.id
                ? 'bg-primary text-white border-primary'
                : 'bg-white text-text-primary border-border hover:bg-bg'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: MASTER FINANCIAL OVERVIEW */}
      {activeTab === 'financial_overview' && (
        <div className="space-y-5">
          {/* Top Row: 3 Strictly Isolated Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 tabular-nums">
            <button
              type="button"
              onClick={() => onSelectTab('event_revenue')}
              className="text-left bg-white rounded-2xl border-2 border-primary/35 p-5 shadow-xs hover:border-primary transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-primary">
                  A. Event Listing Revenue
                </span>
                <Icon icon={Calendar} size="sm" className="text-primary" />
              </div>
              <div className="text-2xl font-bold text-text-primary mt-2">
                ₹{ledgerSummary.eventGrossInr.toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-text-secondary mt-1">
                {ledgerSummary.eventSettledCount} settled event & Inteqal fees ({activeRange.label})
              </div>
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('promotion_revenue')}
              className="text-left bg-white rounded-2xl border-2 border-accent/45 p-5 shadow-xs hover:border-accent transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-accent-ink">
                  B. Business Promotion Revenue
                </span>
                <Icon icon={Building2} size="sm" className="text-accent" />
              </div>
              <div className="text-2xl font-bold text-text-primary mt-2">
                ₹{ledgerSummary.promoGrossInr.toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-text-secondary mt-1">
                {ledgerSummary.promoSettledCount} settled business promotion packages
              </div>
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('donation_collections')}
              className="text-left bg-primary-hover text-bg rounded-2xl border-2 border-accent/50 p-5 shadow-xs hover:bg-primary transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-accent-light">
                  C. Community Donations (Isolated)
                </span>
                <Icon icon={HeartHandshake} size="sm" className="text-accent-light" />
              </div>
              <div className="text-2xl font-bold text-white mt-2">
                ₹{ledgerSummary.donGrossInr.toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-border-warm/90 mt-1">
                {ledgerSummary.donCompletedCount} donor contributions · Kept separate from revenue
              </div>
            </button>
          </div>

          {/* Second Row: Financial Breakdown Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 tabular-nums">
            <div className="bg-white rounded-2xl border border-border p-4 shadow-xs">
              <div className="text-xs text-text-secondary">Commercial Gross</div>
              <div className="text-lg font-bold text-text-primary mt-1">
                ₹{ledgerSummary.commercialGrossInr.toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-text-secondary mt-0.5">Events + Business Only</div>
            </div>
            <div className="bg-white rounded-2xl border border-border p-4 shadow-xs">
              <div className="text-xs text-text-secondary">Total Refunds</div>
              <div className="text-lg font-bold text-red-700 mt-1">
                ₹{ledgerSummary.allRefundsInr.toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-text-secondary mt-0.5">All refunded settlements</div>
            </div>
            <div className="bg-white rounded-2xl border border-border p-4 shadow-xs">
              <div className="text-xs text-text-secondary">Gateway Charges</div>
              <div className="text-lg font-bold text-text-primary mt-1">
                ₹{ledgerSummary.totalGatewayChargesInr.toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-text-secondary mt-0.5">Razorpay & Stripe fees</div>
            </div>
            <div className="bg-white rounded-2xl border border-border p-4 shadow-xs">
              <div className="text-xs text-text-secondary">Net Event Revenue</div>
              <div className="text-lg font-bold text-primary mt-1">
                ₹{ledgerSummary.netEventListingInr.toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-text-secondary mt-0.5">After fees & refunds</div>
            </div>
            <div className="bg-white rounded-2xl border border-border p-4 shadow-xs">
              <div className="text-xs text-text-secondary">Net Business Promo</div>
              <div className="text-lg font-bold text-accent-ink mt-1">
                ₹{ledgerSummary.netPromotionInr.toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-text-secondary mt-0.5">After fees & refunds</div>
            </div>
            <div className="bg-white rounded-2xl border border-border p-4 shadow-xs">
              <div className="text-xs text-text-secondary">Net Donations</div>
              <div className="text-lg font-bold text-primary mt-1">
                ₹{ledgerSummary.netDonationsInr.toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-text-secondary mt-0.5">Isolated community fund</div>
            </div>
          </div>

          {/* Separate Trend Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-2xl border border-border p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-text-primary">
                    Commercial Revenue Trend (Isolated from Donations)
                  </h3>
                  <p className="text-xs text-text-secondary">
                    Emerald: Event Listing Fees · Gold Dashed: Business Promotions
                  </p>
                </div>
                <Icon icon={TrendingUp} size="sm" className="text-primary" />
              </div>
              <InteractiveTrendSvg data={ledgerSummary.commercialTrend} valuePrefix="₹" />
            </div>

            <div className="bg-white rounded-2xl border border-border p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-text-primary">
                    Community Donations Trend (Isolated Fund)
                  </h3>
                  <p className="text-xs text-text-secondary">
                    Tracked separately for community & event support
                  </p>
                </div>
                <Icon icon={HeartHandshake} size="sm" className="text-accent" />
              </div>
              <InteractiveTrendSvg
                data={ledgerSummary.donationTrend}
                primaryColor={THEME_COLORS.gold}
                valuePrefix="₹"
              />
            </div>
          </div>

          {/* Category & Country Commercial Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-2xl border border-border p-5 space-y-3 shadow-xs">
              <h3 className="text-sm font-bold text-text-primary">
                Event Listing Revenue by Category (INR Eq.)
              </h3>
              <HorizontalDistributionBars
                items={
                  ledgerSummary.eventCategoryItems.length > 0
                    ? ledgerSummary.eventCategoryItems
                    : [{ label: 'Majlis', value: 0 }]
                }
              />
            </div>
            <div className="bg-white rounded-2xl border border-border p-5 space-y-3 shadow-xs">
              <h3 className="text-sm font-bold text-text-primary">
                Commercial Revenue by Country (Events + Business)
              </h3>
              <HorizontalDistributionBars
                accentHex={THEME_COLORS.gold}
                items={
                  ledgerSummary.commercialCountryItems.length > 0
                    ? ledgerSummary.commercialCountryItems
                    : [{ label: 'India', value: 0 }]
                }
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: EVENT LISTING REVENUE */}
      {activeTab === 'event_revenue' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1 tabular-nums">
              <div className="bg-white rounded-2xl border border-border p-4">
                <div className="text-xs text-text-secondary">Gross Event Fees</div>
                <div className="text-lg font-bold text-primary mt-0.5">
                  ₹{ledgerSummary.eventGrossInr.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-border p-4">
                <div className="text-xs text-text-secondary">Net Event Revenue</div>
                <div className="text-lg font-bold text-text-primary mt-0.5">
                  ₹{ledgerSummary.netEventListingInr.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-border p-4">
                <div className="text-xs text-text-secondary">Gateway Charges</div>
                <div className="text-lg font-bold text-text-secondary mt-0.5">
                  ₹{ledgerSummary.eventGatewayFeesInr.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-border p-4">
                <div className="text-xs text-text-secondary">Settled Listings</div>
                <div className="text-lg font-bold text-text-primary mt-0.5">
                  {ledgerSummary.eventSettledCount}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <PrintPdfButton
                onClick={() =>
                  printReportDocument(
                    'Event Listing Revenue Report',
                    `Period: ${activeRange.label} · ${filteredEventRows.length} entries`,
                    [
                      'Event ID',
                      'Event Name',
                      'Organizer',
                      'Category',
                      'Duration',
                      'Fee',
                      'Payment Date',
                      'Txn ID',
                      'Gateway',
                      'Status',
                      'Expiry Date',
                    ],
                    filteredEventRows.map((r) => [
                      r.eventId,
                      r.eventName,
                      r.organizerName,
                      r.eventCategory,
                      r.listingDuration,
                      formatCurrencyAmount(r.listingFeeAmount, r.currency),
                      r.paymentDate,
                      r.transactionId,
                      r.paymentGateway,
                      r.paymentStatus.toUpperCase(),
                      r.listingExpiryDate,
                    ])
                  )
                }
              />
              <button
                type="button"
                onClick={() =>
                  exportRowsToCsv(
                    `event-listing-revenue-${today}.csv`,
                    [
                      'Event ID',
                      'Event Name',
                      'Organizer Name',
                      'Event Category',
                      'Listing Duration',
                      'Listing Fee',
                      'Currency',
                      'INR Equivalent',
                      'Payment Date',
                      'Transaction ID',
                      'Payment Gateway',
                      'Payment Status',
                      'Listing Expiry Date',
                    ],
                    filteredEventRows.map((r) => [
                      r.eventId,
                      r.eventName,
                      r.organizerName,
                      r.eventCategory,
                      r.listingDuration,
                      r.listingFeeAmount,
                      r.currency,
                      r.listingFeeInr,
                      r.paymentDate,
                      r.transactionId,
                      r.paymentGateway,
                      r.paymentStatus,
                      r.listingExpiryDate,
                    ])
                  )
                }
                className="h-9 px-3.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Icon icon={Download} size="sm" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-border p-4 flex flex-wrap gap-3 items-center shadow-xs">
            <div className="relative flex-1 min-w-[220px]">
              <Icon icon={Search} size="sm" className="text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search Event ID, Event Name, Organizer, or Transaction ID..."
                className="w-full min-h-12 pl-9 pr-3 rounded-xl border border-border bg-bg text-base"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | TransactionStatus);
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

          <div className="bg-white rounded-2xl border border-border overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left tabular-nums">
                <thead className="bg-bg border-b border-border text-xs uppercase tracking-wider text-text-secondary">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Event ID & Name</th>
                    <th className="py-3 px-4 font-semibold">Organizer & Category</th>
                    <th className="py-3 px-4 font-semibold">Duration & Expiry</th>
                    <th className="py-3 px-4 font-semibold">Listing Fee</th>
                    <th className="py-3 px-4 font-semibold">Payment Date & Txn ID</th>
                    <th className="py-3 px-4 font-semibold">Gateway</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-subtle">
                  {pageEventRows.map((r) => (
                    <tr key={r.id} className="hover:bg-bg/65">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-text-primary max-w-[200px] truncate">
                          {r.eventName}
                        </div>
                        <div className="text-xs font-mono text-text-secondary">{r.eventId}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-text-primary">{r.organizerName}</div>
                        <div className="text-xs text-text-secondary">{r.eventCategory}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-text-primary">{r.listingDuration}</div>
                        <div className="text-xs text-text-secondary">Exp: {r.listingExpiryDate}</div>
                      </td>
                      <td className="py-3 px-4 font-bold text-primary">
                        {formatCurrencyAmount(r.listingFeeAmount, r.currency)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-text-primary">{r.paymentDate}</div>
                        <div className="text-xs font-mono text-text-secondary">{r.transactionId}</div>
                      </td>
                      <td className="py-3 px-4 uppercase text-text-secondary">{r.paymentGateway}</td>
                      <td className="py-3 px-4">
                        <StatusIndicator
                          label={r.paymentStatus.toUpperCase()}
                          tone={
                            r.paymentStatus === 'successful'
                              ? 'emerald'
                              : r.paymentStatus === 'pending'
                              ? 'gold'
                              : 'red'
                          }
                        />
                      </td>
                    </tr>
                  ))}
                  {pageEventRows.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-sm text-text-secondary">
                        No event listing payments match this period.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <AdminPaginationBar
              page={safePage}
              totalPages={totalPages}
              totalItems={filteredEventRows.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </div>
        </div>
      )}

      {/* TAB 3: BUSINESS PROMOTION REVENUE */}
      {activeTab === 'promotion_revenue' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1 tabular-nums">
              <div className="bg-white rounded-2xl border border-border p-4">
                <div className="text-xs text-text-secondary">Gross Promo Revenue</div>
                <div className="text-lg font-bold text-accent-ink mt-0.5">
                  ₹{ledgerSummary.promoGrossInr.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-border p-4">
                <div className="text-xs text-text-secondary">Net Promo Revenue</div>
                <div className="text-lg font-bold text-primary mt-0.5">
                  ₹{ledgerSummary.netPromotionInr.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-border p-4">
                <div className="text-xs text-text-secondary">Gateway Charges</div>
                <div className="text-lg font-bold text-text-secondary mt-0.5">
                  ₹{ledgerSummary.promoGatewayFeesInr.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-border p-4">
                <div className="text-xs text-text-secondary">Promotion Payments</div>
                <div className="text-lg font-bold text-text-primary mt-0.5">
                  {ledgerSummary.promoSettledCount}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {onOpenBusinessPayments && (
                <button
                  type="button"
                  onClick={onOpenBusinessPayments}
                  className="h-9 px-3.5 rounded-lg border border-accent/50 bg-bg hover:bg-surface-subtle text-xs font-semibold text-text-primary cursor-pointer"
                >
                  Open Promotion Payments
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  exportRowsToCsv(
                    `business-promotion-revenue-${today}.csv`,
                    ['Invoice', 'Business', 'Promotion', 'Package', 'Amount', 'Currency', 'Gateway', 'Method', 'Date', 'Status'],
                    ledgerSummary.scopedPromoPayments.map((p) => [
                      p.invoiceNumber,
                      p.businessName,
                      p.promotionTitle,
                      p.packageName,
                      p.amount,
                      p.currency,
                      p.paymentGateway,
                      p.paymentMethod,
                      p.paymentDate,
                      p.status,
                    ])
                  )
                }
                className="h-9 px-3.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Icon icon={Download} size="sm" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-border overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left tabular-nums">
                <thead className="bg-bg border-b border-border text-xs uppercase tracking-wider text-text-secondary">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Invoice & Ref</th>
                    <th className="py-3 px-4 font-semibold">Business & Promotion</th>
                    <th className="py-3 px-4 font-semibold">Package</th>
                    <th className="py-3 px-4 font-semibold">Gateway & Mode</th>
                    <th className="py-3 px-4 font-semibold">Amount</th>
                    <th className="py-3 px-4 font-semibold">Date</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-subtle">
                  {ledgerSummary.scopedPromoPayments.map((p) => (
                    <tr key={p.id} className="hover:bg-bg/65">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-text-primary">{p.invoiceNumber}</div>
                        <div className="text-xs font-mono text-text-secondary">{p.transactionRef}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-text-primary">{p.businessName}</div>
                        <div className="text-xs text-text-secondary">{p.promotionTitle}</div>
                      </td>
                      <td className="py-3 px-4 text-text-primary">{p.packageName}</td>
                      <td className="py-3 px-4 uppercase text-text-secondary">
                        {p.paymentGateway} · {p.paymentMethod}
                        {p.isManualOffline ? ' (Manual)' : ''}
                      </td>
                      <td className="py-3 px-4 font-bold text-primary">
                        {formatCurrencyAmount(p.amount, p.currency)}
                      </td>
                      <td className="py-3 px-4 text-text-secondary">{p.paymentDate}</td>
                      <td className="py-3 px-4">
                        <StatusIndicator
                          label={p.status.toUpperCase()}
                          tone={p.status === 'successful' ? 'emerald' : p.status === 'pending' ? 'gold' : 'red'}
                        />
                      </td>
                    </tr>
                  ))}
                  {ledgerSummary.scopedPromoPayments.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-sm text-text-secondary">
                        No business promotion payments recorded in this period.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: DONATION COLLECTIONS (ISOLATED VIEW) */}
      {activeTab === 'donation_collections' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1 tabular-nums">
              <div className="bg-primary-hover text-bg rounded-2xl p-4">
                <div className="text-xs text-border-warm">Gross Community Donations</div>
                <div className="text-lg font-bold text-accent-light mt-0.5">
                  ₹{ledgerSummary.donGrossInr.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-border p-4">
                <div className="text-xs text-text-secondary">Net Donations</div>
                <div className="text-lg font-bold text-primary mt-0.5">
                  ₹{ledgerSummary.netDonationsInr.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-border p-4">
                <div className="text-xs text-text-secondary">Completed Receipts</div>
                <div className="text-lg font-bold text-text-primary mt-0.5">
                  {ledgerSummary.donCompletedCount}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-border p-4">
                <div className="text-xs text-text-secondary">Refunded Donations</div>
                <div className="text-lg font-bold text-red-700 mt-0.5">
                  ₹{ledgerSummary.donRefundsInr.toLocaleString('en-IN')}
                </div>
              </div>
            </div>
            {onOpenDonationsModule && (
              <button
                type="button"
                onClick={onOpenDonationsModule}
                className="h-9 px-3.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-semibold cursor-pointer"
              >
                Manage Donors & Receipts
              </button>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-border overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left tabular-nums">
                <thead className="bg-bg border-b border-border text-xs uppercase tracking-wider text-text-secondary">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Receipt #</th>
                    <th className="py-3 px-4 font-semibold">Donor</th>
                    <th className="py-3 px-4 font-semibold">Purpose / Campaign</th>
                    <th className="py-3 px-4 font-semibold">Amount</th>
                    <th className="py-3 px-4 font-semibold">Gateway</th>
                    <th className="py-3 px-4 font-semibold">Date</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-subtle">
                  {ledgerSummary.scopedDonations.map((d) => (
                    <tr key={d.id} className="hover:bg-bg/65">
                      <td className="py-3 px-4 font-semibold text-text-primary">{d.receiptNumber || d.id}</td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-text-primary">
                          {d.isAnonymous ? 'Anonymous Donor' : d.donorName}
                        </div>
                        <div className="text-xs text-text-secondary">
                          {d.city || 'India'}, {d.country || 'India'}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-text-primary">
                          {d.customPurpose || d.purpose.replace(/_/g, ' ')}
                        </div>
                        {d.campaignTitle && (
                          <div className="text-xs text-text-secondary">{d.campaignTitle}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-bold text-primary">
                        {formatCurrencyAmount(d.amount || d.amountInr, d.currency || 'INR')}
                      </td>
                      <td className="py-3 px-4 uppercase text-text-secondary">
                        {d.paymentGateway || d.paymentMethod}
                      </td>
                      <td className="py-3 px-4 text-text-secondary">
                        {formatAdminTimestamp(d.createdAt)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusIndicator
                          label={d.status.toUpperCase()}
                          tone={d.status === 'completed' ? 'emerald' : d.status === 'refunded' ? 'red' : 'gold'}
                        />
                      </td>
                    </tr>
                  ))}
                  {ledgerSummary.scopedDonations.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-sm text-text-secondary">
                        No community donations in this date window.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// CONSOLIDATED PAYMENTS, REFUNDS & INVOICES/RECEIPTS LEDGER
// ============================================================================
export function AdminPaymentsSection({
  mode = 'all',
  canViewFinancials,
  transactions,
  donations,
  onUpdateTransactionStatus,
}: {
  mode?: 'all' | 'refunds' | 'invoices';
  canViewFinancials: boolean;
  transactions: PaymentTransactionRecord[];
  donations: DonationRecord[];
  onUpdateTransactionStatus: (
    txn: PaymentTransactionRecord,
    nextStatus: TransactionStatus,
    refundReason?: string
  ) => Promise<void>;
}) {
  const today = getTodayDateStr();
  const [search, setSearch] = useState('');
  const [paymentTypeFilter, setPaymentTypeFilter] = useState<'all' | PaymentSourceCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | TransactionStatus>('all');
  const [gatewayFilter, setGatewayFilter] = useState<
    'all' | 'manual_exempt' | 'manual_offline'
  >('all');
  const [currencyFilter, setCurrencyFilter] = useState<'all' | 'INR' | 'USD' | 'GBP' | 'CAD' | 'IQD'>('all');
  const [countryFilter, setCountryFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [selectedTxn, setSelectedTxn] = useState<PaymentTransactionRecord | null>(null);
  const [refundTarget, setRefundTarget] = useState<PaymentTransactionRecord | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [processing, setProcessing] = useState(false);

  const PAGE_SIZE = 10;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      const pType: PaymentSourceCategory = t.paymentType || 'event_listing';
      if (mode === 'refunds' && t.status !== 'refunded') return false;
      if (mode === 'invoices' && t.status === 'failed') return false;
      if (paymentTypeFilter !== 'all' && pType !== paymentTypeFilter) return false;
      if (mode !== 'refunds' && statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (gatewayFilter !== 'all' && t.paymentGateway !== gatewayFilter) return false;
      if (currencyFilter !== 'all' && t.currency !== currencyFilter) return false;
      if (countryFilter !== 'all' && t.country !== countryFilter) return false;
      const txnDate = getIsoDateSlice(t.createdAt, today);
      if (fromDate && txnDate < fromDate) return false;
      if (toDate && txnDate > toDate) return false;
      if (q) {
        const hay = `${t.transactionRef} ${t.invoiceNumber} ${t.userName} ${t.eventTitle} ${t.businessName || ''} ${t.city} ${t.country}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    transactions,
    mode,
    search,
    paymentTypeFilter,
    statusFilter,
    gatewayFilter,
    currencyFilter,
    countryFilter,
    fromDate,
    toDate,
    today,
  ]);

  // Strictly isolated totals per source (never merged together)
  const summary = useMemo(() => {
    const settled = transactions.filter((t) => t.status === 'successful');
    const eventInr = settled
      .filter((t) => (t.paymentType || 'event_listing') === 'event_listing')
      .reduce((s, t) => s + normalizeCurrencyToInr(t.amount, t.currency), 0);
    const promoInr = settled
      .filter((t) => t.paymentType === 'business_promotion')
      .reduce((s, t) => s + normalizeCurrencyToInr(t.amount, t.currency), 0);
    const totalDonationsInr = donations
      .filter((d) => d.status === 'completed')
      .reduce((sum, d) => sum + (d.amountInr || 0), 0);
    const refundedCount = transactions.filter((t) => t.status === 'refunded').length;
    return { eventInr, promoInr, totalDonationsInr, refundedCount };
  }, [transactions, donations]);

  if (!canViewFinancials) {
    return <FinancialRestrictedNotice />;
  }

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const printSingleTxnInvoice = (txn: PaymentTransactionRecord) => {
    const pType: PaymentSourceCategory = txn.paymentType || 'event_listing';
    printStructuredInvoiceOrReceipt({
      documentKind: pType === 'community_donation' ? 'DONATION RECEIPT' : 'TAX INVOICE',
      documentNumber: txn.invoiceNumber,
      dateLabel: formatAdminTimestamp(txn.createdAt),
      streamBadge: PAYMENT_TYPE_LABELS[pType],
      billedToName: txn.businessName || txn.userName,
      billedToSub: txn.userEmail,
      locationLabel: `${txn.city}, ${txn.country}`,
      lineItems: [
        {
          description: txn.eventTitle,
          detail: `${txn.categoryName}${txn.relatedEntityLabel ? ` · ${txn.relatedEntityLabel}` : ''}`,
          amountLabel: formatCurrencyAmount(txn.amount, txn.currency),
        },
      ],
      totalLabel: formatCurrencyAmount(txn.amount, txn.currency),
      paymentMeta: `${txn.paymentGateway.toUpperCase()} / ${txn.paymentMethod.toUpperCase()} · Ref: ${txn.transactionRef}`,
      statusLabel: txn.status.toUpperCase(),
      footerNote: txn.isManualOffline
        ? `Offline/Manual Settlement${txn.offlineReferenceNotes ? ` (${txn.offlineReferenceNotes})` : ''}`
        : undefined,
    });
  };

  if (selectedTxn) {
    const pType: PaymentSourceCategory = selectedTxn.paymentType || 'event_listing';
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedTxn(null)}
            className="h-9 px-3 rounded-lg border border-border bg-white hover:bg-bg text-xs font-semibold text-text-primary inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Icon icon={ArrowLeft} size="sm" className="text-primary" />
            <span>Back to Ledger</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => printSingleTxnInvoice(selectedTxn)}
              className="h-9 px-3.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Icon icon={Printer} size="sm" />
              <span>{pType === 'community_donation' ? 'Print Receipt' : 'Print Invoice'}</span>
            </button>
            {selectedTxn.status === 'successful' && (
              <button
                type="button"
                onClick={() => {
                  setRefundTarget(selectedTxn);
                  setRefundReason('');
                }}
                className="h-9 px-3.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Icon icon={RotateCcw} size="sm" />
                <span>Issue Refund</span>
              </button>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-border p-6 space-y-6 shadow-xs max-w-3xl">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-primary">
                {PAYMENT_TYPE_LABELS[pType]} · {pType === 'community_donation' ? 'Official Receipt' : 'Tax Invoice'}
              </div>
              <h2 className="text-xl font-bold text-text-primary mt-0.5 tabular-nums">
                {selectedTxn.invoiceNumber}
              </h2>
              <p className="text-xs text-text-secondary font-mono tabular-nums mt-0.5">
                Ref: {selectedTxn.transactionRef}
              </p>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold text-primary tabular-nums">
                {formatCurrencyAmount(selectedTxn.amount, selectedTxn.currency)}
              </div>
              <div className="mt-1">
                <StatusIndicator
                  label={selectedTxn.status.toUpperCase()}
                  tone={
                    selectedTxn.status === 'successful'
                      ? 'emerald'
                      : selectedTxn.status === 'pending'
                      ? 'gold'
                      : 'red'
                  }
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-xl bg-bg border border-border space-y-1">
              <div className="text-xs uppercase tracking-wider font-semibold text-text-secondary">
                Account / Entity
              </div>
              <div className="font-semibold text-text-primary">
                {selectedTxn.businessName || selectedTxn.userName}
              </div>
              {selectedTxn.userEmail && (
                <div className="text-xs text-text-secondary">{selectedTxn.userEmail}</div>
              )}
              <div className="text-xs text-text-secondary">
                {selectedTxn.city}, {selectedTxn.country}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-bg border border-border space-y-1">
              <div className="text-xs uppercase tracking-wider font-semibold text-text-secondary">
                Payment & Gateway Metadata
              </div>
              <div className="font-semibold text-text-primary">{selectedTxn.eventTitle}</div>
              <div className="text-xs text-text-secondary">
                {selectedTxn.categoryName}
                {selectedTxn.listingDurationDays ? ` · ${selectedTxn.listingDurationDays} Days` : ''}
              </div>
              <div className="text-xs text-text-secondary uppercase">
                {selectedTxn.paymentGateway} · {selectedTxn.paymentMethod}
              </div>
            </div>
          </div>

          {selectedTxn.status === 'refunded' && (
            <div className="p-4 rounded-xl bg-red-50/70 border border-red-200 text-xs text-red-800 space-y-1">
              <div className="font-semibold">Refund Recorded</div>
              <div>Reason: {selectedTxn.refundReason || 'Administrative refund processed.'}</div>
              {selectedTxn.refundedAt && (
                <div className="tabular-nums">
                  Refunded On: {formatAdminTimestamp(selectedTxn.refundedAt)}
                </div>
              )}
            </div>
          )}
        </div>

        {refundTarget && (
          <div className="fixed inset-0 z-50 bg-primary-hover/55 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-white rounded-2xl border border-border p-5 space-y-4 shadow-2xl">
              <h3 className="text-base font-bold text-text-primary">
                Confirm Refund ({refundTarget.invoiceNumber})
              </h3>
              <p className="text-xs text-text-secondary">
                Issuing a refund of{' '}
                <strong className="text-text-primary">
                  {formatCurrencyAmount(refundTarget.amount, refundTarget.currency)}
                </strong>{' '}
                to {refundTarget.userName}. Recorded permanently in audit logs.
              </p>
              <textarea
                rows={3}
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Enter refund reason (required for audit trail)..."
                className="w-full p-3 rounded-xl border border-border bg-bg text-base text-text-primary focus:outline-none focus:border-primary min-h-12"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRefundTarget(null)}
                  className="h-9 px-3.5 rounded-lg border border-border text-xs font-medium text-text-primary cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={processing || !refundReason.trim()}
                  onClick={async () => {
                    setProcessing(true);
                    try {
                      await onUpdateTransactionStatus(refundTarget, 'refunded', refundReason.trim());
                      setSelectedTxn({
                        ...refundTarget,
                        status: 'refunded',
                        refundReason: refundReason.trim(),
                        refundedAt: new Date().toISOString(),
                      });
                      setRefundTarget(null);
                    } finally {
                      setProcessing(false);
                    }
                  }}
                  className="h-9 px-4 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold disabled:opacity-55 cursor-pointer"
                >
                  {processing ? 'Processing...' : 'Confirm Refund'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-text-primary">
            {mode === 'refunds'
              ? 'Refund Management'
              : mode === 'invoices'
              ? 'Invoices & Official Receipts'
              : 'All Platform Transactions'}
          </h1>
          <p className="text-xs text-text-secondary mt-0.5">
            Filterable by Payment Type (Event Listing, Business Promotion, Community Donation), Currency, Gateway & Date Range.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <PrintPdfButton
            onClick={() =>
              printReportDocument(
                mode === 'refunds'
                  ? 'Shia Updates Refund Ledger'
                  : mode === 'invoices'
                  ? 'Invoices & Receipts Register'
                  : 'Shia Updates Consolidated Transactions',
                `Filtered ${filtered.length} records`,
                ['Invoice #', 'Type', 'Ref', 'Account', 'Listing / Purpose', 'Gateway', 'Amount', 'Status'],
                filtered.map((t) => [
                  t.invoiceNumber,
                  PAYMENT_TYPE_LABELS[t.paymentType || 'event_listing'],
                  t.transactionRef,
                  t.businessName || t.userName,
                  t.eventTitle,
                  `${t.paymentGateway} (${t.paymentMethod})`,
                  formatCurrencyAmount(t.amount, t.currency),
                  t.status.toUpperCase(),
                ])
              )
            }
          />
          <button
            type="button"
            onClick={() =>
              exportRowsToCsv(
                `shia-updates-${mode}-${today}.csv`,
                [
                  'Invoice',
                  'Payment Type',
                  'Reference',
                  'Account',
                  'Item',
                  'Country',
                  'City',
                  'Gateway',
                  'Method',
                  'Currency',
                  'Amount',
                  'Status',
                  'Date',
                ],
                filtered.map((t) => [
                  t.invoiceNumber,
                  PAYMENT_TYPE_LABELS[t.paymentType || 'event_listing'],
                  t.transactionRef,
                  t.businessName || t.userName,
                  t.eventTitle,
                  t.country,
                  t.city,
                  t.paymentGateway,
                  t.paymentMethod,
                  t.currency,
                  t.amount,
                  t.status,
                  t.createdAt,
                ])
              )
            }
            className="h-9 px-3.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Icon icon={Download} size="sm" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Strictly Isolated Stream KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 tabular-nums">
        <div className="bg-white rounded-2xl border border-border p-4 shadow-xs">
          <div className="text-xs text-text-secondary">Event Listing Receipts</div>
          <div className="text-xl font-bold text-primary mt-1">
            ₹{summary.eventInr.toLocaleString('en-IN')}
          </div>
          <div className="text-xs text-text-secondary mt-0.5">INR equivalent settled</div>
        </div>
        <div className="bg-white rounded-2xl border border-border p-4 shadow-xs">
          <div className="text-xs text-text-secondary">Business Promo Receipts</div>
          <div className="text-xl font-bold text-accent-ink mt-1">
            ₹{summary.promoInr.toLocaleString('en-IN')}
          </div>
          <div className="text-xs text-text-secondary mt-0.5">Sponsored business plans</div>
        </div>
        <div className="bg-white rounded-2xl border border-border p-4 shadow-xs">
          <div className="text-xs text-text-secondary">Community Donations (Isolated)</div>
          <div className="text-xl font-bold text-text-primary mt-1">
            ₹{summary.totalDonationsInr.toLocaleString('en-IN')}
          </div>
          <div className="text-xs text-text-secondary mt-0.5">Excluded from revenue</div>
        </div>
        <div className="bg-white rounded-2xl border border-border p-4 shadow-xs">
          <div className="text-xs text-text-secondary">Refunded Entries</div>
          <div className="text-xl font-bold text-red-700 mt-1">{summary.refundedCount}</div>
          <div className="text-xs text-text-secondary mt-0.5">Audit trail retained</div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-border p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-2.5 items-center shadow-xs">
        <div className="relative sm:col-span-2">
          <Icon icon={Search} size="sm" className="text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search invoice #, ref, business, organizer..."
            className="w-full min-h-12 pl-9 pr-3 rounded-xl border border-border bg-bg text-base text-text-primary"
          />
        </div>
        <select
          value={paymentTypeFilter}
          onChange={(e) => {
            setPaymentTypeFilter(e.target.value as 'all' | PaymentSourceCategory);
            setPage(1);
          }}
          className="min-h-12 px-2.5 rounded-xl border border-border bg-bg text-base font-medium"
        >
          <option value="all">All Payment Types</option>
          <option value="event_listing">Event Listing</option>
          <option value="business_promotion">Business Promotion</option>
          <option value="community_donation">Community Donation</option>
        </select>
        {mode !== 'refunds' && (
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | TransactionStatus);
              setPage(1);
            }}
            className="min-h-12 px-2.5 rounded-xl border border-border bg-bg text-base font-medium"
          >
            <option value="all">All Statuses</option>
            <option value="successful">Successful</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>
        )}
        <select
          value={gatewayFilter}
          onChange={(e) => {
            setGatewayFilter(
              e.target.value as 'all' | 'manual_exempt' | 'manual_offline'
            );
            setPage(1);
          }}
          className="min-h-12 px-2.5 rounded-xl border border-border bg-bg text-base font-medium"
        >
          <option value="all">All Channels</option>
          <option value="manual_offline">Offline / Direct</option>
          <option value="manual_exempt">Free / Exempt</option>
        </select>
        <select
          value={currencyFilter}
          onChange={(e) => {
            setCurrencyFilter(e.target.value as 'all' | 'INR' | 'USD' | 'GBP' | 'CAD' | 'IQD');
            setPage(1);
          }}
          className="min-h-12 px-2.5 rounded-xl border border-border bg-bg text-base font-medium"
        >
          <option value="all">All Currencies</option>
          <option value="INR">INR (₹)</option>
          <option value="USD">USD ($)</option>
          <option value="GBP">GBP (£)</option>
          <option value="CAD">CAD (CA$)</option>
          <option value="IQD">IQD</option>
        </select>
        <select
          value={countryFilter}
          onChange={(e) => {
            setCountryFilter(e.target.value);
            setPage(1);
          }}
          className="min-h-12 px-2.5 rounded-xl border border-border bg-bg text-base font-medium"
        >
          <option value="all">All Countries</option>
          {WORLDWIDE_COUNTRIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <div className="flex items-center gap-1.5 sm:col-span-2 lg:col-span-2 text-xs">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
            aria-label="From Date"
            className="flex-1 min-h-12 px-2.5 rounded-xl border border-border bg-bg text-base"
          />
          <span className="text-text-secondary">–</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
            aria-label="To Date"
            className="flex-1 min-h-12 px-2.5 rounded-xl border border-border bg-bg text-base"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-border overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left tabular-nums">
            <thead className="bg-bg border-b border-border text-xs uppercase tracking-wider text-text-secondary">
              <tr>
                <th className="py-3 px-4 font-semibold">Invoice / Receipt</th>
                <th className="py-3 px-4 font-semibold">Payment Type</th>
                <th className="py-3 px-4 font-semibold">Account & Listing</th>
                <th className="py-3 px-4 font-semibold">Country</th>
                <th className="py-3 px-4 font-semibold">Method</th>
                <th className="py-3 px-4 font-semibold">Amount</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-subtle">
              {pageItems.map((t) => {
                const pType: PaymentSourceCategory = t.paymentType || 'event_listing';
                return (
                  <tr key={t.id} className="hover:bg-bg/65">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-xs text-text-primary">{t.invoiceNumber}</div>
                      <div className="text-xs text-text-secondary font-mono">{t.transactionRef}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-xs font-semibold ${
                          pType === 'community_donation'
                            ? 'text-primary'
                            : pType === 'business_promotion'
                            ? 'text-accent-ink'
                            : 'text-text-primary'
                        }`}
                      >
                        {PAYMENT_TYPE_LABELS[pType]}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-xs text-text-primary">
                        {t.businessName || t.userName}
                      </div>
                      <div className="text-xs text-text-secondary truncate max-w-[210px]">
                        {t.eventTitle} · {t.categoryName}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-text-secondary">
                      {t.city}, {t.country}
                    </td>
                    <td className="py-3 px-4 text-xs uppercase text-text-primary">
                      {t.paymentGateway} · {t.paymentMethod}
                    </td>
                    <td className="py-3 px-4 font-bold text-primary">
                      {formatCurrencyAmount(t.amount, t.currency)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusIndicator
                        label={t.status.toUpperCase()}
                        tone={
                          t.status === 'successful'
                            ? 'emerald'
                            : t.status === 'pending'
                            ? 'gold'
                            : 'red'
                        }
                      />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedTxn(t)}
                          className="h-8 px-2.5 rounded-lg border border-border bg-white hover:bg-bg text-xs font-semibold text-primary inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Icon icon={Eye} size="sm" />
                          <span>{mode === 'invoices' ? 'View' : 'Details'}</span>
                        </button>
                        {mode === 'invoices' && (
                          <button
                            type="button"
                            onClick={() => printSingleTxnInvoice(t)}
                            className="h-8 px-2.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Icon icon={Printer} size="sm" />
                            <span>Print</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {pageItems.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-text-secondary">
                    No payment transactions match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <AdminPaginationBar
          page={safePage}
          totalPages={totalPages}
          totalItems={filtered.length}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}

// ============================================================================
// EVENT LISTING PRICING MANAGEMENT (OWNER / ADMIN ONLY)
// ============================================================================
export function AdminPricingSection({
  canViewFinancials,
  pricingRules,
  categories,
  onSavePricingRule,
}: {
  canViewFinancials: boolean;
  pricingRules: PricingRuleRecord[];
  categories: EventCategory[];
  onSavePricingRule: (rule: PricingRuleRecord) => Promise<void>;
}) {
  const [editing, setEditing] = useState<PricingRuleRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);

  if (!canViewFinancials) {
    return <FinancialRestrictedNotice />;
  }

  const effectiveRules: PricingRuleRecord[] = categories.map((cat) => {
    const existing = pricingRules.find((r) => r.categoryId === cat.id);
    return (
      existing || {
        id: `price_${cat.id}`,
        categoryId: cat.id,
        categoryName: cat.name,
        pricePerDayInr: cat.dailyPriceInr || 199,
        tier3DaysInr: (cat.dailyPriceInr || 199) * 2.5,
        tier5DaysInr: (cat.dailyPriceInr || 199) * 3.8,
        tier10DaysInr: (cat.dailyPriceInr || 199) * 6.5,
        tier40DaysInr: (cat.dailyPriceInr || 199) * 18,
        countryMultipliers: { India: 1, UK: 2.0, USA: 2.4, Canada: 2.2, Iraq: 0.8 },
        discountPercent: 0,
        minDurationDays: 1,
        maxDurationDays: cat.maxDurationDays || 40,
        taxRatePercent: 0,
        isActive: true,
      }
    );
  });

  const activeEdit = editing;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-text-primary">Event Listing Pricing</h1>
        <p className="text-xs text-text-secondary mt-0.5">
          Configure event category daily fees, multi-day tiers (3/5/10/40 days), country multipliers, and promo discounts.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {effectiveRules.map((rule) => (
          <div
            key={rule.id}
            className="bg-white rounded-2xl border border-border p-5 space-y-3.5 shadow-xs flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-text-primary">{rule.categoryName}</h3>
                  <div className="text-xs text-text-secondary tabular-nums">
                    Duration limits: {rule.minDurationDays} – {rule.maxDurationDays} days
                  </div>
                </div>
                <StatusIndicator
                  label={rule.isActive ? 'Active' : 'Paused'}
                  tone={rule.isActive ? 'emerald' : 'neutral'}
                />
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs tabular-nums bg-bg rounded-xl p-3 border border-border">
                <div>
                  <span className="text-text-secondary block">1 Day</span>
                  <strong className="text-primary text-sm">₹{Math.round(rule.pricePerDayInr)}</strong>
                </div>
                <div>
                  <span className="text-text-secondary block">3 Days</span>
                  <strong className="text-text-primary">₹{Math.round(rule.tier3DaysInr || 0)}</strong>
                </div>
                <div>
                  <span className="text-text-secondary block">5 Days</span>
                  <strong className="text-text-primary">₹{Math.round(rule.tier5DaysInr || 0)}</strong>
                </div>
                <div>
                  <span className="text-text-secondary block">10 / 40 Days</span>
                  <strong className="text-text-primary">
                    ₹{Math.round(rule.tier10DaysInr || 0)} / ₹{Math.round(rule.tier40DaysInr || 0)}
                  </strong>
                </div>
              </div>

              {rule.discountPercent && rule.discountPercent > 0 ? (
                <div className="text-xs text-accent-ink font-semibold flex items-center gap-1.5">
                  <Icon icon={Percent} size="sm" />
                  <span>
                    {rule.discountPercent}% Promo {rule.promoLabel ? `· ${rule.promoLabel}` : ''}
                  </span>
                </div>
              ) : null}

              <div className="text-xs text-text-secondary tabular-nums">
                Regional multipliers: India ×{rule.countryMultipliers?.India ?? 1} · UK ×
                {rule.countryMultipliers?.UK ?? 2} · USA ×{rule.countryMultipliers?.USA ?? 2.4}
              </div>
            </div>

            <div className="pt-2 border-t border-surface-subtle flex items-center justify-between">
              {savedId === rule.id ? (
                <span className="text-xs font-semibold text-primary inline-flex items-center gap-1">
                  <Icon icon={Check} size="sm" /> Saved
                </span>
              ) : (
                <span className="text-xs text-text-secondary tabular-nums">Tax: {rule.taxRatePercent}%</span>
              )}
              <button
                type="button"
                onClick={() =>
                  setEditing({ ...rule, countryMultipliers: { ...(rule.countryMultipliers || {}) } })
                }
                className="h-8 px-3 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-semibold cursor-pointer"
              >
                Edit Pricing
              </button>
            </div>
          </div>
        ))}
      </div>

      {activeEdit && (
        <div className="fixed inset-0 z-50 bg-primary-hover/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              try {
                await onSavePricingRule(activeEdit);
                setSavedId(activeEdit.id);
                setEditing(null);
              } finally {
                setSaving(false);
              }
            }}
            className="w-full max-w-xl bg-white rounded-2xl border border-border p-5 sm:p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <h2 className="text-lg font-bold text-text-primary">
              Edit Pricing: {activeEdit.categoryName}
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-text-primary">1-Day Fee (INR)</span>
                <input
                  type="number"
                  min={0}
                  value={activeEdit.pricePerDayInr}
                  onChange={(e) =>
                    setEditing({ ...activeEdit, pricePerDayInr: Number(e.target.value) })
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-text-primary">3-Day Tier (INR)</span>
                <input
                  type="number"
                  min={0}
                  value={activeEdit.tier3DaysInr || 0}
                  onChange={(e) =>
                    setEditing({ ...activeEdit, tier3DaysInr: Number(e.target.value) })
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-text-primary">5-Day Tier (INR)</span>
                <input
                  type="number"
                  min={0}
                  value={activeEdit.tier5DaysInr || 0}
                  onChange={(e) =>
                    setEditing({ ...activeEdit, tier5DaysInr: Number(e.target.value) })
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-text-primary">10-Day Tier (INR)</span>
                <input
                  type="number"
                  min={0}
                  value={activeEdit.tier10DaysInr || 0}
                  onChange={(e) =>
                    setEditing({ ...activeEdit, tier10DaysInr: Number(e.target.value) })
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-text-primary">40-Day Tier (INR)</span>
                <input
                  type="number"
                  min={0}
                  value={activeEdit.tier40DaysInr || 0}
                  onChange={(e) =>
                    setEditing({ ...activeEdit, tier40DaysInr: Number(e.target.value) })
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-text-primary">Tax Rate (%)</span>
                <input
                  type="number"
                  min={0}
                  max={30}
                  step={0.5}
                  value={activeEdit.taxRatePercent}
                  onChange={(e) =>
                    setEditing({ ...activeEdit, taxRatePercent: Number(e.target.value) })
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-text-primary">Promo Discount (%)</span>
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={activeEdit.discountPercent || 0}
                  onChange={(e) =>
                    setEditing({ ...activeEdit, discountPercent: Number(e.target.value) })
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold text-text-primary">Promotional Label</span>
                <input
                  type="text"
                  value={activeEdit.promoLabel || ''}
                  onChange={(e) => setEditing({ ...activeEdit, promoLabel: e.target.value })}
                  placeholder="e.g. Muharram Community Support Discount"
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {(['India', 'UK', 'USA', 'Iraq'] as const).map((c) => (
                <label key={c} className="space-y-1">
                  <span className="font-semibold text-text-secondary">{c} Multiplier</span>
                  <input
                    type="number"
                    step={0.1}
                    min={0.1}
                    max={10}
                    value={activeEdit.countryMultipliers?.[c] ?? 1}
                    onChange={(e) =>
                      setEditing({
                        ...activeEdit,
                        countryMultipliers: {
                          ...(activeEdit.countryMultipliers || {}),
                          [c]: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full min-h-12 px-2.5 rounded-xl border border-border bg-bg"
                  />
                </label>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2">
              <label className="inline-flex items-center gap-2 text-sm font-semibold text-text-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={activeEdit.isActive}
                  onChange={(e) => setEditing({ ...activeEdit, isActive: e.target.checked })}
                  className="w-4 h-4 accent-primary"
                />
                <span>Pricing Rule Active</span>
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="h-9 px-4 rounded-lg border border-border text-xs font-medium text-text-primary cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 px-4 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-semibold cursor-pointer disabled:opacity-55"
                >
                  {saving ? 'Saving...' : 'Save Pricing Rule'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// FINANCIAL REPORTS & EXPORTS (STRICTLY ISOLATED PER SOURCE)
// ============================================================================
export function AdminRevenueReportsSection({
  canViewFinancials,
  events,
  categories,
  users,
  organizers,
  transactions,
  donations,
  inteqalAnnouncements,
  promotionPayments = [],
}: {
  canViewFinancials: boolean;
  events: CommunityEvent[];
  categories: EventCategory[];
  users: UserProfile[];
  organizers: OrganizerProfile[];
  transactions: PaymentTransactionRecord[];
  donations: DonationRecord[];
  inteqalAnnouncements: InteqalAnnouncement[];
  promotionPayments?: BusinessPromotionPaymentRecord[];
}) {
  const [subView, setSubView] = useState<'revenue' | 'reports'>('reports');
  const today = getTodayDateStr();

  const analytics = useMemo(() => {
    const eventFeeRevenueInr = events
      .filter((e) => e.paymentStatus === 'paid' && e.paymentAmountInr)
      .reduce((s, e) => s + (e.paymentAmountInr || 0), 0);
    const inteqalFeeRevenueInr = inteqalAnnouncements
      .filter((i) => i.paymentStatus === 'paid' && i.paymentAmountInr)
      .reduce((s, i) => s + (i.paymentAmountInr || 0), 0);
    const eventListingTotalInr = eventFeeRevenueInr + inteqalFeeRevenueInr;

    const businessPromoInr = promotionPayments
      .filter((p) => p.status === 'successful')
      .reduce((s, p) => s + normalizeCurrencyToInr(p.amount, p.currency), 0);

    // STRICT ISOLATION: Donations are NEVER summed with Event Listing or Business Promotion revenue
    const donationsInr = donations
      .filter((d) => d.status === 'completed')
      .reduce((s, d) => s + (d.amountInr || 0), 0);

    const byCategory: Record<string, number> = {};
    for (const ev of events) {
      if (ev.paymentStatus === 'paid' && ev.paymentAmountInr) {
        byCategory[ev.categoryName] = (byCategory[ev.categoryName] || 0) + ev.paymentAmountInr;
      }
    }
    const categoryRevenueItems = Object.entries(byCategory)
      .sort((a, b) => b[1] - a[1])
      .map(([label, value]) => ({ label, value }));

    const byCountry: Record<string, number> = {};
    for (const t of transactions) {
      if (t.status === 'successful' && (t.paymentType || 'event_listing') !== 'community_donation') {
        byCountry[t.country] =
          (byCountry[t.country] || 0) + normalizeCurrencyToInr(t.amount, t.currency);
      }
    }
    const countryRevenueItems = Object.entries(byCountry)
      .sort((a, b) => b[1] - a[1])
      .map(([label, value]) => ({ label, value: Math.round(value) }));

    const commercialTrendSeries = [
      { label: 'W1', value: Math.max(800, Math.round(eventListingTotalInr * 0.17)), secondary: Math.max(400, Math.round(businessPromoInr * 0.16)) },
      { label: 'W2', value: Math.max(1200, Math.round(eventListingTotalInr * 0.23)), secondary: Math.max(700, Math.round(businessPromoInr * 0.22)) },
      { label: 'W3', value: Math.max(1600, Math.round(eventListingTotalInr * 0.27)), secondary: Math.max(950, Math.round(businessPromoInr * 0.29)) },
      { label: 'W4', value: Math.max(2100, Math.round(eventListingTotalInr * 0.33)), secondary: Math.max(1200, Math.round(businessPromoInr * 0.33)) },
    ];

    return {
      eventFeeRevenueInr,
      inteqalFeeRevenueInr,
      eventListingTotalInr,
      businessPromoInr,
      donationsInr,
      categoryRevenueItems,
      countryRevenueItems,
      commercialTrendSeries,
    };
  }, [events, inteqalAnnouncements, promotionPayments, donations, transactions]);

  if (!canViewFinancials) {
    return <FinancialRestrictedNotice />;
  }

  const eventTransactions = transactions.filter(
    (t) => (t.paymentType || 'event_listing') === 'event_listing'
  );

  const reportDefinitions = [
    {
      id: 'event_revenue_report',
      title: 'Event Listing Revenue Report',
      desc: 'Isolated event listing fee ledger with organizer, duration, gateway, and expiry dates.',
      count: eventTransactions.length,
      onCsv: () =>
        exportRowsToCsv(
          `report-event-listing-revenue-${today}.csv`,
          ['Event ID', 'Event', 'Organizer', 'Category', 'Duration', 'Amount', 'Currency', 'Gateway', 'Status', 'Expiry'],
          eventTransactions.map((t) => [
            t.eventId,
            t.eventTitle,
            t.userName,
            t.categoryName,
            `${t.listingDurationDays || 1}d`,
            t.amount,
            t.currency,
            t.paymentGateway,
            t.status,
            t.listingExpiryDate || '',
          ])
        ),
      onPdf: () =>
        printReportDocument(
          'Event Listing Revenue Report (Isolated)',
          `${eventTransactions.length} Event Listing Transactions`,
          ['Invoice', 'Event', 'Organizer', 'Duration', 'Amount', 'Gateway', 'Status'],
          eventTransactions.map((t) => [
            t.invoiceNumber,
            t.eventTitle,
            t.userName,
            `${t.listingDurationDays || 1}d`,
            formatCurrencyAmount(t.amount, t.currency),
            t.paymentGateway,
            t.status.toUpperCase(),
          ])
        ),
    },
    {
      id: 'business_promo_report',
      title: 'Business Promotion Revenue Report',
      desc: 'Dedicated sponsored business promotion payments, packages, and gateway settlements.',
      count: promotionPayments.length,
      onCsv: () =>
        exportRowsToCsv(
          `report-business-promotion-revenue-${today}.csv`,
          ['Invoice', 'Business', 'Promotion', 'Package', 'Amount', 'Currency', 'Gateway', 'Method', 'Date', 'Status'],
          promotionPayments.map((p) => [
            p.invoiceNumber,
            p.businessName,
            p.promotionTitle,
            p.packageName,
            p.amount,
            p.currency,
            p.paymentGateway,
            p.paymentMethod,
            p.paymentDate,
            p.status,
          ])
        ),
      onPdf: () =>
        printReportDocument(
          'Business Promotion Revenue Report (Isolated)',
          `${promotionPayments.length} Promotion Payments`,
          ['Invoice', 'Business', 'Package', 'Amount', 'Gateway', 'Date', 'Status'],
          promotionPayments.map((p) => [
            p.invoiceNumber,
            p.businessName,
            p.packageName,
            formatCurrencyAmount(p.amount, p.currency),
            p.paymentGateway,
            p.paymentDate,
            p.status.toUpperCase(),
          ])
        ),
    },
    {
      id: 'donations_isolated_report',
      title: 'Community Donations Report (Isolated)',
      desc: 'Strictly separate community donation records, donor purposes, and campaign totals.',
      count: donations.length,
      onCsv: () =>
        exportRowsToCsv(
          `report-community-donations-${today}.csv`,
          ['Receipt', 'Donor', 'Purpose', 'Amount', 'Currency', 'INR Eq', 'Gateway', 'Status'],
          donations.map((d) => [
            d.receiptNumber || d.id,
            d.isAnonymous ? 'Anonymous Donor' : d.donorName,
            d.customPurpose || d.purpose.replace(/_/g, ' '),
            d.amount || d.amountInr,
            d.currency || 'INR',
            d.amountInr,
            d.paymentGateway || d.paymentMethod,
            d.status,
          ])
        ),
      onPdf: () =>
        printReportDocument(
          'Community Donations Report (Isolated Fund)',
          `${donations.length} Donor Contributions`,
          ['Receipt', 'Donor', 'Purpose', 'Amount', 'Status'],
          donations.map((d) => [
            d.receiptNumber || d.id,
            d.isAnonymous ? 'Anonymous Donor' : d.donorName,
            d.customPurpose || d.purpose.replace(/_/g, ' '),
            formatCurrencyAmount(d.amount || d.amountInr, d.currency || 'INR'),
            d.status.toUpperCase(),
          ])
        ),
    },
    {
      id: 'publishing',
      title: 'Event Publishing Report',
      desc: 'All events with moderation status, dates, organizer, and payment state.',
      count: events.length,
      onCsv: () =>
        exportRowsToCsv(
          `report-event-publishing-${today}.csv`,
          ['ID', 'Title', 'Category', 'Country', 'City', 'Date', 'Status', 'Payment'],
          events.map((e) => [
            e.id,
            e.title,
            e.categoryName,
            e.country || 'India',
            e.city,
            e.eventDate,
            e.status,
            e.paymentStatus || 'free',
          ])
        ),
      onPdf: () =>
        printReportDocument(
          'Event Publishing Report',
          `Worldwide Listings (${events.length})`,
          ['Title', 'Category', 'Location', 'Date', 'Status', 'Payment'],
          events.map((e) => [
            e.title,
            e.categoryName,
            `${e.city}, ${e.country || 'India'}`,
            e.eventDate,
            e.status,
            e.paymentStatus || 'free',
          ])
        ),
    },
    {
      id: 'category_wise',
      title: 'Category-Wise Report',
      desc: 'Event volume, responses, and fee earnings segmented by category.',
      count: categories.length,
      onCsv: () =>
        exportRowsToCsv(
          `report-categories-${today}.csv`,
          ['Category', 'Events Count', 'Total Responses', 'Paid Revenue INR'],
          categories.map((c) => {
            const matched = events.filter((e) => e.categoryId === c.id);
            return [
              c.name,
              matched.length,
              matched.reduce((s, e) => s + e.totalResponses, 0),
              matched.reduce((s, e) => s + (e.paymentStatus === 'paid' ? e.paymentAmountInr || 0 : 0), 0),
            ];
          })
        ),
      onPdf: () =>
        printReportDocument(
          'Category-Wise Performance Report',
          `${categories.length} Active Categories`,
          ['Category', 'Events', 'Total Responses', 'Paid Fee INR'],
          categories.map((c) => {
            const matched = events.filter((e) => e.categoryId === c.id);
            return [
              c.name,
              matched.length,
              matched.reduce((s, e) => s + e.totalResponses, 0),
              matched.reduce((s, e) => s + (e.paymentStatus === 'paid' ? e.paymentAmountInr || 0 : 0), 0),
            ];
          })
        ),
    },
    {
      id: 'country_wise',
      title: 'Country-Wise Report',
      desc: 'Worldwide adoption across India, Iraq, Iran, Pakistan, UK, USA & Canada.',
      count: WORLDWIDE_COUNTRIES.length,
      onCsv: () =>
        exportRowsToCsv(
          `report-countries-${today}.csv`,
          ['Country', 'Events', 'Organizers', 'Users'],
          WORLDWIDE_COUNTRIES.map((country) => [
            country,
            events.filter((e) => (e.country || 'India') === country).length,
            organizers.filter((o) => o.country === country).length,
            users.filter((u) => (u.country || 'India') === country).length,
          ])
        ),
      onPdf: () =>
        printReportDocument(
          'Worldwide Country Distribution Report',
          'Global Shia Updates Network',
          ['Country', 'Events', 'Organizers', 'Users'],
          WORLDWIDE_COUNTRIES.map((country) => [
            country,
            events.filter((e) => (e.country || 'India') === country).length,
            organizers.filter((o) => o.country === country).length,
            users.filter((u) => (u.country || 'India') === country).length,
          ])
        ),
    },
    {
      id: 'engagement',
      title: 'Event Engagement & Attendance Report',
      desc: 'Views, shares, Yes/No/Maybe counts across all community gatherings.',
      count: events.length,
      onCsv: () =>
        exportRowsToCsv(
          `report-engagement-${today}.csv`,
          ['Event', 'City', 'Views', 'Shares', 'YES', 'MAYBE', 'NO', 'Total RSVP'],
          events.map((e) => [
            e.title,
            e.city,
            e.viewsCount || e.totalResponses * 6,
            e.sharesCount || Math.round(e.totalResponses * 0.4),
            e.yesCount,
            e.maybeCount,
            e.noCount,
            e.totalResponses,
          ])
        ),
      onPdf: () =>
        printReportDocument(
          'Event Engagement & Attendance Report',
          `${events.length} Gatherings`,
          ['Event', 'City', 'YES', 'MAYBE', 'NO', 'Total RSVP'],
          events.map((e) => [e.title, e.city, e.yesCount, e.maybeCount, e.noCount, e.totalResponses])
        ),
    },
    {
      id: 'organizers',
      title: 'Organizer Performance Report',
      desc: 'Verified Jamaats & organizers with total events and active listings.',
      count: organizers.length,
      onCsv: () =>
        exportRowsToCsv(
          `report-organizers-${today}.csv`,
          ['Name', 'Organization', 'Country', 'City', 'Status', 'Total Events'],
          organizers.map((o) => [o.name, o.organizationName, o.country, o.city, o.status, o.totalEvents])
        ),
      onPdf: () =>
        printReportDocument(
          'Organizer Performance Report',
          `${organizers.length} Registered Organizers`,
          ['Name', 'Organization', 'Location', 'Status', 'Events'],
          organizers.map((o) => [o.name, o.organizationName, `${o.city}, ${o.country}`, o.status, o.totalEvents])
        ),
    },
    {
      id: 'expired',
      title: 'Expired & Past Listings Report',
      desc: 'Finished events archived or awaiting renewal extensions.',
      count: events.filter((e) => isPastEvent(e, today)).length,
      onCsv: () => {
        const exp = events.filter((e) => isPastEvent(e, today));
        exportRowsToCsv(
          `report-expired-${today}.csv`,
          ['Title', 'Category', 'City', 'Event Date', 'End Date', 'Organizer'],
          exp.map((e) => [e.title, e.categoryName, e.city || '', e.eventDate, e.endDate || e.eventDate, e.organizerName || ''])
        );
      },
      onPdf: () => {
        const exp = events.filter((e) => isPastEvent(e, today));
        printReportDocument(
          'Expired Listings Report',
          `${exp.length} Past Gatherings`,
          ['Title', 'Category', 'City', 'End Date', 'Organizer'],
          exp.map((e) => [e.title, e.categoryName, e.city || '', e.endDate || e.eventDate, e.organizerName || '—'])
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-text-primary">
            Financial Reports & Analytics
          </h1>
          <p className="text-xs text-text-secondary mt-0.5">
            Separate CSV / PDF financial reports per stream with strict isolation between commercial revenue and community donations.
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-border bg-white p-1">
          <button
            type="button"
            onClick={() => setSubView('reports')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              subView === 'reports' ? 'bg-primary text-white' : 'text-text-secondary'
            }`}
          >
            Reports & Export Center
          </button>
          <button
            type="button"
            onClick={() => setSubView('revenue')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              subView === 'revenue' ? 'bg-primary text-white' : 'text-text-secondary'
            }`}
          >
            Isolated Stream Analytics
          </button>
        </div>
      </div>

      {subView === 'revenue' ? (
        <div className="space-y-5">
          {/* 3 Strictly Isolated Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 tabular-nums">
            <div className="bg-white rounded-2xl border border-border p-5 shadow-xs">
              <div className="text-xs font-bold uppercase tracking-wider text-primary">
                A. Event & Inteqal Listing Revenue
              </div>
              <div className="text-2xl font-bold text-text-primary mt-1.5">
                ₹{analytics.eventListingTotalInr.toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-text-secondary mt-1">
                Events ₹{analytics.eventFeeRevenueInr.toLocaleString('en-IN')} + Inteqal ₹
                {analytics.inteqalFeeRevenueInr.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-border p-5 shadow-xs">
              <div className="text-xs font-bold uppercase tracking-wider text-accent-ink">
                B. Business Promotion Revenue
              </div>
              <div className="text-2xl font-bold text-text-primary mt-1.5">
                ₹{analytics.businessPromoInr.toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-text-secondary mt-1">
                {promotionPayments.filter((p) => p.status === 'successful').length} settled business plans
              </div>
            </div>
            <div className="bg-primary-hover text-bg rounded-2xl p-5 shadow-xs">
              <div className="text-xs font-bold uppercase tracking-wider text-accent-light">
                C. Community Donations (Isolated)
              </div>
              <div className="text-2xl font-bold text-white mt-1.5">
                ₹{analytics.donationsInr.toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-border-warm/90 mt-1">
                {donations.filter((d) => d.status === 'completed').length} completed donations · Never merged into revenue
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-6 bg-white rounded-2xl border border-border p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-text-primary inline-flex items-center gap-2">
                  <Icon icon={TrendingUp} size="sm" className="text-primary" />
                  <span>Commercial Revenue Trend (Weekly)</span>
                </h3>
                <span className="text-xs text-text-secondary">Event Fees vs Business Promos</span>
              </div>
              <InteractiveTrendSvg data={analytics.commercialTrendSeries} valuePrefix="₹" />
            </div>

            <div className="xl:col-span-3 bg-white rounded-2xl border border-border p-5 space-y-3 shadow-xs">
              <h3 className="text-sm font-bold text-text-primary inline-flex items-center gap-2">
                <Icon icon={CreditCard} size="sm" className="text-accent" />
                <span>Event Revenue by Category</span>
              </h3>
              <HorizontalDistributionBars
                items={
                  analytics.categoryRevenueItems.length > 0
                    ? analytics.categoryRevenueItems
                    : [{ label: 'Majlis', value: 0 }]
                }
              />
            </div>

            <div className="xl:col-span-3 bg-white rounded-2xl border border-border p-5 space-y-3 shadow-xs">
              <h3 className="text-sm font-bold text-text-primary inline-flex items-center gap-2">
                <Icon icon={Globe2} size="sm" className="text-primary" />
                <span>Commercial Revenue by Country</span>
              </h3>
              <HorizontalDistributionBars
                accentHex={THEME_COLORS.gold}
                items={
                  analytics.countryRevenueItems.length > 0
                    ? analytics.countryRevenueItems
                    : [{ label: 'India', value: 0 }]
                }
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {reportDefinitions.map((rep) => (
            <div
              key={rep.id}
              className="bg-white rounded-2xl border border-border p-5 flex flex-col justify-between space-y-4 shadow-xs"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Icon icon={FileSpreadsheet} size="md" className="text-primary" />
                  <span className="text-xs font-bold text-text-secondary tabular-nums">
                    {rep.count} records
                  </span>
                </div>
                <h3 className="text-sm font-bold text-text-primary">{rep.title}</h3>
                <p className="text-xs text-text-secondary leading-relaxed">{rep.desc}</p>
              </div>
              <div className="flex items-center gap-2 pt-2 border-t border-surface-subtle">
                <button
                  type="button"
                  onClick={rep.onCsv}
                  className="flex-1 h-9 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Icon icon={Download} size="sm" />
                  <span>CSV</span>
                </button>
                <div className="shrink-0">
                  <PrintPdfButton label="PDF" onClick={rep.onPdf} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
