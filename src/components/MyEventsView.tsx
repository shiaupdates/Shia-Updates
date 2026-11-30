import { useMemo, useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import type {
  AttendanceStatus,
  CommunityEvent,
  EventCategory,
  InteqalAnnouncement,
  LanguageCode,
  UserGeoLocation,
} from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import { getDistanceToEventKm, getTodayDateStr, isPastEvent } from '../utils/formatters';
import {
  formatIstDateTimeLabel,
  getInteqalExpiryMs,
  getInteqalLifecycleState,
  isInteqalPubliclyActive,
} from '../utils/inteqalExpiry';
import { EventCard } from './EventCard';
import { InteqalCard, type InteqalStatusBadge } from './InteqalViews';

export type MyEventsSubTab = 'all' | 'yes' | 'maybe' | 'no' | 'created' | 'history';
export type MyEventsCreatedFilter = 'all' | 'published' | 'drafts' | 'pending' | 'past';

interface MyEventsViewProps {
  events: CommunityEvent[];
  organizerEvents: CommunityEvent[];
  userInteqalAnnouncements?: InteqalAnnouncement[];
  categories: EventCategory[];
  lang: LanguageCode;
  userLocation: UserGeoLocation;
  isSignedIn: boolean;
  currentUid?: string | null;
  isAdmin?: boolean;
  userAttendanceMap: Record<string, AttendanceStatus>;
  subTab?: MyEventsSubTab;
  onSubTabChange?: (next: MyEventsSubTab) => void;
  createdFilter?: MyEventsCreatedFilter;
  onCreatedFilterChange?: (next: MyEventsCreatedFilter) => void;
  onSelectEvent: (ev: CommunityEvent) => void;
  onEditEvent: (ev: CommunityEvent) => void;
  onDeleteEvent?: (ev: CommunityEvent) => Promise<void>;
  onSelectInteqal?: (item: InteqalAnnouncement) => void;
  onEditInteqal?: (item: InteqalAnnouncement) => void;
  onDeleteInteqal?: (item: InteqalAnnouncement) => Promise<void>;
  onCreateEvent: () => void;
  onRequireSignIn: () => void;
}

function buildInteqalCardMeta(item: InteqalAnnouncement): {
  statusBadge: InteqalStatusBadge;
  expiryLabel?: string;
} {
  const lifecycle = getInteqalLifecycleState(item);
  const expiryMs = getInteqalExpiryMs(item);
  const formattedExpiry = expiryMs !== null ? formatIstDateTimeLabel(expiryMs) : undefined;

  if (lifecycle === 'upcoming') {
    return {
      statusBadge: { label: 'Upcoming', tone: 'upcoming' },
      expiryLabel: formattedExpiry ? `Visible until ${formattedExpiry}` : undefined,
    };
  }
  if (lifecycle === 'active') {
    return {
      statusBadge: { label: 'Active · 24h Window', tone: 'active' },
      expiryLabel: formattedExpiry ? `Visible until ${formattedExpiry}` : undefined,
    };
  }
  if (lifecycle === 'expired') {
    return {
      statusBadge: { label: 'Expired (Hidden from Public)', tone: 'expired' },
      expiryLabel: formattedExpiry ? `Expired ${formattedExpiry}` : undefined,
    };
  }
  return {
    statusBadge: { label: 'Archived', tone: 'archived' },
    expiryLabel: formattedExpiry ? `Window ended ${formattedExpiry}` : undefined,
  };
}

export function MyEventsView({
  events,
  organizerEvents,
  userInteqalAnnouncements = [],
  categories,
  lang,
  userLocation,
  isSignedIn,
  currentUid,
  isAdmin = false,
  userAttendanceMap,
  subTab: controlledSubTab,
  onSubTabChange,
  createdFilter: controlledCreatedFilter,
  onCreatedFilterChange,
  onSelectEvent,
  onEditEvent,
  onDeleteEvent,
  onSelectInteqal,
  onEditInteqal,
  onDeleteInteqal,
  onCreateEvent,
  onRequireSignIn,
}: MyEventsViewProps) {
  const t = TRANSLATIONS[lang];
  const todayStr = getTodayDateStr();
  const [uncontrolledSubTab, setUncontrolledSubTab] = useState<MyEventsSubTab>('all');
  const [uncontrolledCreatedFilter, setUncontrolledCreatedFilter] =
    useState<MyEventsCreatedFilter>('all');

  const subTab = controlledSubTab ?? uncontrolledSubTab;
  const setSubTab = (next: MyEventsSubTab) => {
    if (onSubTabChange) onSubTabChange(next);
    else setUncontrolledSubTab(next);
  };

  const createdFilter = controlledCreatedFilter ?? uncontrolledCreatedFilter;
  const setCreatedFilter = (next: MyEventsCreatedFilter) => {
    if (onCreatedFilterChange) onCreatedFilterChange(next);
    else setUncontrolledCreatedFilter(next);
  };

  const categoryMap = useMemo(() => {
    const m: Record<string, EventCategory> = {};
    for (const c of categories) m[c.id] = c;
    return m;
  }, [categories]);

  const allKnownEvents = useMemo(() => {
    const byId = new Map<string, CommunityEvent>();
    for (const ev of events) byId.set(ev.id, ev);
    for (const ev of organizerEvents) {
      if (!byId.has(ev.id)) byId.set(ev.id, ev);
    }
    return Array.from(byId.values());
  }, [events, organizerEvents]);

  const allRespondedUpcoming = useMemo(() => {
    return allKnownEvents
      .filter((ev) => Boolean(userAttendanceMap[ev.id]) && !isPastEvent(ev, todayStr))
      .sort((a, b) =>
        `${a.eventDate} ${a.startTime || ''}`.localeCompare(`${b.eventDate} ${b.startTime || ''}`)
      );
  }, [allKnownEvents, userAttendanceMap, todayStr]);

  const attendingYesEvents = useMemo(() => {
    return allRespondedUpcoming.filter((ev) => userAttendanceMap[ev.id] === 'yes');
  }, [allRespondedUpcoming, userAttendanceMap]);

  const maybeEvents = useMemo(() => {
    return allRespondedUpcoming.filter((ev) => userAttendanceMap[ev.id] === 'maybe');
  }, [allRespondedUpcoming, userAttendanceMap]);

  const noEvents = useMemo(() => {
    return allRespondedUpcoming.filter((ev) => userAttendanceMap[ev.id] === 'no');
  }, [allRespondedUpcoming, userAttendanceMap]);

  const { activeInteqal, pastOrExpiredInteqal } = useMemo(() => {
    const active: InteqalAnnouncement[] = [];
    const pastOrExpired: InteqalAnnouncement[] = [];
    for (const item of userInteqalAnnouncements) {
      if (isInteqalPubliclyActive(item)) {
        active.push(item);
      } else {
        pastOrExpired.push(item);
      }
    }
    return { activeInteqal: active, pastOrExpiredInteqal: pastOrExpired };
  }, [userInteqalAnnouncements]);

  const historyEvents = useMemo(() => {
    const combined = new Map<string, CommunityEvent>();
    for (const ev of allKnownEvents) {
      if (isPastEvent(ev, todayStr) && userAttendanceMap[ev.id]) {
        combined.set(ev.id, ev);
      }
    }
    for (const ev of organizerEvents) {
      if (isPastEvent(ev, todayStr)) {
        combined.set(ev.id, ev);
      }
    }
    return Array.from(combined.values()).sort((a, b) =>
      b.eventDate.localeCompare(a.eventDate)
    );
  }, [allKnownEvents, organizerEvents, userAttendanceMap, todayStr]);

  const { publishedCreated, draftCreated, pendingApprovalCreated, pastCreated } = useMemo(() => {
    const published: CommunityEvent[] = [];
    const drafts: CommunityEvent[] = [];
    const pending: CommunityEvent[] = [];
    const past: CommunityEvent[] = [];

    for (const ev of organizerEvents) {
      if (ev.status === 'cancelled' || ev.status === 'completed') {
        past.push(ev);
      } else if (ev.status === 'draft') {
        drafts.push(ev);
      } else if (ev.moderationStatus === 'pending' || ev.moderationStatus === 'rejected') {
        pending.push(ev);
      } else if (isPastEvent(ev, todayStr)) {
        past.push(ev);
      } else {
        published.push(ev);
      }
    }

    const getCreatedMs = (val: unknown): number => {
      if (!val) return 0;
      if (typeof val === 'number') return val;
      if (typeof val === 'string') return Date.parse(val) || 0;
      if (val instanceof Date) return val.getTime();
      if (typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis?: unknown }).toMillis === 'function') {
        return (val as { toMillis: () => number }).toMillis();
      }
      return 0;
    };

    published.sort((a, b) =>
      `${a.eventDate} ${a.startTime || ''}`.localeCompare(`${b.eventDate} ${b.startTime || ''}`)
    );
    drafts.sort(
      (a, b) =>
        getCreatedMs(b.createdAt) - getCreatedMs(a.createdAt) ||
        (b.eventDate || '').localeCompare(a.eventDate || '')
    );
    pending.sort(
      (a, b) =>
        getCreatedMs(b.createdAt) - getCreatedMs(a.createdAt) ||
        (b.eventDate || '').localeCompare(a.eventDate || '')
    );
    past.sort((a, b) => b.eventDate.localeCompare(a.eventDate));

    return {
      publishedCreated: published,
      draftCreated: drafts,
      pendingApprovalCreated: pending,
      pastCreated: past,
    };
  }, [organizerEvents, todayStr]);

  const getCreatedStatusLabel = (ev: CommunityEvent): string => {
    if (ev.status === 'cancelled') return t.statusLabels.cancelled;
    if (ev.status === 'draft') {
      if (ev.paymentStatus === 'pending') return t.statusLabels.paymentPending;
      if (ev.paymentStatus === 'failed') return t.statusLabels.paymentFailed;
      return t.statusLabels.draft;
    }
    if (ev.moderationStatus === 'pending') return t.statusLabels.pending;
    if (ev.moderationStatus === 'rejected') return t.statusLabels.rejected;
    if (ev.status === 'completed' || isPastEvent(ev, todayStr)) return t.organizer.past;
    return t.statusLabels.published;
  };

  if (!isSignedIn) {
    return (
      <div className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/45 p-8 sm:p-12 text-center space-y-4 max-w-xl mx-auto shadow-xs">
        <h2 className="text-xl font-bold text-[#075B45]">{t.nav.myEvents}</h2>
        <p className="text-sm text-[#4E5B61]">{t.details.signInToRsvp}</p>
        <button
          type="button"
          onClick={onRequireSignIn}
          className="min-h-[44px] px-6 py-3 rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] cursor-pointer transition-colors"
        >
          {t.actions.loginOrSignup}
        </button>
      </div>
    );
  }

  const totalCreatedCount = organizerEvents.length + userInteqalAnnouncements.length;
  const publishedTotalCount = publishedCreated.length + activeInteqal.length;
  const pastTotalCount = pastCreated.length + pastOrExpiredInteqal.length;
  const historyTotalCount = historyEvents.length + pastOrExpiredInteqal.length;

  const isEmptyForActiveSubTab =
    subTab === 'all'
      ? allRespondedUpcoming.length === 0
      : subTab === 'yes'
      ? attendingYesEvents.length === 0
      : subTab === 'maybe'
      ? maybeEvents.length === 0
      : subTab === 'no'
      ? noEvents.length === 0
      : subTab === 'created'
      ? totalCreatedCount === 0
      : historyTotalCount === 0;

  const activeList =
    subTab === 'all'
      ? allRespondedUpcoming
      : subTab === 'yes'
      ? attendingYesEvents
      : subTab === 'maybe'
      ? maybeEvents
      : noEvents;

  const emptyMessage =
    subTab === 'all'
      ? t.myEvents.emptyAll
      : subTab === 'yes'
      ? t.myEvents.emptyAttending
      : subTab === 'maybe'
      ? t.myEvents.emptyMaybe
      : subTab === 'no'
      ? t.myEvents.emptyNo
      : subTab === 'created'
      ? t.myEvents.emptyCreated
      : t.myEvents.emptyHistory;

  const renderCreatedSection = (
    heading: string,
    list: CommunityEvent[],
    inteqalList: InteqalAnnouncement[] = []
  ) => {
    const combinedCount = list.length + inteqalList.length;
    if (combinedCount === 0) return null;
    return (
      <section className="space-y-3">
        <div className="flex items-center justify-between border-b border-[#BD984B]/30 pb-2">
          <div className="flex items-center gap-2">
            <svg viewBox="0 0 24 24" className="w-[15.5px] h-[15.5px] text-[#BD984B] shrink-0" fill="currentColor" aria-hidden="true">
              <path d="M12 2.5L21.5 12L12 21.5L2.5 12L12 2.5Z" />
            </svg>
            <h2 className="text-base sm:text-lg font-bold text-[#075B45]">
              {heading}{' '}
              <span className="text-[#4E5B61] font-medium tabular-nums">({combinedCount})</span>
            </h2>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {inteqalList.map((item) => {
            const meta = buildInteqalCardMeta(item);
            const canEditThisInteqal =
              Boolean(isAdmin || (currentUid && item.submittedByUid === currentUid)) &&
              (item.status !== 'archived' || isAdmin);
            const canDeleteThisInteqal = Boolean(
              isAdmin || (currentUid && item.submittedByUid === currentUid)
            );
            return (
              <InteqalCard
                key={item.id}
                item={item}
                lang={lang}
                statusBadge={meta.statusBadge}
                expiryLabel={meta.expiryLabel}
                onSelect={(selected) => onSelectInteqal?.(selected)}
                onEdit={canEditThisInteqal ? onEditInteqal : undefined}
                onDelete={canDeleteThisInteqal ? onDeleteInteqal : undefined}
              />
            );
          })}
          {list.map((ev) => {
            const canManageEv = Boolean(
              isAdmin ||
                (currentUid && (ev.createdBy === currentUid || ev.organizerId === currentUid))
            );
            return (
              <EventCard
                key={ev.id}
                event={ev}
                category={categoryMap[ev.categoryId]}
                lang={lang}
                userRsvp={userAttendanceMap[ev.id]}
                distanceKm={getDistanceToEventKm(ev, userLocation)}
                statusLabel={getCreatedStatusLabel(ev)}
                showResponseCount={
                  canManageEv &&
                  ev.status !== 'draft' &&
                  ev.moderationStatus !== 'pending' &&
                  ev.moderationStatus !== 'rejected'
                }
                onSelect={onSelectEvent}
                onEdit={canManageEv ? onEditEvent : undefined}
                onDelete={canManageEv ? onDeleteEvent : undefined}
              />
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <svg viewBox="0 0 24 24" className="w-[17.6px] h-[17.6px] sm:w-[19.8px] sm:h-[19.8px] text-[#BD984B] shrink-0" fill="currentColor" aria-hidden="true">
            <path d="M12 2.5L21.5 12L12 21.5L2.5 12L12 2.5Z" />
          </svg>
          <h1 className="text-2xl font-bold text-[#075B45] tracking-tight">{t.nav.myEvents}</h1>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={onCreateEvent}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
          >
            <CalendarPlus className="w-4 h-4" />
            <span>{t.actions.createEvent}</span>
          </button>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1 bg-[#F2ECE0] border border-[#BD984B]/35 rounded-xl w-full sm:w-auto sm:inline-flex">
        {(
          [
            { id: 'all', label: t.myEvents.allResponded, count: allRespondedUpcoming.length },
            { id: 'yes', label: t.myEvents.attendingYes, count: attendingYesEvents.length },
            { id: 'maybe', label: t.myEvents.attendingMaybe, count: maybeEvents.length },
            { id: 'no', label: t.myEvents.attendingNo, count: noEvents.length },
            { id: 'created', label: t.myEvents.createdByMe, count: totalCreatedCount },
            { id: 'history', label: t.myEvents.history, count: historyTotalCount },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap tabular-nums ${
              subTab === tab.id
                ? 'bg-[#075B45] text-[#FAF7F0] shadow-xs border border-[#BD984B]/40'
                : 'text-[#263238] hover:text-[#075B45]'
            }`}
          >
            {tab.label} ({tab.count})
          </button>
        ))}
      </div>

      {isEmptyForActiveSubTab ? (
        <div className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 p-10 text-center space-y-3 shadow-xs">
          <p className="text-sm text-[#4E5B61]">{emptyMessage}</p>
          {subTab === 'created' && (
            <button
              type="button"
              onClick={onCreateEvent}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] cursor-pointer"
            >
              {t.actions.createEvent}
            </button>
          )}
        </div>
      ) : subTab === 'created' ? (
        <div className="space-y-6">
          {/* Organizer Created-Events Filter Strip */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: 'All Created', count: totalCreatedCount },
                { id: 'published', label: t.profile.publishedEvents, count: publishedTotalCount },
                { id: 'drafts', label: t.profile.draftEvents, count: draftCreated.length },
                { id: 'pending', label: t.profile.pendingApproval, count: pendingApprovalCreated.length },
                { id: 'past', label: 'Past & Expired', count: pastTotalCount },
              ] as const
            ).map((filterItem) => (
              <button
                key={filterItem.id}
                type="button"
                onClick={() => setCreatedFilter(filterItem.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                  createdFilter === filterItem.id
                    ? 'bg-[#075B45] text-[#FAF7F0] border-[#BD984B]/60'
                    : 'bg-[#FFFDF8] text-[#263238] border-[#BD984B]/40 hover:border-[#075B45]/50 hover:bg-[#F4EFE2]'
                }`}
              >
                {filterItem.label} ({filterItem.count})
              </button>
            ))}
          </div>

          {createdFilter === 'all' ? (
            <div className="space-y-8">
              {renderCreatedSection(t.profile.publishedEvents, publishedCreated, activeInteqal)}
              {draftCreated.length > 0 && renderCreatedSection(t.profile.draftEvents, draftCreated)}
              {pendingApprovalCreated.length > 0 &&
                renderCreatedSection(t.profile.pendingApproval, pendingApprovalCreated)}
              {renderCreatedSection('Past & Expired', pastCreated, pastOrExpiredInteqal)}
            </div>
          ) : createdFilter === 'published' ? (
            publishedTotalCount > 0 ? (
              renderCreatedSection(t.profile.publishedEvents, publishedCreated, activeInteqal)
            ) : (
              <div className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 p-8 text-center text-sm text-[#4E5B61] shadow-xs">
                No published upcoming events yet.
              </div>
            )
          ) : createdFilter === 'drafts' ? (
            draftCreated.length > 0 ? (
              renderCreatedSection(t.profile.draftEvents, draftCreated)
            ) : (
              <div className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 p-8 text-center text-sm text-[#4E5B61] shadow-xs">
                No saved draft events.
              </div>
            )
          ) : createdFilter === 'pending' ? (
            pendingApprovalCreated.length > 0 ? (
              renderCreatedSection(t.profile.pendingApproval, pendingApprovalCreated)
            ) : (
              <div className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 p-8 text-center text-sm text-[#4E5B61] shadow-xs">
                No events awaiting approval.
              </div>
            )
          ) : pastTotalCount > 0 ? (
            renderCreatedSection('Past & Expired', pastCreated, pastOrExpiredInteqal)
          ) : (
            <div className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 p-8 text-center text-sm text-[#4E5B61] shadow-xs">
              No past or expired events yet.
            </div>
          )}
        </div>
      ) : subTab === 'history' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {pastOrExpiredInteqal.map((item) => {
            const meta = buildInteqalCardMeta(item);
            const canManageInteqal = Boolean(
              isAdmin || (currentUid && item.submittedByUid === currentUid)
            );
            return (
              <InteqalCard
                key={item.id}
                item={item}
                lang={lang}
                statusBadge={meta.statusBadge}
                expiryLabel={meta.expiryLabel}
                onSelect={(selected) => onSelectInteqal?.(selected)}
                onEdit={canManageInteqal && (item.status !== 'archived' || isAdmin) ? onEditInteqal : undefined}
                onDelete={canManageInteqal ? onDeleteInteqal : undefined}
              />
            );
          })}
          {historyEvents.map((ev) => {
            const canManageEv = Boolean(
              isAdmin ||
                (currentUid && (ev.createdBy === currentUid || ev.organizerId === currentUid))
            );
            return (
              <EventCard
                key={ev.id}
                event={ev}
                category={categoryMap[ev.categoryId]}
                lang={lang}
                userRsvp={userAttendanceMap[ev.id]}
                distanceKm={getDistanceToEventKm(ev, userLocation)}
                onSelect={onSelectEvent}
                onEdit={canManageEv ? onEditEvent : undefined}
                onDelete={canManageEv ? onDeleteEvent : undefined}
              />
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {activeList.map((ev) => {
            const canManageEv = Boolean(
              isAdmin ||
                (currentUid && (ev.createdBy === currentUid || ev.organizerId === currentUid))
            );
            return (
              <EventCard
                key={ev.id}
                event={ev}
                category={categoryMap[ev.categoryId]}
                lang={lang}
                userRsvp={userAttendanceMap[ev.id]}
                distanceKm={getDistanceToEventKm(ev, userLocation)}
                onSelect={onSelectEvent}
                onEdit={canManageEv ? onEditEvent : undefined}
                onDelete={canManageEv ? onDeleteEvent : undefined}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
