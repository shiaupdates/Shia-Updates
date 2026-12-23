import { useEffect, useMemo, useState } from 'react';
import { Clock } from 'lucide-react';
import type {
  AttendanceStatus,
  CommunityEvent,
  EventCategory,
  HijriMonthStartRecord,
  InteqalAnnouncement,
  LanguageCode,
  PromotionalBanner,
  UserGeoLocation,
} from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import { getDistanceToEventKm } from '../utils/formatters';
import { isEventEnded, isEventExpiredForCleanup } from '../utils/eventExpiry';
import {
  formatIstDateTimeLabel,
  getInteqalExpiryMs,
  getInteqalLifecycleState,
  isInteqalExpired,
  isInteqalPubliclyActive,
} from '../utils/inteqalExpiry';
import { isPrivateEvent } from '../utils/privateInvite';
import type { ContactRequestTarget } from './ContactRequestModal';
import { EventCard } from './EventCard';
import { InteqalCard, type InteqalStatusBadge } from './InteqalViews';
import { Icon } from './ui';

export type MyEventsSubTab = 'my-events' | 'interested' | 'draft' | 'pending' | 'published';

interface MyEventsViewProps {
  events: CommunityEvent[];
  organizerEvents: CommunityEvent[];
  userInteqalAnnouncements?: InteqalAnnouncement[];
  userBanners?: PromotionalBanner[];
  categories: EventCategory[];
  hijriMonthStarts?: HijriMonthStartRecord[];
  lang: LanguageCode;
  userLocation: UserGeoLocation;
  isSignedIn: boolean;
  currentUid?: string | null;
  isAdmin?: boolean;
  userAttendanceMap: Record<string, AttendanceStatus>;
  onOpenContactRequest?: (target: ContactRequestTarget) => void;
  subTab?: MyEventsSubTab;
  onSubTabChange?: (next: MyEventsSubTab) => void;
  onSelectEvent: (ev: CommunityEvent) => void;
  onRepostEvent?: (ev: CommunityEvent) => void;
  onSelectInteqal?: (item: InteqalAnnouncement) => void;
  onSelectInteqalById?: (inteqalId: string) => void;
  onRequireSignIn: () => void;
}

function buildInteqalCardMeta(
  item: InteqalAnnouncement,
  isAdmin = false,
  lang: LanguageCode = 'en'
): {
  statusBadge: InteqalStatusBadge;
  expiryLabel?: string;
} {
  const dict = TRANSLATIONS[lang];
  const lifecycle = getInteqalLifecycleState(item);
  const expiryMs = getInteqalExpiryMs(item);
  const formattedExpiry =
    isAdmin && expiryMs !== null ? formatIstDateTimeLabel(expiryMs) : undefined;

  if (lifecycle === 'upcoming') {
    return {
      statusBadge: { label: 'Upcoming', tone: 'upcoming' },
      expiryLabel: formattedExpiry
        ? `Visible until ${formattedExpiry}`
        : dict.inteqalForm.liveFor24hAfterJanaza,
    };
  }
  if (lifecycle === 'active') {
    return {
      statusBadge: { label: 'Active · 24h Window', tone: 'active' },
      expiryLabel: formattedExpiry
        ? `Visible until ${formattedExpiry}`
        : dict.inteqalForm.liveFor24hAfterJanaza,
    };
  }
  if (lifecycle === 'expired') {
    return {
      statusBadge: { label: 'Expired (Hidden from Public)', tone: 'expired' },
      expiryLabel: formattedExpiry
        ? `Expired ${formattedExpiry}`
        : dict.inteqalForm.liveFor24hAfterJanaza,
    };
  }
  return {
    statusBadge: { label: 'Archived', tone: 'archived' },
    expiryLabel: formattedExpiry
      ? `Window ended ${formattedExpiry}`
      : dict.inteqalForm.liveFor24hAfterJanaza,
  };
}

function getCreatedMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (typeof val === 'string') return Date.parse(val) || 0;
  if (val instanceof Date) return val.getTime();
  if (
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export function MyEventsView({
  events,
  organizerEvents,
  userInteqalAnnouncements = [],
  userBanners = [],
  categories,
  hijriMonthStarts = [],
  lang,
  userLocation,
  isSignedIn,
  currentUid,
  isAdmin = false,
  userAttendanceMap,
  onOpenContactRequest,
  subTab: controlledSubTab,
  onSubTabChange,
  onSelectEvent,
  onRepostEvent,
  onSelectInteqal,
  onSelectInteqalById,
  onRequireSignIn,
}: MyEventsViewProps) {
  const t = TRANSLATIONS[lang];
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [uncontrolledSubTab, setUncontrolledSubTab] = useState<MyEventsSubTab>('my-events');

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  const subTab = controlledSubTab ?? uncontrolledSubTab;
  const setSubTab = (next: MyEventsSubTab) => {
    if (onSubTabChange) onSubTabChange(next);
    else setUncontrolledSubTab(next);
  };

  const categoryMap = useMemo(() => {
    const m: Record<string, EventCategory> = {};
    for (const c of categories) m[c.id] = c;
    return m;
  }, [categories]);

  const visibleOrganizerEvents = useMemo(
    () => organizerEvents.filter((ev) => !isEventExpiredForCleanup(ev, nowMs)),
    [organizerEvents, nowMs]
  );

  const visibleUserInteqal = useMemo(
    () => userInteqalAnnouncements.filter((item) => !isInteqalExpired(item, nowMs)),
    [userInteqalAnnouncements, nowMs]
  );

  const allKnownEvents = useMemo(() => {
    const byId = new Map<string, CommunityEvent>();
    for (const ev of events) byId.set(ev.id, ev);
    for (const ev of visibleOrganizerEvents) {
      if (!byId.has(ev.id)) byId.set(ev.id, ev);
    }
    return Array.from(byId.values());
  }, [events, visibleOrganizerEvents]);

  const interestedEvents = useMemo(() => {
    const upcoming: CommunityEvent[] = [];
    const past: CommunityEvent[] = [];
    for (const ev of allKnownEvents) {
      const rsvp = userAttendanceMap[ev.id];
      if (rsvp !== 'yes' && rsvp !== 'maybe') continue;
      if (isEventExpiredForCleanup(ev, nowMs)) continue;
      if (isEventEnded(ev, nowMs) || ev.status === 'completed' || ev.status === 'cancelled') {
        past.push(ev);
      } else {
        upcoming.push(ev);
      }
    }
    upcoming.sort((a, b) =>
      `${a.eventDate} ${a.startTime || ''}`.localeCompare(`${b.eventDate} ${b.startTime || ''}`)
    );
    past.sort((a, b) => b.eventDate.localeCompare(a.eventDate));
    return [...upcoming, ...past];
  }, [allKnownEvents, userAttendanceMap, nowMs]);

  const { activeInteqal, orderedInteqal } = useMemo(() => {
    const active: InteqalAnnouncement[] = [];
    const expired: InteqalAnnouncement[] = [];
    for (const item of visibleUserInteqal) {
      if (isInteqalPubliclyActive(item)) {
        active.push(item);
      } else {
        expired.push(item);
      }
    }
    return { activeInteqal: active, orderedInteqal: [...active, ...expired] };
  }, [visibleUserInteqal]);

  const {
    allMyEventsOrdered,
    publishedCreated,
    draftCreated,
    pendingApprovalCreated,
  } = useMemo(() => {
    const published: CommunityEvent[] = [];
    const drafts: CommunityEvent[] = [];
    const pending: CommunityEvent[] = [];
    const pastOrCancelled: CommunityEvent[] = [];

    for (const ev of visibleOrganizerEvents) {
      if (ev.status === 'draft') {
        drafts.push(ev);
      } else if (ev.moderationStatus === 'pending' || ev.moderationStatus === 'rejected') {
        pending.push(ev);
      } else if (ev.status === 'cancelled' || ev.status === 'completed' || isEventEnded(ev, nowMs)) {
        pastOrCancelled.push(ev);
      } else {
        published.push(ev);
      }
    }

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
    pastOrCancelled.sort((a, b) => b.eventDate.localeCompare(a.eventDate));

    return {
      allMyEventsOrdered: [...published, ...pending, ...drafts, ...pastOrCancelled],
      publishedCreated: published,
      draftCreated: drafts,
      pendingApprovalCreated: pending,
    };
  }, [visibleOrganizerEvents, nowMs]);

  const pendingBanners = useMemo(
    () => userBanners.filter((b) => b.status === 'pending'),
    [userBanners]
  );

  const getEventStatusLabel = (ev: CommunityEvent): string => {
    if (isPrivateEvent(ev)) {
      if (ev.status === 'cancelled') return t.privateInvite.statusHidden;
      if (ev.status === 'draft') return t.statusLabels.draft;
      if (ev.moderationStatus === 'pending') return t.privateInvite.statusPending;
      if (ev.moderationStatus === 'rejected') return t.privateInvite.statusRejected;
      if (ev.status === 'completed' || isEventEnded(ev, nowMs)) {
        return t.privateInvite.statusPast.replace('{past}', t.organizer.past);
      }
      return t.privateInvite.statusLive;
    }
    if (ev.status === 'cancelled') return t.statusLabels.cancelled;
    if (ev.status === 'draft') {
      if (ev.paymentStatus === 'pending') return t.statusLabels.paymentPending;
      if (ev.paymentStatus === 'failed') return t.statusLabels.paymentFailed;
      return t.statusLabels.draft;
    }
    if (ev.moderationStatus === 'pending') return t.statusLabels.pending;
    if (ev.moderationStatus === 'rejected') return t.statusLabels.rejected;
    if (ev.status === 'completed' || isEventEnded(ev, nowMs)) return t.organizer.past;
    return t.statusLabels.approved;
  };

  if (!isSignedIn) {
    return (
      <div className="bg-surface rounded-2xl border border-accent/45 p-8 sm:p-12 text-center space-y-4 max-w-xl mx-auto shadow-xs">
        <h2 className="text-xl font-bold text-primary">{t.nav.myEvents}</h2>
        <p className="text-sm text-text-secondary">{t.details.signInToRsvp}</p>
        <button
          type="button"
          onClick={onRequireSignIn}
          className="min-h-[44px] px-6 py-3 rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover cursor-pointer transition-colors"
        >
          {t.actions.loginOrSignup}
        </button>
      </div>
    );
  }

  const myEventsCount = visibleOrganizerEvents.length + visibleUserInteqal.length;
  const interestedCount = interestedEvents.length;
  const draftCount = draftCreated.length;
  const pendingCount = pendingApprovalCreated.length + pendingBanners.length;
  const publishedCount = publishedCreated.length + activeInteqal.length;

  const isEmptyForActiveTab =
    subTab === 'my-events'
      ? myEventsCount === 0
      : subTab === 'interested'
      ? interestedCount === 0
      : subTab === 'draft'
      ? draftCount === 0
      : subTab === 'pending'
      ? pendingCount === 0
      : publishedCount === 0;

  const emptyMessage =
    subTab === 'my-events'
      ? t.myEvents.emptyCreated
      : subTab === 'interested'
      ? t.myEvents.emptyInterested
      : subTab === 'draft'
      ? t.myEvents.emptyDraft
      : subTab === 'pending'
      ? t.myEvents.emptyPending
      : t.myEvents.emptyPublished;

  const renderEventGrid = (
    list: CommunityEvent[],
    inteqalList: InteqalAnnouncement[] = [],
    options?: { showCreatorStatus?: boolean; allowRepost?: boolean }
  ) => {
    const showCreatorStatus = options?.showCreatorStatus ?? true;
    const allowRepost = options?.allowRepost ?? true;
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {inteqalList.map((item) => {
          const meta = buildInteqalCardMeta(item, isAdmin, lang);
          return (
            <InteqalCard
              key={item.id}
              item={item}
              lang={lang}
              hijriMonthStarts={hijriMonthStarts}
              statusBadge={meta.statusBadge}
              expiryLabel={meta.expiryLabel}
              currentUid={currentUid}
              onOpenContactRequest={onOpenContactRequest}
              onSelect={(selected) => onSelectInteqal?.(selected)}
            />
          );
        })}
        {list.map((ev) => {
          const canManageEv = Boolean(
            isAdmin ||
              (currentUid && (ev.createdBy === currentUid || ev.organizerId === currentUid))
          );
          const canRepostEv = Boolean(
            allowRepost &&
              canManageEv &&
              onRepostEvent &&
              ev.status !== 'draft' &&
              isEventEnded(ev, nowMs)
          );
          return (
            <EventCard
              key={ev.id}
              event={ev}
              category={categoryMap[ev.categoryId]}
              lang={lang}
              hijriMonthStarts={hijriMonthStarts}
              userRsvp={userAttendanceMap[ev.id]}
              distanceKm={getDistanceToEventKm(ev, userLocation)}
              statusLabel={showCreatorStatus ? getEventStatusLabel(ev) : undefined}
              canShare={!isPrivateEvent(ev) || canManageEv}
              showResponseCount={
                canManageEv &&
                ev.status !== 'draft' &&
                ev.moderationStatus !== 'pending' &&
                ev.moderationStatus !== 'rejected'
              }
              currentUid={currentUid}
              onOpenContactRequest={onOpenContactRequest}
              onSelect={onSelectEvent}
              onSelectInteqalById={onSelectInteqalById}
              onRepost={canRepostEv ? onRepostEvent : undefined}
            />
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* 5 Tabs Inside Events */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1 bg-surface-subtle border border-accent/35 rounded-xl w-full sm:w-auto sm:inline-flex">
        {(
          [
            { id: 'my-events', label: t.myEvents.tabMyEvents, count: myEventsCount },
            { id: 'interested', label: t.myEvents.tabInterested, count: interestedCount },
            { id: 'draft', label: t.myEvents.tabDraft, count: draftCount },
            { id: 'pending', label: t.myEvents.tabPending, count: pendingCount },
            { id: 'published', label: t.myEvents.tabPublished, count: publishedCount },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap tabular-nums ${
              subTab === tab.id
                ? 'bg-primary text-bg shadow-xs border border-accent/40'
                : 'text-text-primary hover:text-primary'
            }`}
          >
            {tab.label} ({tab.count})
          </button>
        ))}
      </div>

      {isEmptyForActiveTab ? (
        <div className="bg-surface rounded-2xl border border-accent/40 p-10 text-center space-y-2 shadow-xs">
          <p className="text-sm text-text-secondary">{emptyMessage}</p>
        </div>
      ) : subTab === 'my-events' ? (
        renderEventGrid(allMyEventsOrdered, orderedInteqal)
      ) : subTab === 'interested' ? (
        renderEventGrid(interestedEvents, [], { showCreatorStatus: false, allowRepost: false })
      ) : subTab === 'draft' ? (
        renderEventGrid(draftCreated)
      ) : subTab === 'pending' ? (
        <div className="space-y-5">
          {pendingBanners.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-accent-ink">
                Pending Business Ads ({pendingBanners.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {pendingBanners.map((b) => (
                  <div
                    key={b.id}
                    className="p-4 rounded-2xl bg-surface border border-accent/40 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-text-primary truncate">
                        {b.title}
                      </div>
                      <div className="text-xs text-text-secondary truncate">
                        {b.businessName || b.city} · {t.statusLabels.pending}
                      </div>
                    </div>
                    <Icon icon={Clock} size="sm" className="text-accent" />
                  </div>
                ))}
              </div>
            </div>
          )}
          {pendingApprovalCreated.length > 0 && renderEventGrid(pendingApprovalCreated)}
        </div>
      ) : (
        renderEventGrid(publishedCreated, activeInteqal)
      )}
    </div>
  );
}
