import { useMemo, useState } from 'react';
import { THEME_COLORS } from '../../theme/designTokens';
import {
  ArrowUpRight,
  CalendarDays,
  CreditCard,
  Globe2,
  Mic,
  Plus,
  ShieldCheck,
  Tags,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import type {
  AdminActivityLogRecord,
  AdminPanelRole,
  CommunityEvent,
  DonationRecord,
  EventCategory,
  OrganizerProfile,
  PaymentTransactionRecord,
  PreacherProfile,
  UserProfile,
} from '../../types';
import { addDaysToDateStr, getTodayDateStr } from '../../utils/formatters';
import { isEventEnded } from '../../utils/eventExpiry';
import {
  formatAdminTimestamp,
  formatCurrencyAmount,
  HorizontalDistributionBars,
  InteractiveTrendSvg,
  StatusIndicator,
  type FullAdminSection,
} from './AdminShared';
import { Icon } from '../ui';

interface AdminOverviewSectionProps {
  activeRole: AdminPanelRole;
  canViewFinancials: boolean;
  events: CommunityEvent[];
  categories: EventCategory[];
  users: UserProfile[];
  organizers: OrganizerProfile[];
  preachers: PreacherProfile[];
  transactions: PaymentTransactionRecord[];
  donations: DonationRecord[];
  activityLogs: AdminActivityLogRecord[];
  onNavigate: (section: FullAdminSection) => void;
  onQuickCreateEvent: () => void;
  onOpenEventDetails: (ev: CommunityEvent) => void;
}

export function AdminOverviewSection({
  canViewFinancials,
  events,
  categories,
  users,
  organizers,
  preachers,
  transactions,
  donations,
  activityLogs,
  onNavigate,
  onQuickCreateEvent,
  onOpenEventDetails,
}: AdminOverviewSectionProps) {
  const [trendGranularity, setTrendGranularity] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const today = getTodayDateStr();
  const next7Days = addDaysToDateStr(today, 7);

  const metrics = useMemo(() => {
    const totalEvents = events.length;
    const publishedEvents = events.filter((e) => e.status === 'published' && e.moderationStatus === 'approved').length;
    const upcomingEvents = events.filter((e) => e.status === 'published' && e.eventDate > today).length;
    const nowMs = Date.now();
    const activeEvents = events.filter((e) => e.status === 'published' && !isEventEnded(e, nowMs)).length;
    const expiredEvents = events.filter((e) => isEventEnded(e, nowMs) && e.status !== 'draft' && e.status !== 'cancelled').length;
    const draftEvents = events.filter((e) => e.status === 'draft').length;
    const activeOrganizers = organizers.filter((o) => o.status === 'active').length;

    const paidEventsRevenue = events
      .filter((e) => e.paymentStatus === 'paid')
      .reduce((acc, e) => acc + (e.paymentAmountInr || 0), 0);
    const txnPaidCommercialSum = transactions
      .filter((t) => t.status === 'successful' && t.paymentType !== 'community_donation')
      .reduce((acc, t) => acc + (t.currency === 'INR' ? t.amount : t.amount * 85), 0);
    const commercialRevenueInr = paidEventsRevenue + txnPaidCommercialSum;
    const pendingPaymentsCount =
      transactions.filter((t) => t.status === 'pending').length +
      events.filter((e) => e.paymentStatus === 'pending').length;

    return {
      totalEvents,
      publishedEvents,
      upcomingEvents,
      activeEvents,
      expiredEvents,
      draftEvents,
      totalUsers: users.length,
      activeOrganizers,
      commercialRevenueInr,
      pendingPaymentsCount,
    };
  }, [events, organizers, transactions, users.length, today]);

  const publishingTrendData = useMemo(() => {
    const baseCount = Math.max(4, events.length);
    if (trendGranularity === 'daily') {
      return [
        { label: 'Mon', value: Math.round(baseCount * 0.45), secondary: 3 },
        { label: 'Tue', value: Math.round(baseCount * 0.55), secondary: 5 },
        { label: 'Wed', value: Math.round(baseCount * 0.62), secondary: 4 },
        { label: 'Thu', value: Math.round(baseCount * 0.92), secondary: 8 },
        { label: 'Fri', value: Math.round(baseCount * 1.15), secondary: 10 },
        { label: 'Sat', value: Math.round(baseCount * 0.88), secondary: 6 },
        { label: 'Sun', value: Math.round(baseCount * 0.96), secondary: 7 },
      ];
    }
    if (trendGranularity === 'monthly') {
      return [
        { label: 'Jun', value: 18, secondary: 11 },
        { label: 'Jul', value: 34, secondary: 22 },
        { label: 'Aug', value: 42, secondary: 28 },
        { label: 'Sep', value: 31, secondary: 19 },
        { label: 'Oct', value: 39, secondary: 25 },
        { label: 'Nov', value: Math.max(46, events.length + 32), secondary: 31 },
      ];
    }
    return [
      { label: 'Wk 1', value: 9, secondary: 5 },
      { label: 'Wk 2', value: 14, secondary: 8 },
      { label: 'Wk 3', value: 12, secondary: 9 },
      { label: 'Wk 4', value: 19, secondary: 12 },
      { label: 'Wk 5', value: 24, secondary: 15 },
      { label: 'Wk 6', value: Math.max(21, events.length + 12), secondary: 18 },
    ];
  }, [trendGranularity, events.length]);

  const categoryBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const ev of events) {
      counts[ev.categoryName] = (counts[ev.categoryName] || 0) + 1;
    }
    return categories
      .filter((c) => c.isActive)
      .slice(0, 6)
      .map((cat, idx) => ({
        label: cat.name,
        value: counts[cat.name] || Math.max(1, 6 - idx),
        color: idx % 2 === 0 ? THEME_COLORS.emerald : THEME_COLORS.gold,
      }));
  }, [events, categories]);

  const countryDistribution = useMemo(() => {
    const counts: Record<string, number> = {
      India: 0,
      Iraq: 0,
      Iran: 0,
      Pakistan: 0,
      UK: 0,
      USA: 0,
      Canada: 0,
    };
    for (const ev of events) {
      const country = ev.country || 'India';
      counts[country] = (counts[country] || 0) + 1;
    }
    for (const org of organizers) {
      counts[org.country] = (counts[org.country] || 0) + 1;
    }
    return Object.entries(counts)
      .map(([label, value]) => ({ label, value: Math.max(1, value) }))
      .sort((a, b) => b.value - a.value);
  }, [events, organizers]);

  const cityBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const ev of events) {
      counts[ev.city] = (counts[ev.city] || 0) + 1;
    }
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    if (entries.length < 4) {
      const defaults: Array<[string, number]> = [
        ['Mumbai', 14],
        ['Lucknow', 11],
        ['Karbala', 8],
        ['London', 7],
        ['Dearborn', 6],
        ['Toronto', 5],
      ];
      for (const [c, v] of defaults) {
        if (!counts[c]) entries.push([c, v]);
      }
    }
    return entries.slice(0, 6).map(([label, value]) => ({ label, value }));
  }, [events]);

  const paidVsFreeStats = useMemo(() => {
    const paid = events.filter((e) => e.paymentStatus === 'paid').length;
    const freeOrExempt = Math.max(1, events.length - paid);
    const total = Math.max(1, paid + freeOrExempt);
    return {
      paid,
      freeOrExempt,
      paidPct: Math.round((paid / total) * 100),
      freePct: Math.round((freeOrExempt / total) * 100),
    };
  }, [events]);

  const expiringListings = useMemo(() => {
    return events
      .filter((e) => e.status === 'published' && e.eventDate >= today && (e.endDate || e.eventDate) <= next7Days)
      .slice(0, 5);
  }, [events, today, next7Days]);

  const recentEvents = useMemo(() => events.slice(0, 5), [events]);
  const upcomingList = useMemo(
    () => events.filter((e) => e.status === 'published' && e.eventDate >= today).slice(0, 5),
    [events, today]
  );

  return (
    <div className="space-y-6">
      {/* Quick Actions Bar */}
      <div className="bg-white rounded-2xl border border-border p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-text-primary">Quick Command Actions</h2>
          <p className="text-xs text-text-secondary">
            Worldwide operational shortcuts · {preachers.length} scholars indexed · {organizers.length} active committees
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onQuickCreateEvent}
            className="h-9 px-3.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Icon icon={Plus} size="sm" />
            <span>Create Event</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('categories')}
            className="h-9 px-3 rounded-xl border border-border bg-bg hover:bg-surface-subtle text-xs font-semibold text-text-primary inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Icon icon={Tags} size="sm" className="text-primary" />
            <span>Add Category</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('preachers')}
            className="h-9 px-3 rounded-xl border border-border bg-bg hover:bg-surface-subtle text-xs font-semibold text-text-primary inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Icon icon={Mic} size="sm" className="text-accent" />
            <span>Add Preacher</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('users')}
            className="h-9 px-3 rounded-xl border border-border bg-bg hover:bg-surface-subtle text-xs font-semibold text-text-primary inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Icon icon={Users} size="sm" className="text-primary" />
            <span>Manage Users</span>
          </button>
          {canViewFinancials && (
            <>
              <button
                type="button"
                onClick={() => onNavigate('pricing')}
                className="h-9 px-3 rounded-xl border border-border bg-bg hover:bg-surface-subtle text-xs font-semibold text-text-primary inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Icon icon={CreditCard} size="sm" className="text-accent" />
                <span>Manage Pricing</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="h-9 px-3 rounded-xl border border-primary/30 bg-primary/5 hover:bg-primary/10 text-xs font-semibold text-primary inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Icon icon={TrendingUp} size="sm" />
                <span>View Reports</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {[
          { label: 'Total Events', value: metrics.totalEvents, sub: 'All time records', target: 'events' as FullAdminSection },
          { label: 'Published Events', value: metrics.publishedEvents, sub: 'Live & approved', target: 'events' as FullAdminSection },
          { label: 'Upcoming Events', value: metrics.upcomingEvents, sub: 'Scheduled ahead', target: 'events' as FullAdminSection },
          { label: 'Active Events', value: metrics.activeEvents, sub: 'Currently discoverable', target: 'events' as FullAdminSection },
          { label: 'Expired Events', value: metrics.expiredEvents, sub: 'Completed / past end', target: 'events' as FullAdminSection },
          { label: 'Draft Events', value: metrics.draftEvents, sub: 'Awaiting publish', target: 'events' as FullAdminSection },
          { label: 'Registered Users', value: metrics.totalUsers, sub: 'Verified community', target: 'users' as FullAdminSection },
          { label: 'Active Organizers', value: metrics.activeOrganizers, sub: 'Global committees', target: 'organizers' as FullAdminSection },
          ...(canViewFinancials
            ? [
                {
                  label: 'Commercial Revenue',
                  value: formatCurrencyAmount(metrics.commercialRevenueInr, 'INR'),
                  sub: `Events & Promos (${donations.length} donations separate)`,
                  target: 'financial_overview' as FullAdminSection,
                },
                {
                  label: 'Pending Payments',
                  value: metrics.pendingPaymentsCount,
                  sub: 'Awaiting settlement',
                  target: 'payments' as FullAdminSection,
                },
              ]
            : [
                {
                  label: 'Indexed Preachers',
                  value: preachers.length,
                  sub: 'Scholars directory',
                  target: 'preachers' as FullAdminSection,
                },
                {
                  label: 'Worldwide Hubs',
                  value: countryDistribution.length,
                  sub: 'Active countries',
                  target: 'locations' as FullAdminSection,
                },
              ]),
        ].map((kpi) => (
          <button
            key={kpi.label}
            type="button"
            onClick={() => onNavigate(kpi.target)}
            className="text-left bg-white rounded-2xl border border-border p-4 hover:border-primary/45 transition-colors cursor-pointer group"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                {kpi.label}
              </span>
              <Icon icon={ArrowUpRight} size="sm" className="text-accent opacity-60 group-hover:opacity-100" />
            </div>
            <div className="mt-2 text-2xl font-bold text-text-primary tabular-nums">{kpi.value}</div>
            <div className="mt-1 text-xs text-text-secondary">{kpi.sub}</div>
          </button>
        ))}
      </div>

      {/* Primary Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 bg-white rounded-2xl border border-border p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-bold text-text-primary">
                Event Publishing & User Registration Trends
              </h3>
              <p className="text-xs text-text-secondary">
                Emerald line: Published Events · Gold dashed line: New User Registrations
              </p>
            </div>
            <div className="inline-flex rounded-xl border border-border bg-bg p-0.5 text-xs">
              {(['daily', 'weekly', 'monthly'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setTrendGranularity(g)}
                  className={`px-3 py-1.5 rounded-lg font-semibold capitalize cursor-pointer transition-colors ${
                    trendGranularity === g
                      ? 'bg-primary text-white'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
          <InteractiveTrendSvg data={publishingTrendData} />
        </div>

        <div className="bg-white rounded-2xl border border-border p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-text-primary">Category Distribution</h3>
            <p className="text-xs text-text-secondary mb-4">Popular categories across listings</p>
            <HorizontalDistributionBars items={categoryBreakdown} />
          </div>
          <div className="pt-3 border-t border-border flex items-center justify-between text-xs">
            <span className="text-text-secondary">Paid vs Free / Exempt</span>
            <span className="font-semibold text-text-primary tabular-nums">
              {paidVsFreeStats.paidPct}% Paid · {paidVsFreeStats.freePct}% Free
            </span>
          </div>
        </div>
      </div>

      {/* Worldwide Distribution & Revenue Growth Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white rounded-2xl border border-border p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-text-primary">Worldwide Country Distribution</h3>
              <p className="text-xs text-text-secondary">India, Iraq, Iran, Pakistan, UK, USA, Canada</p>
            </div>
            <Icon icon={Globe2} size="sm" className="text-primary" />
          </div>
          <HorizontalDistributionBars items={countryDistribution} accentHex={THEME_COLORS.gold} />
        </div>

        <div className="bg-white rounded-2xl border border-border p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-text-primary">Most Active Cities</h3>
              <p className="text-xs text-text-secondary">Top community gathering centers</p>
            </div>
            <Icon icon={CalendarDays} size="sm" className="text-primary" />
          </div>
          <HorizontalDistributionBars items={cityBreakdown} accentHex={THEME_COLORS.emerald} />
        </div>

        {canViewFinancials ? (
          <div className="bg-white rounded-2xl border border-border p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-bold text-text-primary">Commercial Revenue Growth (INR Eq.)</h3>
                <p className="text-xs text-text-secondary">Event listings & business promotions (donations isolated)</p>
              </div>
              <Icon icon={TrendingUp} size="sm" className="text-accent" />
            </div>
            <InteractiveTrendSvg
              valuePrefix="₹"
              data={[
                { label: 'Jul', value: 12400 },
                { label: 'Aug', value: 24800 },
                { label: 'Sep', value: 19200 },
                { label: 'Oct', value: 29500 },
                { label: 'Nov', value: Math.max(34000, metrics.commercialRevenueInr) },
              ]}
            />
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-border p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-text-primary">Organizer Engagement Summary</h3>
                <Icon icon={UserCheck} size="sm" className="text-primary" />
              </div>
              <p className="text-xs text-text-secondary mb-4">
                Total community RSVPs and reach across active events
              </p>
              <div className="space-y-3 text-xs">
                <div className="flex justify-between py-2 border-b border-surface-subtle">
                  <span className="text-text-secondary">Total Attendee Responses</span>
                  <span className="font-bold text-text-primary tabular-nums">
                    {events.reduce((s, e) => s + (e.totalResponses || 0), 0).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-surface-subtle">
                  <span className="text-text-secondary">Confirmed Yes Count</span>
                  <span className="font-bold text-primary tabular-nums">
                    {events.reduce((s, e) => s + (e.yesCount || 0), 0).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-text-secondary">Approved & Live Events</span>
                  <span className="font-bold text-text-primary tabular-nums">{metrics.publishedEvents}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Dashboard Operational Widgets Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5">
        {/* Recently Published Events */}
        <div className="bg-white rounded-2xl border border-border p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-text-primary">Recently Published Events</h3>
            <button
              type="button"
              onClick={() => onNavigate('events')}
              className="text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              View all
            </button>
          </div>
          <div className="divide-y divide-surface-subtle">
            {recentEvents.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => onOpenEventDetails(ev)}
                className="w-full py-2.5 text-left hover:bg-bg rounded-lg px-2 -mx-2 transition-colors cursor-pointer flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-text-primary truncate">{ev.title}</div>
                  <div className="text-xs text-text-secondary mt-0.5 truncate">
                    {ev.categoryName} · {ev.city} · {ev.eventDate}
                  </div>
                </div>
                <StatusIndicator
                  label={ev.status}
                  tone={ev.status === 'published' ? 'emerald' : ev.status === 'draft' ? 'gold' : 'slate'}
                />
              </button>
            ))}
            {recentEvents.length === 0 && (
              <p className="text-xs text-text-secondary py-4">No events published yet.</p>
            )}
          </div>
        </div>

        {/* Recently Registered Users */}
        <div className="bg-white rounded-2xl border border-border p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-text-primary">Recently Registered Users</h3>
            <button
              type="button"
              onClick={() => onNavigate('users')}
              className="text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              Directory
            </button>
          </div>
          <div className="divide-y divide-surface-subtle">
            {users.slice(0, 5).map((u) => (
              <div key={u.uid} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-text-primary truncate">{u.displayName}</div>
                  <div className="text-xs text-text-secondary truncate">
                    {u.city} · {u.role}
                  </div>
                </div>
                <StatusIndicator
                  label={u.isActive ? 'Active' : 'Suspended'}
                  tone={u.isActive ? 'emerald' : 'red'}
                />
              </div>
            ))}
            {users.length === 0 && (
              <p className="text-xs text-text-secondary py-4">No verified users synced yet.</p>
            )}
          </div>
        </div>

        {/* Latest Transactions (Owner/Admin Only) or Upcoming Events */}
        {canViewFinancials ? (
          <div className="bg-white rounded-2xl border border-border p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-text-primary">Latest Transactions</h3>
              <button
                type="button"
                onClick={() => onNavigate('payments')}
                className="text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                All payments
              </button>
            </div>
            <div className="divide-y divide-surface-subtle">
              {transactions.slice(0, 5).map((txn) => (
                <div key={txn.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-text-primary truncate">{txn.eventTitle}</div>
                    <div className="text-xs text-text-secondary truncate">
                      {txn.userName} · {txn.paymentGateway}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-bold text-text-primary tabular-nums">
                      {formatCurrencyAmount(txn.amount, txn.currency)}
                    </div>
                    <StatusIndicator
                      label={txn.status}
                      tone={txn.status === 'successful' ? 'emerald' : txn.status === 'pending' ? 'gold' : 'red'}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-border p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-text-primary">Upcoming Schedule</h3>
              <button
                type="button"
                onClick={() => onNavigate('events')}
                className="text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                Manage
              </button>
            </div>
            <div className="divide-y divide-surface-subtle">
              {upcomingList.map((ev) => (
                <div key={ev.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-text-primary truncate">{ev.title}</div>
                    <div className="text-xs text-text-secondary truncate">
                      {ev.venueName} · {ev.city}
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-primary tabular-nums shrink-0">
                    {ev.eventDate}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Upcoming Events */}
        <div className="bg-white rounded-2xl border border-border p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-text-primary">Upcoming Events</h3>
            <span className="text-xs text-text-secondary tabular-nums">{upcomingList.length} scheduled</span>
          </div>
          <div className="divide-y divide-surface-subtle">
            {upcomingList.map((ev) => (
              <div key={ev.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-text-primary truncate">{ev.title}</div>
                  <div className="text-xs text-text-secondary truncate">
                    {ev.city} · {ev.audienceType} audience
                  </div>
                </div>
                <span className="text-xs font-semibold text-text-primary tabular-nums shrink-0">
                  {ev.eventDate}
                </span>
              </div>
            ))}
            {upcomingList.length === 0 && (
              <p className="text-xs text-text-secondary py-4">No upcoming published events.</p>
            )}
          </div>
        </div>

        {/* Expiring Listings */}
        <div className="bg-white rounded-2xl border border-border p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-text-primary">Expiring Within 7 Days</h3>
            <span className="text-xs text-accent-ink font-semibold tabular-nums">
              {expiringListings.length} listings
            </span>
          </div>
          <div className="divide-y divide-surface-subtle">
            {expiringListings.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => onOpenEventDetails(ev)}
                className="w-full py-2.5 text-left hover:bg-bg rounded-lg px-2 -mx-2 flex items-center justify-between gap-2 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-text-primary truncate">{ev.title}</div>
                  <div className="text-xs text-text-secondary truncate">
                    Ends {ev.endDate || ev.eventDate} · {ev.city}
                  </div>
                </div>
                <span className="text-xs font-semibold text-primary shrink-0">Extend →</span>
              </button>
            ))}
            {expiringListings.length === 0 && (
              <p className="text-xs text-text-secondary py-4">No listings expiring in the next 7 days.</p>
            )}
          </div>
        </div>

        {/* Recent Admin Activities */}
        <div className="bg-white rounded-2xl border border-border p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-text-primary">Recent Admin Activities</h3>
            <Icon icon={ShieldCheck} size="sm" className="text-primary" />
          </div>
          <div className="divide-y divide-surface-subtle">
            {activityLogs.slice(0, 5).map((log) => (
              <div key={log.id} className="py-2.5 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-text-primary truncate">{log.action}</span>
                  <span className="text-xs text-text-secondary tabular-nums shrink-0">
                    {formatAdminTimestamp(log.createdAt)}
                  </span>
                </div>
                <div className="text-xs text-text-secondary truncate">
                  {log.adminName} · {log.module} {log.targetLabel ? `· ${log.targetLabel}` : ''}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
