import { useEffect, useId, useState } from 'react';
import {
  BookOpen,
  Calendar,
  CalendarPlus,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  HelpCircle,
  LocateFixed,
  MapPin,
  Mic,
  Navigation,
  Pencil,
  Phone,
  ShieldAlert,
  Trash2,
  User,
  Users,
  Utensils,
  XCircle,
} from 'lucide-react';
import type {
  AttendanceStatus,
  CommunityEvent,
  EventCategory,
  LanguageCode,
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
  isPastEvent,
  MAX_EVENT_RADIUS_KM,
} from '../utils/formatters';
import { getFatehaVisibilityInfo } from '../utils/fatehaPackages';
import {
  extractEventDeceasedInfo,
  getDeceasedGenderLabel,
  isFatehaCategoryEvent,
} from '../utils/deceasedPerson';
import { CategoryIcon, ResilientImage } from './CategoryIcon';
import { DeleteConfirmationDialog } from './DeleteConfirmationDialog';

interface EventDetailViewProps {
  event: CommunityEvent;
  category?: EventCategory;
  lang: LanguageCode;
  userLocation: UserGeoLocation;
  locatingGps?: boolean;
  onUseCurrentGps?: () => void;
  isSignedIn: boolean;
  currentUid?: string | null;
  canManage?: boolean;
  userRsvp?: AttendanceStatus;
  onEditEvent?: (event: CommunityEvent) => void;
  onDeleteEvent?: (event: CommunityEvent) => Promise<void>;
  onSubmitAttendance: (eventId: string, status: AttendanceStatus) => Promise<void>;
  onRequireSignIn: () => void;
}

export function EventDetailView({
  event,
  category,
  lang,
  userLocation,
  locatingGps = false,
  onUseCurrentGps,
  isSignedIn,
  currentUid,
  canManage = false,
  userRsvp,
  onEditEvent,
  onDeleteEvent,
  onSubmitAttendance,
  onRequireSignIn,
}: EventDetailViewProps) {
  const t = TRANSLATIONS[lang];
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
  const fatihaGuidePanelId = useId();

  useEffect(() => {
    setFatehaPhotoFailed(false);
    setFatihaGuideOpen(false);
    setDeleteDialogOpen(false);
    setDeleting(false);
    setDeleteError(null);
  }, [event.id, event.posterUrl, event.deceasedPhoto]);

  const distanceKm = getDistanceToEventKm(event, userLocation);
  const withinRadius = distanceKm !== null && distanceKm <= MAX_EVENT_RADIUS_KM;
  const distLabel = formatDistanceLabel(distanceKm);

  const past = isPastEvent(event);
  const cancelled = event.status === 'cancelled';
  const categoryText = getEventCategoryLabel(category, event, lang);
  const isFateha = isFatehaCategoryEvent(event);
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
      ? t.audience.womenOnly
      : event.audienceType === 'men'
      ? t.audience.menOnly
      : t.audience.forBoth;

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

  if (isFateha) {
    const fatehaPhotoSrc = deceasedInfo.photoUrl || event.posterUrl;
    const showFatehaPhoto = Boolean(fatehaPhotoSrc?.trim() && !fatehaPhotoFailed);
    const hasDistinctDescription = Boolean(
      event.description?.trim() &&
        (!event.additionalInfo || event.additionalInfo.trim() !== event.description.trim())
    );
    const hasNotesCard = Boolean(hasDistinctDescription || event.additionalInfo?.trim());
    const hasFatehaLocation = Boolean(
      event.venueName?.trim() || event.address?.trim() || event.city?.trim() || event.mapQuery?.trim()
    );

    if (!withinRadius) {
      return (
        <div className="max-w-3xl mx-auto space-y-4">
          <div className="rounded-[20px] border border-[#BD984B]/45 bg-[#FFFDF8] shadow-xs p-6 sm:p-10 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#BD984B]/15 border border-[#BD984B]/40 text-[#075B45] mx-auto flex items-center justify-center">
              <ShieldAlert className="w-6 h-6 text-[#BD984B]" />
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
          </div>

          {isPublisher && (onEditEvent || onDeleteEvent) && (
            <div className="rounded-[20px] border border-[#BD984B]/45 bg-[#FFFDF8] shadow-xs p-4 sm:p-5 flex flex-wrap items-center justify-end gap-2.5">
              {renderPublisherActionButtons()}
            </div>
          )}
          {deleteConfirmationModal}
        </div>
      );
    }

    return (
      <div className="max-w-3xl mx-auto space-y-4 sm:space-y-5">
        {cancelled && (
          <div className="p-4 rounded-[20px] bg-red-50 border border-red-200 text-sm text-red-800 font-medium">
            {t.details.cancelledBanner}
          </div>
        )}
        {past && !cancelled && (
          <div className="p-4 rounded-[20px] bg-[#F4EFE2] border border-[#BD984B]/40 text-sm text-[#263238] font-medium">
            {t.details.pastBanner}
          </div>
        )}

        {/* 1. Compact Horizontal Deceased Profile Card */}
        <section className="rounded-[20px] border border-[#BD984B]/55 bg-gradient-to-br from-[#FCF9F1] via-[#FAF7F0] to-[#F5ECD4] shadow-xs p-4 sm:p-6">
          <div className="flex flex-col min-[340px]:flex-row items-start gap-4 sm:gap-5">
            {/* Left: Rounded 3:4 Portrait Photograph with Champagne-Gold Border */}
            <div className="w-[132px] mx-auto min-[340px]:mx-0 min-[340px]:w-[99px] sm:w-[126px] shrink-0">
              <div className="w-full aspect-[3/4] rounded-2xl border-[1.5px] border-[#BD984B] bg-[#F4ECD7] overflow-hidden shadow-xs">
                {showFatehaPhoto ? (
                  <img
                    src={fatehaPhotoSrc}
                    alt={deceasedInfo.name || event.title}
                    referrerPolicy="no-referrer"
                    onError={() => setFatehaPhotoFailed(true)}
                    className="w-full h-full object-cover object-top block"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#075B45] via-[#054635] to-[#043D2E] islamic-lattice-bg flex items-center justify-center p-2.5 text-center">
                    <CategoryIcon
                      iconName={category?.iconName || 'prayer_hands'}
                      className="w-7 h-7 sm:w-8 sm:h-8 text-[#BD984B]"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Right: Name, Relationship, Gender & Category */}
            <div className="flex-1 min-w-0 w-full space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2.5">
                <div className="min-w-0 flex-1 space-y-1">
                  <h1 className="text-lg sm:text-2xl font-bold text-[#075B45] leading-snug break-words text-balance">
                    {deceasedInfo.name || event.title}
                  </h1>
                  {deceasedSubline && (
                    <p className="text-sm sm:text-base font-medium text-[#263238] break-words">
                      {deceasedSubline}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm font-semibold text-[#263238]">
                    <span className="inline-flex items-center gap-1.5">
                      <CategoryIcon
                        iconName={category?.iconName || 'prayer_hands'}
                        className="w-3.5 h-3.5 text-[#BD984B] shrink-0"
                      />
                      <span className="break-words">
                        {categoryText}
                        {event.subcategory ? ` · ${event.subcategory}` : ''}
                      </span>
                    </span>
                    {deceasedInfo.gender && (
                      <>
                        <span aria-hidden="true" className="text-[#BD984B]">·</span>
                        <span className="font-medium text-[#4E5B61]">
                          {getDeceasedGenderLabel(deceasedInfo.gender, lang)}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Fateha Details Card */}
        <section className="rounded-[20px] border border-[#BD984B]/40 bg-[#FFFDF8] shadow-xs p-4 sm:p-6 space-y-3.5 text-sm">
          {/* Row 1: Expired Date & Graveyard Side-by-Side */}
          <div
            className={`grid gap-3 sm:gap-4 ${
              event.venueName ? 'grid-cols-2' : 'grid-cols-1'
            }`}
          >
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                <Calendar className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                <span>{t.details.expiredDate}</span>
              </div>
              <div className="font-semibold text-[#263238] tabular-nums break-words">
                {formatReadableDate(event.expiredDate || event.eventDate, lang)}
              </div>
            </div>

            {event.venueName && (
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                  <MapPin className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                  <span>{t.details.graveyardName}</span>
                </div>
                <div className="font-semibold text-[#263238] break-words">
                  {event.venueName}
                </div>
              </div>
            )}
          </div>

          {/* Row 2: Organizer & Contact Side-by-Side */}
          {(event.organizerName || event.contactNumber) && (
            <div
              className={`grid gap-3 sm:gap-4 ${
                event.organizerName && event.contactNumber ? 'grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {event.organizerName && (
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                    <User className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                    <span>{t.details.organizer}</span>
                  </div>
                  <div className="font-semibold text-[#263238] break-words">
                    {event.organizerName}
                  </div>
                </div>
              )}

              {event.contactNumber && (
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                    <Phone className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                    <span>{t.details.contact}</span>
                  </div>
                  <a
                    href={`tel:${event.contactNumber}`}
                    className="inline-flex items-center font-semibold text-[#075B45] hover:underline tabular-nums break-all"
                  >
                    {event.contactNumber}
                  </a>
                </div>
              )}
            </div>
          )}

          {isPublisher &&
            (() => {
              const fatehaVisibility = getFatehaVisibilityInfo(event, lang);
              if (!fatehaVisibility.totalDays && !event.endDate) return null;
              return (
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                    <Clock className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                    <span>Fateha Visibility Duration</span>
                  </div>
                  <div className="font-semibold text-[#075B45] tabular-nums break-words">
                    {fatehaVisibility.summaryText}
                    {fatehaVisibility.daysRemaining > 0 && (
                      <span className="text-xs font-medium text-[#4E5B61] ml-1.5">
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
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                <User className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                <span>{t.details.preacher}</span>
              </div>
              <div className="font-semibold text-[#263238] break-words">
                {event.preacherName}
              </div>
            </div>
          )}

          {hasFatehaLocation && (
            <div className="pt-2 border-t border-[#BD984B]/25 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                    <MapPin className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                    <span>{t.details.graveyardName}</span>
                  </div>
                  {(event.address || event.city) && (
                    <div className="text-xs sm:text-sm text-[#4E5B61] break-words">
                      {[event.address, event.city].filter(Boolean).join(', ')}
                    </div>
                  )}
                </div>
                <a
                  href={buildGoogleMapsDirectionsUrl(event)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#075B45] text-[#FAF7F0] text-xs font-semibold hover:bg-[#054635] transition-colors shrink-0 whitespace-nowrap"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>{t.actions.getDirections}</span>
                </a>
              </div>
            </div>
          )}
        </section>

        {/* 4. Additional Information / Condolence Message Card */}
        {hasNotesCard && (
          <section className="rounded-[20px] border border-[#BD984B]/45 bg-[#FCF9F1] shadow-xs p-4 sm:p-6 space-y-2.5">
            <div className="flex items-center gap-2 border-b border-[#BD984B]/25 pb-2.5">
              <FileText className="w-4 h-4 text-[#BD984B] shrink-0" />
              <h2 className="text-sm sm:text-base font-bold text-[#075B45]">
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

        {/* 5. Request for Sura-e-Fateha (Subtle Green-Tinted Section) */}
        <section className="rounded-[20px] border border-[#075B45]/25 bg-[#075B45]/[0.06] p-4 sm:p-5 space-y-1.5 shadow-xs">
          <h2 className="text-sm sm:text-base font-bold text-[#075B45]">
            {t.details.fatehaRequestShort}
          </h2>
          <p className="text-xs sm:text-sm font-medium text-[#263238] leading-relaxed break-words">
            {t.details.fatehaRequestNote}
          </p>
        </section>

        {/* 6. Collapsible Fatiha Recitation Guide Accordion (Default: Collapsed) */}
        <section className="rounded-[20px] border border-[#BD984B]/45 bg-[#FCF9F1] shadow-xs overflow-hidden">
          <button
            type="button"
            onClick={() => setFatihaGuideOpen((prev) => !prev)}
            aria-expanded={fatihaGuideOpen}
            aria-controls={fatihaGuidePanelId}
            className="w-full p-4 sm:p-5 text-left flex items-start sm:items-center justify-between gap-3 hover:bg-[#FAF4E4]/75 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#075B45] min-h-[68px]"
          >
            <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 rounded-xl bg-[#075B45]/10 border border-[#BD984B]/40 text-[#075B45] flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <h2 className="text-sm sm:text-base font-bold text-[#075B45] leading-snug break-words">
                  How to Recite Fatiha for the Deceased
                </h2>
                <p className="text-xs sm:text-sm text-[#4E5B61]">
                  Step-by-step recitation guide
                </p>
                <div className="pt-1 sm:hidden">
                  <span className="text-xs font-semibold text-[#755718]">
                    {fatihaGuideOpen ? 'Hide Guide' : 'View Guide'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 pt-0.5 sm:pt-0">
              <span className="hidden sm:inline text-xs font-semibold text-[#755718] whitespace-nowrap">
                {fatihaGuideOpen ? 'Hide Guide' : 'View Guide'}
              </span>
              <span className="w-9 h-9 rounded-xl bg-[#FFFDF8] border border-[#BD984B]/45 text-[#075B45] flex items-center justify-center shrink-0">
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
              <div className="px-4 pb-5 pt-3 sm:px-6 sm:pb-6 border-t border-[#BD984B]/25">
                <ol className="space-y-3 text-sm text-[#263238] leading-relaxed">
                  <li className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-[#075B45]/10 border border-[#BD984B]/45 text-[#075B45] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      1
                    </span>
                    <div className="min-w-0">
                      <span className="font-semibold text-[#075B45]">
                        Form your intention (niyyah):
                      </span>{' '}
                      Intentionally dedicate the reward of your recitation to the specific deceased person (or to all deceased believers).
                    </div>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-[#075B45]/10 border border-[#BD984B]/45 text-[#075B45] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      2
                    </span>
                    <div className="min-w-0">
                      <span className="font-semibold text-[#075B45]">
                        Send Salawat:
                      </span>{' '}
                      Recite &quot;Allahumma salli &apos;ala Muhammadin wa ali Muhammad&quot; before and/or after reciting.
                    </div>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-[#075B45]/10 border border-[#BD984B]/45 text-[#075B45] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      3
                    </span>
                    <div className="min-w-0">
                      <span className="font-semibold text-[#075B45]">
                        Recite Surah Al-Fatiha:
                      </span>{' '}
                      Read the full chapter with focus and respect.
                    </div>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-[#075B45]/10 border border-[#BD984B]/45 text-[#075B45] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      4
                    </span>
                    <div className="min-w-0">
                      <span className="font-semibold text-[#075B45]">
                        Add recommended recitations (optional):
                      </span>{' '}
                      Many Shia traditions and scholars note reciting Surah Al-Ikhlas (often three times), Surah Al-Falaq, Surah An-Nas, and Ayat al-Kursi alongside Al-Fatiha.
                    </div>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-[#075B45]/10 border border-[#BD984B]/45 text-[#075B45] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      5
                    </span>
                    <div className="min-w-0">
                      <span className="font-semibold text-[#075B45]">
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

        {isPublisher && (onEditEvent || onDeleteEvent) && (
          <div className="rounded-[20px] border border-[#BD984B]/45 bg-[#FFFDF8] shadow-xs p-4 sm:p-5 flex flex-wrap items-center justify-end gap-2.5">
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
            src={event.posterUrl}
            alt={event.title}
            fallbackTitle={event.title}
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
                    {event.subcategory ? ` · ${event.subcategory}` : ''}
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
              {(event.organizerName || event.contactNumber) && (
                <div
                  className={`grid gap-3 sm:gap-4 ${
                    event.organizerName && event.contactNumber ? 'grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {event.organizerName && (
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                        <Users className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                        <span>{t.details.organizer}</span>
                      </div>
                      <div className="font-medium text-[#263238] break-words">
                        {event.organizerName}
                      </div>
                    </div>
                  )}

                  {event.contactNumber && (
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                        <Phone className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                        <span>{t.details.contact}</span>
                      </div>
                      <a
                        href={`tel:${event.contactNumber}`}
                        className="inline-block font-semibold text-[#075B45] hover:underline tabular-nums break-all"
                      >
                        {event.contactNumber}
                      </a>
                    </div>
                  )}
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

            {/* Action Bar */}
            <section className="pt-4 border-t border-[#BD984B]/25 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => downloadEventIcs(event)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#BD984B]/55 bg-[#FAF7F0] text-sm font-semibold text-[#263238] hover:border-[#075B45] hover:bg-[#F4EFE2] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
              >
                <CalendarPlus className="w-4 h-4 text-[#075B45]" />
                <span>{t.actions.addToCalendar}</span>
              </button>

              {renderPublisherActionButtons()}
            </section>
          </div>
        )}
      </article>

      {deleteConfirmationModal}
    </div>
  );
}
