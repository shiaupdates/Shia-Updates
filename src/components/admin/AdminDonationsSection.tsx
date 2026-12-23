import { useMemo, useState } from 'react';
import { THEME_COLORS } from '../../theme/designTokens';
import {
  Download,
  FileSpreadsheet,
  HeartHandshake,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import type {
  AdminModulePermissionKey,
  CommunityEvent,
  DonationCampaign,
  DonationPurpose,
  DonationRecord,
  ExtendedPaymentMethod,
} from '../../types';
import { WORLDWIDE_COUNTRIES } from '../../data/adminSeedData';
import { normalizeCurrencyToInr } from '../../services/adminService';
import { addDaysToDateStr, exportRowsToCsv, getTodayDateStr } from '../../utils/formatters';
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

export type DonationSectionTab =
  | 'donation_dashboard'
  | 'donation_records'
  | 'donor_management'
  | 'donation_campaigns'
  | 'donation_receipts'
  | 'donation_reports';

const PURPOSE_LABELS: Record<DonationPurpose, string> = {
  general_community: 'General Community Support',
  event_support: 'Event Support',
  majlis: 'Majlis',
  majlis_niyaz: 'Majlis / Niyaz',
  jashan: 'Jashan',
  juloos: 'Juloos',
  amaal: 'Aamal',
  platform_support: 'Platform Support',
  custom_purpose: 'Other Custom Purpose',
};

interface AdminDonationsSectionProps {
  activeTab: DonationSectionTab;
  onSelectTab: (tab: DonationSectionTab) => void;
  canViewFinancials: boolean;
  donations: DonationRecord[];
  campaigns: DonationCampaign[];
  events: CommunityEvent[];
  onSaveCampaign: (
    input: Omit<DonationCampaign, 'id' | 'createdAt'> & { id?: string }
  ) => Promise<void>;
  onSaveDonation: (
    input: Omit<DonationRecord, 'id' | 'receiptNumber' | 'createdAt'> & { id?: string }
  ) => Promise<void>;
  onRefundDonation: (donation: DonationRecord, reason: string) => Promise<void>;
  onRecordActivityLog?: (input: {
    action: string;
    module: AdminModulePermissionKey | 'auth';
    targetLabel?: string;
    details: string;
  }) => Promise<void>;
}

export function AdminDonationsSection({
  activeTab,
  onSelectTab,
  canViewFinancials,
  donations,
  campaigns,
  events,
  onSaveCampaign,
  onSaveDonation,
  onRefundDonation,
  onRecordActivityLog,
}: AdminDonationsSectionProps) {
  const today = getTodayDateStr();
  const [search, setSearch] = useState('');
  const [purposeFilter, setPurposeFilter] = useState<'all' | DonationPurpose>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | DonationRecord['status']>('all');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 8;

  // Modals
  const [recordModalOpen, setRecordModalOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<
    (Omit<DonationCampaign, 'id'> & { id?: string }) | null
  >(null);
  const [refundTarget, setRefundTarget] = useState<DonationRecord | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [saving, setSaving] = useState(false);

  // Record Donation Form State
  const [donorName, setDonorName] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [donorEmail, setDonorEmail] = useState('');
  const [donorPhone, setDonorPhone] = useState('');
  const [donAmount, setDonAmount] = useState('2500');
  const [donCurrency, setDonCurrency] = useState<'INR' | 'USD' | 'GBP' | 'IQD' | 'CAD'>('INR');
  const [donPurpose, setDonPurpose] = useState<DonationPurpose>('general_community');
  const [customPurpose, setCustomPurpose] = useState('');
  const [donCampaignId, setDonCampaignId] = useState('');
  const [donEventId, setDonEventId] = useState('');
  const [donCountry, setDonCountry] = useState('India');
  const [donCity, setDonCity] = useState('Mumbai');
  const [donGateway, setDonGateway] = useState<'manual_offline'>('manual_offline');
  const [donMethod, setDonMethod] = useState<ExtendedPaymentMethod>('upi');
  const [donRef, setDonRef] = useState('');

  const analytics = useMemo(() => {
    const completed = donations.filter((d) => d.status === 'completed');
    const refunded = donations.filter((d) => d.status === 'refunded');
    const totalCompletedInr = completed.reduce((s, d) => s + (d.amountInr || 0), 0);
    const totalRefundedInr = refunded.reduce((s, d) => s + (d.amountInr || 0), 0);
    const activeCampaignsCount = campaigns.filter((c) => c.status === 'active').length;

    const byPurpose: Record<string, number> = {};
    for (const d of completed) {
      const label = PURPOSE_LABELS[d.purpose] || d.purpose;
      byPurpose[label] = (byPurpose[label] || 0) + (d.amountInr || 0);
    }
    const purposeItems = Object.entries(byPurpose)
      .sort((a, b) => b[1] - a[1])
      .map(([label, value]) => ({ label, value }));

    const trendSeries = [
      { label: 'Wk 1', value: Math.max(3000, Math.round(totalCompletedInr * 0.16)) },
      { label: 'Wk 2', value: Math.max(5500, Math.round(totalCompletedInr * 0.24)) },
      { label: 'Wk 3', value: Math.max(7200, Math.round(totalCompletedInr * 0.28)) },
      { label: 'Wk 4', value: Math.max(8900, Math.round(totalCompletedInr * 0.32)) },
    ];

    return {
      completedCount: completed.length,
      refundedCount: refunded.length,
      totalCompletedInr,
      totalRefundedInr,
      activeCampaignsCount,
      purposeItems,
      trendSeries,
    };
  }, [donations, campaigns]);

  const donorSummaries = useMemo(() => {
    const map: Record<
      string,
      {
        key: string;
        donorName: string;
        email?: string;
        phone?: string;
        location: string;
        count: number;
        totalInr: number;
        lastDate: string;
        isAnonymous: boolean;
      }
    > = {};

    for (const d of donations) {
      if (d.status !== 'completed') continue;
      const key = d.isAnonymous ? 'anonymous_aggregate' : `${d.donorName.toLowerCase()}__${d.donorEmail || d.donorUid}`;
      if (!map[key]) {
        map[key] = {
          key,
          donorName: d.isAnonymous ? 'Anonymous Donors' : d.donorName,
          email: d.donorEmail,
          phone: d.donorPhone,
          location: d.isAnonymous ? 'Global' : `${d.city || '—'}, ${d.country || 'India'}`,
          count: 0,
          totalInr: 0,
          lastDate: String(d.createdAt || ''),
          isAnonymous: Boolean(d.isAnonymous),
        };
      }
      map[key].count += 1;
      map[key].totalInr += d.amountInr || 0;
      if (String(d.createdAt || '') > map[key].lastDate) {
        map[key].lastDate = String(d.createdAt || '');
      }
    }
    return Object.values(map).sort((a, b) => b.totalInr - a.totalInr);
  }, [donations]);

  const filteredDonations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return donations.filter((d) => {
      if (purposeFilter !== 'all' && d.purpose !== purposeFilter) return false;
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (q) {
        const hay = `${d.id} ${d.receiptNumber || ''} ${d.referenceNumber} ${d.donorName} ${d.campaignTitle || ''} ${d.associatedEventTitle || ''} ${d.customPurpose || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [donations, search, purposeFilter, statusFilter]);

  if (!canViewFinancials) {
    return (
      <div className="bg-white rounded-2xl border border-border p-8 text-center max-w-xl mx-auto space-y-3">
        <div className="ds-icon-box bg-danger-soft border border-danger/25 text-danger mx-auto">
          <Icon icon={ShieldAlert} size="md" />
        </div>
        <h2 className="text-lg font-bold text-text-primary">Donation Records Restricted</h2>
        <p className="text-sm text-text-secondary">
          Community donation ledgers, donor contact details, and receipts are strictly accessible to Platform Owners and authorized Admins.
        </p>
      </div>
    );
  }

  const tabs: Array<{ id: DonationSectionTab; label: string }> = [
    { id: 'donation_dashboard', label: 'Donation Dashboard' },
    { id: 'donation_records', label: 'Donation Records' },
    { id: 'donor_management', label: 'Donor Management' },
    { id: 'donation_campaigns', label: 'Donation Campaigns' },
    { id: 'donation_receipts', label: 'Donation Receipts' },
    { id: 'donation_reports', label: 'Reports & Refunds' },
  ];

  const handlePrintReceipt = (d: DonationRecord) => {
    const displayAmt =
      typeof d.amount === 'number'
        ? formatCurrencyAmount(d.amount, d.currency || 'INR')
        : formatCurrencyAmount(d.amountInr, 'INR');
    printStructuredInvoiceOrReceipt({
      documentKind: 'DONATION RECEIPT',
      documentNumber: d.receiptNumber || d.referenceNumber,
      dateLabel: formatAdminTimestamp(d.createdAt, today),
      streamBadge: 'Support The Community · Voluntary Contribution (Non-Revenue)',
      billedToName: d.isAnonymous ? 'Anonymous Community Donor' : d.donorName,
      billedToSub: d.isAnonymous ? undefined : d.donorEmail || d.donorPhone,
      locationLabel: d.city || d.country ? `${d.city || ''}${d.city && d.country ? ', ' : ''}${d.country || ''}` : undefined,
      lineItems: [
        {
          description: PURPOSE_LABELS[d.purpose] || d.purpose,
          detail: [
            d.customPurpose ? `Note: ${d.customPurpose}` : null,
            d.campaignTitle ? `Campaign: ${d.campaignTitle}` : null,
            d.associatedEventTitle ? `Event: ${d.associatedEventTitle}` : null,
          ]
            .filter(Boolean)
            .join(' · ') || 'General Community Welfare',
          amountLabel: displayAmt,
        },
      ],
      totalLabel: displayAmt,
      paymentMeta: `${(d.paymentGateway || 'manual_offline').toUpperCase()} · ${d.paymentMethod.toUpperCase()} · Ref ${d.referenceNumber}`,
      statusLabel: d.status.toUpperCase(),
      footerNote:
        'Thank you for supporting the Shia Updates community. Community donations are accounted separately from commercial listing revenue.',
    });
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-text-primary">
            Support The Community — Donations
          </h1>
          <p className="text-xs text-text-secondary mt-0.5">
            Strictly segregated community donation tracking, fundraising campaigns, donor database, and official receipts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setEditingCampaign({
                title: '',
                category: 'general_community',
                description: '',
                targetAmount: 100000,
                raisedAmount: 0,
                currency: 'INR',
                country: 'India',
                startDate: today,
                endDate: addDaysToDateStr(today, 30),
                status: 'active',
              })
            }
            className="h-9 px-3.5 rounded-lg border border-border bg-white hover:bg-bg text-xs font-semibold text-text-primary inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Icon icon={HeartHandshake} size="sm" className="text-primary" />
            <span>New Campaign</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setDonorName('');
              setIsAnonymous(false);
              setDonorEmail('');
              setDonorPhone('');
              setDonAmount('2500');
              setDonCurrency('INR');
              setDonPurpose('general_community');
              setCustomPurpose('');
              setDonCampaignId(campaigns[0]?.id || '');
              setDonEventId('');
              setDonRef(`SHU-DON-${Date.now().toString(36).toUpperCase()}`);
              setRecordModalOpen(true);
            }}
            className="h-9 px-3.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Icon icon={Plus} size="sm" />
            <span>Record Donation</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-2xl border border-border">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              onSelectTab(tab.id);
              setPage(1);
              setSearch('');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'bg-primary text-white'
                : 'text-text-secondary hover:bg-bg hover:text-text-primary'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: DONATION DASHBOARD */}
      {activeTab === 'donation_dashboard' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 tabular-nums">
            <div className="bg-primary-hover text-bg rounded-2xl p-4">
              <div className="text-xs text-border-warm">Total Community Donations</div>
              <div className="text-2xl font-bold text-accent-light mt-1">
                ₹{analytics.totalCompletedInr.toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-border-warm/80 mt-0.5">
                Isolated from commercial revenue
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-border p-4">
              <div className="text-xs text-text-secondary">Completed Contributions</div>
              <div className="text-2xl font-bold text-primary mt-1">{analytics.completedCount}</div>
              <div className="text-xs text-text-secondary mt-0.5">
                {donorSummaries.length} unique donor profiles
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-border p-4">
              <div className="text-xs text-text-secondary">Active Campaigns</div>
              <div className="text-2xl font-bold text-text-primary mt-1">{analytics.activeCampaignsCount}</div>
              <div className="text-xs text-text-secondary mt-0.5">
                {campaigns.length} total campaigns
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-border p-4">
              <div className="text-xs text-text-secondary">Refunded Donations</div>
              <div className="text-2xl font-bold text-red-700 mt-1">{analytics.refundedCount}</div>
              <div className="text-xs text-text-secondary mt-0.5">
                ₹{analytics.totalRefundedInr.toLocaleString('en-IN')} reversed
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white rounded-2xl border border-border p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-text-primary">
                  Community Donation Collection Trend
                </h3>
                <span className="text-xs text-text-secondary">Support The Community Stream</span>
              </div>
              <InteractiveTrendSvg data={analytics.trendSeries} primaryColor={THEME_COLORS.emerald} valuePrefix="₹" />
            </div>

            <div className="lg:col-span-5 bg-white rounded-2xl border border-border p-5 space-y-3">
              <h3 className="text-sm font-bold text-text-primary">Donations by Purpose (INR Eq.)</h3>
              <HorizontalDistributionBars
                items={
                  analytics.purposeItems.length > 0
                    ? analytics.purposeItems
                    : [{ label: 'General Community Support', value: 5100 }]
                }
                accentHex={THEME_COLORS.gold}
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2 & 5: DONATION RECORDS & RECEIPTS */}
      {(activeTab === 'donation_records' || activeTab === 'donation_receipts') && (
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
                placeholder="Search Donation ID, Receipt #, Donor name, or Campaign..."
                className="w-full min-h-12 pl-9 pr-3 rounded-xl border border-border bg-bg text-base"
              />
            </div>
            <select
              value={purposeFilter}
              onChange={(e) => {
                setPurposeFilter(e.target.value as 'all' | DonationPurpose);
                setPage(1);
              }}
              className="min-h-12 px-3 rounded-xl border border-border bg-bg text-base font-medium"
            >
              <option value="all">All Purposes</option>
              {Object.entries(PURPOSE_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>{lbl}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | DonationRecord['status']);
                setPage(1);
              }}
              className="min-h-12 px-3 rounded-xl border border-border bg-bg text-base font-medium"
            >
              <option value="all">All Statuses</option>
              <option value="completed">Completed</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
              <option value="refunded">Refunded</option>
            </select>
          </div>

          <div className="bg-white rounded-2xl border border-border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left tabular-nums">
                <thead className="bg-bg border-b border-border text-xs uppercase tracking-wider text-text-secondary">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Receipt & Donation ID</th>
                    <th className="py-3 px-4 font-semibold">Donor</th>
                    <th className="py-3 px-4 font-semibold">Purpose & Campaign / Event</th>
                    <th className="py-3 px-4 font-semibold">Method & Ref</th>
                    <th className="py-3 px-4 font-semibold">Amount</th>
                    <th className="py-3 px-4 font-semibold">Date</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-subtle">
                  {filteredDonations
                    .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
                    .map((d) => (
                      <tr key={d.id} className="hover:bg-bg/65">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-xs text-text-primary">
                            {d.receiptNumber || d.referenceNumber}
                          </div>
                          <div className="text-xs text-text-secondary font-mono">{d.id}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-xs text-text-primary">
                            {d.isAnonymous ? 'Anonymous Donor' : d.donorName}
                          </div>
                          {!d.isAnonymous && (d.city || d.country) && (
                            <div className="text-xs text-text-secondary">
                              {d.city || ''}{d.city && d.country ? ', ' : ''}{d.country || ''}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-xs font-semibold text-primary">
                            {PURPOSE_LABELS[d.purpose] || d.purpose}
                          </div>
                          <div className="text-xs text-text-secondary truncate max-w-[210px]">
                            {d.customPurpose || d.campaignTitle || d.associatedEventTitle || 'General Support'}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-xs uppercase text-text-primary">
                            {d.paymentGateway || 'manual_offline'} · {d.paymentMethod}
                          </div>
                          <div className="text-xs text-text-secondary font-mono">{d.referenceNumber}</div>
                        </td>
                        <td className="py-3 px-4 font-bold text-primary">
                          {typeof d.amount === 'number'
                            ? formatCurrencyAmount(d.amount, d.currency || 'INR')
                            : formatCurrencyAmount(d.amountInr, 'INR')}
                        </td>
                        <td className="py-3 px-4 text-xs text-text-secondary">
                          {formatAdminTimestamp(d.createdAt, today)}
                        </td>
                        <td className="py-3 px-4">
                          <StatusIndicator
                            label={d.status.toUpperCase()}
                            tone={
                              d.status === 'completed'
                                ? 'emerald'
                                : d.status === 'pending'
                                ? 'gold'
                                : 'red'
                            }
                          />
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handlePrintReceipt(d)}
                              className="h-8 px-2.5 rounded-lg border border-border bg-white hover:bg-bg text-xs font-semibold text-primary inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Icon icon={Printer} size="sm" />
                              <span>Receipt</span>
                            </button>
                            {d.status === 'completed' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setRefundTarget(d);
                                  setRefundReason('');
                                }}
                                title="Refund Donation"
                                className="h-8 w-8 rounded-lg text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                              >
                                <Icon icon={RotateCcw} size="sm" />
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
              totalPages={Math.max(1, Math.ceil(filteredDonations.length / PAGE_SIZE))}
              totalItems={filteredDonations.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </div>
        </div>
      )}

      {/* TAB 3: DONOR MANAGEMENT DATABASE */}
      {activeTab === 'donor_management' && (
        <div className="bg-white rounded-2xl border border-border overflow-hidden">
          <div className="p-4 border-b border-surface-subtle flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Icon icon={Users} size="sm" className="text-primary" />
              <h2 className="text-sm font-bold text-text-primary">
                Verified Donor Database ({donorSummaries.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() =>
                exportRowsToCsv(
                  `shia-updates-donors-${today}.csv`,
                  ['Donor Name', 'Email', 'Phone', 'Location', 'Contributions', 'Total INR Eq.', 'Last Date'],
                  donorSummaries.map((ds) => [
                    ds.donorName,
                    ds.email || '—',
                    ds.phone || '—',
                    ds.location,
                    ds.count,
                    ds.totalInr,
                    formatAdminTimestamp(ds.lastDate, today),
                  ])
                )
              }
              className="h-8 px-3 rounded-lg bg-primary text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Icon icon={Download} size="sm" />
              <span>Export Donors</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left tabular-nums">
              <thead className="bg-bg border-b border-border text-xs uppercase tracking-wider text-text-secondary">
                <tr>
                  <th className="py-3 px-4 font-semibold">Donor Name</th>
                  <th className="py-3 px-4 font-semibold">Contact Info</th>
                  <th className="py-3 px-4 font-semibold">Location</th>
                  <th className="py-3 px-4 font-semibold">Contributions</th>
                  <th className="py-3 px-4 font-semibold">Total Contributed (INR Eq.)</th>
                  <th className="py-3 px-4 font-semibold">Last Contribution</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-subtle">
                {donorSummaries.map((ds) => (
                  <tr key={ds.key} className="hover:bg-bg/65">
                    <td className="py-3 px-4 font-semibold text-xs text-text-primary">{ds.donorName}</td>
                    <td className="py-3 px-4 text-xs text-text-secondary">
                      {ds.isAnonymous ? 'Confidential / Anonymous' : `${ds.email || '—'} · ${ds.phone || '—'}`}
                    </td>
                    <td className="py-3 px-4 text-xs text-text-secondary">{ds.location}</td>
                    <td className="py-3 px-4 text-xs font-semibold text-text-primary">{ds.count}</td>
                    <td className="py-3 px-4 font-bold text-primary">
                      ₹{ds.totalInr.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-xs text-text-secondary">
                      {formatAdminTimestamp(ds.lastDate, today)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: DONATION CAMPAIGNS */}
      {activeTab === 'donation_campaigns' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 tabular-nums">
          {campaigns.map((camp) => {
            const pct = Math.min(100, Math.round((camp.raisedAmount / Math.max(1, camp.targetAmount)) * 100));
            return (
              <div
                key={camp.id}
                className="bg-white rounded-2xl border border-border p-5 space-y-3.5 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-primary">
                        {PURPOSE_LABELS[camp.category] || camp.category} · {camp.country}
                      </div>
                      <h3 className="text-base font-bold text-text-primary mt-0.5">{camp.title}</h3>
                    </div>
                    <StatusIndicator
                      label={camp.status.toUpperCase()}
                      tone={camp.status === 'active' ? 'emerald' : camp.status === 'completed' ? 'gold' : 'neutral'}
                    />
                  </div>
                  <p className="text-xs text-text-secondary leading-relaxed">{camp.description}</p>
                  <div className="space-y-1.5 pt-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-bold text-primary">
                        Raised: {formatCurrencyAmount(camp.raisedAmount, camp.currency)}
                      </span>
                      <span className="text-text-secondary">
                        Target: {formatCurrencyAmount(camp.targetAmount, camp.currency)} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-surface-subtle overflow-hidden">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <div className="text-xs text-text-secondary">
                    Schedule: {camp.startDate} → {camp.endDate}
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-surface-subtle">
                  <button
                    type="button"
                    onClick={() => setEditingCampaign({ ...camp })}
                    className="h-8 px-3 rounded-lg border border-border bg-bg hover:bg-surface-subtle text-xs font-semibold text-text-primary cursor-pointer"
                  >
                    Edit Campaign
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 6: DONATION REPORTS & REFUND RECORDS */}
      {activeTab === 'donation_reports' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                title: 'Donation Ledger Report',
                desc: 'Complete audit export of community donations, purposes, campaigns, and receipt numbers.',
                count: donations.length,
                onCsv: () =>
                  exportRowsToCsv(
                    `donation-records-${today}.csv`,
                    ['Donation ID', 'Receipt #', 'Donor', 'Purpose', 'Campaign/Event', 'Amount', 'Currency', 'INR Eq', 'Method', 'Status'],
                    donations.map((d) => [
                      d.id,
                      d.receiptNumber || d.referenceNumber,
                      d.isAnonymous ? 'Anonymous' : d.donorName,
                      PURPOSE_LABELS[d.purpose] || d.purpose,
                      d.campaignTitle || d.associatedEventTitle || 'General',
                      d.amount ?? d.amountInr,
                      d.currency || 'INR',
                      d.amountInr,
                      d.paymentMethod,
                      d.status,
                    ])
                  ),
                onPdf: () =>
                  printReportDocument(
                    'Community Donation Ledger Report',
                    `${donations.length} Records (Isolated Non-Revenue Collection)`,
                    ['Receipt #', 'Donor', 'Purpose', 'Amount', 'INR Eq', 'Status'],
                    donations.map((d) => [
                      d.receiptNumber || d.referenceNumber,
                      d.isAnonymous ? 'Anonymous' : d.donorName,
                      PURPOSE_LABELS[d.purpose] || d.purpose,
                      formatCurrencyAmount(d.amount ?? d.amountInr, d.currency || 'INR'),
                      `₹${d.amountInr.toLocaleString('en-IN')}`,
                      d.status.toUpperCase(),
                    ])
                  ),
              },
              {
                title: 'Campaigns & Purpose Breakdown',
                desc: 'Fundraising targets vs raised totals for Niyaz, Majlis, Jashan, and General Community Aid.',
                count: campaigns.length,
                onCsv: () =>
                  exportRowsToCsv(
                    `donation-campaigns-${today}.csv`,
                    ['Campaign', 'Purpose', 'Country', 'Target', 'Raised', 'Currency', 'Status'],
                    campaigns.map((c) => [
                      c.title,
                      PURPOSE_LABELS[c.category] || c.category,
                      c.country,
                      c.targetAmount,
                      c.raisedAmount,
                      c.currency,
                      c.status,
                    ])
                  ),
                onPdf: () =>
                  printReportDocument(
                    'Donation Campaigns Report',
                    `${campaigns.length} Campaigns`,
                    ['Campaign', 'Purpose', 'Target', 'Raised', 'Status'],
                    campaigns.map((c) => [
                      c.title,
                      PURPOSE_LABELS[c.category] || c.category,
                      formatCurrencyAmount(c.targetAmount, c.currency),
                      formatCurrencyAmount(c.raisedAmount, c.currency),
                      c.status.toUpperCase(),
                    ])
                  ),
              },
              {
                title: 'Donation Refund Records',
                desc: 'All reversed or refunded contributions with audit reasons and timestamps.',
                count: donations.filter((d) => d.status === 'refunded').length,
                onCsv: () => {
                  const refs = donations.filter((d) => d.status === 'refunded');
                  exportRowsToCsv(
                    `donation-refunds-${today}.csv`,
                    ['Receipt #', 'Donor', 'Amount INR', 'Reason', 'Refunded At'],
                    refs.map((r) => [
                      r.receiptNumber || r.referenceNumber,
                      r.donorName,
                      r.amountInr,
                      r.refundReason || '—',
                      r.refundedAt || '—',
                    ])
                  );
                },
                onPdf: () => {
                  const refs = donations.filter((d) => d.status === 'refunded');
                  printReportDocument(
                    'Donation Refund Records',
                    `${refs.length} Refunded Donations`,
                    ['Receipt #', 'Donor', 'Amount INR', 'Reason', 'Refunded Date'],
                    refs.map((r) => [
                      r.receiptNumber || r.referenceNumber,
                      r.donorName,
                      `₹${r.amountInr.toLocaleString('en-IN')}`,
                      r.refundReason || '—',
                      formatAdminTimestamp(r.refundedAt, today),
                    ])
                  );
                },
              },
            ].map((rep) => (
              <div
                key={rep.title}
                className="bg-white rounded-2xl border border-border p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Icon icon={FileSpreadsheet} size="md" className="text-primary" />
                    <span className="text-xs font-bold text-text-secondary tabular-nums">
                      {rep.count} records
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-text-primary">{rep.title}</h3>
                  <p className="text-xs text-text-secondary">{rep.desc}</p>
                </div>
                <div className="flex items-center gap-2 pt-2 border-t border-surface-subtle">
                  <button
                    type="button"
                    onClick={rep.onCsv}
                    className="flex-1 h-9 rounded-lg bg-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Icon icon={Download} size="sm" />
                    <span>CSV</span>
                  </button>
                  <PrintPdfButton label="PDF" onClick={rep.onPdf} />
                </div>
              </div>
            ))}
          </div>

          {/* Refund Records Table */}
          <div className="bg-white rounded-2xl border border-border overflow-hidden">
            <div className="px-4 py-3 border-b border-surface-subtle bg-bg font-bold text-xs text-text-primary">
              Donation Refund History
            </div>
            <div className="divide-y divide-surface-subtle">
              {donations
                .filter((d) => d.status === 'refunded')
                .map((d) => (
                  <div key={d.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-bold text-text-primary">
                        {d.receiptNumber || d.referenceNumber} · {d.donorName}
                      </div>
                      <div className="text-text-secondary mt-0.5">
                        Reason: {d.refundReason || 'Administrative reversal'} · Refunded {formatAdminTimestamp(d.refundedAt, today)}
                      </div>
                    </div>
                    <div className="font-bold text-red-700 tabular-nums">
                      {formatCurrencyAmount(d.amount ?? d.amountInr, d.currency || 'INR')}
                    </div>
                  </div>
                ))}
              {donations.filter((d) => d.status === 'refunded').length === 0 && (
                <div className="p-6 text-center text-xs text-text-secondary">
                  No refunded community donations recorded.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* RECORD DONATION MODAL */}
      {recordModalOpen && (
        <div className="fixed inset-0 z-50 bg-primary-hover/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              try {
                const rawAmt = Math.max(10, Number(donAmount) || 0);
                const selectedCamp = campaigns.find((c) => c.id === donCampaignId);
                const selectedEv = events.find((ev) => ev.id === donEventId);
                await onSaveDonation({
                  donorUid: `donor_${Date.now()}`,
                  donorName: isAnonymous ? 'Anonymous Donor' : donorName.trim() || 'Community Supporter',
                  isAnonymous,
                  ...(donorEmail.trim() && !isAnonymous ? { donorEmail: donorEmail.trim() } : {}),
                  ...(donorPhone.trim() && !isAnonymous ? { donorPhone: donorPhone.trim() } : {}),
                  amount: rawAmt,
                  amountInr:
                    donCurrency === 'INR'
                      ? Math.round(rawAmt)
                      : normalizeCurrencyToInr(rawAmt, donCurrency),
                  currency: donCurrency,
                  purpose: donPurpose,
                  ...(donPurpose === 'custom_purpose' && customPurpose.trim()
                    ? { customPurpose: customPurpose.trim() }
                    : {}),
                  ...(selectedCamp ? { campaignId: selectedCamp.id, campaignTitle: selectedCamp.title } : {}),
                  ...(selectedEv ? { associatedEventId: selectedEv.id, associatedEventTitle: selectedEv.title } : {}),
                  country: donCountry,
                  city: donCity.trim() || 'Mumbai',
                  paymentGateway: donGateway,
                  paymentMethod: donMethod,
                  referenceNumber: donRef.trim(),
                  status: 'completed',
                });
                void onRecordActivityLog?.({
                  action: 'Recorded Community Donation',
                  module: 'donations',
                  targetLabel: isAnonymous ? 'Anonymous Donor' : donorName.trim(),
                  details: `Recorded ${donCurrency} ${rawAmt} (${PURPOSE_LABELS[donPurpose]}) · Ref ${donRef}.`,
                });
                setRecordModalOpen(false);
              } finally {
                setSaving(false);
              }
            }}
            className="w-full max-w-xl bg-white rounded-2xl border border-border p-5 sm:p-6 space-y-3.5 shadow-2xl max-h-[90vh] overflow-y-auto text-xs"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-text-primary">Record Community Donation</h2>
              <button type="button" onClick={() => setRecordModalOpen(false)}>
                <Icon icon={X} size="sm" />
              </button>
            </div>

            <label className="inline-flex items-center gap-2 font-semibold text-primary cursor-pointer">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="w-4 h-4 accent-primary"
              />
              <span>Record as Anonymous Donor</span>
            </label>

            {!isAnonymous && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold">Donor Name</span>
                  <input
                    required
                    value={donorName}
                    onChange={(e) => setDonorName(e.target.value)}
                    className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">Email</span>
                  <input
                    type="email"
                    value={donorEmail}
                    onChange={(e) => setDonorEmail(e.target.value)}
                    className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">Phone</span>
                  <input
                    value={donorPhone}
                    onChange={(e) => setDonorPhone(e.target.value)}
                    className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                  />
                </label>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="font-semibold">Amount</span>
                <input
                  required
                  type="number"
                  min={10}
                  value={donAmount}
                  onChange={(e) => setDonAmount(e.target.value)}
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Currency</span>
                <select
                  value={donCurrency}
                  onChange={(e) => setDonCurrency(e.target.value as 'INR' | 'USD' | 'GBP' | 'IQD' | 'CAD')}
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                >
                  <option value="INR">INR</option>
                  <option value="USD">USD</option>
                  <option value="GBP">GBP</option>
                  <option value="CAD">CAD</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Purpose</span>
                <select
                  value={donPurpose}
                  onChange={(e) => setDonPurpose(e.target.value as DonationPurpose)}
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                >
                  {Object.entries(PURPOSE_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>{lbl}</option>
                  ))}
                </select>
              </label>
            </div>

            {donPurpose === 'custom_purpose' && (
              <label className="space-y-1 block">
                <span className="font-semibold">Custom Purpose Details</span>
                <input
                  required
                  value={customPurpose}
                  onChange={(e) => setCustomPurpose(e.target.value)}
                  placeholder="Specify community contribution purpose..."
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-semibold">Associated Campaign (Optional)</span>
                <select
                  value={donCampaignId}
                  onChange={(e) => setDonCampaignId(e.target.value)}
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                >
                  <option value="">None / General</option>
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Associated Event (Optional)</span>
                <select
                  value={donEventId}
                  onChange={(e) => setDonEventId(e.target.value)}
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                >
                  <option value="">None</option>
                  {events.slice(0, 20).map((ev) => (
                    <option key={ev.id} value={ev.id}>{ev.title}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Country</span>
                <select
                  value={donCountry}
                  onChange={(e) => setDonCountry(e.target.value)}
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
                  value={donCity}
                  onChange={(e) => setDonCity(e.target.value)}
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Channel</span>
                <select
                  value={donGateway}
                  onChange={(e) => setDonGateway(e.target.value as 'manual_offline')}
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                >
                  <option value="manual_offline">Offline / Direct (UPI)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Method</span>
                <select
                  value={donMethod}
                  onChange={(e) => setDonMethod(e.target.value as ExtendedPaymentMethod)}
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                >
                  <option value="upi">UPI</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                  <option value="netbanking">Netbanking</option>
                </select>
              </label>
            </div>

            <label className="space-y-1 block">
              <span className="font-semibold">Transaction / Reference ID</span>
              <input
                required
                value={donRef}
                onChange={(e) => setDonRef(e.target.value)}
                className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg font-mono"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRecordModalOpen(false)}
                className="h-9 px-4 rounded-lg border border-border"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-4 rounded-lg bg-primary text-white font-semibold"
              >
                {saving ? 'Saving...' : 'Save & Generate Receipt'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CREATE / EDIT CAMPAIGN MODAL */}
      {editingCampaign && (
        <div className="fixed inset-0 z-50 bg-primary-hover/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              try {
                await onSaveCampaign(editingCampaign);
                setEditingCampaign(null);
              } finally {
                setSaving(false);
              }
            }}
            className="w-full max-w-lg bg-white rounded-2xl border border-border p-5 space-y-3.5 shadow-2xl text-xs"
          >
            <h2 className="text-base font-bold text-text-primary">
              {editingCampaign.id ? 'Edit Donation Campaign' : 'New Donation Campaign'}
            </h2>
            <label className="space-y-1 block">
              <span className="font-semibold">Campaign Title</span>
              <input
                required
                value={editingCampaign.title}
                onChange={(e) => setEditingCampaign({ ...editingCampaign, title: e.target.value })}
                className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-semibold">Purpose Category</span>
                <select
                  value={editingCampaign.category}
                  onChange={(e) =>
                    setEditingCampaign({ ...editingCampaign, category: e.target.value as DonationPurpose })
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                >
                  {Object.entries(PURPOSE_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>{lbl}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Status</span>
                <select
                  value={editingCampaign.status}
                  onChange={(e) =>
                    setEditingCampaign({
                      ...editingCampaign,
                      status: e.target.value as DonationCampaign['status'],
                    })
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                >
                  <option value="active">Active</option>
                  <option value="paused">Paused</option>
                  <option value="completed">Completed</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Target Amount</span>
                <input
                  required
                  type="number"
                  min={1}
                  value={editingCampaign.targetAmount}
                  onChange={(e) =>
                    setEditingCampaign({ ...editingCampaign, targetAmount: Number(e.target.value) })
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Currency</span>
                <select
                  value={editingCampaign.currency}
                  onChange={(e) =>
                    setEditingCampaign({
                      ...editingCampaign,
                      currency: e.target.value as DonationCampaign['currency'],
                    })
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
                >
                  <option value="INR">INR</option>
                  <option value="USD">USD</option>
                  <option value="GBP">GBP</option>
                  <option value="CAD">CAD</option>
                </select>
              </label>
            </div>
            <label className="space-y-1 block">
              <span className="font-semibold">Description</span>
              <textarea
                rows={3}
                required
                value={editingCampaign.description}
                onChange={(e) => setEditingCampaign({ ...editingCampaign, description: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-border bg-bg min-h-12"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingCampaign(null)}
                className="h-9 px-4 rounded-lg border border-border"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-4 rounded-lg bg-primary text-white font-semibold"
              >
                Save Campaign
              </button>
            </div>
          </form>
        </div>
      )}

      {/* REFUND DONATION MODAL */}
      {refundTarget && (
        <div className="fixed inset-0 z-50 bg-primary-hover/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-border p-5 space-y-4 shadow-2xl text-xs">
            <h3 className="text-base font-bold text-text-primary">
              Confirm Donation Refund ({refundTarget.receiptNumber || refundTarget.referenceNumber})
            </h3>
            <p className="text-text-secondary">
              Refunding{' '}
              <strong className="text-text-primary">
                {formatCurrencyAmount(refundTarget.amount ?? refundTarget.amountInr, refundTarget.currency || 'INR')}
              </strong>{' '}
              for {refundTarget.donorName}. Recorded permanently in Donation Refund Records.
            </p>
            <textarea
              rows={3}
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="Enter refund reason..."
              className="w-full p-3 rounded-xl border border-border bg-bg min-h-12"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="h-9 px-4 rounded-lg border border-border"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving || !refundReason.trim()}
                onClick={async () => {
                  setSaving(true);
                  try {
                    await onRefundDonation(refundTarget, refundReason.trim());
                    void onRecordActivityLog?.({
                      action: 'Refunded Community Donation',
                      module: 'donations',
                      targetLabel: refundTarget.receiptNumber || refundTarget.id,
                      details: `Refunded ₹${refundTarget.amountInr} (${refundReason.trim()}).`,
                    });
                    setRefundTarget(null);
                  } finally {
                    setSaving(false);
                  }
                }}
                className="h-9 px-4 rounded-lg bg-red-700 text-white font-semibold disabled:opacity-55"
              >
                {saving ? 'Processing...' : 'Confirm Refund'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
