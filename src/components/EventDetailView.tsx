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
import { TRANSLATIONS } from '../i18n/translations';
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
import { ReportListingModal } from './ReportListingModal';
import { VerifiedOrganizerBadge } from './VerifiedOrganizerBadge';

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
        className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-full bg-transparent hover:bg-[#075B45]/10 text-[#075B45] flex items-center justify-center cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#075B45]"
      >
        <MoreVertical className="w-5 h-5" />
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-1.5 w-52 rounded-2xl border border-[#BD984B]/40 bg-[#FFFDF8] shadow-lg py-1.5 z-50 overflow-hidden"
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
            className="w-full min-h-[44px] px-4 py-2.5 text-left text-sm font-medium text-[#263238] hover:bg-[#F4EFE2] flex items-center gap-3 cursor-pointer transition-colors"
          >
            <CalendarPlus className="w-5 h-5 text-[#075B45] shrink-0" />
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
              className="w-full min-h-[44px] px-4 py-2.5 text-left text-sm font-medium text-[#263238] hover:bg-red-50 hover:text-red-700 flex items-center gap-3 cursor-pointer transition-colors"
            >
              <Flag className="w-5 h-5 text-slate-500 shrink-0" />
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
            className="min-h-[44px] flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap transition-colors shadow-xs"
          >
            <Pencil className="w-4 h-4 shrink-0" />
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
            <Trash2 className="w-4 h-4 shrink-0" />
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
          ? 'Invite link phir se chalu ho gaya hai.'
          : 'Invite link band kar diya gaya hai. Ab naye log is link se open nahi kar sakenge.'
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
      setInviteActionMsg('Naya private invite link ban gaya hai. Purana link ab kaam nahi karega.');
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
          ? 'Event ab Aam Dawat (Public) ke liye Pending approval mein bhej diya gaya hai.'
          : 'Event ab Khaas Dawat (Private) mein badal gaya hai.'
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
      <section className="rounded-2xl border border-[#263238]/25 bg-[#F4EFE2] p-4 sm:p-5 space-y-3.5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#263238] text-[#FAF7F0] text-xs font-semibold">
              <Lock className="w-3.5 h-3.5 text-[#BD984B]" />
              <span>Khaas Dawat · Invite Controls</span>
            </span>
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-md text-xs font-semibold border ${
              inviteActive
                ? 'bg-[#075B45]/10 border-[#075B45]/30 text-[#075B45]'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {inviteActive ? 'Invite Link Active' : 'Link Band Hai'}
          </span>
        </div>

        <p className="text-xs sm:text-sm text-[#263238] font-medium">
          &ldquo;{organizerDisplay} ne aapko khaas dawat di hai.&rdquo;
        </p>

        {inviteActive && privateInviteUrl ? (
          <div className="p-2.5 rounded-xl bg-[#FFFDF8] border border-[#BD984B]/35 text-xs text-[#4E5B61] font-mono break-all select-all">
            {privateInviteUrl}
          </div>
        ) : (
          <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
            Invite link abhi band hai. Mehmaano ko invite karne ke liye link chalu karein ya naya link banayein.
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!inviteActive}
            onClick={() => void handleCopyInviteLink()}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#BD984B]/50 bg-[#FFFDF8] hover:bg-[#FAF7F0] text-xs font-semibold text-[#263238] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap transition-colors"
          >
            {copiedInviteText ? (
              <Check className="w-3.5 h-3.5 text-[#075B45]" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#075B45]" />
            )}
            <span>{copiedInviteText ? 'Invite Copied' : 'Copy Invite Link'}</span>
          </button>

          {onToggleInviteLinkActive && (
            <button
              type="button"
              disabled={inviteBusy}
              onClick={() => void handleToggleLinkClick()}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#BD984B]/45 bg-[#FFFDF8] hover:bg-[#FAF7F0] text-xs font-semibold text-[#263238] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap transition-colors"
            >
              <Link2Off className="w-3.5 h-3.5 text-[#755718]" />
              <span>{event.inviteLinkActive === false ? 'Link chalu karo' : 'Link band karo'}</span>
            </button>
          )}

          {onRegenerateInviteLink && (
            <button
              type="button"
              disabled={inviteBusy}
              onClick={() => void handleRegenerateLinkClick()}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#BD984B]/45 bg-[#FFFDF8] hover:bg-[#FAF7F0] text-xs font-semibold text-[#075B45] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${inviteBusy ? 'animate-spin' : ''}`} />
              <span>Naya link banao</span>
            </button>
          )}
        </div>

        <p className="text-[11px] text-[#4E5B61]">
          Naya link banane ya link band karne par purana link turant kaam karna band kar deta hai.
        </p>

        {inviteActionMsg && (
          <div className="p-2.5 rounded-xl bg-[#FFFDF8] border border-[#075B45]/30 text-xs font-medium text-[#075B45]">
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
      <section className="rounded-2xl border border-[#BD984B]/35 bg-[#FAF7F0] p-4 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <div className="text-xs font-bold text-[#263238]">
              Visibility: {isPrivate ? 'Khaas Dawat (Private)' : 'Aam Dawat (Public)'}
            </div>
            <p className="text-xs text-[#4E5B61]">
              {isPrivate
                ? 'Public karne par event Pending mein jayega aur Admin approval ke baad live hoga.'
                : 'Private karne par event public feed aur search se hat kar sirf invited logon ko dikhega.'}
            </p>
          </div>
          {isPrivate ? (
            <button
              type="button"
              disabled={switchingVisibility}
              onClick={() => setConfirmPublicModalOpen(true)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#BD984B]/55 bg-[#FFFDF8] hover:bg-[#F2ECE0] text-xs font-semibold text-[#263238] cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              Aam Dawat (Public) banayein
            </button>
          ) : (
            <button
              type="button"
              disabled={switchingVisibility}
              onClick={() => void handleSwitchVisibilityClick('private')}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#263238]/30 bg-[#FFFDF8] hover:bg-[#F2ECE0] text-xs font-semibold text-[#263238] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{switchingVisibility ? 'Updating...' : 'Khaas Dawat (Private) banayein'}</span>
            </button>
          )}
        </div>

        {confirmPublicModalOpen && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2.5">
            <p className="text-xs font-medium text-amber-950">
              Kya aap is Khaas Dawat ko Aam Dawat (Public) karna chahte hain? Public karne par event Pending approval mein jayega aur Admin approval ke baad hi sabko dikhega.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={switchingVisibility}
                onClick={() => void handleSwitchVisibilityClick('public')}
                className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#075B45] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {switchingVisibility ? 'Updating...' : 'Haan, Public karein'}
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
          <div className="p-2.5 rounded-xl bg-[#FFFDF8] border border-[#075B45]/30 text-xs font-medium text-[#075B45]">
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
      <section className="rounded-2xl border border-[#BD984B]/45 bg-[#FFFDF8] p-4 sm:p-5 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-[#075B45]" />
            <h2 className="text-sm sm:text-base font-bold text-[#075B45]">
              Guest List ({guestList.length})
            </h2>
          </div>
          <span className="text-[11px] font-medium text-[#4E5B61]">
            Sirf aapko dikhta hai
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
                  ? 'bg-[#075B45] text-[#FAF7F0] border-[#075B45]'
                  : 'bg-[#FAF7F0] text-[#263238] border-[#BD984B]/35 hover:bg-[#F2ECE0]'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {filteredGuests.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/25 text-xs text-[#4E5B61] text-center">
            Abhi tak kisi guest ka response nahi aaya hai.
          </div>
        ) : (
          <ul className="divide-y divide-[#BD984B]/20 max-h-64 overflow-y-auto rounded-xl border border-[#BD984B]/30 bg-white">
            {filteredGuests.map((guest) => (
              <li
                key={`${guest.eventId}_${guest.userId}`}
                className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm"
              >
                <span className="font-semibold text-[#263238] truncate">
                  {guest.userName?.trim() || 'Invited Guest'}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-md text-xs font-semibold shrink-0 ${
                    guest.status === 'yes'
                      ? 'bg-[#075B45]/10 text-[#075B45]'
                      : guest.status === 'maybe'
                      ? 'bg-[#BD984B]/20 text-[#755718]'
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
    const labelColor = sober ? 'text-slate-500' : 'text-[#4E5B61]';
    const iconColor = sober ? 'text-slate-400' : 'text-[#BD984B]';
    const primaryBtnClass = sober
      ? 'bg-[#1F2937] hover:bg-[#111827] text-white'
      : 'bg-[#075B45] hover:bg-[#054635] text-[#FAF7F0]';
    const secondaryBtnClass = sober
      ? 'border-slate-300 bg-slate-50 hover:bg-[#1F2937] hover:text-white hover:border-[#1F2937] text-[#111827]'
      : 'border-[#075B45]/35 bg-[#075B45]/8 hover:bg-[#075B45] hover:text-white text-[#075B45]';

    return (
      <div className="min-w-0 space-y-1">
        <div className={`flex items-center gap-1.5 text-xs ${labelColor}`}>
          <Phone className={`w-3.5 h-3.5 ${iconColor} shrink-0`} />
          <span>{t.details.contact}</span>
        </div>

        {loadingContact ? (
          <div className={`text-xs ${labelColor}`}>Loading...</div>
        ) : effectiveContactNumber ? (
          <div className="space-y-0.5">
            <a
              href={`tel:${effectiveContactNumber}`}
              className={`inline-flex items-center min-h-[32px] font-semibold hover:underline tabular-nums break-all ${
                sober ? 'text-[#111827]' : 'text-[#075B45]'
              }`}
            >
              {effectiveContactNumber}
            </a>
            {sharedContactReq && !canAccessPrivateContact && (
              <div className="text-[11px] font-medium text-[#075B45]">
                Organizer dwara share kiya gaya
              </div>
            )}
            {(isPublisher || canManage) && (
              <div className={`text-[11px] ${labelColor}`}>
                Privacy: {getContactVisibilityLabel(contactVisibility, lang)}
              </div>
            )}
          </div>
        ) : isPublisher || canManage ? (
          <div className={`text-xs ${labelColor}`}>
            Koi number save nahi ({getContactVisibilityLabel(contactVisibility, lang)})
          </div>
        ) : contactVisibility === 'yes_attendees' ? (
          <div className="space-y-2">
            <p className={`text-xs ${labelColor}`}>
              Number dekhne ke liye <span className="font-semibold">Yes</span> dabayein.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {!past && !cancelled && (
                <button
                  type="button"
                  disabled={submitting !== null}
                  onClick={() => void handleRsvp('yes')}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${primaryBtnClass}`}
                >
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>{isSignedIn ? t.details.yesShort : 'Sign In & Yes'}</span>
                </button>
              )}
              {canRequestSampark && (
                <button
                  type="button"
                  onClick={openSamparkModal}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${secondaryBtnClass}`}
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                  <span>Sampark karein</span>
                </button>
              )}
            </div>
          </div>
        ) : contactVisibility === 'public' && !isSignedIn ? (
          <div className="space-y-1.5">
            <p className={`text-xs ${labelColor}`}>
              Number dekhne ke liye sign in karein.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onRequireSignIn}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${primaryBtnClass}`}
              >
                Sign In Karein
              </button>
              {canRequestSampark && (
                <button
                  type="button"
                  onClick={openSamparkModal}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${secondaryBtnClass}`}
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                  <span>Sampark karein</span>
                </button>
              )}
            </div>
          </div>
        ) : canRequestSampark ? (
          <div className="space-y-1.5">
            <p className={`text-xs ${labelColor}`}>
              Privacy ke liye number chhupa hua hai.
            </p>
            <button
              type="button"
              onClick={openSamparkModal}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${secondaryBtnClass}`}
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              <span>Sampark karein</span>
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
            <div className="w-12 h-12 rounded-2xl bg-slate-100 border border-slate-200 text-slate-600 mx-auto flex items-center justify-center">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h2 className="text-lg font-semibold text-[#111827]">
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
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1F2937] text-white text-sm font-medium hover:bg-[#111827] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <LocateFixed className="w-4 h-4" />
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
          <div className="p-4 rounded-2xl bg-slate-100 border border-slate-300 text-sm text-[#263238] font-medium">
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
          <div className="p-4 rounded-2xl bg-slate-100 border border-slate-200 text-sm text-[#263238] font-medium">
            {t.details.pastBanner}
          </div>
        )}

        {/* 1. Sober Deceased Profile Card (old big dark top header removed; Share is in bottom InteqalStrip) */}
        <section className="rounded-2xl border border-slate-300 bg-white shadow-xs overflow-hidden">
          <div className="p-4 flex flex-row items-start gap-4">
            {/* Left: 3:4 Portrait Photograph */}
            <div className="w-[104px] min-[380px]:w-[116px] sm:w-[132px] shrink-0">
              <div className="w-full aspect-[3/4] rounded-xl border border-slate-200 bg-slate-100 overflow-hidden shadow-xs">
                {showFatehaPhoto ? (
                  <img
                    src={fatehaPhotoSrc}
                    alt={deceasedInfo.name || event.title}
                    loading="eager"
                    referrerPolicy="no-referrer"
                    onError={() => setFatehaPhotoFailed(true)}
                    className="w-full h-full object-cover object-top block"
                  />
                ) : (
                  <div className="w-full h-full bg-slate-100 flex items-center justify-center p-2.5 text-center">
                    <User className="w-7 h-7 text-slate-400" />
                  </div>
                )}
              </div>
            </div>

            {/* Right: Badge, Name, Relationship, City & Quick Actions */}
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-300 text-xs font-semibold text-[#1F2937]">
                  {subTypeBadge}
                </span>
                {isPrivate && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FAF7F0] border border-slate-300 text-xs font-semibold text-[#263238]">
                    <Lock className="w-3.5 h-3.5 text-[#755718]" />
                    <span>Khaas Dawat</span>
                  </span>
                )}
                {event.isVerifiedOrganizer && <VerifiedOrganizerBadge size="sm" />}
              </div>

              <h1 className="text-lg sm:text-2xl font-bold text-[#111827] leading-snug break-words text-balance">
                {deceasedInfo.name || event.title}
              </h1>

              {deceasedSubline && (
                <p className="text-sm font-medium text-slate-700 break-words leading-snug">
                  {deceasedSubline}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-sm text-slate-600">
                <span>{categoryText}</span>
                {deceasedInfo.gender && (
                  <>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <span>{getDeceasedGenderLabel(deceasedInfo.gender, lang)}</span>
                  </>
                )}
                {event.city && (
                  <>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <span>{event.city}</span>
                  </>
                )}
              </div>

              {event.linkedInteqalId && onSelectInteqalById && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => onSelectInteqalById(event.linkedInteqalId!)}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#1F2937] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Link2 className="w-4 h-4 shrink-0" />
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
                    className="min-h-[48px] px-4 rounded-xl bg-[#1F2937] text-white text-sm font-semibold hover:bg-[#111827] inline-flex items-center gap-2 whitespace-nowrap transition-colors"
                  >
                    <Navigation className="w-5 h-5 shrink-0" />
                    <span>Directions</span>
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
        <section className="rounded-2xl border border-slate-300 bg-white shadow-xs p-4 space-y-3 text-sm">
          <div className="su-two-col">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 su-info-label">
                <Calendar className="w-5 h-5 text-slate-400 shrink-0" />
                <span>{t.details.expiredDate} / Date</span>
              </div>
              <div className="su-info-value text-[#111827] tabular-nums">
                {formattedFatehaDate}
              </div>
              {hijriFatehaDate && (
                <div className="su-info-sub tabular-nums">{hijriFatehaDate}</div>
              )}
              {formattedFatehaTime && (
                <div className="flex items-center gap-1.5 su-info-sub tabular-nums pt-0.5">
                  <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{formattedFatehaTime}</span>
                </div>
              )}
            </div>

            {event.venueName && (
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5 su-info-label">
                  <MapPin className="w-5 h-5 text-slate-400 shrink-0" />
                  <span>Venue / {t.details.graveyardName}</span>
                </div>
                <div className="su-info-value text-[#111827]">
                  {event.venueName}
                </div>
              </div>
            )}
          </div>

          {(event.organizerName || showContactColumn) && (
            <div className={event.organizerName && showContactColumn ? 'su-two-col' : 'grid grid-cols-1 gap-3'}>
              {event.organizerName && (
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5 su-info-label">
                    <User className="w-5 h-5 text-slate-400 shrink-0" />
                    <span>{t.details.organizer}</span>
                  </div>
                  <div className="su-info-value text-[#111827] flex items-center gap-1.5 flex-wrap">
                    <span>{event.organizerName}</span>
                    {event.isVerifiedOrganizer && <VerifiedOrganizerBadge size="xs" showLabel />}
                  </div>
                </div>
              )}

              {renderContactColumn(true)}
            </div>
          )}

          {isPublisher &&
            (() => {
              const fatehaVisibility = getFatehaVisibilityInfo(event, lang);
              if (!fatehaVisibility.totalDays && !event.endDate) return null;
              return (
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5 su-info-label">
                    <Clock className="w-5 h-5 text-slate-400 shrink-0" />
                    <span>Fateha Visibility Duration</span>
                  </div>
                  <div className="su-info-value text-[#111827] tabular-nums">
                    {fatehaVisibility.summaryText}
                    {fatehaVisibility.daysRemaining > 0 && (
                      <span className="su-info-sub font-medium ml-1.5">
                        ({fatehaVisibility.daysRemaining === 1
                          ? 'Last day today'
                          : `${fatehaVisibility.daysRemaining} days remaining`})
                      </span>
                    )}
                  </div>
                </div>
              );
            })()}

          {event.preacherName && (
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 su-info-label">
                <User className="w-5 h-5 text-slate-400 shrink-0" />
                <span>{t.details.preacher}</span>
              </div>
              <div className="su-info-value text-[#111827]">
                {event.preacherName}
              </div>
            </div>
          )}

          {hasFatehaLocation && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5 su-info-label">
                    <MapPin className="w-5 h-5 text-slate-400 shrink-0" />
                    <span>{t.details.graveyardName} / Location</span>
                  </div>
                  {(event.address || event.city) && (
                    <div className="su-info-sub">
                      {[event.address, event.city].filter(Boolean).join(', ')}
                    </div>
                  )}
                </div>
                <a
                  href={buildGoogleMapsDirectionsUrl(event)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-[#1F2937] text-white text-sm font-semibold hover:bg-[#111827] transition-colors shrink-0 whitespace-nowrap"
                >
                  <Navigation className="w-5 h-5 shrink-0" />
                  <span>{t.actions.getDirections}</span>
                </a>
              </div>
            </div>
          )}
        </section>

        {hasNotesCard && (
          <section className="rounded-2xl border border-slate-300 bg-[#FAF7F0] shadow-xs p-4 space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2.5">
              <FileText className="w-5 h-5 text-[#1F2937] shrink-0" />
              <h2 className="su-section-title text-[#111827]">
                {t.details.additionalNotes}
              </h2>
            </div>
            {hasDistinctDescription && (
              <p className="text-sm sm:text-[15px] text-[#263238] leading-relaxed whitespace-pre-line break-words">
                {event.description}
              </p>
            )}
            {event.additionalInfo?.trim() && (
              <p className="text-sm sm:text-[15px] text-[#263238] leading-relaxed whitespace-pre-line break-words">
                {event.additionalInfo}
              </p>
            )}
          </section>
        )}

        <section className="rounded-2xl border border-slate-300 bg-slate-100 p-4 space-y-1.5 shadow-xs">
          <h2 className="su-section-title text-[#111827]">
            {t.details.fatehaRequestShort}
          </h2>
          <p className="text-xs sm:text-sm font-medium text-[#1F2937] leading-relaxed break-words">
            {t.details.fatehaRequestNote}
          </p>
        </section>

        <section className="rounded-2xl border border-slate-300 bg-white shadow-xs overflow-hidden">
          <button
            type="button"
            onClick={() => setFatihaGuideOpen((prev) => !prev)}
            aria-expanded={fatihaGuideOpen}
            aria-controls={fatihaGuidePanelId}
            className="w-full p-4 sm:p-5 text-left flex items-start sm:items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1F2937] min-h-[68px]"
          >
            <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-300 text-[#1F2937] flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <h2 className="text-sm sm:text-base font-bold text-[#111827] leading-snug break-words">
                  How to Recite Fatiha for the Deceased
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  Step-by-step recitation guide
                </p>
                <div className="pt-1 sm:hidden">
                  <span className="text-xs font-semibold text-[#1F2937]">
                    {fatihaGuideOpen ? 'Hide Guide' : 'View Guide'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 pt-0.5 sm:pt-0">
              <span className="hidden sm:inline text-xs font-semibold text-[#1F2937] whitespace-nowrap">
                {fatihaGuideOpen ? 'Hide Guide' : 'View Guide'}
              </span>
              <span className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-300 text-[#1F2937] flex items-center justify-center shrink-0">
                {fatihaGuideOpen ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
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
                <ol className="space-y-3 text-sm text-[#263238] leading-relaxed">
                  <li className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-slate-100 border border-slate-300 text-[#111827] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      1
                    </span>
                    <div className="min-w-0">
                      <span className="font-semibold text-[#111827]">
                        Form your intention (niyyah):
                      </span>{' '}
                      Intentionally dedicate the reward of your recitation to the specific deceased person (or to all deceased believers).
                    </div>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-slate-100 border border-slate-300 text-[#111827] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      2
                    </span>
                    <div className="min-w-0">
                      <span className="font-semibold text-[#111827]">
                        Send Salawat:
                      </span>{' '}
                      Recite &quot;Allahumma salli &apos;ala Muhammadin wa ali Muhammad&quot; before and/or after reciting.
                    </div>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-slate-100 border border-slate-300 text-[#111827] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      3
                    </span>
                    <div className="min-w-0">
                      <span className="font-semibold text-[#111827]">
                        Recite Surah Al-Fatiha:
                      </span>{' '}
                      Read the full chapter with focus and respect.
                    </div>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-slate-100 border border-slate-300 text-[#111827] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      4
                    </span>
                    <div className="min-w-0">
                      <span className="font-semibold text-[#111827]">
                        Add recommended recitations (optional):
                      </span>{' '}
                      Many Shia traditions and scholars note reciting Surah Al-Ikhlas (often three times), Surah Al-Falaq, Surah An-Nas, and Ayat al-Kursi alongside Al-Fatiha.
                    </div>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-slate-100 border border-slate-300 text-[#111827] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      5
                    </span>
                    <div className="min-w-0">
                      <span className="font-semibold text-[#111827]">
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
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      {/* Main Full-Page Event Article */}
      <article className="bg-[#FFFDF8] rounded-[20px] overflow-hidden border border-[#BD984B]/45 shadow-sm">
        {/* Top Hero Image (Clean, No Overlays) */}
        <div className="aspect-[16/9] max-h-[380px] w-full bg-[#043D2E]">
          <ResilientImage
            src={fullImageSrc}
            alt={event.title}
            fallbackTitle={event.title}
            loading="lazy"
          />
        </div>

        {/* Event Title & Details Below Image */}
        <div className="px-5 pt-5 pb-4 sm:px-8 sm:pt-7 sm:pb-5 border-b border-[#BD984B]/25 bg-gradient-to-br from-[#FCF9F1] to-[#FAF7F0]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-2.5 min-w-0 flex-1">
              <h1 className="text-xl sm:text-3xl font-bold text-[#075B45] leading-tight text-balance">
                {event.title}
              </h1>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs sm:text-sm font-medium text-[#4E5B61]">
                <span className="inline-flex items-center gap-1.5 text-[#075B45] font-semibold">
                  <CategoryIcon
                    iconName={category?.iconName || 'calendar'}
                    className="w-4 h-4 text-[#BD984B] shrink-0"
                  />
                  <span>
                    {categoryText}
                    {getEventSubcategoryLabel(event) ? ` · ${getEventSubcategoryLabel(event)}` : ''}
                  </span>
                </span>
                {!isFateha && (
                  <>
                    <span aria-hidden="true" className="text-[#BD984B]">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#755718] font-medium">
                      <Users className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                      <span>{audienceText}</span>
                    </span>
                  </>
                )}
                <span aria-hidden="true" className="text-[#BD984B]">
                  ·
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#263238] whitespace-nowrap leading-none">
                  <MapPin className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                  <span>{event.city}</span>
                  {distLabel && (
                    <>
                      <span aria-hidden="true" className="text-[#BD984B]">
                        ·
                      </span>
                      <span className="tabular-nums text-[#075B45] font-semibold">{distLabel}</span>
                    </>
                  )}
                </span>
                {isPrivate && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#263238] text-[#FAF7F0] text-xs font-semibold">
                    <Lock className="w-3 h-3 text-[#BD984B]" />
                    <span>Khaas Dawat</span>
                  </span>
                )}
                {event.isVerifiedOrganizer && <VerifiedOrganizerBadge size="sm" showLabel />}
              </div>
            </div>
          </div>
        </div>

        {!withinRadius ? (
          <div className="p-6 sm:p-10 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#BD984B]/15 border border-[#BD984B]/40 text-[#BD984B] mx-auto flex items-center justify-center">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h2 className="text-lg font-semibold text-[#075B45]">
                {t.location.outsideRadiusTitle}
              </h2>
              <p className="text-sm text-[#4E5B61] leading-relaxed">
                {t.location.outsideRadiusMessage}
              </p>
              <p className="text-xs font-medium text-[#4E5B61] pt-1 tabular-nums">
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
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-medium hover:bg-[#054635] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <LocateFixed className="w-4 h-4" />
                  <span>{locatingGps ? t.location.detectingGps : t.location.useCurrentGps}</span>
                </button>
              )}
            </div>

            {isPublisher && (onEditEvent || onDeleteEvent) && (
              <div className="pt-4 border-t border-[#BD984B]/25 max-w-md mx-auto flex flex-wrap items-center justify-center gap-2.5">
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
              <div className="p-4 rounded-xl bg-[#F4EFE2] border border-[#BD984B]/40 text-sm text-[#263238] font-medium">
                {t.details.pastBanner}
              </div>
            )}

            {/* Deceased Person Tribute Card (for Isale Sawab, Chehlum, Barsi, Shahadat/Wafat, etc.) */}
            {deceasedInfo.hasAnyDetails && (
              <section className="rounded-2xl border border-[#BD984B]/55 bg-gradient-to-br from-[#FCF9F1] via-[#FAF7F0] to-[#F5ECD4] p-4 sm:p-5 shadow-xs">
                <div className="flex flex-col min-[360px]:flex-row items-start gap-4">
                  {deceasedInfo.photoUrl && !fatehaPhotoFailed && (
                    <div className="w-[104px] sm:w-[116px] shrink-0 mx-auto min-[360px]:mx-0">
                      <div className="w-full aspect-[3/4] rounded-xl border-[1.5px] border-[#BD984B] bg-[#F4ECD7] overflow-hidden shadow-xs">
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
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[#755718]">
                      {t.deceased.sectionTitle}
                    </div>
                    {deceasedInfo.name && (
                      <h2 className="text-base sm:text-xl font-bold text-[#075B45] leading-snug break-words">
                        {deceasedInfo.name}
                      </h2>
                    )}
                    {deceasedSubline && (
                      <p className="text-sm sm:text-base font-medium text-[#263238] break-words">
                        {deceasedSubline}
                      </p>
                    )}
                    {deceasedInfo.gender && (
                      <p className="text-xs text-[#4E5B61]">
                        {t.deceased.genderLabel}: {getDeceasedGenderLabel(deceasedInfo.gender, lang)}
                      </p>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* Key Event Facts Grid (Compact Side-by-Side Pairs) */}
            <section className="space-y-3.5 text-sm">
              {/* Date & Time */}
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                  <Calendar className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                  <span>{isFateha ? t.details.expiredDate : t.details.dateAndTime}</span>
                </div>
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <span className="font-semibold text-[#263238] tabular-nums">
                    {isFateha
                      ? formatReadableDate(event.expiredDate || event.eventDate, lang)
                      : `${formatReadableDate(event.eventDate, lang)}${
                          event.endDate && event.endDate !== event.eventDate
                            ? ` – ${formatReadableDate(event.endDate, lang)}`
                            : ''
                        }`}
                  </span>
                  {isFateha ? (
                    <span className="text-xs font-medium text-[#075B45]">
                      {t.details.fatehaRequestNote}
                    </span>
                  ) : (
                    event.startTime && (
                      <span className="text-xs sm:text-sm text-[#4E5B61] tabular-nums">
                        {event.endTime
                          ? `${formatTime12h(event.startTime)} – ${formatTime12h(event.endTime)}`
                          : formatTime12h(event.startTime)}
                      </span>
                    )
                  )}
                </div>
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
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                        <User className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                        <span>{t.details.preacher}</span>
                      </div>
                      <div className="font-medium text-[#263238] break-words">
                        {event.preacherName}
                      </div>
                    </div>
                  )}

                  {event.nauhakhwanNames && event.nauhakhwanNames.length > 0 && (
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                        <Mic className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                        <span>{t.details.nauhakhwan}</span>
                      </div>
                      <div className="font-medium text-[#263238] break-words">
                        {event.nauhakhwanNames.join(', ')}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Madhkhwan (If Present) */}
              {event.madhkhwanNames && event.madhkhwanNames.length > 0 && (
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                    <Mic className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                    <span>{t.details.madhkhwan}</span>
                  </div>
                  <div className="font-medium text-[#263238] break-words">
                    {event.madhkhwanNames.join(', ')}
                  </div>
                </div>
              )}

              {/* Anjuman / Sangat */}
              {event.anjumanGroups && event.anjumanGroups.length > 0 && (
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                    <Users className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                    <span>{t.details.anjumanSangat}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {event.anjumanGroups.map((group, idx) => (
                      <div
                        key={`detail-anjuman-${idx}`}
                        className="rounded-xl border border-[#BD984B]/35 bg-[#FAF7F0] px-3 py-2"
                      >
                        <div className="font-semibold text-[#263238] text-xs sm:text-sm">
                          {group.anjumanName}
                        </div>
                        {group.nauhakhwanNames.length > 0 && (
                          <div className="text-xs text-[#4E5B61] mt-0.5">
                            {t.details.nauhakhwan}: {group.nauhakhwanNames.join(', ')}
                          </div>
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
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                        <Users className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                        <span>{t.details.organizer}</span>
                      </div>
                      <div className="font-medium text-[#263238] break-words flex items-center gap-1.5 flex-wrap">
                        <span>{event.organizerName}</span>
                        {event.isVerifiedOrganizer && <VerifiedOrganizerBadge size="xs" showLabel />}
                      </div>
                    </div>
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
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                      <Utensils className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                      <span>{t.details.foodAndNiyaz}</span>
                    </div>
                    <div className="font-medium text-[#263238] break-words">
                      {niyazDisplayLabel}
                    </div>
                  </div>

                  {parkingLabel && (
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                        <Car className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                        <span>{t.details.parkingLabel}</span>
                      </div>
                      <div className="font-medium text-[#263238] break-words">
                        {parkingLabel}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Venue & Map Integration */}
            {(event.venueName || event.address || event.city || event.mapQuery) && (
              <section className="pt-4 border-t border-[#BD984B]/25 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                      <MapPin className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                      <span>{isFateha ? t.details.graveyardName : t.details.venueAndMap}</span>
                    </div>
                    {event.venueName && (
                      <div className="font-semibold text-[#263238] break-words">
                        {event.venueName}
                      </div>
                    )}
                    {(event.address || event.city) && (
                      <div className="text-sm text-[#4E5B61] break-words">
                        {[event.address, event.city].filter(Boolean).join(', ')}
                      </div>
                    )}
                  </div>
                  <a
                    href={buildGoogleMapsDirectionsUrl(event)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-xs sm:text-sm font-semibold hover:bg-[#054635] transition-colors shrink-0 whitespace-nowrap"
                  >
                    <Navigation className="w-4 h-4" />
                    <span>{t.actions.getDirections}</span>
                  </a>
                </div>

                <div className="rounded-2xl overflow-hidden border border-[#BD984B]/40 bg-[#FAF7F0] h-52 sm:h-64">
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
              <section className="p-4 sm:p-5 rounded-2xl bg-[#FCF9F1] border border-[#BD984B]/45 space-y-3">
                <div>
                  <h2 className="text-base font-semibold text-[#075B45]">
                    {t.details.attendanceHeading}
                  </h2>
                  <p className="text-xs text-[#4E5B61] mt-0.5">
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
                        ? 'bg-[#075B45] text-[#FAF7F0] shadow-sm ring-2 ring-[#075B45]/30'
                        : 'bg-[#FFFDF8] border border-[#BD984B]/45 text-[#075B45] hover:bg-[#075B45]/5'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.details.yesShort}</span>
                  </button>

                  <button
                    type="button"
                    disabled={past || cancelled || submitting !== null}
                    onClick={() => handleRsvp('maybe')}
                    className={`min-h-[44px] px-2.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                      userRsvp === 'maybe'
                        ? 'bg-[#BD984B] text-[#263238] shadow-sm ring-2 ring-[#BD984B]/40'
                        : 'bg-[#FFFDF8] border border-[#BD984B]/45 text-[#755718] hover:bg-[#BD984B]/10'
                    }`}
                  >
                    <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.details.maybeShort}</span>
                  </button>

                  <button
                    type="button"
                    disabled={past || cancelled || submitting !== null}
                    onClick={() => handleRsvp('no')}
                    className={`min-h-[44px] px-2.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                      userRsvp === 'no'
                        ? 'bg-[#263238] text-[#FAF7F0] shadow-sm ring-2 ring-[#263238]/30'
                        : 'bg-[#FFFDF8] border border-[#BD984B]/45 text-[#263238] hover:bg-[#F4EFE2]'
                    }`}
                  >
                    <XCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.details.noShort}</span>
                  </button>
                </div>

                {!isSignedIn && !past && !cancelled && (
                  <button
                    type="button"
                    onClick={onRequireSignIn}
                    className="text-xs font-semibold text-[#075B45] underline hover:text-[#054635] cursor-pointer"
                  >
                    {t.details.signInToRsvp}
                  </button>
                )}

                {feedbackMsg && (
                  <p className="text-xs font-semibold text-[#075B45]">{feedbackMsg}</p>
                )}

                {/* Real-time Attendance Estimation Summary (Organizer / Publisher & Admin only) */}
                {isPublisher && (
                  <>
                    <div className="pt-3 border-t border-[#BD984B]/30 grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                      <div>
                        <div className="text-xs text-[#4E5B61]">{t.details.confirmedEstimate}</div>
                        <div className="text-xl font-bold text-[#075B45]">{event.yesCount}</div>
                      </div>
                      <div>
                        <div className="text-xs text-[#4E5B61]">
                          {t.audience.all === 'All Events' ? 'Maybe' : t.myEvents.attendingMaybe}
                        </div>
                        <div className="text-xl font-bold text-[#755718]">{event.maybeCount}</div>
                      </div>
                      <div>
                        <div className="text-xs text-[#4E5B61]">No</div>
                        <div className="text-xl font-bold text-[#4E5B61]">{event.noCount}</div>
                      </div>
                      <div>
                        <div className="text-xs text-[#4E5B61]">{t.details.totalResponses}</div>
                        <div className="text-xl font-bold text-[#263238]">{event.totalResponses}</div>
                      </div>
                    </div>
                    <p className="text-[11px] text-[#4E5B61]">{t.details.maybeNote}</p>
                  </>
                )}
              </section>
            )}

            {/* Description & Additional Information */}
            {(!event.additionalInfo ||
              event.additionalInfo.trim() !== event.description.trim()) && (
              <section className="space-y-2">
                <p className="text-sm sm:text-base text-[#263238] leading-relaxed whitespace-pre-line">
                  {event.description}
                </p>
              </section>
            )}

            {event.additionalInfo && (
              <section className="pt-3 border-t border-[#BD984B]/25 text-sm">
                <div className="text-xs font-semibold text-[#075B45] mb-1">
                  {t.details.additionalNotes}
                </div>
                <p className="text-[#263238] whitespace-pre-line">{event.additionalInfo}</p>
              </section>
            )}

            {renderOrganizerGuestList()}
            {renderOrganizerPrivateControls()}
            {renderVisibilitySwitchControl()}

            {/* Action Bar (Add to Calendar & Report live in top header ⋮ menu) */}
            {((!isPrivate || isPublisher) || (isPublisher && (onEditEvent || onDeleteEvent))) && (
              <section className="pt-4 border-t border-[#BD984B]/25 flex flex-wrap items-center justify-between gap-3">
                {(!isPrivate || isPublisher) && (
                  <button
                    type="button"
                    onClick={() => {
                      void shareListingWithPhoto({
                        payload: buildEventSharePayload(event, lang, hijriMonthStarts),
                        onCopied: () => setCopiedShare(true),
                      });
                    }}
                    className="min-h-[48px] px-4 rounded-xl border border-[#075B45]/35 bg-[#FFFDF8] text-sm font-semibold text-[#075B45] hover:bg-[#F4EFE2] hover:border-[#075B45] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
                  >
                    {copiedShare ? (
                      <Check className="w-5 h-5 shrink-0" />
                    ) : (
                      <Share2 className="w-5 h-5 shrink-0" />
                    )}
                    <span>{copiedShare ? t.actions.linkCopied : 'Share'}</span>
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
