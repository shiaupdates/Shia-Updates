import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  EyeOff,
  Flag,
  MapPin,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import type {
  CommunityEvent,
  InteqalAnnouncement,
  ListingReport,
  ReportReason,
} from '../../types';
import { getReportReasonLabel } from '../ReportListingModal';
import { DeleteConfirmationDialog } from '../DeleteConfirmationDialog';
import { formatAdminTimestamp } from './AdminShared';
import { Icon } from '../ui';

interface AdminReportsSectionProps {
  reports: ListingReport[];
  events: CommunityEvent[];
  inteqalAnnouncements: InteqalAnnouncement[];
  onResolveReport: (input: {
    targetType: 'event' | 'inteqal';
    targetId: string;
    action: 'hide' | 'delete' | 'dismiss';
    resolutionNote?: string;
  }) => Promise<void>;
  onOpenEvent?: (ev: CommunityEvent) => void;
}

interface GroupedReportItem {
  key: string;
  targetType: 'event' | 'inteqal';
  targetId: string;
  targetTitle: string;
  targetCity?: string;
  reports: ListingReport[];
  openReportsCount: number;
  latestCreatedAt: unknown;
  reasonCounts: Partial<Record<ReportReason, number>>;
  eventRecord?: CommunityEvent;
  inteqalRecord?: InteqalAnnouncement;
}

export function AdminReportsSection({
  reports,
  events,
  inteqalAnnouncements,
  onResolveReport,
  onOpenEvent,
}: AdminReportsSectionProps) {
  const [filterTab, setFilterTab] = useState<'open' | 'resolved' | 'all'>('open');
  const [searchQuery, setSearchQuery] = useState('');
  const [noteByKey, setNoteByKey] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmDeleteGroup, setConfirmDeleteGroup] = useState<GroupedReportItem | null>(null);

  const eventMap = useMemo(() => {
    const map = new Map<string, CommunityEvent>();
    for (const ev of events) map.set(ev.id, ev);
    return map;
  }, [events]);

  const inteqalMap = useMemo(() => {
    const map = new Map<string, InteqalAnnouncement>();
    for (const iq of inteqalAnnouncements) map.set(iq.id, iq);
    return map;
  }, [inteqalAnnouncements]);

  const groupedReports = useMemo(() => {
    const byKey = new Map<string, GroupedReportItem>();

    for (const rep of reports) {
      const key = `${rep.targetType}:${rep.targetId}`;
      const existing = byKey.get(key);
      const eventRecord = rep.targetType === 'event' ? eventMap.get(rep.targetId) : undefined;
      const inteqalRecord = rep.targetType === 'inteqal' ? inteqalMap.get(rep.targetId) : undefined;
      if (!existing) {
        byKey.set(key, {
          key,
          targetType: rep.targetType,
          targetId: rep.targetId,
          targetTitle:
            eventRecord?.title || inteqalRecord?.deceasedName || rep.targetTitle || 'Reported Listing',
          targetCity: eventRecord?.city || inteqalRecord?.city || rep.targetCity,
          reports: [rep],
          openReportsCount: rep.status === 'open' ? 1 : 0,
          latestCreatedAt: rep.createdAt,
          reasonCounts: { [rep.reason]: 1 },
          eventRecord,
          inteqalRecord,
        });
      } else {
        existing.reports.push(rep);
        if (rep.status === 'open') existing.openReportsCount += 1;
        existing.reasonCounts[rep.reason] = (existing.reasonCounts[rep.reason] ?? 0) + 1;
      }
    }

    return Array.from(byKey.values()).sort((a, b) => {
      if (b.openReportsCount !== a.openReportsCount) {
        return b.openReportsCount - a.openReportsCount;
      }
      return b.reports.length - a.reports.length;
    });
  }, [reports, eventMap, inteqalMap]);

  const stats = useMemo(() => {
    let openGroups = 0;
    let autoFlaggedGroups = 0;
    let resolvedGroups = 0;
    for (const g of groupedReports) {
      if (g.openReportsCount > 0) {
        openGroups += 1;
        const targetCount =
          g.eventRecord?.reportCount ?? g.inteqalRecord?.reportCount ?? g.openReportsCount;
        if (g.openReportsCount >= 3 || targetCount >= 3) {
          autoFlaggedGroups += 1;
        }
      } else {
        resolvedGroups += 1;
      }
    }
    return { openGroups, autoFlaggedGroups, resolvedGroups };
  }, [groupedReports]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return groupedReports.filter((g) => {
      if (filterTab === 'open' && g.openReportsCount === 0) return false;
      if (filterTab === 'resolved' && g.openReportsCount > 0) return false;
      if (!q) return true;
      const hay = `${g.targetTitle} ${g.targetCity || ''} ${g.reports
        .map((r) => `${r.reason} ${r.details || ''} ${r.reporterName || ''}`)
        .join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [groupedReports, filterTab, searchQuery]);

  const handleAction = async (
    group: GroupedReportItem,
    action: 'hide' | 'delete' | 'dismiss'
  ) => {
    setActionError(null);
    setBusyKey(group.key);
    try {
      await onResolveReport({
        targetType: group.targetType,
        targetId: group.targetId,
        action,
        resolutionNote: noteByKey[group.key]?.trim() || undefined,
      });
      setConfirmDeleteGroup(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to resolve report.');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-text-primary flex items-center gap-2">
            <Icon icon={Flag} size="md" className="text-red-700" />
            <span>Reported Listings</span>
          </h1>
          <p className="text-xs text-text-secondary mt-0.5">
            Listings receiving 3 or more reports are automatically pulled into pending review.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-border p-4 shadow-xs">
          <div className="text-xs font-semibold text-text-secondary">Open Report Cases</div>
          <div className="text-2xl font-bold text-red-700 tabular-nums mt-1">
            {stats.openGroups}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-amber-300/70 p-4 shadow-xs">
          <div className="text-xs font-semibold text-amber-800">3+ Reports Auto-Review</div>
          <div className="text-2xl font-bold text-amber-900 tabular-nums mt-1">
            {stats.autoFlaggedGroups}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-border p-4 shadow-xs">
          <div className="text-xs font-semibold text-text-secondary">Resolved / Dismissed</div>
          <div className="text-2xl font-bold text-primary tabular-nums mt-1">
            {stats.resolvedGroups}
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-border p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'open', label: `Open (${stats.openGroups})` },
              { id: 'resolved', label: `Resolved (${stats.resolvedGroups})` },
              { id: 'all', label: `All (${groupedReports.length})` },
            ] as const
          ).map((tab) => {
            const active = filterTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterTab(tab.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                  active
                    ? 'bg-primary text-white'
                    : 'bg-bg text-text-primary border border-border hover:border-primary'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search reported listing, city, reason..."
          className="w-full sm:w-64 min-h-12 px-3 rounded-xl border border-border bg-bg text-base text-text-primary focus:outline-none focus:border-primary"
        />
      </div>

      {actionError && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800"
        >
          {actionError}
        </div>
      )}

      {filteredGroups.length === 0 ? (
        <div className="bg-white rounded-2xl border border-border p-10 text-center space-y-2">
          <Icon icon={CheckCircle2} size="lg" className="text-primary mx-auto opacity-75" />
          <div className="text-sm font-semibold text-text-primary">
            {filterTab === 'open' ? 'No open reports pending review' : 'No matching reports found'}
          </div>
          <p className="text-xs text-text-secondary">
            Community reports submitted from listing detail pages appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredGroups.map((group) => {
            const isBusy = busyKey === group.key;
            const liveCount =
              group.eventRecord?.reportCount ??
              group.inteqalRecord?.reportCount ??
              group.openReportsCount;
            const isAutoReview = group.openReportsCount >= 3 || liveCount >= 3;
            const targetExists = Boolean(group.eventRecord || group.inteqalRecord);

            const statusBadge = !targetExists
              ? { label: 'Deleted', cls: 'bg-slate-100 text-slate-700 border-slate-300' }
              : group.eventRecord
              ? group.eventRecord.moderationStatus === 'pending'
                ? { label: 'Pending Review', cls: 'bg-amber-50 text-amber-800 border-amber-300' }
                : group.eventRecord.moderationStatus === 'rejected' ||
                  group.eventRecord.status === 'cancelled'
                ? { label: 'Hidden / Rejected', cls: 'bg-red-50 text-red-700 border-red-200' }
                : { label: 'Live', cls: 'bg-emerald-50 text-primary border-primary/25' }
              : group.inteqalRecord?.moderationStatus === 'pending' ||
                group.inteqalRecord?.status === 'pending'
              ? { label: 'Pending Review', cls: 'bg-amber-50 text-amber-800 border-amber-300' }
              : group.inteqalRecord?.moderationStatus === 'rejected' ||
                group.inteqalRecord?.status === 'rejected'
              ? { label: 'Hidden / Rejected', cls: 'bg-red-50 text-red-700 border-red-200' }
              : { label: 'Live', cls: 'bg-emerald-50 text-primary border-primary/25' };

            return (
              <div
                key={group.key}
                className="bg-white rounded-2xl border border-border p-4 sm:p-5 space-y-3.5 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-bg border border-border text-xs font-bold uppercase text-primary">
                        {group.targetType === 'inteqal' ? 'Inteqal' : 'Event'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-xs font-semibold ${statusBadge.cls}`}
                      >
                        {statusBadge.label}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-red-50 border border-red-200 text-xs font-bold text-red-700 tabular-nums">
                        {group.reports.length} Report{group.reports.length === 1 ? '' : 's'}
                      </span>
                      {isAutoReview && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-xs font-bold text-amber-900">
                          <Icon icon={AlertTriangle} size="sm" />
                          <span>3+ Auto-Review</span>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-text-primary break-words">
                        {group.targetTitle}
                      </h2>
                      {group.eventRecord && onOpenEvent && (
                        <button
                          type="button"
                          onClick={() => onOpenEvent(group.eventRecord!)}
                          className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                        >
                          Inspect Event
                        </button>
                      )}
                    </div>

                    {group.targetCity && (
                      <div className="flex items-center gap-1 text-xs text-text-secondary">
                        <Icon icon={MapPin} size="sm" className="text-accent" />
                        <span>{group.targetCity}</span>
                      </div>
                    )}
                  </div>

                  <div className="text-xs text-text-secondary tabular-nums">
                    Latest: {formatAdminTimestamp(group.latestCreatedAt)}
                  </div>
                </div>

                {/* Reason Breakdown */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(Object.entries(group.reasonCounts) as Array<[ReportReason, number]>).map(
                    ([reason, count]) => (
                      <span
                        key={reason}
                        className="px-2.5 py-1 rounded-lg bg-bg border border-border text-xs font-medium text-text-primary tabular-nums"
                      >
                        {getReportReasonLabel(reason)} × {count}
                      </span>
                    )
                  )}
                </div>

                {/* Individual Report Entries */}
                <div className="divide-y divide-surface-subtle rounded-xl border border-border bg-bg/60 overflow-hidden">
                  {group.reports.map((rep) => (
                    <div key={rep.id} className="px-3.5 py-2.5 text-xs space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-text-primary">
                          {getReportReasonLabel(rep.reason)}
                          {rep.reporterName ? ` · ${rep.reporterName}` : ''}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-xs font-bold uppercase ${
                            rep.status === 'open'
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {rep.status}
                          {rep.resolvedAction ? ` (${rep.resolvedAction})` : ''}
                        </span>
                      </div>
                      {rep.details && (
                        <p className="text-text-secondary leading-relaxed break-words">{rep.details}</p>
                      )}
                      {rep.resolutionNote && (
                        <p className="text-xs text-primary">
                          Admin note: {rep.resolutionNote}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                {group.openReportsCount > 0 && (
                  <div className="pt-1 flex flex-col sm:flex-row sm:items-center gap-2.5">
                    <input
                      type="text"
                      maxLength={300}
                      value={noteByKey[group.key] || ''}
                      onChange={(e) =>
                        setNoteByKey((prev) => ({ ...prev, [group.key]: e.target.value }))
                      }
                      placeholder="Optional admin note / reason..."
                      className="flex-1 min-w-0 min-h-12 px-3 rounded-xl border border-border bg-bg text-base text-text-primary focus:outline-none focus:border-primary"
                    />
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy || !targetExists}
                        onClick={() => void handleAction(group, 'hide')}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-amber-700 text-white text-xs font-semibold hover:bg-amber-800 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Icon icon={EyeOff} size="sm" />
                        <span>Hide Listing</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy || !targetExists}
                        onClick={() => void handleAction(group, 'dismiss')}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl border border-primary/35 bg-primary/10 text-primary text-xs font-semibold hover:bg-primary/20 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Icon icon={ShieldAlert} size="sm" />
                        <span>Dismiss (Keep Live)</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy || !targetExists}
                        onClick={() => setConfirmDeleteGroup(group)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-red-700 text-white text-xs font-semibold hover:bg-red-800 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Icon icon={Trash2} size="sm" />
                        <span>Delete Listing</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <DeleteConfirmationDialog
        isOpen={Boolean(confirmDeleteGroup)}
        title="Delete Reported Listing"
        itemTitle={confirmDeleteGroup?.targetTitle || 'Reported Listing'}
        description={
          confirmDeleteGroup
            ? `Permanently delete "${confirmDeleteGroup.targetTitle}" and resolve its open reports?`
            : undefined
        }
        confirmLabel="Delete Listing"
        cancelLabel="Cancel"
        isDeleting={Boolean(confirmDeleteGroup && busyKey === confirmDeleteGroup.key)}
        onConfirm={() => {
          if (!confirmDeleteGroup) return;
          return handleAction(confirmDeleteGroup, 'delete');
        }}
        onCancel={() => {
          if (busyKey) return;
          setConfirmDeleteGroup(null);
        }}
      />
    </div>
  );
}
