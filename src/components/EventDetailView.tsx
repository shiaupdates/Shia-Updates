import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calendar,
  CalendarPlus,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  FileText,
  Flag,
  HelpCircle,
  Link2,
  Link2Off,
  LocateFixed,
  Lock,
  MapPin,
  MessageSquare,
  Mic,
  MoreVertical,
  Navigation,
  Pencil,
  Phone,
  RefreshCw,
  Share2,
  ShieldAlert,
  Trash2,
  User,
  UserCheck,
  Users,
  Utensils,
  XCircle,
} from 'lucide-react';
import type {
  AttendanceStatus,
  CommunityEvent,
  ContactRequestRecord,
  EventAttendance,
  EventCategory,
  HijriMonthStartRecord,
  LanguageCode,
  ReportReason,
  UserGeoLocation,
} from '../types';
import { interpolate, TRANSLATIONS } from '../i18n/translations';
import {
  buildGoogleMapsDirectionsUrl,
  downloadEventIcs,
  formatDistanceLabel,
  formatReadableDate,
  formatTime12h,
  getEventCategoryLabel,
  getDistanceToEventKm,
  isEventWithinRadius,
  isPastEvent,
  MAX_EVENT_RADIUS_KM,
} from '../utils/formatters';
import { isEventPubliclyActive } from '../utils/eventExpiry';
import { getFatehaVisibilityInfo } from '../utils/fatehaPackages';
import { getEventSubcategoryLabel } from '../utils/categoryMigration';
import {
  extractEventDeceasedInfo,
  getDeceasedGenderLabel,
  isFatehaCategoryEvent,
  resolveEventCardImage,
} from '../utils/deceasedPerson';
import { formatIndianHijriDateLabel } from '../utils/indianShiaHijri';
import {
  buildPrivateInviteShareText,
  buildPrivateInviteUrl,
  isPrivateEvent,
} from '../utils/privateInvite';
import {
  buildEventSharePayload,
  copyShareText,
  shareListingWithPhoto,
} from '../utils/shareListing';
import {
  canViewerAccessPrivateContact,
  getContactVisibilityLabel,
  normalizeContactVisibility,
} from '../utils/contactPrivacy';
import {
  fetchListingPrivateContact,
  getCachedListingPrivateContact,
  subscribeEventAttendanceForOrganizer,
} from '../services/firestoreService';
import { CategoryIcon, ResilientImage } from './CategoryIcon';
import type { ContactRequestTarget } from './ContactRequestModal';
import { DeleteConfirmationDialog } from './DeleteConfirmationDialog';
import { EventCard } from './EventCard';
import { InteqalStrip } from './InteqalStrip';
import { PeekCarousel } from './PeekCarousel';
import { PhotoLightboxModal } from './PhotoLightboxModal';
import { ReportListingModal } from './ReportListingModal';
import { VerifiedOrganizerBadge } from './VerifiedOrganizerBadge';
import { EventMetaRow, Heading, Icon, InfoRow, Text } from './ui';

interface EventDetailViewProps {
  event: CommunityEvent;
  category?: EventCategory;
  allEvents?: CommunityEvent[];
  categories?: EventCategory[];
  lang: LanguageCode;
  hijriMonthStarts?: HijriMonthStartRecord[];
  userLocation: UserGeoLocation;
  locatingGps?: boolean;
  onUseCurrentGps?: () => void;
  isSignedIn: boolean;
  currentUid?: string | null;
  canManage?: boolean;
  userRsvp?: AttendanceStatus;
  userAttendanceMap?: Record<string, AttendanceStatus>;
  outgoingContactRequests?: ContactRequestRecord[];
  onOpenContactRequest?: (target: ContactRequestTarget) => void;
  onSelectEvent?: (event: CommunityEvent) => void;
  onViewSimilarAll?: (categoryId: string) => void;
  onEditEvent?: (event: CommunityEvent) => void;
  onDeleteEvent?: (event: CommunityEvent) => Promise<void>;
  onSelectInteqalById?: (inteqalId: string) => void;
  onSubmitAttendance: (eventId: string, status: AttendanceStatus) => Promise<void>;
  onToggleInviteLinkActive?: (eventId: string, active: boolean) => Promise<void>;
  onRegenerateInviteLink?: (eventId: string) => Promise<string>;
  onSwitchVisibility?: (
    event: CommunityEvent,
    nextVisibility: 'public' | 'private'
  ) => Promise<void>;
  onSubmitReport?: (reason: ReportReason, details: string) => Promise<{
    autoFlagged: boolean;
    reportCount: number;
  }>;
  onRequireSignIn: () => void;
}

interface EventHeaderMenuProps {
  event: CommunityEvent;
  lang: LanguageCode;
  isSignedIn: boolean;
  onRequireSignIn: () => void;
  onSubmitReport?: (reason: ReportReason, details: string) => Promise<{
    autoFlagged: boolean;
    reportCount: number;
  }>;
}

/**
 * Header ⋮ overflow menu for Event & Esal E Sawab detail pages.
 * Houses Add to Calendar and Report so they are not duplicated in the page body.
 */
export function EventHeaderMenu({
  event,
  lang,
  isSignedIn,
  onRequireSignIn,
  onSubmitReport,
}: EventHeaderMenuProps) {
  const t = TRANSLATIONS[lang];
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        data-compact-icon="true"
        aria-label="More options"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((prev) => !prev)}
        className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-full bg-transparent hover:bg-primary/10 text-primary flex items-center justify-center cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Icon icon={MoreVertical} size="md" />
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-1.5 w-52 rounded-2xl border border-accent/40 bg-surface shadow-lg py-1.5 z-50 overflow-hidden"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              if (!isSignedIn) {
                onRequireSignIn();
                return;
              }
              downloadEventIcs(event);
            }}
            className="w-full min-h-[44px] px-4 py-2.5 text-left text-sm font-medium text-text-primary hover:bg-surface-subtle flex items-center gap-3 cursor-pointer transition-colors"
          >
            <Icon icon={CalendarPlus} size="md" className="text-primary" />
            <span>{t.actions.addToCalendar}</span>
          </button>

          {onSubmitReport && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                if (!isSignedIn) {
                  onRequireSignIn();
                  return;
                }
                setReportModalOpen(true);
              }}
              className="w-full min-h-[44px] px-4 py-2.5 text-left text-sm font-medium text-text-primary hover:bg-red-50 hover:text-red-700 flex items-center gap-3 cursor-pointer transition-colors"
            >
              <Icon icon={Flag} size="md" className="text-slate-500" />
              <span>Report</span>
            </button>
          )}
        </div>
      )}

      {onSubmitReport && (
        <ReportListingModal
          isOpen={reportModalOpen}
          targetTitle={event.title}
          targetType="event"
          lang={lang}
          isSignedIn={isSignedIn}
          onRequireSignIn={onRequireSignIn}
          onClose={() => setReportModalOpen(false)}
          onSubmitReport={onSubmitReport}
        />
      )}
    </div>
  );
}

export function EventDetailView({
  event,
  category,
  allEvents = [],
  categories = [],
  lang,
  hijriMonthStarts = [],
  userLocation,
  locatingGps = false,
  onUseCurrentGps,
  isSignedIn,
  currentUid,
  canManage = false,
  userRsvp,
  userAttendanceMap = {},
  outgoingContactRequests = [],
  onOpenContactRequest,
  onSelectEvent,
  onViewSimilarAll,
  onEditEvent,
  onDeleteEvent,
  onSelectInteqalById,
  onSubmitAttendance,
  onToggleInviteLinkActive,
  onRegenerateInviteLink,
  onSwitchVisibility,
  onSubmitReport,
  onRequireSignIn,
}: EventDetailViewProps) {
  const t = TRANSLATIONS[lang];
  const isPrivate = isPrivateEvent(event);
  const isPublisher = Boolean(
    isSignedIn &&
      (canManage ||
        (currentUid && (event.createdBy === currentUid || event.organizerId === currentUid)))
  );
  const [submitting, setSubmitting] = useState<AttendanceStatus | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [fatehaPhotoFailed, setFatehaPhotoFailed] = useState(false);
  const [photoViewerOpen, setPhotoViewerOpen] = useState(false);
  const [fatihaGuideOpen, setFatihaGuideOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const [guestList, setGuestList] = useState<EventAttendance[]>([]);
  const [guestFilter, setGuestFilter] = useState<'all' | 'yes' | 'maybe' | 'no'>('all');
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteActionMsg, setInviteActionMsg] = useState<string | null>(null);
  const [copiedInviteText, setCopiedInviteText] = useState(false);
  const [switchingVisibility, setSwitchingVisibility] = useState(false);
  const [confirmPublicModalOpen, setConfirmPublicModalOpen] = useState(false);
  const [resolvedContactNumber, setResolvedContactNumber] = useState('');
  const [loadingContact, setLoadingContact] = useState(false);
  const fatihaGuidePanelId = useId();

  const resolvedImages = resolveEventCardImage(event);
  const fullImageSrc = resolvedImages.detailSrc || resolvedImages.cardSrc;

  useEffect(() => {
    setFatehaPhotoFailed(false);
    setPhotoViewerOpen(false);
    setFatihaGuideOpen(false);
    setDeleteDialogOpen(false);
    setDeleting(false);
    setDeleteError(null);
    setInviteActionMsg(null);
    setConfirmPublicModalOpen(false);
    setGuestFilter('all');
  }, [event.id, fullImageSrc]);

  useEffect(() => {
    if (!isPrivate || !isPublisher || !event.id || !event.organizerId) {
      setGuestList([]);
      return;
    }
    const unsub = subscribeEventAttendanceForOrganizer(event.id, event.organizerId, setGuestList);
    return () => unsub();
  }, [isPrivate, isPublisher, event.id, event.organizerId]);

  useEffect(() => {
    if (!copiedInviteText) return;
    const timer = window.setTimeout(() => setCopiedInviteText(false), 2200);
    return () => window.clearTimeout(timer);
  }, [copiedInviteText]);

  useEffect(() => {
    if (!copiedShare) return;
    const timer = window.setTimeout(() => setCopiedShare(false), 2200);
    return () => window.clearTimeout(timer);
  }, [copiedShare]);

  const distanceKm = getDistanceToEventKm(event, userLocation);
  const withinRadius =
    isPrivate || isPublisher || (distanceKm !== null && distanceKm <= MAX_EVENT_RADIUS_KM);
  const distLabel = formatDistanceLabel(distanceKm);

  const past = isPastEvent(event);
  const cancelled = event.status === 'cancelled';
  const categoryText = getEventCategoryLabel(category, event, lang);
  const isFateha = isFatehaCategoryEvent(event);
  const organizerUid = event.organizerId || event.createdBy || event.userId || '';
  const contactVisibility = normalizeContactVisibility(event);
  const canAccessPrivateContact = canViewerAccessPrivateContact({
    visibility: contactVisibility,
    isOwner: isPublisher,
    isAdmin: canManage,
    isSignedIn,
    userRsvp,
    targetType: 'event',
  });

  useEffect(() => {
    let cancelledFetch = false;
    if (!canAccessPrivateContact || !event.id) {
      setResolvedContactNumber('');
      setLoadingContact(false);
      return;
    }
    const cached = getCachedListingPrivateContact('event', event.id);
    if (typeof cached === 'string') {
      setResolvedContactNumber(cached);
    }
    setLoadingContact(cached === undefined);
    void fetchListingPrivateContact('event', event.id, {
      legacyFallback: event.contactNumber,
    })
      .then((num) => {
        if (!cancelledFetch) setResolvedContactNumber(num || '');
      })
      .finally(() => {
        if (!cancelledFetch) setLoadingContact(false);
      });
    return () => {
      cancelledFetch = true;
    };
  }, [canAccessPrivateContact, event.id, event.contactNumber]);

  const sharedContactReq = outgoingContactRequests.find(
    (r) => r.targetType === 'event' && r.targetId === event.id && r.contactShared && Boolean(r.sharedContactNumber)
  );
  const effectiveContactNumber = (
    resolvedContactNumber ||
    sharedContactReq?.sharedContactNumber ||
    ''
  ).trim();
  const canRequestSampark = Boolean(
    !isPublisher && !canManage && organizerUid && onOpenContactRequest
  );
  const showContactColumn = Boolean(
    effectiveContactNumber ||
      loadingContact ||
      isPublisher ||
      canManage ||
      canRequestSampark ||
      contactVisibility === 'yes_attendees' ||
      (contactVisibility === 'public' && !isSignedIn)
  );

  const categoryMap = useMemo(() => {
    const m: Record<string, EventCategory> = {};
    for (const c of categories) m[c.id] = c;
    if (category) m[category.id] = category;
    return m;
  }, [categories, category]);

  const similarEvents = useMemo(() => {
    if (isPrivate || !onSelectEvent || allEvents.length === 0) return [];
    const currentCity = (event.city || '').trim().toLowerCase();
    const candidates = allEvents.filter((ev) => {
      if (ev.id === event.id) return false;
      if (!isEventPubliclyActive(ev)) return false;
      if (!isEventWithinRadius(ev, userLocation, MAX_EVENT_RADIUS_KM)) return false;
      const evIsFateha = isFatehaCategoryEvent(ev);
      if (isFateha) return evIsFateha;
      return !evIsFateha;
    });

    const scored = candidates
      .map((ev) => {
        const sameCat = ev.categoryId === event.categoryId;
        const sameCity = (ev.city || '').trim().toLowerCase() === currentCity;
        const score = (sameCat ? 4 : 0) + (sameCity ? 2 : 0);
        return { ev, score };
      })
      .filter((entry) => entry.score > 0 || isFateha);

    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return `${a.ev.eventDate} ${a.ev.startTime || ''}`.localeCompare(
        `${b.ev.eventDate} ${b.ev.startTime || ''}`
      );
    });

    return scored.slice(0, 8).map((entry) => entry.ev);
  }, [allEvents, event.id, event.categoryId, event.city, isFateha, isPrivate, onSelectEvent, userLocation]);

  const deceasedInfo = extractEventDeceasedInfo(event, lang);
  const deceasedSubline =
    deceasedInfo.relationshipLabel || deceasedInfo.legacyNeutralFatherLabel;
  const niyazDetailsLower = (event.foodDetails || '').toLowerCase();
  const niyazDisplayLabel = event.foodAvailable
    ? niyazDetailsLower.includes('take away') ||
      niyazDetailsLower.includes('packet') ||
      niyazDetailsLower.includes('box')
      ? t.details.niyazTakeAway
      : t.details.niyazDineIn
    : t.details.noFoodInfo;
  const audienceText =
    event.audienceType === 'women'
      ? t.audience.women
      : event.audienceType === 'men'
      ? t.audience.men
      : t.audience.both;

  const parkingLabel =
    event.parkingAvailability === 'two_wheeler'
      ? t.details.parkingTwoWheeler
      : event.parkingAvailability === 'two_and_four_wheeler'
      ? t.details.parkingBoth
      : event.parkingAvailability === 'not_available'
      ? t.details.parkingNotAvailable
      : null;

  const handleConfirmDelete = async () => {
    if (!onDeleteEvent) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDeleteEvent(event);
      setDeleteDialogOpen(false);
    } catch (err) {
      setDeleteError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not delete this event. Please verify your permissions and try again.'
      );
    } finally {
      setDeleting(false);
    }
  };

  const renderPublisherActionButtons = () => {
    if (!isPublisher || (!onEditEvent && !onDeleteEvent)) return null;
    return (
      <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto sm:ml-auto">
        {onEditEvent && (
          <button
            type="button"
            onClick={() => onEditEvent(event)}
            className="min-h-[44px] flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap transition-colors shadow-xs"
          >
            <Icon icon={Pencil} size="sm" />
            <span>{t.actions.edit}</span>
          </button>
        )}
        {onDeleteEvent && (
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setDeleteDialogOpen(true);
            }}
            className="min-h-[44px] flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-red-700 text-white text-sm font-semibold hover:bg-red-800 inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap transition-colors shadow-xs"
          >
            <Icon icon={Trash2} size="sm" />
            <span>{t.actions.delete}</span>
          </button>
        )}
      </div>
    );
  };

  const deleteConfirmationModal = isPublisher && onDeleteEvent ? (
    <DeleteConfirmationDialog
      isOpen={deleteDialogOpen}
      itemTitle={event.title}
      confirmLabel={t.actions.delete}
      cancelLabel={t.actions.cancel}
      isDeleting={deleting}
      errorMessage={deleteError}
      onCancel={() => setDeleteDialogOpen(false)}
      onConfirm={handleConfirmDelete}
    />
  ) : null;

  const inviteActive = event.inviteLinkActive !== false && Boolean(event.privateToken);
  const privateInviteUrl = event.privateToken ? buildPrivateInviteUrl(event.privateToken) : '';
  const privateInviteShareText = privateInviteUrl
    ? buildPrivateInviteShareText({
        organizerName: event.organizerName,
        eventTitle: event.title,
        inviteUrl: privateInviteUrl,
        dateLine: event.eventDate ? formatReadableDate(event.eventDate) : undefined,
        timeLine: event.startTime ? formatTime12h(event.startTime) : undefined,
        locationLine: [event.venueName, event.city].filter(Boolean).join(', ') || undefined,
      })
    : '';

  const handleCopyInviteLink = async () => {
    if (!inviteActive || !privateInviteShareText) return;
    const copied = await copyShareText(privateInviteShareText);
    if (copied) {
      setCopiedInviteText(true);
    }
  };

  const handleToggleLinkClick = async () => {
    if (!onToggleInviteLinkActive || inviteBusy) return;
    setInviteBusy(true);
    setInviteActionMsg(null);
    try {
      const nextActive = event.inviteLinkActive === false;
      await onToggleInviteLinkActive(event.id, nextActive);
      setInviteActionMsg(
        nextActive
          ? t.privateInvite.linkEnabledToast
          : t.privateInvite.linkDisabledToast
      );
    } catch (err) {
      setInviteActionMsg(err instanceof Error ? err.message : 'Unable to update invite link status.');
    } finally {
      setInviteBusy(false);
    }
  };

  const handleRegenerateLinkClick = async () => {
    if (!onRegenerateInviteLink || inviteBusy) return;
    setInviteBusy(true);
    setInviteActionMsg(null);
    try {
      await onRegenerateInviteLink(event.id);
      setInviteActionMsg(t.privateInvite.linkRegeneratedToast);
    } catch (err) {
      setInviteActionMsg(err instanceof Error ? err.message : 'Unable to generate new invite link.');
    } finally {
      setInviteBusy(false);
    }
  };

  const handleSwitchVisibilityClick = async (nextVisibility: 'public' | 'private') => {
    if (!onSwitchVisibility || switchingVisibility) return;
    setSwitchingVisibility(true);
    setInviteActionMsg(null);
    try {
      await onSwitchVisibility(event, nextVisibility);
      setConfirmPublicModalOpen(false);
      setInviteActionMsg(
        nextVisibility === 'public'
          ? t.privateInvite.switchedToPublicToast
          : t.privateInvite.switchedToPrivateToast
      );
    } catch (err) {
      setInviteActionMsg(err instanceof Error ? err.message : 'Unable to change event visibility.');
    } finally {
      setSwitchingVisibility(false);
    }
  };

  const renderOrganizerPrivateControls = () => {
    if (!isPrivate || !isPublisher) return null;
    const organizerDisplay = (event.organizerName || 'Organizer').trim();
    return (
      <section className="rounded-2xl border border-text-primary/25 bg-surface-subtle p-4 sm:p-5 space-y-3.5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-text-primary text-bg text-xs font-semibold">
              <Icon icon={Lock} size="sm" className="text-accent" />
              <span>{t.privateInvite.controlsTitle}</span>
            </span>
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-md text-xs font-semibold border ${
              inviteActive
                ? 'bg-primary/10 border-primary/30 text-primary'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {inviteActive ? 'Active' : 'Paused'}
          </span>
        </div>

        <p className="text-xs sm:text-sm text-text-primary font-medium">
          &ldquo;{interpolate(t.privateInvite.inviteGreeting, { name: organizerDisplay })}&rdquo;
        </p>

        {inviteActive && privateInviteUrl ? (
          <div className="p-2.5 rounded-xl bg-surface border border-accent/35 text-xs text-text-secondary font-mono break-all select-all">
            {privateInviteUrl}
          </div>
        ) : (
          <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
            {t.privateInvite.linkPausedNote}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!inviteActive}
            onClick={() => void handleCopyInviteLink()}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-accent/50 bg-surface hover:bg-bg text-xs font-semibold text-text-primary inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap transition-colors"
          >
            {copiedInviteText ? (
              <Icon icon={Check} size="sm" className="text-primary" />
            ) : (
              <Icon icon={Copy} size="sm" className="text-primary" />
            )}
            <span>{copiedInviteText ? 'Invite Copied' : 'Copy Invite Link'}</span>
          </button>

          {onToggleInviteLinkActive && (
            <button
              type="button"
              disabled={inviteBusy}
              onClick={() => void handleToggleLinkClick()}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-accent/45 bg-surface hover:bg-bg text-xs font-semibold text-text-primary inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap transition-colors"
            >
              <Icon icon={Link2Off} size="sm" className="text-accent-ink" />
              <span>{event.inviteLinkActive === false ? 'Enable link' : 'Pause link'}</span>
            </button>
          )}

          {onRegenerateInviteLink && (
            <button
              type="button"
              disabled={inviteBusy}
              onClick={() => void handleRegenerateLinkClick()}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-accent/45 bg-surface hover:bg-bg text-xs font-semibold text-primary inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap transition-colors"
            >
              <Icon icon={RefreshCw} size="sm" className={inviteBusy ? 'animate-spin' : ''} />
              <span>{t.privateInvite.regenerateLink}</span>
            </button>
          )}
        </div>

        <p className="text-xs text-text-secondary">
          {t.privateInvite.regenerateNote}
        </p>

        {inviteActionMsg && (
          <div className="p-2.5 rounded-xl bg-surface border border-primary/30 text-xs font-medium text-primary">
            {inviteActionMsg}
          </div>
        )}
      </section>
    );
  };

  const renderVisibilitySwitchControl = () => {
    if (!isPublisher || !onSwitchVisibility || event.moderationStatus === 'rejected' || event.status === 'draft') {
      return null;
    }
    return (
      <section className="rounded-2xl border border-accent/35 bg-bg p-4 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <div className="text-xs font-bold text-text-primary">
              {t.privateInvite.visibilityPrefix}{' '}
              {isPrivate ? t.privateInvite.privateOptionLabel : t.privateInvite.publicOptionLabel}
            </div>
            <p className="text-xs text-text-secondary">
              {isPrivate
                ? t.privateInvite.switchToPublicHint
                : t.privateInvite.switchToPrivateHint}
            </p>
          </div>
          {isPrivate ? (
            <button
              type="button"
              disabled={switchingVisibility}
              onClick={() => setConfirmPublicModalOpen(true)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-accent/55 bg-surface hover:bg-surface-subtle text-xs font-semibold text-text-primary cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {t.privateInvite.makePublicButton}
            </button>
          ) : (
            <button
              type="button"
              disabled={switchingVisibility}
              onClick={() => void handleSwitchVisibilityClick('private')}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-text-primary/30 bg-surface hover:bg-surface-subtle text-xs font-semibold text-text-primary inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Icon icon={Lock} size="sm" />
              <span>{switchingVisibility ? t.privateInvite.updating : t.privateInvite.makePrivateButton}</span>
            </button>
          )}
        </div>

        {confirmPublicModalOpen && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2.5">
            <p className="text-xs font-medium text-amber-950">
              {t.privateInvite.confirmPublicBody}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={switchingVisibility}
                onClick={() => void handleSwitchVisibilityClick('public')}
                className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {switchingVisibility ? t.privateInvite.updating : t.privateInvite.confirmPublicButton}
              </button>
              <button
                type="button"
                disabled={switchingVisibility}
                onClick={() => setConfirmPublicModalOpen(false)}
                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-semibold text-amber-950 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {!isPrivate && inviteActionMsg && (
          <div className="p-2.5 rounded-xl bg-surface border border-primary/30 text-xs font-medium text-primary">
            {inviteActionMsg}
          </div>
        )}
      </section>
    );
  };

  const renderOrganizerGuestList = () => {
    if (!isPrivate || !isPublisher) return null;
    const yesGuests = guestList.filter((g) => g.status === 'yes');
    const maybeGuests = guestList.filter((g) => g.status === 'maybe');
    const noGuests = guestList.filter((g) => g.status === 'no');
    const filteredGuests =
      guestFilter === 'all' ? guestList : guestList.filter((g) => g.status === guestFilter);

    return (
      <section className="rounded-2xl border border-accent/45 bg-surface p-4 sm:p-5 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Icon icon={UserCheck} size="sm" className="text-primary" />
            <h2 className="text-sm sm:text-base font-bold text-primary">
              Guest List ({guestList.length})
            </h2>
          </div>
          <span className="text-xs font-medium text-text-secondary">
            {t.privateInvite.onlyVisibleToYou}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `Total (${guestList.length})` },
              { id: 'yes', label: `Yes (${yesGuests.length})` },
              { id: 'maybe', label: `Maybe (${maybeGuests.length})` },
              { id: 'no', label: `No (${noGuests.length})` },
            ] as const
          ).map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setGuestFilter(chip.id)}
              className={`min-h-[34px] px-3 py-1 rounded-lg border text-xs font-semibold cursor-pointer tabular-nums transition-colors ${
                guestFilter === chip.id
                  ? 'bg-primary text-bg border-primary'
                  : 'bg-bg text-text-primary border-accent/35 hover:bg-surface-subtle'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {filteredGuests.length === 0 ? (
          <div className="p-4 rounded-xl bg-bg border border-accent/25 text-xs text-text-secondary text-center">
            {t.privateInvite.noGuestResponses}
          </div>
        ) : (
          <ul className="divide-y divide-accent/20 max-h-64 overflow-y-auto rounded-xl border border-accent/30 bg-white">
            {filteredGuests.map((guest) => (
              <li
                key={`${guest.eventId}_${guest.userId}`}
                className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm"
              >
                <span className="font-semibold text-text-primary truncate">
                  {guest.userName?.trim() || 'Invited Guest'}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-md text-xs font-semibold shrink-0 ${
                    guest.status === 'yes'
                      ? 'bg-primary/10 text-primary'
                      : guest.status === 'maybe'
                      ? 'bg-accent/20 text-accent-ink'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {guest.status === 'yes'
                    ? t.details.yesShort
                    : guest.status === 'maybe'
                    ? t.details.maybeShort
                    : t.details.noShort}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  };

  const handleRsvp = async (status: AttendanceStatus) => {
    if (!withinRadius) return;
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    if (past || cancelled) return;
    setSubmitting(status);
    setFeedbackMsg(null);
    try {
      await onSubmitAttendance(event.id, status);
      setFeedbackMsg(
        status === 'yes'
          ? t.details.yesLabel
          : status === 'no'
          ? t.details.noLabel
          : t.details.maybeLabel
      );
    } catch {
      setFeedbackMsg('Could not update attendance. Please ensure you are online and signed in.');
    } finally {
      setSubmitting(null);
    }
  };

  const openSamparkModal = () => {
    if (!onOpenContactRequest || !organizerUid) return;
    onOpenContactRequest({
      targetType: 'event',
      targetId: event.id,
      targetTitle: isFateha ? deceasedInfo.name || event.title : event.title,
      targetCity: event.city,
      organizerUid,
      organizerName: event.organizerName,
      sober: isFateha,
    });
  };

  const renderContactColumn = (sober: boolean) => {
    if (!showContactColumn) return null;
    const labelColor = sober ? 'text-slate-500' : 'text-text-secondary';
    const iconColor = sober ? 'text-slate-400' : 'text-accent';
    const primaryBtnClass = sober
      ? 'bg-mourning hover:bg-mourning-deep text-white'
      : 'bg-primary hover:bg-primary-hover text-bg';
    const secondaryBtnClass = sober
      ? 'border-slate-300 bg-slate-50 hover:bg-mourning hover:text-white hover:border-mourning text-mourning-deep'
      : 'border-primary/35 bg-primary/8 hover:bg-primary hover:text-white text-primary';

    return (
      <div className="min-w-0 space-y-1">
        <InfoRow
          icon={Phone}
          label={t.details.contact}
          tone={sober ? 'mourning' : 'default'}
        />

        {loadingContact ? (
          <Text variant="caption" className={`${labelColor} ps-7`}>Loading...</Text>
        ) : effectiveContactNumber ? (
          <div className="space-y-0.5 ps-7">
            <a
              href={`tel:${effectiveContactNumber}`}
              className={`inline-flex items-center min-h-12 ds-label font-normal hover:underline tabular-nums break-all ${
                sober ? 'text-mourning-deep' : 'text-primary'
              }`}
            >
              {effectiveContactNumber}
            </a>
            {sharedContactReq && !canAccessPrivateContact && (
              <div className="text-xs font-medium text-primary">
                {t.contactPrivacy.sharedByOrganizer}
              </div>
            )}
            {(isPublisher || canManage) && (
              <div className={`text-xs ${labelColor}`}>
                Privacy: {getContactVisibilityLabel(contactVisibility, lang)}
              </div>
            )}
          </div>
        ) : isPublisher || canManage ? (
          <div className={`text-xs ${labelColor}`}>
            {t.contactPrivacy.noNumberSaved} ({getContactVisibilityLabel(contactVisibility, lang)})
          </div>
        ) : contactVisibility === 'yes_attendees' ? (
          <div className="space-y-2">
            <p className={`text-xs ${labelColor}`}>
              {interpolate(t.contactPrivacy.tapYesToViewNumber, { yes: t.details.yesShort })}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {!past && !cancelled && (
                <button
                  type="button"
                  disabled={submitting !== null}
                  onClick={() => void handleRsvp('yes')}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${primaryBtnClass}`}
                >
                  <Icon icon={Check} size="sm" />
                  <span>{isSignedIn ? t.details.yesShort : 'Sign In & Yes'}</span>
                </button>
              )}
              {canRequestSampark && (
                <button
                  type="button"
                  onClick={openSamparkModal}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${secondaryBtnClass}`}
                >
                  <Icon icon={MessageSquare} size="sm" />
                  <span>{t.contactPrivacy.contactButton}</span>
                </button>
              )}
            </div>
          </div>
        ) : contactVisibility === 'public' && !isSignedIn ? (
          <div className="space-y-1.5">
            <p className={`text-xs ${labelColor}`}>
              {t.contactPrivacy.signInToViewNumber}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onRequireSignIn}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${primaryBtnClass}`}
              >
                {t.contactPrivacy.signInButton}
              </button>
              {canRequestSampark && (
                <button
                  type="button"
                  onClick={openSamparkModal}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${secondaryBtnClass}`}
                >
                  <Icon icon={MessageSquare} size="sm" />
                  <span>{t.contactPrivacy.contactButton}</span>
                </button>
              )}
            </div>
          </div>
        ) : canRequestSampark ? (
          <div className="space-y-1.5">
            <p className={`text-xs ${labelColor}`}>
              {t.contactPrivacy.hiddenForPrivacy}
            </p>
            <button
              type="button"
              onClick={openSamparkModal}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${secondaryBtnClass}`}
            >
              <Icon icon={MessageSquare} size="sm" />
              <span>{t.contactPrivacy.contactButton}</span>
            </button>
          </div>
        ) : null}
      </div>
    );
  };

  if (isFateha) {
    const fatehaPhotoSrc = resolvedImages.detailSrc || deceasedInfo.fullPhotoUrl || event.posterUrl;
    const showFatehaPhoto = Boolean(fatehaPhotoSrc?.trim() && !fatehaPhotoFailed);
    const hasDistinctDescription = Boolean(
      event.description?.trim() &&
        (!event.additionalInfo || event.additionalInfo.trim() !== event.description.trim())
    );
    const hasNotesCard = Boolean(hasDistinctDescription || event.additionalInfo?.trim());
    const hasFatehaLocation = Boolean(
      event.venueName?.trim() || event.address?.trim() || event.city?.trim() || event.mapQuery?.trim()
    );
    const subTypeBadge = getEventSubcategoryLabel(event) || 'Esal E Sawab';
    const targetFatehaDate = event.expiredDate || event.eventDate;
    const formattedFatehaDate = formatReadableDate(targetFatehaDate, lang);
    const hijriFatehaDate = formatIndianHijriDateLabel(targetFatehaDate, hijriMonthStarts, lang);
    const formattedFatehaTime = event.startTime ? formatTime12h(event.startTime) : '';

    if (!withinRadius) {
      return (
        <div className="max-w-3xl mx-auto space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white shadow-xs p-6 sm:p-10 text-center space-y-4">
            <div className="mx-auto flex justify-center">
              <Icon icon={ShieldAlert} size="md" box boxTone="mourning" className="border-mourning-border" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h2 className="text-lg font-semibold text-mourning-deep">
                {t.location.outsideRadiusTitle}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {t.location.outsideRadiusMessage}
              </p>
              <p className="text-xs font-medium text-slate-500 pt-1 tabular-nums">
                {event.city}
                {distLabel ? ` · ${distLabel} ${t.location.kmAway}` : ''} · {userLocation.label}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              {onUseCurrentGps && (
                <button
                  type="button"
                  disabled={locatingGps}
                  onClick={onUseCurrentGps}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-mourning text-white text-sm font-medium hover:bg-mourning-deep inline-flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <Icon icon={LocateFixed} size="sm" />
                  <span>{locatingGps ? t.location.detectingGps : t.location.useCurrentGps}</span>
                </button>
              )}
            </div>
          </div>

          {isPublisher && (onEditEvent || onDeleteEvent) && (
            <div className="rounded-2xl border border-slate-200 bg-white shadow-xs p-4 sm:p-5 flex flex-wrap items-center justify-end gap-2.5">
              {renderPublisherActionButtons()}
            </div>
          )}
          {deleteConfirmationModal}
        </div>
      );
    }

    return (
      <div className="max-w-3xl mx-auto space-y-3">
        {event.status !== 'draft' && event.moderationStatus === 'pending' && (
          <div className="p-4 rounded-2xl bg-slate-100 border border-slate-300 text-sm text-text-primary font-medium">
            Pending Approval — This listing is visible only to you until an Admin approves it.
          </div>
        )}
        {event.moderationStatus === 'rejected' && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-sm text-red-800 space-y-1">
            <div className="font-semibold">
              Rejected — This listing was not approved for public visibility.
            </div>
            {event.rejectionReason && (
              <div className="text-xs sm:text-sm text-red-700">
                Reason: {event.rejectionReason}
              </div>
            )}
          </div>
        )}
        {cancelled && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-sm text-red-800 font-medium">
            {t.details.cancelledBanner}
          </div>
        )}
        {past && !cancelled && (
          <div className="p-4 rounded-2xl bg-slate-100 border border-slate-200 text-sm text-text-primary font-medium">
            {t.details.pastBanner}
          </div>
        )}

        {/* 1. Sober Deceased Profile Card (old big dark top header removed; Share is in bottom InteqalStrip) */}
        <section className="rounded-2xl border border-slate-300 bg-white shadow-xs overflow-hidden">
          <div className="p-4 flex flex-row items-start gap-4">
            {/* Left: Prominent 3:4 Portrait Photograph (~45% width on mobile, capped on desktop) */}
            <div className="w-[45%] max-w-[220px] sm:max-w-[240px] shrink-0">
              {showFatehaPhoto ? (
                <button
                  type="button"
                  onClick={() => setPhotoViewerOpen(true)}
                  aria-label={`View photo of ${deceasedInfo.name || event.title}`}
                  className="w-full aspect-[3/4] rounded-xl border border-slate-200 bg-slate-200 overflow-hidden shadow-xs block cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-mourning"
                >
                  <ResilientImage
                    src={fatehaPhotoSrc}
                    alt={deceasedInfo.name || event.title}
                    soberFallback
                    loading="eager"
                    className="w-full h-full object-cover object-top block"
                  />
                </button>
              ) : (
                <div className="w-full aspect-[3/4] rounded-xl border border-slate-200 bg-mourning-tint overflow-hidden shadow-xs flex items-center justify-center p-2.5 text-center">
                  <Icon icon={User} size="md" className="text-mourning-muted" />
                </div>
              )}
            </div>

            {/* Right: Badge, Full Name (wraps), Relationship, City & Quick Actions */}
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-300 ds-caption font-semibold text-mourning">
                  {subTypeBadge}
                </span>
                {isPrivate && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-bg border border-slate-300 ds-caption font-semibold text-text-primary">
                    <Icon icon={Lock} size="sm" className="text-accent-ink" />
                    <span>{t.privateInvite.badge}</span>
                  </span>
                )}
                {event.isVerifiedOrganizer && <VerifiedOrganizerBadge size="sm" />}
              </div>

              <Heading level={3} tone="mourning" className="break-words text-balance">
                {deceasedInfo.name || event.title}
              </Heading>

              {deceasedSubline && (
                <Text variant="label" className="font-normal text-mourning-muted break-words">
                  {deceasedSubline}
                </Text>
              )}

              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <Text variant="label" as="span" className="font-normal text-mourning-muted">
                  {categoryText}
                </Text>
                {deceasedInfo.gender && (
                  <>
                    <span aria-hidden="true" className="text-mourning-muted">·</span>
                    <Text variant="label" as="span" className="font-normal text-mourning-muted">
                      {getDeceasedGenderLabel(deceasedInfo.gender, lang)}
                    </Text>
                  </>
                )}
              </div>

              {event.city && (
                <div className="pt-0.5">
                  <EventMetaRow
                    icon={MapPin}
                    text={event.city}
                    tone="mourning"
                  />
                </div>
              )}

              {event.linkedInteqalId && onSelectInteqalById && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => onSelectInteqalById(event.linkedInteqalId!)}
                    className="min-h-12 px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-100 hover:bg-slate-200 ds-caption font-semibold text-mourning inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Icon icon={Link2} size="sm" />
                    <span>
                      Linked Inteqal: {event.linkedInteqalTitle || 'View Announcement'}
                    </span>
                  </button>
                </div>
              )}

              {hasFatehaLocation && (
                <div className="pt-1 flex flex-wrap items-center gap-2">
                  <a
                    href={buildGoogleMapsDirectionsUrl(event)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-12 px-4 rounded-xl bg-mourning text-white ds-btn-text hover:bg-mourning-deep inline-flex items-center gap-2 whitespace-nowrap transition-colors"
                  >
                    <Icon icon={Navigation} size="md" />
                    <span>{t.actions.getDirections}</span>
                  </a>
                </div>
              )}
            </div>
          </div>

          <InteqalStrip
            payload={buildEventSharePayload(event, lang, hijriMonthStarts)}
            lang={lang}
          />
        </section>

        {/* 2. Fateha Details Card */}
        <section className="rounded-2xl border border-slate-300 bg-white shadow-xs p-4 space-y-3">
          <div className="su-two-col">
            <InfoRow
              icon={Calendar}
              label={`${t.details.expiredDate} / Date`}
              value={formattedFatehaDate}
              sub={
                hijriFatehaDate || formattedFatehaTime ? (
                  <div className="space-y-0.5">
                    {hijriFatehaDate && <div>{hijriFatehaDate}</div>}
                    {formattedFatehaTime && (
                      <div className="inline-flex items-center gap-1.5 tabular-nums pt-0.5">
                        <Icon icon={Clock} size="sm" />
                        <span>{formattedFatehaTime}</span>
                      </div>
                    )}
                  </div>
                ) : undefined
              }
              tone="mourning"
            />

            {event.venueName && (
              <InfoRow
                icon={MapPin}
                label={`Venue / ${t.details.graveyardName}`}
                value={event.venueName}
                tone="mourning"
              />
            )}
          </div>

          {(event.organizerName || showContactColumn) && (
            <div className={event.organizerName && showContactColumn ? 'su-two-col' : 'grid grid-cols-1 gap-3'}>
              {event.organizerName && (
                <InfoRow
                  icon={User}
                  label={t.details.organizer}
                  value={
                    <span className="inline-flex items-center gap-1.5 flex-wrap">
                      <span>{event.organizerName}</span>
                      {event.isVerifiedOrganizer && <VerifiedOrganizerBadge size="xs" showLabel />}
                    </span>
                  }
                  tone="mourning"
                />
              )}

              {renderContactColumn(true)}
            </div>
          )}

          {isPublisher &&
            (() => {
              const fatehaVisibility = getFatehaVisibilityInfo(event, lang);
              if (!fatehaVisibility.totalDays && !event.endDate) return null;
              return (
                <InfoRow
                  icon={Clock}
                  label="Fateha Visibility Duration"
                  value={fatehaVisibility.summaryText}
                  sub={
                    fatehaVisibility.daysRemaining > 0
                      ? fatehaVisibility.daysRemaining === 1
                        ? 'Last day today'
                        : `${fatehaVisibility.daysRemaining} days remaining`
                      : undefined
                  }
                  tone="mourning"
                />
              );
            })()}

          {event.preacherName && (
            <InfoRow
              icon={User}
              label={t.details.preacher}
              value={event.preacherName}
              tone="mourning"
            />
          )}

          {hasFatehaLocation && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <InfoRow
                  icon={MapPin}
                  label={`${t.details.graveyardName} / Location`}
                  value={event.venueName || event.city || undefined}
                  sub={[event.address, event.city].filter(Boolean).join(', ') || undefined}
                  tone="mourning"
                  className="flex-1"
                />
                <a
                  href={buildGoogleMapsDirectionsUrl(event)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-12 inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-mourning text-white ds-btn-text hover:bg-mourning-deep transition-colors shrink-0 whitespace-nowrap"
                >
                  <Icon icon={Navigation} size="md" />
                  <span>{t.actions.getDirections}</span>
                </a>
              </div>
            </div>
          )}
        </section>

        {hasNotesCard && (
          <section className="rounded-2xl border border-slate-300 bg-bg shadow-xs p-4 space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2.5">
              <Icon icon={FileText} size="md" className="text-mourning" />
              <h2 className="su-section-title text-mourning-deep">
                {t.details.additionalNotes}
              </h2>
            </div>
            {hasDistinctDescription && (
              <p className="text-sm sm:text-base text-text-primary leading-relaxed whitespace-pre-line break-words">
                {event.description}
              </p>
            )}
            {event.additionalInfo?.trim() && (
              <p className="text-sm sm:text-base text-text-primary leading-relaxed whitespace-pre-line break-words">
                {event.additionalInfo}
              </p>
            )}
          </section>
        )}

        <section className="rounded-2xl border border-slate-300 bg-slate-100 p-4 space-y-1.5 shadow-xs">
          <h2 className="su-section-title text-mourning-deep">
            {t.details.fatehaRequestShort}
          </h2>
          <p className="text-xs sm:text-sm font-medium text-mourning leading-relaxed break-words">
            {t.details.fatehaRequestNote}
          </p>
        </section>

        <section className="rounded-2xl border border-slate-300 bg-white shadow-xs overflow-hidden">
          <button
            type="button"
            onClick={() => setFatihaGuideOpen((prev) => !prev)}
            aria-expanded={fatihaGuideOpen}
            aria-controls={fatihaGuidePanelId}
            className="w-full p-4 sm:p-5 text-left flex items-start sm:items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-mourning min-h-[68px]"
          >
            <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
              <Icon icon={BookOpen} size="md" box boxTone="mourning" className="mt-0.5 sm:mt-0 border-mourning-border" />
              <div className="min-w-0 flex-1 space-y-0.5">
                <h2 className="text-sm sm:text-base font-bold text-mourning-deep leading-snug break-words">
                  How to Recite Fatiha for the Deceased
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  Step-by-step recitation guide
                </p>
                <div className="pt-1 sm:hidden">
                  <span className="text-xs font-semibold text-mourning">
                    {fatihaGuideOpen ? 'Hide Guide' : 'View Guide'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 pt-0.5 sm:pt-0">
              <span className="hidden sm:inline text-xs font-semibold text-mourning whitespace-nowrap">
                {fatihaGuideOpen ? 'Hide Guide' : 'View Guide'}
              </span>
              <span className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-300 text-mourning flex items-center justify-center shrink-0">
                {fatihaGuideOpen ? (
                  <Icon icon={ChevronUp} size="sm" />
                ) : (
                  <Icon icon={ChevronDown} size="sm" />
                )}
              </span>
            </div>
          </button>

          <div
            id={fatihaGuidePanelId}
            aria-hidden={!fatihaGuideOpen}
            className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${
              fatihaGuideOpen
                ? 'grid-rows-[1fr] opacity-100'
                : 'grid-rows-[0fr] opacity-0 invisible'
            }`}
          >
            <div className="overflow-hidden">
              <div className="px-4 pb-5 pt-3 sm:px-6 sm:pb-6 border-t border-slate-200">
                <ol className="space-y-3 text-sm text-text-primary leading-relaxed">
                  <li className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-slate-100 border border-slate-300 text-mourning-deep text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      1
                    </span>
                    <div className="min-w-0">
                      <span className="font-semibold text-mourning-deep">
                        Form your intention (niyyah):
                      </span>{' '}
                      Intentionally dedicate the reward of your recitation to the specific deceased person (or to all deceased believers).
                    </div>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-slate-100 border border-slate-300 text-mourning-deep text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      2
                    </span>
                    <div className="min-w-0">
                      <span className="font-semibold text-mourning-deep">
                        Send Salawat:
                      </span>{' '}
                      Recite &quot;Allahumma salli &apos;ala Muhammadin wa ali Muhammad&quot; before and/or after reciting.
                    </div>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-slate-100 border border-slate-300 text-mourning-deep text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      3
                    </span>
                    <div className="min-w-0">
                      <span className="font-semibold text-mourning-deep">
                        Recite Surah Al-Fatiha:
                      </span>{' '}
                      Read the full chapter with focus and respect.
                    </div>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-slate-100 border border-slate-300 text-mourning-deep text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      4
                    </span>
                    <div className="min-w-0">
                      <span className="font-semibold text-mourning-deep">
                        Add recommended recitations (optional):
                      </span>{' '}
                      Many Shia traditions and scholars note reciting Surah Al-Ikhlas (often three times), Surah Al-Falaq, Surah An-Nas, and Ayat al-Kursi alongside Al-Fatiha.
                    </div>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-slate-100 border border-slate-300 text-mourning-deep text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      5
                    </span>
                    <div className="min-w-0">
                      <span className="font-semibold text-mourning-deep">
                        Make Dua (supplication):
                      </span>{' '}
                      Ask Allah to forgive their sins, grant them peace and mercy in the grave/Barzakh, and elevate their status.
                    </div>
                  </li>
                </ol>
              </div>
            </div>
          </div>
        </section>

        {renderOrganizerPrivateControls()}
        {renderVisibilitySwitchControl()}
        {isPublisher && (onEditEvent || onDeleteEvent) && (
          <div className="rounded-2xl border border-slate-200 bg-white shadow-xs p-4 sm:p-5 flex flex-wrap items-center justify-end gap-2.5">
            {renderPublisherActionButtons()}
          </div>
        )}
        {deleteConfirmationModal}
        <PhotoLightboxModal
          isOpen={photoViewerOpen && showFatehaPhoto}
          src={fatehaPhotoSrc || ''}
          alt={deceasedInfo.name || event.title}
          closeLabel={t.actions.close}
          onClose={() => setPhotoViewerOpen(false)}
        />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      {/* Main Full-Page Event Article */}
      <article className="bg-surface rounded-2xl overflow-hidden border border-accent/45 shadow-sm">
        {/* Top Hero Image (Clean, No Overlays) */}
        <div className="aspect-[16/9] max-h-[380px] w-full bg-primary-deep">
          <ResilientImage
            src={fullImageSrc}
            alt={event.title}
            fallbackTitle={event.title}
            loading="lazy"
          />
        </div>

        {/* Event Title & Details Below Image */}
        <div className="px-5 pt-5 pb-4 sm:px-8 sm:pt-7 sm:pb-5 border-b border-accent/25 bg-gradient-to-br from-surface-cream to-bg">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-2.5 min-w-0 flex-1">
              <h1 className="text-xl sm:text-3xl font-bold text-primary leading-tight text-balance">
                {event.title}
              </h1>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs sm:text-sm font-medium text-text-secondary">
                <span className="inline-flex items-center gap-1.5 text-primary font-semibold">
                  <CategoryIcon
                    iconName={category?.iconName || 'calendar'}
                    className="w-4 h-4 text-accent shrink-0"
                  />
                  <span>
                    {categoryText}
                    {getEventSubcategoryLabel(event) ? ` · ${getEventSubcategoryLabel(event)}` : ''}
                  </span>
                </span>
                {!isFateha && (
                  <>
                    <span aria-hidden="true" className="text-accent">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 text-accent-ink font-medium">
                      <Icon icon={Users} size="sm" className="text-accent" />
                      <span>{audienceText}</span>
                    </span>
                  </>
                )}
                <span aria-hidden="true" className="text-accent">
                  ·
                </span>
                <span className="inline-flex items-center gap-1.5 text-text-primary whitespace-nowrap leading-none">
                  <Icon icon={MapPin} size="sm" className="text-accent" />
                  <span>{event.city}</span>
                  {distLabel && (
                    <>
                      <span aria-hidden="true" className="text-accent">
                        ·
                      </span>
                      <span className="tabular-nums text-primary font-semibold">{distLabel}</span>
                    </>
                  )}
                </span>
                {isPrivate && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-text-primary text-bg text-xs font-semibold">
                    <Icon icon={Lock} size="sm" className="text-accent" />
                    <span>{t.privateInvite.badge}</span>
                  </span>
                )}
                {event.isVerifiedOrganizer && <VerifiedOrganizerBadge size="sm" showLabel />}
              </div>
            </div>
          </div>
        </div>

        {!withinRadius ? (
          <div className="p-6 sm:p-10 text-center space-y-4">
            <div className="mx-auto flex justify-center">
              <Icon icon={ShieldAlert} size="md" box boxTone="primary" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h2 className="text-lg font-semibold text-primary">
                {t.location.outsideRadiusTitle}
              </h2>
              <p className="text-sm text-text-secondary leading-relaxed">
                {t.location.outsideRadiusMessage}
              </p>
              <p className="text-xs font-medium text-text-secondary pt-1 tabular-nums">
                {event.city}
                {distLabel ? ` · ${distLabel} ${t.location.kmAway}` : ''} · {userLocation.label}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              {onUseCurrentGps && (
                <button
                  type="button"
                  disabled={locatingGps}
                  onClick={onUseCurrentGps}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-primary text-bg text-sm font-medium hover:bg-primary-hover inline-flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <Icon icon={LocateFixed} size="sm" />
                  <span>{locatingGps ? t.location.detectingGps : t.location.useCurrentGps}</span>
                </button>
              )}
            </div>

            {isPublisher && (onEditEvent || onDeleteEvent) && (
              <div className="pt-4 border-t border-accent/25 max-w-md mx-auto flex flex-wrap items-center justify-center gap-2.5">
                {renderPublisherActionButtons()}
              </div>
            )}
          </div>
        ) : (
          <div className="p-5 sm:p-8 space-y-6">
            {event.status !== 'draft' && event.moderationStatus === 'pending' && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-sm text-amber-900 font-medium">
                Pending Approval — This listing is visible only to you until an Admin approves it.
              </div>
            )}
            {event.moderationStatus === 'rejected' && (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 space-y-1">
                <div className="font-semibold">
                  Rejected — This listing was not approved for public visibility.
                </div>
                {event.rejectionReason && (
                  <div className="text-xs sm:text-sm text-red-700">
                    Reason: {event.rejectionReason}
                  </div>
                )}
              </div>
            )}
            {cancelled && (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 font-medium">
                {t.details.cancelledBanner}
              </div>
            )}
            {past && !cancelled && (
              <div className="p-4 rounded-xl bg-surface-subtle border border-accent/40 text-sm text-text-primary font-medium">
                {t.details.pastBanner}
              </div>
            )}

            {/* Deceased Person Tribute Card (for Isale Sawab, Chehlum, Barsi, Shahadat/Wafat, etc.) */}
            {deceasedInfo.hasAnyDetails && (
              <section className="rounded-2xl border border-accent/55 bg-gradient-to-br from-surface-cream via-bg to-accent-soft p-4 sm:p-5 shadow-xs">
                <div className="flex flex-col min-[360px]:flex-row items-start gap-4">
                  {deceasedInfo.photoUrl && !fatehaPhotoFailed && (
                    <div className="w-[104px] sm:w-[116px] shrink-0 mx-auto min-[360px]:mx-0">
                      <div className="w-full aspect-[3/4] rounded-xl border-[1.5px] border-accent bg-accent-soft overflow-hidden shadow-xs">
                        <img
                          src={deceasedInfo.photoUrl}
                          alt={deceasedInfo.name || event.title}
                          referrerPolicy="no-referrer"
                          onError={() => setFatehaPhotoFailed(true)}
                          className="w-full h-full object-cover object-top block"
                        />
                      </div>
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-xs font-semibold uppercase tracking-wide text-accent-ink">
                      {t.deceased.sectionTitle}
                    </div>
                    {deceasedInfo.name && (
                      <h2 className="text-base sm:text-xl font-bold text-primary leading-snug break-words">
                        {deceasedInfo.name}
                      </h2>
                    )}
                    {deceasedSubline && (
                      <p className="text-sm sm:text-base font-medium text-text-primary break-words">
                        {deceasedSubline}
                      </p>
                    )}
                    {deceasedInfo.gender && (
                      <p className="text-xs text-text-secondary">
                        {t.deceased.genderLabel}: {getDeceasedGenderLabel(deceasedInfo.gender, lang)}
                      </p>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* Key Event Facts Grid (Shared InfoRow styling) */}
            <section className="space-y-3.5">
              {/* Date & Time */}
              <div className="su-two-col">
                <InfoRow
                  icon={Calendar}
                  label={isFateha ? t.details.expiredDate : t.details.dateAndTime}
                  value={
                    isFateha
                      ? formatReadableDate(event.expiredDate || event.eventDate, lang)
                      : `${formatReadableDate(event.eventDate, lang)}${
                          event.endDate && event.endDate !== event.eventDate
                            ? ` – ${formatReadableDate(event.endDate, lang)}`
                            : ''
                        }`
                  }
                  sub={
                    isFateha
                      ? t.details.fatehaRequestNote
                      : formatIndianHijriDateLabel(event.eventDate, hijriMonthStarts, lang) || undefined
                  }
                />
                {!isFateha && event.startTime && (
                  <InfoRow
                    icon={Clock}
                    label="Time"
                    value={
                      event.endTime
                        ? `${formatTime12h(event.startTime)} – ${formatTime12h(event.endTime)}`
                        : formatTime12h(event.startTime)
                    }
                  />
                )}
              </div>

              {/* Preacher & Nauhakhwan Side-by-Side */}
              {(event.preacherName || (event.nauhakhwanNames && event.nauhakhwanNames.length > 0)) && (
                <div
                  className={`grid gap-3 sm:gap-4 ${
                    event.preacherName && event.nauhakhwanNames && event.nauhakhwanNames.length > 0
                      ? 'grid-cols-2'
                      : 'grid-cols-1'
                  }`}
                >
                  {event.preacherName && (
                    <InfoRow
                      icon={User}
                      label={t.details.preacher}
                      value={event.preacherName}
                    />
                  )}

                  {event.nauhakhwanNames && event.nauhakhwanNames.length > 0 && (
                    <InfoRow
                      icon={Mic}
                      label={t.details.nauhakhwan}
                      value={event.nauhakhwanNames.join(', ')}
                    />
                  )}
                </div>
              )}

              {/* Madhkhwan (If Present) */}
              {event.madhkhwanNames && event.madhkhwanNames.length > 0 && (
                <InfoRow
                  icon={Mic}
                  label={t.details.madhkhwan}
                  value={event.madhkhwanNames.join(', ')}
                />
              )}

              {/* Anjuman / Sangat */}
              {event.anjumanGroups && event.anjumanGroups.length > 0 && (
                <div className="min-w-0 space-y-1.5">
                  <InfoRow
                    icon={Users}
                    label={t.details.anjumanSangat}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 ps-7">
                    {event.anjumanGroups.map((group, idx) => (
                      <div
                        key={`detail-anjuman-${idx}`}
                        className="rounded-xl border border-accent/35 bg-bg px-3 py-2"
                      >
                        <Text variant="label" className="font-semibold text-text-primary">
                          {group.anjumanName}
                        </Text>
                        {group.nauhakhwanNames.length > 0 && (
                          <Text variant="caption" className="mt-0.5">
                            {t.details.nauhakhwan}: {group.nauhakhwanNames.join(', ')}
                          </Text>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Organizer & Contact Side-by-Side */}
              {(event.organizerName || showContactColumn) && (
                <div
                  className={`grid gap-3 sm:gap-4 ${
                    event.organizerName && showContactColumn ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {event.organizerName && (
                    <InfoRow
                      icon={Users}
                      label={t.details.organizer}
                      value={
                        <span className="inline-flex items-center gap-1.5 flex-wrap">
                          <span>{event.organizerName}</span>
                          {event.isVerifiedOrganizer && <VerifiedOrganizerBadge size="xs" showLabel />}
                        </span>
                      }
                    />
                  )}

                  {renderContactColumn(false)}
                </div>
              )}

              {/* Food & Niyaz & Parking Side-by-Side */}
              {!isFateha && (
                <div
                  className={`grid gap-3 sm:gap-4 ${
                    parkingLabel ? 'grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  <InfoRow
                    icon={Utensils}
                    label={t.details.foodAndNiyaz}
                    value={niyazDisplayLabel}
                  />

                  {parkingLabel && (
                    <InfoRow
                      icon={Car}
                      label={t.details.parkingLabel}
                      value={parkingLabel}
                    />
                  )}
                </div>
              )}
            </section>

            {/* Venue & Map Integration */}
            {(event.venueName || event.address || event.city || event.mapQuery) && (
              <section className="pt-4 border-t border-accent/25 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                  <InfoRow
                    icon={MapPin}
                    label={isFateha ? t.details.graveyardName : t.details.venueAndMap}
                    value={event.venueName || event.city || undefined}
                    sub={[event.address, event.city].filter(Boolean).join(', ') || undefined}
                    className="flex-1"
                  />
                  <a
                    href={buildGoogleMapsDirectionsUrl(event)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-12 inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-primary text-bg ds-btn-text hover:bg-primary-hover transition-colors shrink-0 whitespace-nowrap"
                  >
                    <Icon icon={Navigation} size="md" />
                    <span>{t.actions.getDirections}</span>
                  </a>
                </div>

                <div className="rounded-2xl overflow-hidden border border-accent/40 bg-bg h-52 sm:h-64">
                  <iframe
                    title={`Map for ${event.venueName || event.city || 'Event Location'}`}
                    loading="lazy"
                    className="w-full h-full border-0"
                    src={`https://maps.google.com/maps?q=${encodeURIComponent(
                      event.mapQuery || [event.venueName, event.address, event.city].filter(Boolean).join(', ')
                    )}&t=&z=14&ie=UTF8&iwloc=&output=embed`}
                  />
                </div>
              </section>
            )}

            {/* YES / MAYBE / NO ATTENDANCE (Hidden for Fateha listings) */}
            {!isFateha && (
              <section className="p-4 sm:p-5 rounded-2xl bg-surface-cream border border-accent/45 space-y-3">
                <div>
                  <h2 className="text-base font-semibold text-primary">
                    {t.details.attendanceHeading}
                  </h2>
                  <p className="text-xs text-text-secondary mt-0.5">
                    {t.details.attendanceSubheading}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={past || cancelled || submitting !== null}
                    onClick={() => handleRsvp('yes')}
                    className={`min-h-[44px] px-2.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                      userRsvp === 'yes'
                        ? 'bg-primary text-bg shadow-sm ring-2 ring-primary/30'
                        : 'bg-surface border border-accent/45 text-primary hover:bg-primary/5'
                    }`}
                  >
                    <Icon icon={Check} size="sm" />
                    <span>{t.details.yesShort}</span>
                  </button>

                  <button
                    type="button"
                    disabled={past || cancelled || submitting !== null}
                    onClick={() => handleRsvp('maybe')}
                    className={`min-h-[44px] px-2.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                      userRsvp === 'maybe'
                        ? 'bg-accent text-text-primary shadow-sm ring-2 ring-accent/40'
                        : 'bg-surface border border-accent/45 text-accent-ink hover:bg-accent/10'
                    }`}
                  >
                    <Icon icon={HelpCircle} size="sm" />
                    <span>{t.details.maybeShort}</span>
                  </button>

                  <button
                    type="button"
                    disabled={past || cancelled || submitting !== null}
                    onClick={() => handleRsvp('no')}
                    className={`min-h-[44px] px-2.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                      userRsvp === 'no'
                        ? 'bg-text-primary text-bg shadow-sm ring-2 ring-text-primary/30'
                        : 'bg-surface border border-accent/45 text-text-primary hover:bg-surface-subtle'
                    }`}
                  >
                    <Icon icon={XCircle} size="sm" />
                    <span>{t.details.noShort}</span>
                  </button>
                </div>

                {!isSignedIn && !past && !cancelled && (
                  <button
                    type="button"
                    onClick={onRequireSignIn}
                    className="text-xs font-semibold text-primary underline hover:text-primary-hover cursor-pointer"
                  >
                    {t.details.signInToRsvp}
                  </button>
                )}

                {feedbackMsg && (
                  <p className="text-xs font-semibold text-primary">{feedbackMsg}</p>
                )}

                {/* Real-time Attendance Estimation Summary (Organizer / Publisher & Admin only) */}
                {isPublisher && (
                  <>
                    <div className="pt-3 border-t border-accent/30 grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                      <div>
                        <div className="text-xs text-text-secondary">{t.details.confirmedEstimate}</div>
                        <div className="text-xl font-bold text-primary">{event.yesCount}</div>
                      </div>
                      <div>
                        <div className="text-xs text-text-secondary">
                          {t.audience.all === 'All Events' ? 'Maybe' : t.myEvents.attendingMaybe}
                        </div>
                        <div className="text-xl font-bold text-accent-ink">{event.maybeCount}</div>
                      </div>
                      <div>
                        <div className="text-xs text-text-secondary">No</div>
                        <div className="text-xl font-bold text-text-secondary">{event.noCount}</div>
                      </div>
                      <div>
                        <div className="text-xs text-text-secondary">{t.details.totalResponses}</div>
                        <div className="text-xl font-bold text-text-primary">{event.totalResponses}</div>
                      </div>
                    </div>
                    <p className="text-xs text-text-secondary">{t.details.maybeNote}</p>
                  </>
                )}
              </section>
            )}

            {/* Description & Additional Information */}
            {(!event.additionalInfo ||
              event.additionalInfo.trim() !== event.description.trim()) && (
              <section className="space-y-2">
                <p className="text-sm sm:text-base text-text-primary leading-relaxed whitespace-pre-line">
                  {event.description}
                </p>
              </section>
            )}

            {event.additionalInfo && (
              <section className="pt-3 border-t border-accent/25 text-sm">
                <div className="text-xs font-semibold text-primary mb-1">
                  {t.details.additionalNotes}
                </div>
                <p className="text-text-primary whitespace-pre-line">{event.additionalInfo}</p>
              </section>
            )}

            {renderOrganizerGuestList()}
            {renderOrganizerPrivateControls()}
            {renderVisibilitySwitchControl()}

            {/* Action Bar (Add to Calendar & Report live in top header ⋮ menu) */}
            {((!isPrivate || isPublisher) || (isPublisher && (onEditEvent || onDeleteEvent))) && (
              <section className="pt-4 border-t border-accent/25 flex flex-wrap items-center justify-between gap-3">
                {(!isPrivate || isPublisher) && (
                  <button
                    type="button"
                    onClick={() => {
                      void shareListingWithPhoto({
                        payload: buildEventSharePayload(event, lang, hijriMonthStarts),
                        onCopied: () => setCopiedShare(true),
                      });
                    }}
                    className="min-h-[48px] px-4 rounded-xl border border-primary/35 bg-surface text-sm font-semibold text-primary hover:bg-surface-subtle hover:border-primary inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
                  >
                    {copiedShare ? (
                      <Icon icon={Check} size="md" />
                    ) : (
                      <Icon icon={Share2} size="md" />
                    )}
                    <span>{copiedShare ? t.actions.linkCopied : t.actions.share}</span>
                  </button>
                )}

                {renderPublisherActionButtons()}
              </section>
            )}
          </div>
        )}
      </article>

      {similarEvents.length > 0 && onSelectEvent && (
        <div className="pt-2">
          <PeekCarousel
            items={similarEvents}
            itemKey={(ev) => ev.id}
            ariaLabel="Similar Events"
            title="Similar Events"
            sober={isFateha}
            cardWidth="86%"
            gap={12}
            showViewAll={Boolean(onViewSimilarAll)}
            viewAllLabel={t.actions.viewAll}
            onViewAll={onViewSimilarAll ? () => onViewSimilarAll(event.categoryId) : undefined}
            renderItem={(ev, _idx, ctx) => (
              <EventCard
                event={ev}
                category={categoryMap[ev.categoryId]}
                lang={lang}
                hijriMonthStarts={hijriMonthStarts}
                userRsvp={userAttendanceMap[ev.id]}
                distanceKm={getDistanceToEventKm(ev, userLocation)}
                homeEventCard={!isFatehaCategoryEvent(ev)}
                homeFatehaCard={isFatehaCategoryEvent(ev)}
                eagerImage={ctx.eagerImage}
                carouselTrackRef={ctx.trackRef}
                shouldSuppressClick={ctx.shouldSuppressClick}
                currentUid={currentUid}
                onOpenContactRequest={onOpenContactRequest}
                onSelect={onSelectEvent}
                onSelectInteqalById={onSelectInteqalById}
              />
            )}
          />
        </div>
      )}

      {deleteConfirmationModal}
    </div>
  );
}
