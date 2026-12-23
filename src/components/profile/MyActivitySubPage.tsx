import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  Clock,
  HelpCircle,
  Layers,
  Lock,
  MessageSquare,
  Phone,
  Send,
  XCircle,
} from 'lucide-react';
import type {
  AttendanceStatus,
  CommunityEvent,
  CommunityNotification,
  ContactRequestAction,
  ContactRequestRecord,
  EventCategory,
  HijriMonthStartRecord,
  InteqalAnnouncement,
  LanguageCode,
  PromotionalBanner,
  UserGeoLocation,
} from '../../types';
import { TRANSLATIONS, interpolate } from '../../i18n/translations';
import { classifyNotificationColor } from '../../utils/activityIndicator';
import { formatReadableDate, getDistanceToEventKm } from '../../utils/formatters';
import { isEventEnded, isEventExpiredForCleanup } from '../../utils/eventExpiry';
import {
  formatIstDateTimeLabel,
  getInteqalExpiryMs,
  getInteqalLifecycleState,
  isInteqalExpired,
  isInteqalPubliclyActive,
} from '../../utils/inteqalExpiry';
import { isPrivateEvent } from '../../utils/privateInvite';
import { EventCard } from '../EventCard';
import { InteqalCard, type InteqalStatusBadge } from '../InteqalViews';
import { PeekCarousel } from '../PeekCarousel';
import { Icon } from '../ui';

export type MyActivityMainTab = 'my-events' | 'interested' | 'notifications';
export type MyEventsFilter = 'added' | 'pending' | 'approved' | 'rejected';
export type InterestedFilter = 'all' | 'yes' | 'maybe' | 'no';

interface MyActivitySubPageProps {
  lang: LanguageCode;
  isSignedIn: boolean;
  isAdmin: boolean;
  currentUid?: string | null;
  events: CommunityEvent[];
  organizerEvents: CommunityEvent[];
  userInteqalAnnouncements: InteqalAnnouncement[];
  userBanners: PromotionalBanner[];
  categories: EventCategory[];
  hijriMonthStarts: HijriMonthStartRecord[];
  userLocation: UserGeoLocation;
  userAttendanceMap: Record<string, AttendanceStatus>;
  notifications: CommunityNotification[];
  readNotificationIds: Set<string>;
  incomingContactRequests?: ContactRequestRecord[];
  outgoingContactRequests?: ContactRequestRecord[];
  onReplyContactRequest?: (input: {
    requestId: string;
    action: ContactRequestAction;
    replyMessage?: string;
    legacyListingContact?: string;
  }) => Promise<void>;
  showContactPrivacyNotice?: boolean;
  onDismissContactPrivacyNotice?: () => void;
  eventRemindersEnabled: boolean;
  scheduledReminderCount: number;
  initialTab?: MyActivityMainTab;
  onToggleEventReminders?: (next: boolean) => Promise<void> | void;
  onMarkNotificationRead?: (id: string) => void;
  onMarkAllNotificationsRead?: () => void;
  onSelectEvent: (ev: CommunityEvent) => void;
  onRepostEvent?: (ev: CommunityEvent) => void;
  onSelectInteqal?: (item: InteqalAnnouncement) => void;
  onSelectInteqalById?: (inteqalId: string) => void;
  onRequireSignIn: () => void;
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

function buildInteqalCardMeta(
  item: InteqalAnnouncement,
  lang: LanguageCode,
  isAdmin = false
): { statusBadge: InteqalStatusBadge; expiryLabel?: string } {
  const lifecycle = getInteqalLifecycleState(item);
  const expiryMs = getInteqalExpiryMs(item);
  const formattedExpiry =
    isAdmin && expiryMs !== null ? formatIstDateTimeLabel(expiryMs) : undefined;
  const liveLabel = TRANSLATIONS[lang].inteqalForm.liveFor24hAfterJanaza;

  if (item.status === 'rejected' || item.moderationStatus === 'rejected') {
    return {
      statusBadge: { label: 'Rejected', tone: 'expired' },
      expiryLabel: formattedExpiry ? `Window ${formattedExpiry}` : liveLabel,
    };
  }
  if (item.status === 'pending' || item.moderationStatus === 'pending') {
    return {
      statusBadge: { label: 'Pending', tone: 'upcoming' },
      expiryLabel: formattedExpiry ? `Visible until ${formattedExpiry}` : liveLabel,
    };
  }
  if (lifecycle === 'upcoming') {
    return {
      statusBadge: { label: 'Upcoming', tone: 'upcoming' },
      expiryLabel: formattedExpiry ? `Visible until ${formattedExpiry}` : liveLabel,
    };
  }
  if (lifecycle === 'active') {
    return {
      statusBadge: { label: 'Active · 24h Window', tone: 'active' },
      expiryLabel: formattedExpiry ? `Visible until ${formattedExpiry}` : liveLabel,
    };
  }
  if (lifecycle === 'expired') {
    return {
      statusBadge: { label: 'Expired', tone: 'expired' },
      expiryLabel: formattedExpiry ? `Expired ${formattedExpiry}` : liveLabel,
    };
  }
  return {
    statusBadge: { label: 'Archived', tone: 'archived' },
    expiryLabel: formattedExpiry ? `Window ended ${formattedExpiry}` : liveLabel,
  };
}

export function MyActivitySubPage({
  lang,
  isSignedIn,
  isAdmin,
  currentUid,
  events,
  organizerEvents,
  userInteqalAnnouncements,
  userBanners,
  categories,
  hijriMonthStarts,
  userLocation,
  userAttendanceMap,
  notifications,
  readNotificationIds,
  incomingContactRequests = [],
  outgoingContactRequests = [],
  onReplyContactRequest,
  showContactPrivacyNotice = false,
  onDismissContactPrivacyNotice,
  eventRemindersEnabled,
  scheduledReminderCount,
  initialTab = 'my-events',
  onToggleEventReminders,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onSelectEvent,
  onRepostEvent,
  onSelectInteqal,
  onSelectInteqalById,
  onRequireSignIn,
}: MyActivitySubPageProps) {
  const t = TRANSLATIONS[lang];
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  const [activeTab, setActiveTab] = useState<MyActivityMainTab>(initialTab);
  const [myEventsFilter, setMyEventsFilter] = useState<MyEventsFilter>('added');
  const [interestedFilter, setInterestedFilter] = useState<InterestedFilter>('all');
  const [togglingReminders, setTogglingReminders] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);
  const [requestActionErrors, setRequestActionErrors] = useState<Record<string, string>>({});
  const myEventsListRef = useRef<HTMLDivElement | null>(null);
  const interestedListRef = useRef<HTMLDivElement | null>(null);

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

  // 1. My Events buckets: Added, Pending, Approved, Rejected
  const myEventsBuckets = useMemo(() => {
    const pendingEvents: CommunityEvent[] = [];
    const approvedEvents: CommunityEvent[] = [];
    const rejectedEvents: CommunityEvent[] = [];
    const addedEvents = [...visibleOrganizerEvents].sort(
      (a, b) =>
        getCreatedMs(b.createdAt) - getCreatedMs(a.createdAt) ||
        (b.eventDate || '').localeCompare(a.eventDate || '')
    );

    for (const ev of addedEvents) {
      if (ev.status === 'draft') continue;
      if (ev.moderationStatus === 'rejected') {
        rejectedEvents.push(ev);
      } else if (ev.moderationStatus === 'approved' || ev.moderationStatus === 'private_live') {
        approvedEvents.push(ev);
      } else {
        pendingEvents.push(ev);
      }
    }

    const pendingInteqal: InteqalAnnouncement[] = [];
    const approvedInteqal: InteqalAnnouncement[] = [];
    const rejectedInteqal: InteqalAnnouncement[] = [];
    const addedInteqal = [...visibleUserInteqal].sort(
      (a, b) =>
        getCreatedMs(b.createdAt) - getCreatedMs(a.createdAt) ||
        (b.burialDate || '').localeCompare(a.burialDate || '')
    );

    for (const item of addedInteqal) {
      if (item.status === 'rejected' || item.moderationStatus === 'rejected') {
        rejectedInteqal.push(item);
      } else if (item.status === 'pending' || item.moderationStatus === 'pending') {
        pendingInteqal.push(item);
      } else if (isInteqalPubliclyActive(item) || item.status === 'published') {
        approvedInteqal.push(item);
      }
    }

    return {
      added: { events: addedEvents, inteqal: addedInteqal },
      pending: { events: pendingEvents, inteqal: pendingInteqal },
      approved: { events: approvedEvents, inteqal: approvedInteqal },
      rejected: { events: rejectedEvents, inteqal: rejectedInteqal },
    };
  }, [visibleOrganizerEvents, visibleUserInteqal]);

  // 2. Interested (Yes, Maybe, No) — upcoming events first, then past events
  const interestedBuckets = useMemo(() => {
    const items: Array<{ ev: CommunityEvent; rsvp: AttendanceStatus; upcoming: boolean }> = [];
    for (const ev of allKnownEvents) {
      const rsvp = userAttendanceMap[ev.id];
      if (rsvp !== 'yes' && rsvp !== 'maybe' && rsvp !== 'no') continue;
      if (isEventExpiredForCleanup(ev, nowMs)) continue;
      const upcoming =
        !isEventEnded(ev, nowMs) && ev.status !== 'completed' && ev.status !== 'cancelled';
      items.push({ ev, rsvp, upcoming });
    }

    items.sort((a, b) => {
      if (a.upcoming !== b.upcoming) return a.upcoming ? -1 : 1;
      if (a.upcoming) {
        return `${a.ev.eventDate} ${a.ev.startTime || ''}`.localeCompare(
          `${b.ev.eventDate} ${b.ev.startTime || ''}`
        );
      }
      return b.ev.eventDate.localeCompare(a.ev.eventDate);
    });

    const yesCount = items.filter((i) => i.rsvp === 'yes').length;
    const maybeCount = items.filter((i) => i.rsvp === 'maybe').length;
    const noCount = items.filter((i) => i.rsvp === 'no').length;

    return {
      all: items,
      yes: items.filter((i) => i.rsvp === 'yes'),
      maybe: items.filter((i) => i.rsvp === 'maybe'),
      no: items.filter((i) => i.rsvp === 'no'),
      counts: {
        all: items.length,
        yes: yesCount,
        maybe: maybeCount,
        no: noCount,
      },
    };
  }, [allKnownEvents, userAttendanceMap, nowMs]);

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !readNotificationIds.has(n.id)),
    [notifications, readNotificationIds]
  );

  const pendingIncomingRequestsCount = useMemo(
    () => incomingContactRequests.filter((r) => r.status === 'pending').length,
    [incomingContactRequests]
  );

  const handleContactReply = async (
    req: ContactRequestRecord,
    action: ContactRequestAction
  ) => {
    if (!onReplyContactRequest) return;
    setBusyRequestId(req.id);
    setRequestActionErrors((prev) => {
      const next = { ...prev };
      delete next[req.id];
      return next;
    });
    const matchedEvent =
      req.targetType === 'event'
        ? organizerEvents.find((ev) => ev.id === req.targetId) ||
          events.find((ev) => ev.id === req.targetId)
        : undefined;
    const matchedInteqal =
      req.targetType === 'inteqal'
        ? userInteqalAnnouncements.find((it) => it.id === req.targetId)
        : undefined;
    const legacyContact =
      matchedEvent?.contactNumber || matchedInteqal?.applicantContact || undefined;

    try {
      await onReplyContactRequest({
        requestId: req.id,
        action,
        replyMessage: (replyDrafts[req.id] || '').trim() || undefined,
        legacyListingContact: legacyContact,
      });
      setReplyDrafts((prev) => {
        const next = { ...prev };
        delete next[req.id];
        return next;
      });
    } catch (err) {
      setRequestActionErrors((prev) => ({
        ...prev,
        [req.id]: err instanceof Error ? err.message : t.activity.replyError,
      }));
    } finally {
      setBusyRequestId(null);
    }
  };

  const getEventStatusLabel = (ev: CommunityEvent): string => {
    if (isPrivateEvent(ev)) {
      if (ev.status === 'cancelled') return t.privateInvite.statusHidden;
      if (ev.status === 'draft') return t.statusLabels.draft;
      if (ev.moderationStatus === 'pending') return t.privateInvite.statusPending;
      if (ev.moderationStatus === 'rejected') return t.privateInvite.statusRejected;
      if (ev.status === 'completed' || isEventEnded(ev, nowMs)) {
        return interpolate(t.privateInvite.statusPast, { past: t.organizer.past });
      }
      return t.privateInvite.statusLive;
    }
    if (ev.status === 'cancelled') return t.statusLabels.cancelled;
    if (ev.status === 'draft') return t.statusLabels.draft;
    if (ev.moderationStatus === 'pending') return t.statusLabels.pending;
    if (ev.moderationStatus === 'rejected') return t.statusLabels.rejected;
    if (ev.status === 'completed' || isEventEnded(ev, nowMs)) return t.organizer.past;
    return t.statusLabels.approved;
  };

  const handleToggleRemindersClick = async () => {
    if (!onToggleEventReminders || togglingReminders) return;
    setTogglingReminders(true);
    try {
      await onToggleEventReminders(!eventRemindersEnabled);
    } finally {
      setTogglingReminders(false);
    }
  };

  const activeMyEventsBucket = myEventsBuckets[myEventsFilter];
  const activeInterestedList = interestedBuckets[interestedFilter];

  const myEventsCounts = {
    added: myEventsBuckets.added.events.length + myEventsBuckets.added.inteqal.length,
    pending:
      myEventsBuckets.pending.events.length +
      myEventsBuckets.pending.inteqal.length +
      userBanners.filter((b) => b.status === 'pending').length,
    approved: myEventsBuckets.approved.events.length + myEventsBuckets.approved.inteqal.length,
    rejected: myEventsBuckets.rejected.events.length + myEventsBuckets.rejected.inteqal.length,
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Top Tabs inside My Activity: My Events | Interested | Notifications */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1 bg-surface-subtle border border-accent/35 rounded-xl w-full sm:w-auto sm:inline-flex">
        {(
          [
            { id: 'my-events', label: t.myEvents.tabMyEvents, count: myEventsCounts.added },
            { id: 'interested', label: t.myEvents.tabInterested, count: interestedBuckets.counts.all },
            {
              id: 'notifications',
              label: 'Notifications',
              count: unreadNotifications.length + pendingIncomingRequestsCount,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[42px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap tabular-nums inline-flex items-center gap-1.5 ${
              activeTab === tab.id
                ? 'bg-primary text-bg shadow-xs border border-accent/40'
                : 'text-text-primary hover:text-primary'
            }`}
          >
            <span>{tab.label}</span>
            {tab.id === 'notifications' ? (
              tab.count > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-xs font-bold ${
                    activeTab === tab.id
                      ? 'bg-bg text-primary'
                      : 'bg-maroon text-white'
                  }`}
                >
                  {tab.count}
                </span>
              )
            ) : (
              <span>({tab.count})</span>
            )}
          </button>
        ))}
      </div>

      {/* TAB 1: MY EVENTS */}
      {activeTab === 'my-events' && (
        <div className="space-y-4">
          {!isSignedIn ? (
            <div className="bg-surface rounded-3xl border border-accent/40 p-8 text-center space-y-4 shadow-xs">
              <p className="text-sm text-text-secondary">{t.details.signInToRsvp}</p>
              <button
                type="button"
                onClick={onRequireSignIn}
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover cursor-pointer"
              >
                {t.actions.loginOrSignup}
              </button>
            </div>
          ) : (
            <>
              {showContactPrivacyNotice && (
                <div className="rounded-2xl border border-accent/55 bg-surface-cream p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Icon icon={Lock} size="sm" className="text-primary mt-0.5" />
                    <div className="text-xs sm:text-sm text-text-primary leading-relaxed">
                      <span className="font-semibold text-primary">{t.contactPrivacy.privacyUpdateTitle}: </span>
                      {t.contactPrivacy.legacyNoticeBannerPrefix}
                      <span className="font-semibold">&ldquo;{t.contactPrivacy.hiddenLabel}&rdquo;</span>
                      {t.contactPrivacy.legacyNoticeBannerSuffix}
                    </div>
                  </div>
                  {onDismissContactPrivacyNotice && (
                    <button
                      type="button"
                      onClick={onDismissContactPrivacyNotice}
                      className="min-h-12 px-3.5 py-1.5 rounded-xl bg-primary text-bg text-xs font-semibold hover:bg-primary-hover cursor-pointer whitespace-nowrap self-start sm:self-center shrink-0"
                    >
                      {t.contactPrivacy.gotIt}
                    </button>
                  )}
                </div>
              )}

              {/* Status cards carousel: Added, Pending, Approved, Rejected */}
              <PeekCarousel
                items={[
                  {
                    id: 'added' as const,
                    label: 'Added',
                    subtitle: 'Total listings',
                    count: myEventsCounts.added,
                    tone: 'emerald' as const,
                    icon: Layers,
                  },
                  {
                    id: 'pending' as const,
                    label: t.statusLabels.pending,
                    subtitle: 'Awaiting review',
                    count: myEventsCounts.pending,
                    tone: 'gold' as const,
                    icon: Clock,
                  },
                  {
                    id: 'approved' as const,
                    label: t.statusLabels.approved,
                    subtitle: 'Public & live',
                    count: myEventsCounts.approved,
                    tone: 'emerald' as const,
                    icon: CheckCircle2,
                  },
                  {
                    id: 'rejected' as const,
                    label: t.statusLabels.rejected,
                    subtitle: 'Needs updates',
                    count: myEventsCounts.rejected,
                    tone: 'red' as const,
                    icon: XCircle,
                  },
                ]}
                itemKey={(card) => card.id}
                ariaLabel="Listing status summary"
                title="Listing Status"
                variant="status"
                desktopCols={4}
                cardWidth="86%"
                gap={12}
                renderItem={(card, _idx, ctx) => {
                  const active = myEventsFilter === card.id;
                  const Icon = card.icon;
                  const activeClasses =
                    card.tone === 'red'
                      ? 'bg-red-700 text-white border-red-700 shadow-sm'
                      : 'bg-primary text-bg border-primary shadow-sm';
                  const idleClasses =
                    card.tone === 'red'
                      ? 'bg-surface text-text-primary border-red-200 hover:border-red-400'
                      : 'bg-surface text-text-primary border-accent/40 hover:border-primary/60';
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        if (ctx.shouldSuppressClick()) return;
                        setMyEventsFilter(card.id);
                      }}
                      className={`w-full h-full min-h-[96px] rounded-2xl border p-4 text-left flex flex-col justify-between gap-2 cursor-pointer transition-all ${
                        active ? activeClasses : idleClasses
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span
                          className={`text-xs font-semibold uppercase tracking-wide ${
                            active
                              ? 'text-white/90'
                              : card.tone === 'red'
                              ? 'text-red-700'
                              : card.tone === 'gold'
                              ? 'text-accent-ink'
                              : 'text-primary'
                          }`}
                        >
                          {card.label}
                        </span>
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active
                              ? 'text-white'
                              : card.tone === 'red'
                              ? 'text-red-600'
                              : card.tone === 'gold'
                              ? 'text-accent'
                              : 'text-primary'
                          }`}
                        />
                      </div>
                      <div className="flex items-baseline justify-between gap-2 w-full">
                        <span className="text-2xl font-bold tabular-nums leading-none">
                          {card.count}
                        </span>
                        <span
                          className={`text-xs truncate ${
                            active ? 'text-white/80' : 'text-text-secondary'
                          }`}
                        >
                          {card.subtitle}
                        </span>
                      </div>
                    </button>
                  );
                }}
              />

              <div ref={myEventsListRef}>
                {activeMyEventsBucket.events.length === 0 &&
                activeMyEventsBucket.inteqal.length === 0 &&
                !(myEventsFilter === 'pending' && userBanners.some((b) => b.status === 'pending')) ? (
                  <p className="py-2 text-sm text-text-secondary">
                    {myEventsFilter === 'added'
                      ? t.activity.emptyListings
                      : interpolate(t.activity.emptyFilteredListings, { filter: myEventsFilter })}
                  </p>
                ) : (
                  <div className="space-y-4">
                  {/* Reject Reason Summary Callouts when Rejected items exist */}
                  {activeMyEventsBucket.events
                    .filter((ev) => ev.moderationStatus === 'rejected')
                    .map((ev) => (
                      <div
                        key={`rej-${ev.id}`}
                        className="p-4 rounded-2xl bg-red-50 border border-red-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-red-700">Rejected</span>
                            <span className="text-xs text-text-secondary">·</span>
                            <span className="text-sm font-semibold text-text-primary truncate">
                              {ev.title}
                            </span>
                          </div>
                          <p className="text-xs text-red-800 break-words">
                            Reason:{' '}
                            {ev.rejectionReason?.trim() || t.activity.defaultRejectionReason}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectEvent(ev)}
                          className="shrink-0 min-h-12 px-3 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer self-start sm:self-auto"
                        >
                          Details
                        </button>
                      </div>
                    ))}

                  {activeMyEventsBucket.inteqal
                    .filter((item) => item.status === 'rejected' || item.moderationStatus === 'rejected')
                    .map((item) => (
                      <div
                        key={`rej-inteqal-${item.id}`}
                        className="p-4 rounded-2xl bg-red-50 border border-red-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-red-700">Rejected</span>
                            <span className="text-xs text-text-secondary">·</span>
                            <span className="text-sm font-semibold text-text-primary truncate">
                              Inteqal: {item.deceasedName}
                            </span>
                          </div>
                          <p className="text-xs text-red-800 break-words">
                            Reason:{' '}
                            {item.rejectionReason?.trim() || t.activity.defaultRejectionReason}
                          </p>
                        </div>
                        {onSelectInteqal && (
                          <button
                            type="button"
                            onClick={() => onSelectInteqal(item)}
                            className="shrink-0 min-h-12 px-3 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer self-start sm:self-auto"
                          >
                            Details
                          </button>
                        )}
                      </div>
                    ))}

                  {myEventsFilter === 'pending' &&
                    userBanners.filter((b) => b.status === 'pending').length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {userBanners
                          .filter((b) => b.status === 'pending')
                          .map((b) => (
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
                    )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {activeMyEventsBucket.inteqal.map((item) => {
                      const meta = buildInteqalCardMeta(item, lang, isAdmin);
                      return (
                        <InteqalCard
                          key={item.id}
                          item={item}
                          lang={lang}
                          hijriMonthStarts={hijriMonthStarts}
                          statusBadge={meta.statusBadge}
                          expiryLabel={meta.expiryLabel}
                          onSelect={(selected) => onSelectInteqal?.(selected)}
                        />
                      );
                    })}
                    {activeMyEventsBucket.events.map((ev) => {
                      const canManageEv = Boolean(
                        isAdmin ||
                          (currentUid &&
                            (ev.createdBy === currentUid || ev.organizerId === currentUid))
                      );
                      const canRepostEv = Boolean(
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
                          statusLabel={getEventStatusLabel(ev)}
                          canShare={!isPrivateEvent(ev) || canManageEv}
                          showResponseCount={
                            canManageEv &&
                            ev.status !== 'draft' &&
                            ev.moderationStatus !== 'pending' &&
                            ev.moderationStatus !== 'rejected'
                          }
                          onSelect={onSelectEvent}
                          onSelectInteqalById={onSelectInteqalById}
                          onRepost={canRepostEv ? onRepostEvent : undefined}
                        />
                      );
                    })}
                  </div>
                </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: INTERESTED (Yes, No, Maybe with filter, upcoming first) */}
      {activeTab === 'interested' && (
        <div className="space-y-4">
          {!isSignedIn ? (
            <div className="bg-surface rounded-3xl border border-accent/40 p-8 text-center space-y-4 shadow-xs">
              <p className="text-sm text-text-secondary">{t.details.signInToRsvp}</p>
              <button
                type="button"
                onClick={onRequireSignIn}
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover cursor-pointer"
              >
                {t.actions.loginOrSignup}
              </button>
            </div>
          ) : (
            <>
              <PeekCarousel
                items={[
                  {
                    id: 'all' as const,
                    label: 'All',
                    subtitle: 'All responses',
                    count: interestedBuckets.counts.all,
                    tone: 'emerald' as const,
                    icon: Layers,
                  },
                  {
                    id: 'yes' as const,
                    label: t.details.yesShort,
                    subtitle: 'Going',
                    count: interestedBuckets.counts.yes,
                    tone: 'emerald' as const,
                    icon: CheckCircle2,
                  },
                  {
                    id: 'maybe' as const,
                    label: t.details.maybeShort,
                    subtitle: 'Interested',
                    count: interestedBuckets.counts.maybe,
                    tone: 'gold' as const,
                    icon: HelpCircle,
                  },
                  {
                    id: 'no' as const,
                    label: t.details.noShort,
                    subtitle: 'Not going',
                    count: interestedBuckets.counts.no,
                    tone: 'slate' as const,
                    icon: XCircle,
                  },
                ]}
                itemKey={(card) => card.id}
                ariaLabel="RSVP status summary"
                title="RSVP Status"
                variant="status"
                desktopCols={4}
                cardWidth="86%"
                gap={12}
                renderItem={(card, _idx, ctx) => {
                  const active = interestedFilter === card.id;
                  const Icon = card.icon;
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        if (ctx.shouldSuppressClick()) return;
                        setInterestedFilter(card.id);
                      }}
                      className={`w-full h-full min-h-[96px] rounded-2xl border p-4 text-left flex flex-col justify-between gap-2 cursor-pointer transition-all ${
                        active
                          ? 'bg-primary text-bg border-primary shadow-sm'
                          : 'bg-surface text-text-primary border-accent/40 hover:border-primary/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span
                          className={`text-xs font-semibold uppercase tracking-wide ${
                            active
                              ? 'text-white/90'
                              : card.tone === 'gold'
                              ? 'text-accent-ink'
                              : card.tone === 'slate'
                              ? 'text-text-secondary'
                              : 'text-primary'
                          }`}
                        >
                          {card.label}
                        </span>
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active
                              ? 'text-white'
                              : card.tone === 'gold'
                              ? 'text-accent'
                              : card.tone === 'slate'
                              ? 'text-text-secondary'
                              : 'text-primary'
                          }`}
                        />
                      </div>
                      <div className="flex items-baseline justify-between gap-2 w-full">
                        <span className="text-2xl font-bold tabular-nums leading-none">
                          {card.count}
                        </span>
                        <span
                          className={`text-xs truncate ${
                            active ? 'text-white/80' : 'text-text-secondary'
                          }`}
                        >
                          {card.subtitle}
                        </span>
                      </div>
                    </button>
                  );
                }}
              />

              <div ref={interestedListRef}>
                {activeInterestedList.length === 0 ? (
                  <p className="py-2 text-sm text-text-secondary">
                    {interestedFilter === 'all'
                      ? t.activity.emptyRsvp
                      : t.activity.emptyFilteredRsvp}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {activeInterestedList.map(({ ev, rsvp }) => {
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
                          hijriMonthStarts={hijriMonthStarts}
                          userRsvp={rsvp}
                          distanceKm={getDistanceToEventKm(ev, userLocation)}
                          canShare={!isPrivateEvent(ev) || canManageEv}
                          statusLabel={
                            rsvp === 'yes'
                              ? t.details.yesShort
                              : rsvp === 'maybe'
                              ? t.details.maybeShort
                              : t.details.noShort
                          }
                          onSelect={onSelectEvent}
                          onSelectInteqalById={onSelectInteqalById}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: NOTIFICATIONS & SAMPARK INBOX */}
      {activeTab === 'notifications' && (
        <div className="space-y-4">
          {isSignedIn &&
            (incomingContactRequests.length > 0 || outgoingContactRequests.length > 0) && (
              <div className="bg-surface rounded-3xl border border-accent/40 shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-accent/20 bg-bg flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-primary">
                    <Icon icon={MessageSquare} size="sm" />
                    <span>{t.activity.inboxHeading}</span>
                  </div>
                  {pendingIncomingRequestsCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-primary text-bg text-xs font-semibold tabular-nums">
                      {pendingIncomingRequestsCount} pending
                    </span>
                  )}
                </div>

                {incomingContactRequests.length > 0 && (
                  <div className="divide-y divide-accent/20">
                    {incomingContactRequests.map((req) => {
                      const isPending = req.status === 'pending';
                      const isBusy = busyRequestId === req.id;
                      const actionErr = requestActionErrors[req.id];
                      return (
                        <div key={req.id} className="p-4 sm:p-5 space-y-3">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 space-y-0.5">
                              <div className="text-sm font-bold text-text-primary break-words">
                                {req.requesterName}
                              </div>
                              <div className="text-xs text-text-secondary truncate">
                                Listing: <span className="font-medium text-primary">{req.targetTitle}</span>
                              </div>
                            </div>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap border ${
                                req.status === 'replied'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : req.status === 'declined'
                                  ? 'bg-slate-100 text-slate-600 border-slate-300'
                                  : 'bg-amber-50 text-amber-800 border-amber-300'
                              }`}
                            >
                              {req.status === 'replied'
                                ? req.contactShared
                                  ? 'Number Shared'
                                  : 'Replied'
                                : req.status === 'declined'
                                ? 'Declined'
                                : 'Pending Reply'}
                            </span>
                          </div>

                          <p className="text-xs sm:text-sm text-text-primary bg-bg border border-accent/25 rounded-xl p-3 break-words">
                            &ldquo;{req.message}&rdquo;
                          </p>

                          {req.replyMessage && (
                            <div className="text-xs text-text-secondary px-1">
                              <span className="font-semibold text-text-primary">{t.activity.yourReplyLabel} </span>
                              {req.replyMessage}
                            </div>
                          )}

                          {isPending && onReplyContactRequest && (
                            <div className="space-y-2.5 pt-1">
                              <input
                                type="text"
                                maxLength={400}
                                value={replyDrafts[req.id] || ''}
                                onChange={(e) =>
                                  setReplyDrafts((prev) => ({
                                    ...prev,
                                    [req.id]: e.target.value,
                                  }))
                                }
                                placeholder={t.activity.replyPlaceholder}
                                className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-white border border-accent/40 text-base sm:text-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary min-h-12"
                              />
                              {actionErr && (
                                <p className="text-xs font-medium text-red-700">{actionErr}</p>
                              )}
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleContactReply(req, 'reply_share')}
                                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                >
                                  <Icon icon={Phone} size="sm" />
                                  <span>{t.activity.replyAndShare}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleContactReply(req, 'reply_only')}
                                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-primary/40 bg-white hover:bg-bg text-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                >
                                  <Icon icon={Send} size="sm" />
                                  <span>{t.activity.replyOnly}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleContactReply(req, 'decline')}
                                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer disabled:opacity-50"
                                >
                                  {t.activity.decline}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {outgoingContactRequests.length > 0 && (
                  <div className="border-t border-accent/25 divide-y divide-accent/15 bg-bg/45">
                    <div className="px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-text-secondary">
                      {t.activity.sentRequestsHeading}
                    </div>
                    {outgoingContactRequests.map((req) => (
                      <div key={req.id} className="px-5 py-3.5 space-y-1.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-text-primary break-words">
                            {req.targetTitle}
                          </span>
                          {req.contactShared && req.sharedContactNumber ? (
                            <a
                              href={`tel:${req.sharedContactNumber}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-primary text-white font-semibold tabular-nums hover:bg-primary-hover"
                            >
                              <Icon icon={Phone} size="sm" />
                              <span>{req.sharedContactNumber}</span>
                            </a>
                          ) : (
                            <span className="text-xs font-semibold text-accent-ink">
                              {req.status === 'replied'
                                ? t.contactPrivacy.repliedBadge
                                : req.status === 'declined'
                                ? t.contactPrivacy.notSharedBadge
                                : t.contactPrivacy.waitingReplyBadge}
                            </span>
                          )}
                        </div>
                        <p className="text-text-secondary">
                          {t.contactPrivacy.yourMessageLabel} &ldquo;{req.message}&rdquo;
                        </p>
                        {req.replyMessage && (
                          <div className="p-2.5 rounded-xl bg-white border border-accent/25 text-text-primary">
                            <span className="font-semibold">{t.contactPrivacy.organizerReplyLabel} </span>
                            {req.replyMessage}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

          <div className="bg-surface rounded-3xl border border-accent/40 shadow-xs overflow-hidden">
            {/* 2-Hour Event Reminder Switch */}
            <div className="px-5 py-4 border-b border-accent/20 flex items-center justify-between gap-3">
              <div className="min-w-0 flex items-start gap-2.5">
                <Icon icon={Clock} size="sm" className="text-primary mt-0.5" />
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-text-primary">
                      Event Reminders (2 hours before)
                    </span>
                    {scheduledReminderCount > 0 && (
                      <span className="text-xs font-semibold text-primary tabular-nums">
                        · {scheduledReminderCount} active
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-text-secondary leading-snug">
                    {t.activity.reminderHint}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={eventRemindersEnabled}
                aria-label="Event Reminders (2 hours before)"
                disabled={togglingReminders || !onToggleEventReminders}
                onClick={() => void handleToggleRemindersClick()}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-60 ${
                  eventRemindersEnabled
                    ? 'bg-primary border-primary'
                    : 'bg-border-warm border-accent/40'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                    eventRemindersEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Mark all as read bar */}
            <div className="px-5 py-3 border-b border-accent/20 bg-bg flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-text-secondary">
                <Icon icon={Bell} size="sm" className="text-primary" />
                <span>
                  {unreadNotifications.length > 0
                    ? `${unreadNotifications.length} unread · ${notifications.length} total`
                    : `${notifications.length} notifications`}
                </span>
              </div>
              {onMarkAllNotificationsRead && (
                <button
                  type="button"
                  data-compact-icon="true"
                  disabled={unreadNotifications.length === 0}
                  onClick={onMarkAllNotificationsRead}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline cursor-pointer disabled:opacity-45 disabled:cursor-default"
                >
                  <Icon icon={CheckCheck} size="sm" />
                  <span>Mark all as read</span>
                </button>
              )}
            </div>

            {!isSignedIn && (
              <div className="px-5 py-3 border-b border-accent/20 flex items-center justify-between gap-2 bg-surface">
                <span className="text-xs text-text-secondary">
                  {t.activity.signInNotificationsHint}
                </span>
                <button
                  type="button"
                  data-compact-icon="true"
                  onClick={onSignInOrPrompt(onRequireSignIn)}
                  className="text-xs font-semibold text-primary hover:underline cursor-pointer shrink-0"
                >
                  Sign In
                </button>
              </div>
            )}

            {notifications.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-text-secondary">
                {t.activity.emptyNotifications}
              </div>
            ) : (
              <div className="divide-y divide-accent/20">
                {notifications.map((n) => {
                  const isRead = readNotificationIds.has(n.id);
                  const dotColor = classifyNotificationColor(n);
                  const dotClass =
                    dotColor === 'red'
                      ? 'bg-red-500'
                      : dotColor === 'maroon'
                      ? 'bg-maroon'
                      : 'bg-emerald-600';

                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        if (!isRead) onMarkNotificationRead?.(n.id);
                        if (n.eventId) {
                          const matched = allKnownEvents.find((e) => e.id === n.eventId);
                          if (matched) onSelectEvent(matched);
                        }
                      }}
                      className={`w-full px-5 py-4 text-left transition-colors cursor-pointer flex items-start gap-3 ${
                        isRead ? 'bg-surface opacity-80' : 'bg-bg hover:bg-surface-subtle'
                      }`}
                    >
                      <span
                        className={`mt-1.5 w-2.5 h-2.5 rounded-full shrink-0 ${
                          isRead ? 'bg-accent/35' : dotClass
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-primary truncate">
                            {n.type === 'reminder'
                              ? `Reminder · ${n.city || 'Upcoming Event'}`
                              : n.type === 'contact_request'
                              ? `${t.activity.contactNotifPrefix} · ${n.city || t.activity.directMessageFallback}`
                              : n.city || 'Community Update'}
                          </span>
                          <span
                            className={`shrink-0 font-semibold ${
                              isRead
                                ? 'text-text-secondary'
                                : dotColor === 'red'
                                ? 'text-red-700'
                                : dotColor === 'maroon'
                                ? 'text-maroon'
                                : 'text-emerald-700'
                            }`}
                          >
                            {isRead ? 'Read' : 'New'}
                          </span>
                        </div>
                        <div className="text-sm font-semibold text-text-primary break-words">
                          {n.title}
                        </div>
                        <p className="text-xs text-text-secondary leading-relaxed break-words">
                          {n.message}
                        </p>
                        {typeof n.createdAt === 'string' && n.createdAt.length >= 10 && (
                          <div className="text-xs text-text-secondary/80">
                            {formatReadableDate(n.createdAt.slice(0, 10), lang)}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function onSignInOrPrompt(fn: () => void) {
  return () => fn();
}
