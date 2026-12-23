export type LanguageCode = 'en' | 'hi' | 'ur' | 'hinglish';

export type AudienceType = 'women' | 'men' | 'both';
export type AudienceFilter = 'all' | AudienceType;

export type UserGender = 'male' | 'female' | 'prefer_not_to_say';
export type UserRole = 'member' | 'organizer' | 'admin' | 'owner';

export interface AdminRoleRecord {
  uid: string;
  email: string;
  grantedAt?: unknown;
}

export type EventStatus = 'draft' | 'published' | 'pending' | 'live' | 'cancelled' | 'completed';
export type EventVisibility = 'public' | 'private';
export type ModerationStatus = 'approved' | 'pending' | 'rejected' | 'private_live' | 'live';

export type AttendanceStatus = 'yes' | 'no' | 'maybe';

export type BannerType = 'community' | 'announcement' | 'sponsored';
export type BannerStatus = 'pending' | 'active' | 'inactive' | 'rejected' | 'expired';
export type BannerPlacement = 'home_carousel' | 'explore_featured';

export type DonationPurpose =
  | 'general_community'
  | 'majlis_niyaz'
  | 'platform_support'
  | 'event_support'
  | 'majlis'
  | 'jashan'
  | 'juloos'
  | 'amaal'
  | 'custom_purpose';
export type PaymentMethod = 'upi' | 'card' | 'netbanking';
export type ExtendedPaymentMethod = PaymentMethod | 'cash' | 'bank_transfer';
export type PaymentSourceCategory = 'event_listing' | 'business_promotion' | 'community_donation';

export type InteqalGender = 'male' | 'female';
export type InteqalStatus = 'pending' | 'published' | 'expired' | 'archived' | 'rejected';
export type ImageAssetType = 'landscape' | 'portrait';

export type EventParkingAvailability =
  | 'two_wheeler'
  | 'two_and_four_wheeler'
  | 'not_available';

export type ParkingAvailability =
  | 'available'
  | 'limited'
  | EventParkingAvailability;

export type ContactVisibility = 'public' | 'yes_attendees' | 'hidden';

export type NotificationType =
  | 'new_event'
  | 'reminder'
  | 'update'
  | 'cancellation'
  | 'announcement'
  | 'ad_status'
  | 'namaz'
  | 'contact_request';

export type NamazAlertPrayerKey = 'fajr' | 'dhuhr' | 'maghrib' | 'isha';

export interface NamazNotificationSubscription {
  uid: string;
  enabled: boolean;
  city: string;
  followSelectedCity: boolean;
  prayers: NamazAlertPrayerKey[];
  notifyMinutesBefore: 0 | 10 | 15;
  browserPushEnabled: boolean;
  updatedAt?: unknown;
}

export type MainTab = 'home' | 'explore' | 'calendar' | 'my-events' | 'profile';

export interface UserGeoLocation {
  lat: number;
  lng: number;
  source: 'gps' | 'city';
  label: string;
}

/**
 * Stored in Firestore `users/{uid}.textSizePreference` (unchanged for firestore.rules).
 * Mapped to UI sizes via src/utils/textSize.ts:
 * - 'normal' -> Small (14px, default)
 * - 'large'  -> Normal (16px)
 * - 'xlarge' -> Large (18px)
 */
export type TextSizePreference = 'normal' | 'large' | 'xlarge';
export type CalendarDigitMode = 'urdu' | 'english';

export interface UserProfile {
  uid: string;
  displayName: string;
  photoUrl?: string;
  city: string;
  location?: string;
  preferredLanguage: LanguageCode;
  gender: UserGender;
  dateOfBirth?: string;
  preferredAudience: AudienceFilter;
  role: UserRole;
  isActive: boolean;
  dailySubmissionLimit?: number;
  isVerifiedOrganizer?: boolean;
  textSizePreference?: TextSizePreference;
  calendarDigitMode?: CalendarDigitMode;
  calendarShowHijri?: boolean;
  country?: string;
  email?: string;
  mobileNumber?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  mobileNumber?: string;
  notificationsEnabled: boolean;
  cityAlerts: boolean;
  eventReminders: boolean;
  privacyShowProfileToOrganizers: boolean;
  updatedAt?: unknown;
}

export interface CityItem {
  id: string;
  name: string;
  state: string;
  country: string;
  isActive: boolean;
  sortOrder: number;
  createdAt?: unknown;
}

export interface EventSubcategory {
  id: string;
  name: string;
  description?: string;
  isActive: boolean;
  sortOrder: number;
}

export interface EventCategory {
  id: string;
  name: string;
  nameHi?: string;
  nameUr?: string;
  iconName: string;
  colorHex: string;
  isActive: boolean;
  sortOrder: number;
  description?: string;
  imageUrl?: string;
  dailyPriceInr?: number;
  maxDurationDays?: number;
  allowAttendance?: boolean;
  subcategories?: EventSubcategory[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ShabbedariAnjumanGroup {
  anjumanName: string;
  nauhakhwanNames: string[];
}

export interface CommunityEvent {
  id: string;
  title: string;
  fatherName?: string; // Father Name for Fateha / legacy listings
  deceasedPhoto?: string; // Standardized photograph of the deceased person
  deceasedGender?: InteqalGender; // 'male' | 'female' for automatic Son of / Daughter of logic
  deceasedName?: string; // Full name of the deceased person
  deceasedFatherName?: string; // Father's full name of the deceased person
  categoryId: string;
  categoryName: string;
  category?: string;
  subcategory?: string;
  subcategoryCustomName?: string;
  description: string;
  posterUrl?: string;
  imageUrl?: string;
  thumbnailUrl?: string;
  imageType?: ImageAssetType;
  linkedInteqalId?: string;
  linkedInteqalTitle?: string;
  showContactPublicly?: boolean;
  contactVisibility?: ContactVisibility;
  isUrgent?: boolean;
  audienceType: AudienceType;
  eventDate: string; // YYYY-MM-DD
  hijriDate?: string;
  expiredDate?: string; // YYYY-MM-DD (Date of passing for Fateha listings)
  endDate?: string; // YYYY-MM-DD
  fatehaDays?: number; // Visibility duration in days for Fateha listings
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  preacherName?: string;
  madhkhwanNames?: string[];
  nauhakhwanNames?: string[];
  anjumanGroups?: ShabbedariAnjumanGroup[];
  userId?: string;
  createdBy?: string;
  organizerId: string;
  organizerName?: string;
  contactNumber?: string;
  city: string;
  venueName?: string;
  address?: string;
  mapQuery?: string;
  latitude?: number;
  longitude?: number;
  foodAvailable: boolean;
  foodDetails?: string;
  parkingAvailability?: EventParkingAvailability;
  additionalInfo?: string;
  paymentAmountInr?: number;
  paymentSubtotalInr?: number;
  paymentTaxInr?: number;
  paymentTaxRatePercent?: number;
  paymentMethod?: PaymentMethod;
  paymentReference?: string;
  paymentGateway?: 'manual_exempt';
  paymentFailureReason?: string;
  paymentStatus?: EventPaymentStatus;
  status: EventStatus;
  moderationStatus: ModerationStatus;
  visibility?: EventVisibility;
  privateToken?: string;
  inviteLinkActive?: boolean;
  rejectionReason?: string;
  yesCount: number;
  noCount: number;
  maybeCount: number;
  totalResponses: number;
  country?: string;
  state?: string;
  area?: string;
  purpose?: string;
  durationDays?: number;
  listingExpiresAt?: string;
  preacherIds?: string[];
  seatingDetails?: string;
  viewsCount?: number;
  sharesCount?: number;
  attendanceEnabled?: boolean;
  suspendedReason?: string;
  submissionQuotaCounted?: boolean;
  reportCount?: number;
  isVerifiedOrganizer?: boolean;
  endDateTime?: unknown;
  expireAt?: unknown;
  repeatWeekly?: boolean;
  repeatParentId?: string;
  repeatNextCreated?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type EventPaymentStatus = 'unpaid' | 'pending' | 'paid' | 'failed' | 'exempt';

export interface EventAttendance {
  id: string;
  eventId: string;
  userId: string;
  organizerId: string;
  status: AttendanceStatus;
  userName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PrivateInviteRecord {
  token: string;
  eventId: string;
  organizerId: string;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PromotionalBanner {
  id: string;
  title: string;
  subtitle?: string;
  tagline?: string;
  type: BannerType;
  businessName?: string;
  businessCategory?: string;
  contactDetails?: string;
  imageUrl: string;
  mobileImageUrl?: string;
  desktopImageUrl?: string;
  linkUrl?: string;
  city: string;
  startDate: string;
  endDate: string;
  durationDays?: number;
  placement: BannerPlacement;
  status: BannerStatus;
  priceInr?: number;
  paymentStatus?: 'pending' | 'paid' | 'failed' | 'refunded' | 'exempt';
  paymentReference?: string;
  adminNote?: string;
  rejectionReason?: string;
  submittedByUid: string;
  views?: number;
  clicks: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DonationRecord {
  id: string;
  donorUid: string;
  donorName: string;
  amountInr: number;
  amount?: number;
  currency?: 'INR' | 'USD' | 'GBP' | 'IQD' | 'CAD';
  purpose: DonationPurpose;
  customPurpose?: string;
  campaignId?: string;
  campaignTitle?: string;
  associatedEventId?: string;
  associatedEventTitle?: string;
  isAnonymous?: boolean;
  donorEmail?: string;
  donorPhone?: string;
  country?: string;
  city?: string;
  receiptNumber?: string;
  paymentMethod: ExtendedPaymentMethod;
  paymentGateway?: 'manual_offline';
  gatewayFeeAmount?: number;
  referenceNumber: string;
  status: 'completed' | 'pending' | 'failed' | 'refunded';
  refundReason?: string;
  refundedAt?: string;
  createdAt?: unknown;
}

export interface DonationCampaign {
  id: string;
  title: string;
  category: DonationPurpose;
  description: string;
  targetAmount: number;
  raisedAmount: number;
  currency: 'INR' | 'USD' | 'GBP' | 'IQD' | 'CAD';
  country: string;
  linkedEventId?: string;
  linkedEventTitle?: string;
  startDate: string;
  endDate: string;
  status: 'active' | 'completed' | 'paused';
  createdAt?: unknown;
}

export interface CommunityNotification {
  id: string;
  targetUid: string;
  city: string;
  title: string;
  message: string;
  type: NotificationType;
  eventId?: string;
  createdAt?: unknown;
}

export type ListingMode = 'free' | 'paid';

export interface AppSettings {
  id: string;
  pastEventRetentionDays: number;
  autoArchivePastEvents: boolean;
  defaultCity: string;
  eventPublishingFeeInr?: number;
  taxRatePercent?: number;
  listingMode?: ListingMode;
  paidListingPlaceholderPriceInr?: number;
  paidMonthlyPlanPriceInr?: number;
  updatedAt?: unknown;
}

export interface InteqalAnnouncement {
  id: string;
  deceasedName: string;
  fatherName: string;
  motherOrFatherName?: string;
  photoUrl?: string;
  imageUrl?: string;
  thumbnailUrl?: string;
  imageType?: ImageAssetType;
  age?: string;
  birthDate?: string;
  inteqalDate?: string; // YYYY-MM-DD (Date of passing)
  gender: InteqalGender;
  burialDate: string; // YYYY-MM-DD (Namaz-e-Janaza Date)
  burialTime: string;
  janazaPlace?: string;
  applicantName: string;
  applicantContact?: string;
  applicantRelation: string;
  showContactPublicly?: boolean;
  contactVisibility?: ContactVisibility;
  requestNamazEWehshat: boolean;
  graveyardName: string;
  graveyardLocation: string;
  city: string;
  condolenceNotice?: string;
  parkingAvailability?: ParkingAvailability;
  parkingNote?: string;
  paymentAmountInr: number;
  paymentMethod?: PaymentMethod;
  paymentReference: string;
  paymentStatus: EventPaymentStatus;
  status: InteqalStatus;
  moderationStatus?: ModerationStatus;
  rejectionReason?: string;
  isUrgent?: boolean;
  reportCount?: number;
  isVerifiedOrganizer?: boolean;
  expiresAt?: unknown;
  expireAt?: unknown;
  submittedByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PrivateContactRecord {
  contactNumber: string;
  ownerUid: string;
  updatedAt?: unknown;
}

export type ContactRequestStatus = 'pending' | 'replied' | 'declined';

export type ContactRequestAction = 'reply_share' | 'reply_only' | 'decline';

export interface ContactRequestRecord {
  id: string;
  targetType: 'event' | 'inteqal';
  targetId: string;
  targetTitle: string;
  targetCity?: string;
  organizerUid: string;
  organizerName?: string;
  requesterUid: string;
  requesterName: string;
  message: string;
  status: ContactRequestStatus;
  replyMessage?: string;
  sharedContactNumber?: string;
  contactShared: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
  repliedAt?: unknown;
}

export type ModerationActionType =
  | 'approved'
  | 'rejected'
  | 'cancelled'
  | 'republished'
  | 'archived'
  | 'edited_details'
  | 'deleted';

export interface ModerationHistoryEntry {
  id: string;
  targetType: 'event' | 'inteqal';
  targetId: string;
  targetTitle: string;
  categoryLabel?: string;
  action: ModerationActionType;
  changesSummary: string;
  actorUid: string;
  actorName?: string;
  createdAt?: unknown;
}

export type ShiaOccasionCategory = 'wiladat' | 'shahadat' | 'wafat' | 'eid' | 'occasion';

export type HijriConfirmationStatus = 'confirmed' | 'estimated';

export type IndianShiaAuthorityId =
  | 'primary_india'
  | 'lucknow_markazi'
  | 'mumbai_hilal'
  | 'majlis_ulama_hind'
  | 'khoja_india'
  | 'custom';

export interface HijriMonthStartRecord {
  id: string;
  hijriYear: number;
  hijriMonth: number; // 1..12
  startDate: string; // YYYY-MM-DD (1st of Hijri month in India)
  status: HijriConfirmationStatus;
  authorityId: IndianShiaAuthorityId;
  authorityName: string;
  sourceLabel: string;
  confirmationDate: string; // YYYY-MM-DD
  expectedLengthDays?: 29 | 30;
  adjustmentDays?: -1 | 0 | 1;
  notes?: string;
  updatedByUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ShiaOccasionItem {
  id: string;
  hijriMonth: number; // 1..12
  hijriDay: number; // 1..30
  endDay?: number; // optional inclusive end day (e.g. 1..10 Ashra-e-Majalis)
  category: ShiaOccasionCategory;
  title: string;
  titleHi?: string;
  titleUr?: string;
  shortDescription: string;
  historicalNote: string;
  isActive?: boolean;
  updatedByUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ResolvedHijriMonth {
  hijriYear: number;
  hijriMonth: number;
  monthName: string;
  monthShort: string;
  monthNameHi: string;
  monthNameUr: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  lengthDays: 29 | 30;
  status: HijriConfirmationStatus;
  authorityId: IndianShiaAuthorityId;
  authorityName: string;
  sourceLabel: string;
  confirmationDate?: string;
  adjustmentDays?: -1 | 0 | 1;
  notes?: string;
  recordId?: string;
}

export interface ResolvedHijriDate {
  hijriYear: number;
  hijriMonth: number;
  hijriDay: number;
  monthName: string;
  monthShort: string;
  monthNameHi: string;
  monthNameUr: string;
  monthLengthDays: 29 | 30;
  status: HijriConfirmationStatus;
  authorityId: IndianShiaAuthorityId;
  authorityName: string;
  sourceLabel: string;
  confirmationDate?: string;
  adjustmentDays?: -1 | 0 | 1;
  notes?: string;
  gregorianDate: string;
}

export interface ResolvedShiaOccasion extends ShiaOccasionItem {
  gregorianDate: string;
  hijriDateInfo: ResolvedHijriDate;
}

export interface CalendarCacheMeta {
  isOfflineFallback: boolean;
  lastSyncedAt: string | null;
  source: 'live' | 'cache' | 'baseline';
}

export const BLUEPRINT_LIMITS = {
  idMax: 128,
  titleMax: 140,
  fatherNameMax: 120,
  descriptionMax: 3000,
  preacherMax: 120,
  organizerMax: 120,
  venueMax: 140,
  addressMax: 300,
  foodDetailsMax: 240,
  additionalInfoMax: 3000,
  subcategoryMax: 60,
  subcategoryCustomNameMax: 60,
  subcategoryDescMax: 240,
  subcategoryListMax: 50,
  reciterNameMax: 120,
  reciterListMax: 20,
  anjumanGroupMax: 25,
  anjumanNameMax: 140,
  contactMax: 24,
  cityMax: 80,
  urlMax: 500,
  eventPosterMax: 350000,
  thumbnailMax: 90000,
  bannerImageMax: 350000,
  inteqalNameMax: 120,
  inteqalAgeMax: 40,
  inteqalBurialTimeMax: 60,
  inteqalRelationMax: 60,
  inteqalGraveyardMax: 140,
  inteqalJanazaPlaceMax: 140,
  inteqalLocationMax: 300,
  inteqalNoticeMax: 1500,
  inteqalParkingNoteMax: 200,
  inteqalPhotoMax: 350000,
  linkedTitleMax: 160,
  userAvatarMax: 120000,
  hijriAuthorityMax: 140,
  hijriSourceMax: 240,
  hijriNotesMax: 500,
  occasionTitleMax: 180,
  occasionDescMax: 500,
  occasionNoteMax: 1500,
  fatehaDaysMax: 365,
  deceasedPhotoMax: 350000,
  deceasedNameMax: 120,
  deceasedFatherNameMax: 120,
  rejectionReasonMax: 300,
  moderationSummaryMax: 500,
  namazCityMax: 80,
  reportTargetTitleMax: 160,
  reportDetailsMax: 500,
  reportResolutionNoteMax: 300,
  notifTitleMax: 140,
  notifMessageMax: 400,
  idPattern: /^[a-zA-Z0-9_-]+$/,
};

// ============================================================================
// Worldwide Shia Updates Admin Management System Types
// ============================================================================

export type AdminPanelRole = 'super_admin' | 'owner' | 'admin' | 'organizer';

export type AdminModulePermissionKey =
  | 'dashboard'
  | 'events'
  | 'categories'
  | 'activity'
  | 'users'
  | 'organizers'
  | 'preachers'
  | 'locations'
  | 'businesses'
  | 'donations'
  | 'payments'
  | 'pricing'
  | 'reports'
  | 'notifications'
  | 'cms'
  | 'admins'
  | 'settings'
  | 'logs';

export interface ModulePermissionFlags {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
}

export interface RolePermissionMatrixRecord {
  id: AdminPanelRole;
  label: string;
  description: string;
  canAccessFinancials: boolean;
  permissions: Record<AdminModulePermissionKey, ModulePermissionFlags>;
  updatedAt?: unknown;
}

export interface OrganizerProfile {
  id: string;
  name: string;
  organizationName: string;
  logoUrl?: string;
  contactPerson: string;
  mobile: string;
  email: string;
  country: string;
  state?: string;
  city: string;
  address: string;
  totalEvents: number;
  activeListings: number;
  status: 'active' | 'suspended';
  verified?: boolean;
  linkedUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PreacherProfile {
  id: string;
  name: string;
  photoUrl?: string;
  biography: string;
  country: string;
  city: string;
  languages: string[];
  contactInfo?: string;
  associatedEventIds?: string[];
  status: 'active' | 'inactive';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorldwideLocationNode {
  id: string;
  country: string;
  state: string;
  city: string;
  area: string;
  venueName: string; // Mosque / Imambargah / Markaz
  address?: string;
  latitude?: number;
  longitude?: number;
  isActive: boolean;
  createdAt?: unknown;
}

export interface PricingRuleRecord {
  id: string;
  categoryId: string;
  categoryName: string;
  pricePerDayInr: number;
  tier3DaysInr?: number;
  tier5DaysInr?: number;
  tier10DaysInr?: number;
  tier40DaysInr?: number;
  countryMultipliers?: Record<string, number>; // e.g., { UK: 1.5, USA: 1.8, Iraq: 0.7 }
  discountPercent?: number;
  promoLabel?: string;
  minDurationDays: number;
  maxDurationDays: number;
  taxRatePercent: number;
  isActive: boolean;
  updatedAt?: unknown;
}

export type TransactionStatus = 'successful' | 'pending' | 'failed' | 'refunded';

export interface PaymentTransactionRecord {
  id: string;
  transactionRef: string;
  invoiceNumber: string;
  paymentType?: PaymentSourceCategory;
  userId: string;
  userName: string;
  userEmail?: string;
  eventId: string;
  eventTitle: string;
  categoryName: string;
  country: string;
  city: string;
  amount: number;
  taxAmount?: number;
  gatewayFeeAmount?: number;
  currency: 'INR' | 'USD' | 'GBP' | 'IQD' | 'CAD';
  paymentGateway: 'manual_exempt' | 'manual_offline';
  paymentMethod: ExtendedPaymentMethod;
  status: TransactionStatus;
  listingDurationDays?: number;
  listingExpiryDate?: string;
  businessId?: string;
  businessName?: string;
  promotionId?: string;
  campaignId?: string;
  relatedEntityLabel?: string;
  isManualOffline?: boolean;
  offlineReferenceNotes?: string;
  recordedByAdminUid?: string;
  refundReason?: string;
  refundedAt?: string;
  createdAt: string;
}

export type BusinessStatus = 'active' | 'inactive' | 'suspended';

export interface BusinessProfile {
  id: string;
  ownerUid: string;
  businessName: string;
  logoUrl?: string;
  category: string;
  ownerName: string;
  contactNumber: string;
  email: string;
  country: string;
  city: string;
  address: string;
  websiteUrl?: string;
  socialLinks?: string;
  registrationDate: string;
  status: BusinessStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type BusinessPromotionPlacement =
  | 'homepage_featured'
  | 'sponsored_listing'
  | 'category_promotion'
  | 'banner_ad'
  | 'featured_profile';

export interface PromotionPlacementOption {
  id: string;
  key: BusinessPromotionPlacement;
  label: string;
  description: string;
  isActive: boolean;
  sortOrder: number;
}

export type PromotionApprovalStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'active'
  | 'expired'
  | 'paused';

export interface BusinessPromotionListing {
  id: string;
  businessId: string;
  businessName: string;
  ownerUid: string;
  title: string;
  tagline?: string;
  imageUrl?: string;
  linkUrl?: string;
  city?: string;
  bannerUrls: string[];
  description: string;
  category: string;
  placement: BusinessPromotionPlacement;
  packageId?: string;
  packageName?: string;
  startDate: string;
  endDate: string;
  durationDays: number;
  price: number;
  priceInr?: number;
  currency: 'INR' | 'USD' | 'GBP' | 'IQD' | 'CAD';
  country: string;
  paymentStatus: 'paid' | 'pending' | 'failed' | 'refunded';
  paymentReference?: string;
  approvalStatus: PromotionApprovalStatus;
  adminNote?: string;
  rejectionReason?: string;
  views?: number;
  clicks?: number;
  paymentId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BusinessPromotionPackage {
  id: string;
  name: string;
  promotionType: string;
  placement: BusinessPromotionPlacement;
  durationDays: number;
  durationPreset: '7_days' | '15_days' | '30_days' | '3_months' | 'custom';
  basePriceInr: number;
  countryPricing: Record<string, { currency: 'INR' | 'USD' | 'GBP' | 'CAD'; amount: number }>;
  discountPercent?: number;
  specialOfferLabel?: string;
  description: string;
  isActive: boolean;
  updatedAt?: unknown;
}

export interface BusinessPromotionPricingRule {
  id: string;
  placement: BusinessPromotionPlacement;
  placementLabel: string;
  promotionType: string;
  dailyRateInr: number;
  tier7DaysInr: number;
  tier15DaysInr: number;
  tier30DaysInr: number;
  tier90DaysInr: number;
  countryMultipliers: Record<string, number>;
  discountPercent?: number;
  specialOfferLabel?: string;
  isActive: boolean;
  updatedAt?: unknown;
}

export interface BusinessPromotionPaymentRecord {
  id: string;
  businessId: string;
  businessName: string;
  ownerUid: string;
  promotionId: string;
  promotionTitle: string;
  packageName: string;
  amount: number;
  gatewayFeeAmount?: number;
  currency: 'INR' | 'USD' | 'GBP' | 'IQD' | 'CAD';
  country: string;
  paymentDate: string;
  paymentMethod: ExtendedPaymentMethod;
  paymentGateway: 'manual_offline';
  transactionRef: string;
  status: TransactionStatus;
  invoiceNumber: string;
  isManualOffline?: boolean;
  offlineReferenceNotes?: string;
  recordedByAdminUid?: string;
  refundReason?: string;
  refundedAt?: string;
  createdAt: string;
}

export type CmsPageSlug =
  | 'about'
  | 'terms'
  | 'privacy'
  | 'faq'
  | 'contact'
  | 'help'
  | 'announcements'
  | 'homepage_content';

export interface AdminCmsPageRecord {
  id: CmsPageSlug;
  title: string;
  summary: string;
  content: string;
  isPublished: boolean;
  updatedBy?: string;
  updatedAt: string;
}

export type CampaignNotificationType =
  | 'new_event'
  | 'expiring_soon'
  | 'expired'
  | 'payment_success'
  | 'payment_failed'
  | 'new_user'
  | 'admin_announcement'
  | 'important_update';

export interface AdminNotificationCampaign {
  id: string;
  type: CampaignNotificationType;
  title: string;
  message: string;
  imageUrl?: string;
  eventId?: string;
  targetAudience: 'all' | 'organizers' | 'men' | 'women';
  targetCountry: string;
  targetCategoryId?: string;
  scheduledFor?: string;
  status: 'sent' | 'scheduled' | 'draft';
  recipientCount: number;
  createdAt: string;
}

export interface AdminActivityLogRecord {
  id: string;
  adminUid: string;
  adminName: string;
  adminRole: AdminPanelRole | string;
  action: string;
  module: AdminModulePermissionKey | 'auth';
  targetLabel?: string;
  ipAddress: string;
  details: string;
  createdAt: string;
}

export interface AdminManagedPlatformSettings {
  platformName: string;
  supportEmail: string;
  supportPhone: string;
  supportedLanguages: Array<{ code: string; label: string; enabled: boolean }>;
  defaultCurrency: 'INR' | 'USD' | 'GBP' | 'CAD';
  activeCountries: string[];
  emailNotificationsEnabled: boolean;
  pushNotificationsEnabled: boolean;
  requireVerifiedEmailForAdmins: boolean;
  sessionTimeoutMinutes: number;
  maintenanceMode: boolean;
}

export type ReportReason = 'spam' | 'wrong_info' | 'objectionable' | 'other';
export type ReportStatus = 'open' | 'resolved' | 'dismissed';

export interface ListingReport {
  id: string;
  targetType: 'event' | 'inteqal';
  targetId: string;
  targetTitle: string;
  targetCity?: string;
  targetCategory?: string;
  reporterUid: string;
  reporterName?: string;
  reason: ReportReason;
  details?: string;
  status: ReportStatus;
  resolvedAction?: 'hidden' | 'deleted' | 'dismissed';
  resolvedByUid?: string;
  resolvedAt?: unknown;
  resolutionNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExpiredListingStat {
  id: string;
  listingType: 'event' | 'inteqal';
  categoryId?: string;
  category: string;
  city: string;
  date: string;
  yesCount: number;
  archivedAt?: unknown;
}

export interface CleanupExpiredResult {
  deletedEvents: number;
  deletedInteqal: number;
  statsRecorded: number;
  deletedLinkedDocs: number;
  deletedStorageFiles: number;
}

