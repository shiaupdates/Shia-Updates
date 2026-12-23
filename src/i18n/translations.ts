import type { LanguageCode } from '../types';
import {
  EXTRA_TRANSLATIONS,
  interpolate,
  type ExtraTranslationSections,
} from './extraStrings';

export { interpolate };

export interface TranslationDictionary extends ExtraTranslationSections {
  appName: string;
  tagline: string;
  nav: {
    home: string;
    explore: string;
    calendar: string;
    addEvent: string;
    myEvents: string;
    profile: string;
  };
  actions: {
    createEvent: string;
    signIn: string;
    signInGoogle: string;
    loginOrSignup: string;
    signOut: string;
    save: string;
    cancel: string;
    edit: string;
    publish: string;
    saveDraft: string;
    cancelEvent: string;
    viewAll: string;
    getDirections: string;
    addToCalendar: string;
    share: string;
    copyLink: string;
    linkCopied: string;
    donate: string;
    promoteBusiness: string;
    inteqalAnnouncement: string;
    organizerStudio: string;
    adminPanel: string;
    detectLocation: string;
    back: string;
    close: string;
    submit: string;
    approve: string;
    reject: string;
    delete: string;
    exportCsv: string;
    continue: string;
  };
  auth: {
    modalTitle: string;
    modalSubtitle: string;
    welcomeTitle: string;
    createAccountTitle: string;
    resetPasswordTitle: string;
    resetPasswordSubtitle: string;
    passwordUpdatedTitle: string;
    passwordUpdatedSubtitle: string;
    sendResetLink: string;
    backToLogin: string;
    loginTab: string;
    registerTab: string;
    orDivider: string;
    emailLabel: string;
    passwordLabel: string;
    passwordHint: string;
    contactDetailsLabel: string;
    loginButton: string;
    registerButton: string;
    forgotPassword: string;
    resetSent: string;
    verifyTitle: string;
    verifyMessage: string;
    resendVerify: string;
    refreshVerify: string;
    verifyResent: string;
    verifyStillPending: string;
    continueWithPhone: string;
    phoneLoginTitle: string;
    phoneRegisterTitle: string;
    mobileLabel: string;
    sendOtp: string;
    verifyOtp: string;
    otpLabel: string;
    otpSentTo: string;
    resendOtp: string;
    changeNumber: string;
    newUserPrompt: string;
    createAccountLink: string;
    alreadyHaveAccount: string;
    signInLink: string;
  };
  audience: {
    all: string;
    women: string;
    men: string;
    both: string;
    womenOnly: string;
    menOnly: string;
    forBoth: string;
  };
  home: {
    todaysEvents: string;
    upcomingEvents: string;
    popularEvents: string;
    browseCategories: string;
    sponsored: string;
    communityGraphic: string;
    announcement: string;
    noTodayEvents: string;
    noUpcomingEvents: string;
    viewUpcoming: string;
    allCitiesPrompt: string;
    eventsInCity: string;
  };
  explore: {
    searchPlaceholder: string;
    allCities: string;
    allCategories: string;
    todayTab: string;
    upcomingTab: string;
    allEventsTab: string;
    pastHistoryTab: string;
    foodAvailableOnly: string;
    filterByDate: string;
    noResults: string;
    noUpcomingResults: string;
    filtersButton: string;
    applyFilters: string;
    clearFilters: string;
    clearAll: string;
    clearAllFilters: string;
    mainCategoryLabel: string;
    eventTypeLabel: string;
    allEventTypes: string;
    locationLabel: string;
    areaLabel: string;
    areaPlaceholder: string;
    audienceLabel: string;
    audienceAll: string;
    audienceEveryone: string;
    audienceEveryoneShort: string;
    audienceMen: string;
    audienceWomen: string;
    customDateRange: string;
    fromDateLabel: string;
    toDateLabel: string;
    recentSearches: string;
    clearHistory: string;
    suggestionsLabel: string;
    loadMore: string;
    loadingEvents: string;
  };
  calendar: {
    title: string;
    subtitle: string;
    eventsOnDate: string;
    noEventsOnDate: string;
    multiDay: string;
    today: string;
    hijriTitle: string;
    hijriSubtitle: string;
    religiousOccasions: string;
    noOccasionsOnDate: string;
    upcomingOccasions: string;
    confirmedStatus: string;
    estimatedStatus: string;
    estimatedNote: string;
    moonSightingSource: string;
    authorityLabel: string;
    confirmedOn: string;
    monthLengthDays: string;
    addEventOnDate: string;
    offlineCached: string;
    historicalSignificance: string;
    legendTitle: string;
    wiladatLabel: string;
    shahadatLabel: string;
    wafatLabel: string;
    eidLabel: string;
    occasionLabel: string;
    swipeHint: string;
    aajButton: string;
    hijriOn: string;
    hijriOff: string;
    digitsUrdu: string;
    digitsEnglish: string;
    eventDotLegend: string;
  };
  details: {
    attendanceHeading: string;
    attendanceSubheading: string;
    yesLabel: string;
    noLabel: string;
    maybeLabel: string;
    yesShort: string;
    maybeShort: string;
    noShort: string;
    confirmedEstimate: string;
    maybeNote: string;
    totalResponses: string;
    dateAndTime: string;
    duration: string;
    preacher: string;
    madhkhwan: string;
    nauhakhwan: string;
    anjumanSangat: string;
    organizer: string;
    venueAndMap: string;
    graveyardName: string;
    expiredDate: string;
    fatehaRequestShort: string;
    fatehaRequestNote: string;
    contact: string;
    foodAndNiyaz: string;
    foodProvided: string;
    noFoodInfo: string;
    niyazDineIn: string;
    niyazTakeAway: string;
    parkingLabel: string;
    parkingTwoWheeler: string;
    parkingBoth: string;
    parkingNotAvailable: string;
    additionalNotes: string;
    signInToRsvp: string;
    cancelledBanner: string;
    pastBanner: string;
  };
  myEvents: {
    allResponded: string;
    attendingYes: string;
    attendingMaybe: string;
    attendingNo: string;
    createdByMe: string;
    history: string;
    tabMyEvents: string;
    tabInterested: string;
    tabDraft: string;
    tabPending: string;
    tabPublished: string;
    emptyAll: string;
    emptyAttending: string;
    emptyMaybe: string;
    emptyNo: string;
    emptyCreated: string;
    emptyHistory: string;
    emptyInterested: string;
    emptyDraft: string;
    emptyPending: string;
    emptyPublished: string;
  };
  organizer: {
    title: string;
    subtitle: string;
    upcoming: string;
    past: string;
    published: string;
    drafts: string;
    cancelled: string;
    attendanceReports: string;
    estimatedAttendees: string;
    retentionNote: string;
  };
  profile: {
    title: string;
    fullName: string;
    mobile: string;
    email: string;
    gender: string;
    male: string;
    female: string;
    preferNotToSay: string;
    city: string;
    language: string;
    notifications: string;
    cityAlerts: string;
    eventReminders: string;
    privacy: string;
    showProfileToOrganizers: string;
    savedSuccess: string;
    location: string;
    accountCreated: string;
    verificationStatus: string;
    verified: string;
    notVerified: string;
    notProvided: string;
    myProfile: string;
    myEvents: string;
    addNewEvent: string;
    draftEvents: string;
    pendingApproval: string;
    publishedEvents: string;
    settings: string;
    logout: string;
    deleteAccount: string;
    dob: string;
    avatar: string;
    textSize: string;
    textSizeSmall: string;
    textSizeNormal: string;
    textSizeLarge: string;
    textSizePreviewTitle: string;
    textSizePreviewBody: string;
    textSizePreviewButton: string;
    about: string;
    contact: string;
    termsAndConditions: string;
    privacyPolicy: string;
    supportEmail: string;
    supportPhone: string;
    editName: string;
    editDob: string;
    selectGender: string;
    editMobile: string;
    editEmail: string;
    selectLanguage: string;
    changeAvatar: string;
    confirmLogoutTitle: string;
    confirmLogoutMessage: string;
    notSet: string;
    copied: string;
  };
  onboarding: {
    welcomeTitle: string;
    chooseLanguage: string;
    setupProfile: string;
    selectCity: string;
    completeSetup: string;
  };
  donation: {
    title: string;
    subtitle: string;
    purposeLabel: string;
    purposes: {
      general_community: string;
      majlis_niyaz: string;
      platform_support: string;
    };
    amountLabel: string;
    methodLabel: string;
    confirmButton: string;
    receiptTitle: string;
    receiptMessage: string;
    yourHistory: string;
  };
  ads: {
    title: string;
    subtitle: string;
    businessName: string;
    businessCategory: string;
    businessCategoryPlaceholder: string;
    contactDetails: string;
    bannerTitle: string;
    bannerSubtitle: string;
    websiteLink: string;
    creativeBanner: string;
    uploadBannerCta: string;
    changeBanner: string;
    requiredDimension: string;
    bannerRequiredError: string;
    bannerDimensionError: string;
    bannerTypeError: string;
    bannerProcessing: string;
    duration: string;
    placement: string;
    submitRequest: string;
    myRequests: string;
    brandName: string;
    brandNamePlaceholder: string;
    brandNameRequiredError: string;
    tagline: string;
    taglinePlaceholder: string;
    bannerImage: string;
    bannerUploadCta: string;
    bannerChangeCta: string;
    bannerHint: string;
    linkLabel: string;
    linkOptionalLabel: string;
    linkOptionalHint: string;
    noExternalLink: string;
    previewBanner: string;
    linkPlaceholder: string;
    linkHttpsError: string;
    cityLabel: string;
    allCities: string;
    startDate: string;
    startDateError: string;
    durationOptionDays: string;
    contactPhone: string;
    contactPhonePlaceholder: string;
    contactPhoneHint: string;
    contactPhoneError: string;
    endDate: string;
    totalPrice: string;
    priceReadOnlyNote: string;
    summaryTitle: string;
    livePreviewTitle: string;
    livePreviewHint: string;
    leavingAppTitle: string;
    leavingAppMessage: string;
    leavingAppCancel: string;
    leavingAppContinue: string;
    statusExpired: string;
    adminNote: string;
    rejectionReason: string;
    paymentStatus: string;
    paymentReference: string;
    views: string;
    clicks: string;
    priceLabel: string;
    submittedSuccess: string;
    submitting: string;
    noRequestsYet: string;
    charsRemaining: string;
  };
  admin: {
    title: string;
    overview: string;
    events: string;
    categories: string;
    banners: string;
    cities: string;
    users: string;
    reports: string;
    donations: string;
    notifications: string;
    inteqal: string;
    hijriCalendar: string;
    settings: string;
  };
  inteqal: {
    menuTitle: string;
    formTitle: string;
    formSubtitle: string;
    innaLillahi: string;
    sectionTitle: string;
    sectionSubtitle: string;
    postButton: string;
    photoLabel: string;
    photoCta: string;
    photoChange: string;
    photoHint: string;
    photoTypeError: string;
    deceasedName: string;
    fatherName: string;
    age: string;
    ageOptional: string;
    agePlaceholder: string;
    birthDateOptional: string;
    gender: string;
    male: string;
    female: string;
    burialDate: string;
    burialTime: string;
    applicantName: string;
    applicantContact: string;
    applicantRelation: string;
    otherRelationPlaceholder: string;
    namazEWehshatHeading: string;
    namazEWehshatBody: string;
    graveyardName: string;
    graveyardLocation: string;
    condolenceNotice: string;
    condolencePlaceholder: string;
    paymentSectionTitle: string;
    listingFeeLabel: string;
    listingFeeNote: string;
    payAndPublish: string;
    publishedBanner: string;
    noListings: string;
    sonOf: string;
    daughterOf: string;
    applicantLabel: string;
    yearsSuffix: string;
  };
  deceased: {
    sectionTitle: string;
    sectionSubtitle: string;
    photoLabel: string;
    photoCta: string;
    photoChange: string;
    photoHint: string;
    genderLabel: string;
    male: string;
    female: string;
    selectGenderHint: string;
    genderRequiredError: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    fullNameRequiredError: string;
    fatherNameLabel: string;
    fatherNamePlaceholder: string;
    fatherNameRequiredError: string;
    sonOf: string;
    daughterOf: string;
    previewLabel: string;
    conditionalToggleLabel: string;
    conditionalToggleHint: string;
  };
  statusLabels: {
    draft: string;
    published: string;
    cancelled: string;
    completed: string;
    pending: string;
    paymentPending: string;
    paymentSuccessful: string;
    paymentFailed: string;
    active: string;
    inactive: string;
    approved: string;
    rejected: string;
    expired: string;
  };
  location: {
    withinRadius: string;
    gpsActive: string;
    cityReference: string;
    useCurrentGps: string;
    detectingGps: string;
    useCityFallback: string;
    kmAway: string;
    outsideRadiusTitle: string;
    outsideRadiusMessage: string;
    noEventsInRadius: string;
    allWithinRadius: string;
  };
  namaz: {
    modalTitle: string;
    modalSubtitle: string;
    shortLabel: string;
    cityLabel: string;
    followCityLabel: string;
    todayScheduleTitle: string;
    nextPrayerLabel: string;
    enableAlertsLabel: string;
    enableAlertsHint: string;
    selectPrayersLabel: string;
    leadTimeLabel: string;
    atPrayerTime: string;
    tenMinBefore: string;
    fifteenMinBefore: string;
    browserNotificationsLabel: string;
    browserAllowCta: string;
    browserGranted: string;
    browserBlocked: string;
    browserUnsupported: string;
    testAlertButton: string;
    saveSubscription: string;
    savedToast: string;
    unsubscribeButton: string;
    subscribedStatus: string;
    unsubscribedStatus: string;
    signInToSync: string;
    methodNote: string;
    fajr: string;
    sunrise: string;
    dhuhr: string;
    asr: string;
    sunset: string;
    maghrib: string;
    isha: string;
    midnight: string;
  };
}

export const TRANSLATIONS: Record<LanguageCode, TranslationDictionary> = {
  en: {
    appName: 'Shia Updates',
    tagline: 'Community Events & Attendance',
    nav: {
      home: 'Home',
      explore: 'Search',
      calendar: 'Calendar',
      addEvent: 'Events',
      myEvents: 'Events',
      profile: 'Profile',
    },
    actions: {
      createEvent: 'Create Event',
      signIn: 'Sign In',
      signInGoogle: 'Continue with Google',
      loginOrSignup: 'Login / Sign-up',
      signOut: 'Sign Out',
      save: 'Save Changes',
      cancel: 'Cancel',
      edit: 'Edit',
      publish: 'Publish Event',
      saveDraft: 'Save as Draft',
      cancelEvent: 'Cancel Event',
      viewAll: 'View All',
      getDirections: 'Get Directions',
      addToCalendar: 'Add to Calendar',
      share: 'Share',
      copyLink: 'Copy Link',
      linkCopied: 'Link Copied!',
      donate: 'Donate',
      promoteBusiness: 'Promote Business',
      inteqalAnnouncement: 'Inteqal',
      organizerStudio: 'Organizer Dashboard',
      adminPanel: 'Admin',
      detectLocation: 'Detect City',
      back: 'Back',
      close: 'Close',
      submit: 'Submit',
      approve: 'Approve',
      reject: 'Reject',
      delete: 'Delete',
      exportCsv: 'Export CSV',
      continue: 'Continue',
    },
    auth: {
      modalTitle: 'Login or Sign Up',
      modalSubtitle: 'Continue with Google or register manually with your email and contact details.',
      welcomeTitle: 'Welcome',
      createAccountTitle: 'Create Account',
      resetPasswordTitle: 'Reset Password',
      resetPasswordSubtitle: 'Enter your registered email address to receive a password reset link.',
      passwordUpdatedTitle: 'Password Updated',
      passwordUpdatedSubtitle: 'Check your email inbox and follow the reset link to finish updating your password.',
      sendResetLink: 'Send Reset Link',
      backToLogin: 'Back to Login',
      loginTab: 'Login',
      registerTab: 'Register',
      orDivider: 'or use email & contact details',
      emailLabel: 'Email Address',
      passwordLabel: 'Password',
      passwordHint: 'Minimum 6 characters',
      contactDetailsLabel: 'Mobile / Contact Number',
      loginButton: 'Log in',
      registerButton: 'Create Account',
      forgotPassword: 'Forgot password?',
      resetSent: 'Password reset link sent to your email address.',
      verifyTitle: 'Verify your email address',
      verifyMessage: 'We sent a verification link to your email. Please verify your inbox, then tap Refresh below to unlock RSVP, event creation, and profile sync.',
      resendVerify: 'Resend Verification Email',
      refreshVerify: "I've Verified — Refresh",
      verifyResent: 'Verification email sent again. Please check your inbox or spam folder.',
      verifyStillPending: 'Verification not detected yet. Please open the link in your email first.',
      continueWithPhone: 'Continue with Mobile Number',
      phoneLoginTitle: 'Mobile Number Login',
      phoneRegisterTitle: 'Register with Mobile Number',
      mobileLabel: 'Mobile Number',
      sendOtp: 'Send OTP',
      verifyOtp: 'Verify & Continue',
      otpLabel: '6-Digit Verification Code (OTP)',
      otpSentTo: 'We sent an SMS verification code to',
      resendOtp: 'Resend OTP',
      changeNumber: 'Change Mobile Number',
      newUserPrompt: 'New user?',
      createAccountLink: 'Create Account',
      alreadyHaveAccount: 'Already have an account?',
      signInLink: 'Sign In',
    },
    audience: {
      all: 'All Events',
      women: 'Women',
      men: 'Men',
      both: 'Both',
      womenOnly: 'Women',
      menOnly: 'Men',
      forBoth: 'Both',
    },
    home: {
      todaysEvents: "Today's Events",
      upcomingEvents: 'Upcoming Events',
      popularEvents: 'Popular Community Gatherings',
      browseCategories: 'Browse by Category',
      sponsored: 'Sponsored',
      communityGraphic: 'Community Update',
      announcement: 'Announcement',
      noTodayEvents: 'No events scheduled for today.',
      noUpcomingEvents: 'No upcoming events found for the selected filters.',
      viewUpcoming: 'View upcoming events',
      allCitiesPrompt: 'Showing events in',
      eventsInCity: 'Events in',
    },
    explore: {
      searchPlaceholder: 'Search events, names or locations...',
      allCities: 'All Cities',
      allCategories: 'All Categories',
      todayTab: 'Today',
      upcomingTab: 'Upcoming',
      allEventsTab: 'All Events',
      pastHistoryTab: 'Past Events (History)',
      foodAvailableOnly: 'Tabarruk / Niyaz Available',
      filterByDate: 'Date',
      noResults: 'No matching events found. Try adjusting your search or clearing active filters.',
      noUpcomingResults: 'No upcoming events are available right now.',
      filtersButton: 'Filters',
      applyFilters: 'Apply Filters',
      clearFilters: 'Clear Filters',
      clearAll: 'Clear All',
      clearAllFilters: 'Clear All Filters',
      mainCategoryLabel: 'Main Category',
      eventTypeLabel: 'Event Type',
      allEventTypes: 'All Event Types',
      locationLabel: 'Location',
      areaLabel: 'Area / Locality',
      areaPlaceholder: 'e.g. Dongri, Bandra, Camp...',
      audienceLabel: 'Event Audience',
      audienceAll: 'All',
      audienceEveryone: 'Both',
      audienceEveryoneShort: 'Both',
      audienceMen: 'Men',
      audienceWomen: 'Women',
      customDateRange: 'Custom Date Range',
      fromDateLabel: 'From',
      toDateLabel: 'To',
      recentSearches: 'Recent Searches',
      clearHistory: 'Clear History',
      suggestionsLabel: 'Suggestions',
      loadMore: 'Load More Events',
      loadingEvents: 'Loading events...',
    },
    calendar: {
      title: 'Shia Islamic & Community Calendar',
      subtitle: 'Unified Gregorian & India Shia Hijri calendar based on local Indian moon-sighting',
      eventsOnDate: 'Community Events on',
      noEventsOnDate: 'No community gatherings scheduled on this date.',
      multiDay: 'Multi-day',
      today: 'Today',
      hijriTitle: 'India Shia Hijri Calendar',
      hijriSubtitle: 'Gregorian & Indian Shia Hijri dates combined in one view',
      religiousOccasions: 'Shia Religious Occasions',
      noOccasionsOnDate: 'No major Ahlul Bayt (A.S.) occasion recorded on this Hijri date.',
      upcomingOccasions: 'Upcoming Shia Religious Occasions',
      confirmedStatus: 'Confirmed (India Moon-Sighting)',
      estimatedStatus: 'Estimated (Subject to Indian Hilal)',
      estimatedNote: 'Preliminary India lunar estimate — updates automatically when Indian Shia committees announce moon sighting.',
      moonSightingSource: 'Moon-Sighting Source',
      authorityLabel: 'Indian Shia Hilal Authority',
      confirmedOn: 'Confirmed on',
      monthLengthDays: 'day Hijri month',
      addEventOnDate: 'Add Community Event on this Date',
      offlineCached: 'Offline Cached Calendar',
      historicalSignificance: 'Historical & Religious Significance',
      legendTitle: 'Occasion & Date Indicators',
      wiladatLabel: 'Wiladat',
      shahadatLabel: 'Shahadat',
      wafatLabel: 'Wafat',
      eidLabel: 'Eid',
      occasionLabel: 'Other Occasions',
      swipeHint: 'Swipe left or right to change month',
      aajButton: 'Aaj',
      hijriOn: 'Hijri On',
      hijriOff: 'Hijri Off',
      digitsUrdu: 'Urdu Digits',
      digitsEnglish: '123',
      eventDotLegend: 'Community Events',
    },
    details: {
      attendanceHeading: 'Will you attend this event?',
      attendanceSubheading: 'Your response helps organizers plan seating, water, and refreshments without wastage.',
      yesLabel: 'YES – I will attend',
      noLabel: 'NO – I will not attend',
      maybeLabel: 'MAYBE – I might attend',
      yesShort: 'Yes',
      maybeShort: 'Maybe',
      noShort: 'No',
      confirmedEstimate: 'Confirmed Attending (YES)',
      maybeNote: 'Maybe responses are tracked separately and not counted as confirmed.',
      totalResponses: 'Total Responses',
      dateAndTime: 'Date & Time',
      duration: 'Duration',
      preacher: 'Zakir / Preacher',
      madhkhwan: 'Madhkhwan / Shayar',
      nauhakhwan: 'Nauhakhwan',
      anjumanSangat: 'Anjuman / Sangat & Nauhakhwan',
      organizer: 'Organizer',
      venueAndMap: 'Venue & Location',
      graveyardName: 'Graveyard Name',
      expiredDate: 'Date of Death',
      fatehaRequestShort: 'Request for Sura-e-Fateha',
      fatehaRequestNote: 'Request for Sura-e-Fateha · No timing required',
      contact: 'Contact',
      foodAndNiyaz: 'Nazar/Niyaz',
      foodProvided: 'Nazar/Niyaz',
      noFoodInfo: 'Not specified',
      niyazDineIn: 'Dine In',
      niyazTakeAway: 'Take Away',
      parkingLabel: 'Parking Availability',
      parkingTwoWheeler: 'Two-Wheeler',
      parkingBoth: 'Both Two and Four-Wheeler',
      parkingNotAvailable: 'Parking Not Available',
      additionalNotes: 'Additional Information',
      signInToRsvp: 'Login or sign up to confirm your attendance',
      cancelledBanner: 'This event has been cancelled by the organizer.',
      pastBanner: 'This event has concluded and is archived in event history.',
    },
    myEvents: {
      allResponded: 'Upcoming',
      attendingYes: 'Attending (Yes)',
      attendingMaybe: 'Maybe',
      attendingNo: 'No',
      createdByMe: 'Created by Me',
      history: 'History',
      tabMyEvents: 'My Listings',
      tabInterested: 'Interested',
      tabDraft: 'Draft',
      tabPending: 'Pending',
      tabPublished: 'Approved',
      emptyAll: 'You have not responded Yes, Maybe, or No to any upcoming events yet.',
      emptyAttending: 'You have not marked YES for any upcoming events yet.',
      emptyMaybe: 'No events marked as Maybe.',
      emptyNo: 'No upcoming events marked as No.',
      emptyCreated: 'You have not created any events yet.',
      emptyHistory: 'No past attended or organized events in your history.',
      emptyInterested: 'No events marked as Interested (Yes or Maybe) yet.',
      emptyDraft: 'No saved draft events yet.',
      emptyPending: 'No events awaiting approval.',
      emptyPublished: 'No live approved listings right now.',
    },
    organizer: {
      title: 'Organizer Dashboard',
      subtitle: 'Publish gatherings and monitor real-time attendance estimates',
      upcoming: 'Upcoming',
      past: 'Past',
      published: 'Published',
      drafts: 'Drafts',
      cancelled: 'Cancelled',
      attendanceReports: 'Attendance Reports',
      estimatedAttendees: 'Estimated Confirmed Attendees (YES)',
      retentionNote: 'Finished events move automatically to Past Events and are retained per platform policy.',
    },
    profile: {
      title: 'Profile & Settings',
      fullName: 'Full Name',
      mobile: 'Mobile Number',
      email: 'Email Address',
      gender: 'Gender',
      male: 'Male',
      female: 'Female',
      preferNotToSay: 'Prefer not to say',
      city: 'Selected City',
      language: 'Preferred Language',
      notifications: 'Push & City Alerts',
      cityAlerts: 'New events in my city',
      eventReminders: 'Upcoming event reminders & changes',
      privacy: 'Privacy Settings',
      showProfileToOrganizers: 'Keep individual attendance private',
      savedSuccess: 'Preferences saved to your account.',
      location: 'Area / Locality',
      accountCreated: 'Account Created',
      verificationStatus: 'Verification Status',
      verified: 'Verified',
      notVerified: 'Not Verified',
      notProvided: 'Not provided',
      myProfile: 'My Profile',
      myEvents: 'My Events',
      addNewEvent: 'Add Event',
      draftEvents: 'Draft Events',
      pendingApproval: 'Pending Approval',
      publishedEvents: 'Published Events',
      settings: 'Settings',
      logout: 'Logout',
      deleteAccount: 'Delete Account',
      dob: 'Date of Birth',
      avatar: 'Avatar',
      textSize: 'Text Size',
      textSizeSmall: 'Small',
      textSizeNormal: 'Normal',
      textSizeLarge: 'Large',
      textSizePreviewTitle: 'Sample Event Card & Readability Preview',
      textSizePreviewBody: 'Majlis-e-Aza · Tonight 8:30 PM · Imambargah Hall',
      textSizePreviewButton: 'Sample Button',
      about: 'About',
      contact: 'Contact',
      termsAndConditions: 'Terms and Conditions',
      privacyPolicy: 'Privacy Policy',
      supportEmail: 'Support Email',
      supportPhone: 'Support Phone / WhatsApp',
      editName: 'Edit Name',
      editDob: 'Select Date of Birth',
      selectGender: 'Select Gender',
      editMobile: 'Update Mobile Number',
      editEmail: 'Email Address',
      selectLanguage: 'Choose Language',
      changeAvatar: 'Update Avatar',
      confirmLogoutTitle: 'Logout from Shia Updates?',
      confirmLogoutMessage: 'You can sign back in anytime to manage events, attendances, and alerts.',
      notSet: 'Not set',
      copied: 'Copied',
    },
    onboarding: {
      welcomeTitle: 'Welcome to Shia Updates',
      chooseLanguage: 'Choose your preferred language',
      setupProfile: 'Complete your community profile',
      selectCity: 'Select your primary city',
      completeSetup: 'Enter Shia Updates',
    },
    donation: {
      title: 'Support the Community',
      subtitle: 'Voluntary contributions help support local gatherings and platform operations.',
      purposeLabel: 'Contribution Purpose',
      purposes: {
        general_community: 'General Community Welfare',
        majlis_niyaz: 'Majlis & Niyaz Arrangements',
        platform_support: 'Shia Updates Platform Support',
      },
      amountLabel: 'Contribution Amount (INR)',
      methodLabel: 'Payment Method',
      confirmButton: 'Complete Contribution',
      receiptTitle: 'Contribution Recorded',
      receiptMessage: 'Thank you for your generous support. Your private transaction reference is saved to your account.',
      yourHistory: 'Your Private Contributions',
    },
    ads: {
      title: 'Promote Your Business',
      subtitle: 'Submit a square sponsored banner for Admin review. Approved banners appear on Home with a clear Sponsored label.',
      businessName: 'Brand Name',
      businessCategory: 'Business Category',
      businessCategoryPlaceholder: 'e.g. Halal Catering, Islamic Books, Apparel',
      contactDetails: 'Contact Phone',
      bannerTitle: 'Banner Headline',
      bannerSubtitle: 'Tagline',
      websiteLink: 'Link (HTTPS)',
      creativeBanner: 'Banner Image (1:1 Square)',
      uploadBannerCta: 'Upload Banner Image',
      changeBanner: 'Change Banner',
      requiredDimension: '1:1 square crop (1080 × 1080 px) · WebP under 150 KB',
      bannerRequiredError: 'Please upload and crop your square banner image (1080 × 1080 px).',
      bannerDimensionError: 'Banner image must be a 1:1 square (1080 × 1080 px).',
      bannerTypeError: 'Please upload a PNG, JPG, or WebP image file.',
      bannerProcessing: 'Validating & preparing banner...',
      duration: 'Duration',
      placement: 'Placement',
      submitRequest: 'Submit for Admin Approval',
      myRequests: 'Your Promotion Requests',
      brandName: 'Brand Name',
      brandNamePlaceholder: 'e.g. Al-Noor Caterers',
      brandNameRequiredError: 'Brand name is required (max 40 characters).',
      tagline: 'Tagline (Optional)',
      taglinePlaceholder: 'Short one-line tagline (max 60 characters)',
      bannerImage: 'Banner Image',
      bannerUploadCta: 'Upload 1:1 Square Image',
      bannerChangeCta: 'Change Image',
      bannerHint: 'Fixed 1:1 square crop (1080 × 1080 px) · WebP under 150 KB',
      linkLabel: 'Destination Link (HTTPS)',
      linkOptionalLabel: 'Website or Social Media Link (Optional)',
      linkOptionalHint: 'Leave blank to publish without an external link. HTTPS only (website, Instagram, Facebook, or WhatsApp).',
      noExternalLink: 'No external link',
      previewBanner: 'Preview',
      linkPlaceholder: 'https://instagram.com/yourbrand',
      linkHttpsError: 'Please enter a valid https:// link (website, Instagram, Facebook, or WhatsApp).',
      cityLabel: 'City',
      allCities: 'All cities',
      startDate: 'Start Date',
      startDateError: 'Start date must be today or later.',
      durationOptionDays: 'days',
      contactPhone: 'Contact Phone (Private)',
      contactPhonePlaceholder: '10-digit mobile number',
      contactPhoneHint: 'Private — never shown publicly. Only you and Admin can view this number.',
      contactPhoneError: 'Please enter a valid 10-digit mobile number.',
      endDate: 'End Date',
      totalPrice: 'Total Price',
      priceReadOnlyNote: 'Calculated automatically from duration and city (read-only).',
      summaryTitle: 'Campaign Summary',
      livePreviewTitle: 'Live Home Preview',
      livePreviewHint: 'This is exactly how your banner will appear on Home.',
      leavingAppTitle: 'You are leaving Shia Updates',
      leavingAppMessage: 'This sponsored link will open an external website outside Shia Updates.',
      leavingAppCancel: 'Cancel',
      leavingAppContinue: 'Open Link',
      statusExpired: 'Expired',
      adminNote: 'Admin Note',
      rejectionReason: 'Rejection Reason',
      paymentStatus: 'Payment Status',
      paymentReference: 'Payment Reference',
      views: 'Views',
      clicks: 'Clicks',
      priceLabel: 'Price',
      submittedSuccess: 'Your business promotion request has been submitted for Admin review.',
      submitting: 'Submitting...',
      noRequestsYet: 'You have not submitted any promotion requests yet.',
      charsRemaining: 'max',
    },
    admin: {
      title: 'Admin Control Panel',
      overview: 'Overview',
      events: 'Events & Moderation',
      categories: 'Categories',
      banners: 'Ads & Banners',
      cities: 'Cities',
      users: 'Users & Roles',
      reports: 'Attendance Reports',
      donations: 'Donation Records',
      notifications: 'Notifications',
      inteqal: 'Inteqal',
      hijriCalendar: 'Hijri Moon-Sighting',
      settings: 'Retention & Settings',
    },
    inteqal: {
      menuTitle: 'Inteqal',
      formTitle: 'Inteqal Form',
      formSubtitle: 'Publish a verified funeral & Namaz-e-Janaza notice to the community Inteqal section.',
      innaLillahi: 'Inna Lillahi Wa Inna Ilayhi Raji’un',
      sectionTitle: 'Inteqal',
      sectionSubtitle: 'Nationwide bereavement, Namaz-e-Janaza & Namaz E Wehshat notices',
      postButton: 'Post Inteqal',
      photoLabel: 'Photo of the Deceased Person (Optional)',
      photoCta: 'Upload Photo',
      photoChange: 'Change Photo',
      photoHint: 'PNG, JPG or WebP · Optional',
      photoTypeError: 'Please upload a PNG, JPG, or WebP image file.',
      deceasedName: 'Name of the Deceased Person',
      fatherName: 'Father Name of Deceased Person',
      age: 'Age of the Deceased Person',
      ageOptional: 'Age of the Deceased Person (Optional)',
      agePlaceholder: 'e.g. 68 Years',
      birthDateOptional: 'Birth Date (Optional)',
      gender: 'Gender of Deceased Person',
      male: 'Male',
      female: 'Female',
      burialDate: 'Burial / Janaza Date',
      burialTime: 'Burial Time (Namaz-e-Janaza)',
      applicantName: 'Applicant Name',
      applicantContact: 'Applicant Contact',
      applicantRelation: 'Relation of Applicant with Deceased Person',
      otherRelationPlaceholder: 'Specify relation',
      namazEWehshatHeading: 'Request Namaz E Wehshat',
      namazEWehshatBody: 'Community members are humbly requested to offer Namaz E Wehshat on the first night after burial and recite Surah Fatiha.',
      graveyardName: 'Name of Graveyard (Kabrastan)',
      graveyardLocation: 'Graveyard Location / Address',
      condolenceNotice: 'Announcement & Condolence Notice',
      condolencePlaceholder: 'Additional message if the applicant wishes to write for the deceased person (e.g. Soyem details, Majlis-e-Tarheem, or family message)...',
      paymentSectionTitle: 'Listing Payment',
      listingFeeLabel: 'Inteqal Fee',
      listingFeeNote: 'Once payment is completed, your Inteqal post will go live immediately in the Inteqal section.',
      payAndPublish: 'Pay & Publish Listing',
      publishedBanner: 'Inteqal is now live in the Inteqal section.',
      noListings: 'No Inteqal listings published yet.',
      sonOf: 'Son of',
      daughterOf: 'Daughter of',
      applicantLabel: 'Submitted by',
      yearsSuffix: 'yrs',
    },
    deceased: {
      sectionTitle: 'Deceased Person Details',
      sectionSubtitle: 'Complete the deceased person details in order to display the respectful relationship.',
      photoLabel: "Upload Deceased Person's Photograph",
      photoCta: "Upload Deceased Person's Photograph",
      photoChange: 'Change Photo',
      photoHint: 'Optional respectful portrait photo (JPG / PNG).',
      genderLabel: 'Gender of Deceased Person',
      male: 'Male',
      female: 'Female',
      selectGenderHint: "Select the deceased person's gender above to enter their name and father's name.",
      genderRequiredError: 'Please select the gender of the deceased person (Male or Female).',
      fullNameLabel: 'Full Name of Deceased Person',
      fullNamePlaceholder: 'e.g. Late Ali Raza / Late Fatima Zahra',
      fullNameRequiredError: 'Please enter the full name of the deceased person.',
      fatherNameLabel: "Father's Full Name",
      fatherNamePlaceholder: "Enter father's full name (e.g. Mohammed Hussain)",
      fatherNameRequiredError: "Father's full name is compulsory for deceased-related events.",
      sonOf: 'Son of',
      daughterOf: 'Daughter of',
      previewLabel: 'Automatic Relationship Preview',
      conditionalToggleLabel: 'This gathering is for a deceased community member',
      conditionalToggleHint: 'Enable this if the Majlis is held in memory of a specific deceased person to attach their details.',
    },
    statusLabels: {
      draft: 'Draft',
      published: 'Published',
      cancelled: 'Cancelled',
      completed: 'Completed',
      pending: 'Pending',
      paymentPending: 'Payment Pending',
      paymentSuccessful: 'Payment Successful',
      paymentFailed: 'Payment Failed',
      active: 'Active',
      inactive: 'Inactive',
      approved: 'Approved',
      rejected: 'Rejected',
      expired: 'Expired',
    },
    location: {
      withinRadius: 'Within 72 km of',
      gpsActive: 'Current GPS Location',
      cityReference: 'City Center',
      useCurrentGps: 'Use Current GPS',
      detectingGps: 'Locating...',
      useCityFallback: 'Use City Center',
      kmAway: 'away',
      outsideRadiusTitle: 'Outside 72 km Radius',
      outsideRadiusMessage:
        'Events can only be viewed and acted upon (attending, sharing, adding to calendar, or directions) within 72 km of your current location.',
      noEventsInRadius: 'No community events found within 72 km of your current location.',
      allWithinRadius: 'All within 72 km',
    },
    namaz: {
      modalTitle: 'Daily Namaz Time Notifications',
      modalSubtitle: "Shia Ithna 'Ashari (Ja'fari) daily prayer timings & alerts for your selected city.",
      shortLabel: 'Namaz Alerts',
      cityLabel: 'City for Namaz Timings',
      followCityLabel: 'Automatically update when I change my selected city',
      todayScheduleTitle: "Today's Shia Namaz Timings",
      nextPrayerLabel: 'Next',
      enableAlertsLabel: 'Subscribe to daily Namaz notifications',
      enableAlertsHint: 'Receive timely alerts for your chosen daily prayers in your selected city.',
      selectPrayersLabel: 'Notify me for',
      leadTimeLabel: 'Reminder timing',
      atPrayerTime: 'At prayer time',
      tenMinBefore: '10 min before',
      fifteenMinBefore: '15 min before',
      browserNotificationsLabel: 'Browser push alerts',
      browserAllowCta: 'Allow Browser Alerts',
      browserGranted: 'Browser alerts allowed',
      browserBlocked: 'Blocked in browser settings',
      browserUnsupported: 'In-app alerts active',
      testAlertButton: 'Preview Alert',
      saveSubscription: 'Save Subscription',
      savedToast: 'Daily Namaz notification preferences saved.',
      unsubscribeButton: 'Unsubscribe',
      subscribedStatus: 'Subscribed',
      unsubscribedStatus: 'Not subscribed',
      signInToSync: 'Sign in to save & sync your subscription across sessions.',
      methodNote: "Calculated using Shia Ja'fari standard (Fajr 16°, Maghrib 4°, Isha 14°).",
      fajr: 'Fajr',
      sunrise: 'Sunrise (Tulu)',
      dhuhr: 'Dhuhr / Zuhr',
      asr: 'Asr',
      sunset: 'Sunset (Ghurub)',
      maghrib: 'Maghrib',
      isha: 'Isha',
      midnight: 'Midnight',
    },
    ...EXTRA_TRANSLATIONS.en,
  },
  hi: {
    appName: 'शिया अपडेट्स',
    tagline: 'सामुदायिक कार्यक्रम और उपस्थिति',
    nav: {
      home: 'होम',
      explore: 'खोजें',
      calendar: 'कैलेंडर',
      addEvent: 'कार्यक्रम',
      myEvents: 'कार्यक्रम',
      profile: 'प्रोफ़ाइल',
    },
    actions: {
      createEvent: 'कार्यक्रम जोड़ें',
      signIn: 'साइन इन करें',
      signInGoogle: 'Google से जारी रखें',
      loginOrSignup: 'लॉगिन / साइन-अप',
      signOut: 'साइन आउट',
      save: 'सहेजें',
      cancel: 'रद्द करें',
      edit: 'संपादित करें',
      publish: 'प्रकाशित करें',
      saveDraft: 'ड्राफ़्ट सहेजें',
      cancelEvent: 'कार्यक्रम रद्द करें',
      viewAll: 'सभी देखें',
      getDirections: 'दिशा-निर्देश',
      addToCalendar: 'कैलेंडर में जोड़ें',
      share: 'साझा करें',
      copyLink: 'लिंक कॉपी करें',
      linkCopied: 'लिंक कॉपी हो गया!',
      donate: 'दान करें',
      promoteBusiness: 'व्यवसाय प्रचार',
      inteqalAnnouncement: 'इंतिक़ाल',
      organizerStudio: 'आयोजक डैशबोर्ड',
      adminPanel: 'एडमिन',
      detectLocation: 'शहर पहचानें',
      back: 'वापस',
      close: 'बंद करें',
      submit: 'जमा करें',
      approve: 'स्वीकृत करें',
      reject: 'अस्वीकार करें',
      delete: 'हटाएं',
      exportCsv: 'CSV डाउनलोड',
      continue: 'आगे बढ़ें',
    },
    auth: {
      modalTitle: 'लॉगिन या साइन-अप करें',
      modalSubtitle: 'Google से जारी रखें या अपने ईमेल और संपर्क विवरण से मैन्युअल रूप से पंजीकरण करें।',
      welcomeTitle: 'Welcome',
      createAccountTitle: 'Create Account',
      resetPasswordTitle: 'Reset Password',
      resetPasswordSubtitle: 'पासवर्ड रीसेट लिंक प्राप्त करने के लिए अपना पंजीकृत ईमेल पता दर्ज करें।',
      passwordUpdatedTitle: 'Password Updated',
      passwordUpdatedSubtitle: 'अपना ईमेल इनबॉक्स जांचें और पासवर्ड अपडेट करने के लिए रीसेट लिंक खोलें।',
      sendResetLink: 'रीसेट लिंक भेजें',
      backToLogin: 'लॉगिन पर वापस जाएं',
      loginTab: 'लॉगिन',
      registerTab: 'पंजीकरण',
      orDivider: 'या ईमेल और संपर्क विवरण का उपयोग करें',
      emailLabel: 'ईमेल पता',
      passwordLabel: 'पासवर्ड',
      passwordHint: 'कम से कम 6 अक्षर',
      contactDetailsLabel: 'मोबाइल / संपर्क नंबर',
      loginButton: 'ईमेल से लॉगिन करें',
      registerButton: 'खाता बनाएं',
      forgotPassword: 'पासवर्ड भूल गए?',
      resetSent: 'आपके ईमेल पर पासवर्ड रीसेट लिंक भेजा गया है।',
      verifyTitle: 'अपना ईमेल सत्यापित करें',
      verifyMessage: 'हमने आपके ईमेल पर एक सत्यापन लिंक भेजा है। कृपया इनबॉक्स में लिंक खोलें और फिर नीचे रीफ़्रेश दबाएं।',
      resendVerify: 'सत्यापन ईमेल पुनः भेजें',
      refreshVerify: 'मैंने सत्यापित किया — रीफ़्रेश करें',
      verifyResent: 'सत्यापन ईमेल पुनः भेजा गया है। कृपया अपना इनबॉक्स जांचें।',
      verifyStillPending: 'सत्यापन अभी तक पूर्ण नहीं हुआ है। कृपया पहले अपने ईमेल में दिए गए लिंक पर क्लिक करें।',
      continueWithPhone: 'मोबाइल नंबर से जारी रखें',
      phoneLoginTitle: 'मोबाइल नंबर लॉगिन',
      phoneRegisterTitle: 'मोबाइल नंबर से पंजीकरण',
      mobileLabel: 'मोबाइल नंबर',
      sendOtp: 'OTP भेजें',
      verifyOtp: 'सत्यापित करें व आगे बढ़ें',
      otpLabel: '6-अंकीय OTP कोड',
      otpSentTo: 'सत्यापन कोड इस नंबर पर भेजा गया:',
      resendOtp: 'OTP पुनः भेजें',
      changeNumber: 'नंबर बदलें',
      newUserPrompt: 'नए उपयोगकर्ता हैं?',
      createAccountLink: 'खाता बनाएं',
      alreadyHaveAccount: 'पहले से खाता है?',
      signInLink: 'साइन इन करें',
    },
    audience: {
      all: 'सभी कार्यक्रम',
      women: 'महिलाएं',
      men: 'पुरुष',
      both: 'दोनों',
      womenOnly: 'महिलाएं',
      menOnly: 'पुरुष',
      forBoth: 'दोनों',
    },
    home: {
      todaysEvents: 'आज के कार्यक्रम',
      upcomingEvents: 'आगामी कार्यक्रम',
      popularEvents: 'प्रमुख सामुदायिक कार्यक्रम',
      browseCategories: 'श्रेणी के अनुसार देखें',
      sponsored: 'प्रायोजित',
      communityGraphic: 'सामुदायिक सूचना',
      announcement: 'घोषणा',
      noTodayEvents: 'आज कोई कार्यक्रम नहीं है।',
      noUpcomingEvents: 'चयनित फ़िल्टर के लिए कोई आगामी कार्यक्रम नहीं मिला।',
      viewUpcoming: 'आगामी कार्यक्रम देखें',
      allCitiesPrompt: 'शहर में कार्यक्रम:',
      eventsInCity: 'कार्यक्रम —',
    },
    explore: {
      searchPlaceholder: 'कार्यक्रम, नाम या स्थान खोजें...',
      allCities: 'सभी शहर',
      allCategories: 'सभी श्रेणियां',
      todayTab: 'आज',
      upcomingTab: 'आगामी',
      allEventsTab: 'सभी कार्यक्रम',
      pastHistoryTab: 'पिछले कार्यक्रम (इतिहास)',
      foodAvailableOnly: 'तबर्रुक / नियाज़ उपलब्ध',
      filterByDate: 'तारीख़',
      noResults: 'कोई मेल खाने वाला कार्यक्रम नहीं मिला। कृपया खोज या फ़िल्टर बदलें।',
      noUpcomingResults: 'अभी कोई आगामी कार्यक्रम उपलब्ध नहीं है।',
      filtersButton: 'फ़िल्टर',
      applyFilters: 'फ़िल्टर लागू करें',
      clearFilters: 'फ़िल्टर हटाएं',
      clearAll: 'सब हटाएं',
      clearAllFilters: 'सभी फ़िल्टर हटाएं',
      mainCategoryLabel: 'मुख्य श्रेणी',
      eventTypeLabel: 'कार्यक्रम प्रकार',
      allEventTypes: 'सभी प्रकार',
      locationLabel: 'स्थान',
      areaLabel: 'क्षेत्र / इलाक़ा',
      areaPlaceholder: 'जैसे डोंगरी, बांद्रा, कैंप...',
      audienceLabel: 'श्रोता वर्ग',
      audienceAll: 'सभी',
      audienceEveryone: 'दोनों',
      audienceEveryoneShort: 'दोनों',
      audienceMen: 'पुरुष',
      audienceWomen: 'महिलाएं',
      customDateRange: 'कस्टम तारीख़ रेंज',
      fromDateLabel: 'से',
      toDateLabel: 'तक',
      recentSearches: 'हाल की खोजें',
      clearHistory: 'इतिहास मिटाएं',
      suggestionsLabel: 'सुझाव',
      loadMore: 'और कार्यक्रम देखें',
      loadingEvents: 'कार्यक्रम लोड हो रहे हैं...',
    },
    calendar: {
      title: 'शिया इस्लामिक व सामुदायिक कैलेंडर',
      subtitle: 'भारतीय शिया चाँद देखने की घोषणा पर आधारित संयुक्त ग्रेगोरियन व हिजरी कैलेंडर',
      eventsOnDate: 'सामुदायिक कार्यक्रम —',
      noEventsOnDate: 'इस तारीख़ को कोई सामुदायिक कार्यक्रम निर्धारित नहीं है।',
      multiDay: 'बहु-दिवसीय',
      today: 'आज',
      hijriTitle: 'भारतीय शिया हिजरी कैलेंडर',
      hijriSubtitle: 'एक ही कैलेंडर में अंग्रेजी और भारतीय शिया हिजरी तारीख़ें',
      religiousOccasions: 'शिया धार्मिक अवसर',
      noOccasionsOnDate: 'इस हिजरी तारीख़ को कोई प्रमुख धार्मिक अवसर दर्ज नहीं है।',
      upcomingOccasions: 'आगामी शिया धार्मिक अवसर',
      confirmedStatus: 'पुष्ट (भारतीय चाँद दर्शन)',
      estimatedStatus: 'अनुमानित (चाँद दिखने के अधीन)',
      estimatedNote: 'प्रारंभिक भारतीय चंद्र अनुमान — भारतीय शिया हिलाल कमेटी की घोषणा के बाद स्वतः अद्यतन होता है।',
      moonSightingSource: 'चाँद दर्शन स्रोत',
      authorityLabel: 'भारतीय शिया हिलाल प्राधिकरण',
      confirmedOn: 'पुष्टि तिथि',
      monthLengthDays: 'दिन का हिजरी माह',
      addEventOnDate: 'इस तारीख़ पर कार्यक्रम जोड़ें',
      offlineCached: 'ऑफ़लाइन कैश्ड कैलेंडर',
      historicalSignificance: 'ऐतिहासिक व धार्मिक महत्व',
      legendTitle: 'धार्मिक अवसर व तिथि संकेत',
      wiladatLabel: 'विलादत',
      shahadatLabel: 'शहादत',
      wafatLabel: 'वफ़ात',
      eidLabel: 'ईद',
      occasionLabel: 'अन्य अवसर',
      swipeHint: 'महीना बदलने के लिए बाएँ या दाएँ स्वाइप करें',
      aajButton: 'आज',
      hijriOn: 'हिजरी चालू',
      hijriOff: 'हिजरी बंद',
      digitsUrdu: 'उर्दू अंक',
      digitsEnglish: '123',
      eventDotLegend: 'कार्यक्रम',
    },
    details: {
      attendanceHeading: 'क्या आप इस कार्यक्रम में शामिल होंगे?',
      attendanceSubheading: 'आपकी पुष्टि से आयोजकों को भोजन, पानी और बैठने की सही व्यवस्था करने में मदद मिलती है।',
      yesLabel: 'हाँ – मैं आऊँगा / आऊँगी',
      noLabel: 'नहीं – मैं नहीं आऊँगा',
      maybeLabel: 'शायद – आ सकता हूँ',
      yesShort: 'हाँ',
      maybeShort: 'शायद',
      noShort: 'नहीं',
      confirmedEstimate: 'पुष्ट उपस्थिति (हाँ)',
      maybeNote: 'शायद उत्तर अलग से गिने जाते हैं और पुष्ट उपस्थिति में शामिल नहीं होते।',
      totalResponses: 'कुल प्रतिक्रियाएं',
      dateAndTime: 'तारीख़ और समय',
      duration: 'अवधि',
      preacher: 'ज़ाकिर / वक्ता',
      madhkhwan: 'मदख़्वान / शायर',
      nauhakhwan: 'नौहाख़्वान',
      anjumanSangat: 'अंजुमन / संगत व नौहाख़्वान',
      organizer: 'आयोजक',
      venueAndMap: 'स्थान और पता',
      graveyardName: 'क़ब्रिस्तान का नाम',
      expiredDate: 'इंतिक़ाल (स्वर्गवास) की तारीख़',
      fatehaRequestShort: 'सूरह-ए-फ़ातिहा की गुज़ारिश',
      fatehaRequestNote: 'सूरह-ए-फ़ातिहा की गुज़ारिश · समय आवश्यक नहीं है',
      contact: 'संपर्क',
      foodAndNiyaz: 'नज़र / नियाज़',
      foodProvided: 'नज़र / नियाज़',
      noFoodInfo: 'जानकारी दर्ज नहीं',
      niyazDineIn: 'डाइन इन',
      niyazTakeAway: 'टेक अवे',
      parkingLabel: 'पार्किंग उपलब्धता',
      parkingTwoWheeler: 'दोपहिया वाहन',
      parkingBoth: 'दोपहिया और चारपहिया दोनों',
      parkingNotAvailable: 'पार्किंग उपलब्ध नहीं',
      additionalNotes: 'अतिरिक्त जानकारी',
      signInToRsvp: 'उपस्थिति दर्ज करने के लिए लॉगिन या साइन-अप करें',
      cancelledBanner: 'आयोजक द्वारा यह कार्यक्रम रद्द कर दिया गया है।',
      pastBanner: 'यह कार्यक्रम समाप्त हो चुका है और इतिहास में सुरक्षित है।',
    },
    myEvents: {
      allResponded: 'आगामी',
      attendingYes: 'शामिल (हाँ)',
      attendingMaybe: 'शायद',
      attendingNo: 'नहीं',
      createdByMe: 'मेरे बनाए हुए',
      history: 'इतिहास',
      tabMyEvents: 'मेरी लिस्टिंग',
      tabInterested: 'इच्छुक',
      tabDraft: 'ड्राफ़्ट',
      tabPending: 'लंबित',
      tabPublished: 'स्वीकृत',
      emptyAll: 'आपने अभी तक किसी आगामी कार्यक्रम पर हाँ, शायद या नहीं नहीं चुना है।',
      emptyAttending: 'आपने अभी तक किसी आगामी कार्यक्रम के लिए हाँ नहीं चुना है।',
      emptyMaybe: 'शायद के रूप में कोई कार्यक्रम चिह्नित नहीं है।',
      emptyNo: 'नहीं के रूप में कोई आगामी कार्यक्रम चिह्नित नहीं है।',
      emptyCreated: 'आपने अभी तक कोई कार्यक्रम नहीं बनाया है।',
      emptyHistory: 'इतिहास में कोई पिछला कार्यक्रम नहीं है।',
      emptyInterested: 'अभी तक किसी कार्यक्रम में रुचि (हाँ या शायद) दर्ज नहीं की गई है।',
      emptyDraft: 'अभी कोई ड्राफ़्ट कार्यक्रम सहेजा नहीं गया है।',
      emptyPending: 'स्वीकृति के लिए कोई कार्यक्रम लंबित नहीं है।',
      emptyPublished: 'अभी कोई लाइव स्वीकृत लिस्टिंग नहीं है।',
    },
    organizer: {
      title: 'आयोजक डैशबोर्ड',
      subtitle: 'कार्यक्रम प्रकाशित करें और वास्तविक समय में उपस्थिति अनुमान देखें',
      upcoming: 'आगामी',
      past: 'समाप्त',
      published: 'प्रकाशित',
      drafts: 'ड्राफ़्ट',
      cancelled: 'रद्द',
      attendanceReports: 'उपस्थिति रिपोर्ट',
      estimatedAttendees: 'अनुमानित पुष्ट उपस्थित लोग (हाँ)',
      retentionNote: 'समाप्त कार्यक्रम स्वतः पिछले कार्यक्रम अनुभाग में चले जाते हैं।',
    },
    profile: {
      title: 'प्रोफ़ाइल और सेटिंग्स',
      fullName: 'पूरा नाम',
      mobile: 'मोबाइल नंबर',
      email: 'ईमेल पता',
      gender: 'लिंग',
      male: 'पुरुष',
      female: 'महिला',
      preferNotToSay: 'नहीं बताना चाहते',
      city: 'चयनित शहर',
      language: 'पसंदीदा भाषा',
      notifications: 'सूचनाएं और अलर्ट',
      cityAlerts: 'मेरे शहर के नए कार्यक्रम',
      eventReminders: 'कार्यक्रम अनुस्मारक व बदलाव',
      privacy: 'गोपनीयता सेटिंग्स',
      showProfileToOrganizers: 'व्यक्तिगत उपस्थिति निजी रखें',
      savedSuccess: 'सेटिंग्स सफलतापूर्वक सहेजी गईं।',
      location: 'क्षेत्र / इलाक़ा',
      accountCreated: 'खाता निर्माण तिथि',
      verificationStatus: 'सत्यापन स्थिति',
      verified: 'सत्यापित',
      notVerified: 'सत्यापित नहीं',
      notProvided: 'दर्ज नहीं',
      myProfile: 'मेरी प्रोफ़ाइल',
      myEvents: 'मेरे कार्यक्रम',
      addNewEvent: 'कार्यक्रम जोड़ें',
      draftEvents: 'ड्राफ़्ट कार्यक्रम',
      pendingApproval: 'स्वीकृति लंबित',
      publishedEvents: 'प्रकाशित कार्यक्रम',
      settings: 'सेटिंग्स',
      logout: 'लॉगआउट',
      deleteAccount: 'खाता हटाएं',
      dob: 'जन्म तिथि',
      avatar: 'प्रोफ़ाइल फ़ोटो',
      textSize: 'टेक्स्ट का आकार (Text Size)',
      textSizeSmall: 'छोटा',
      textSizeNormal: 'सामान्य',
      textSizeLarge: 'बड़ा',
      textSizePreviewTitle: 'लाइव टेक्स्ट और बटन प्रीव्यू',
      textSizePreviewBody: 'मजलिस-ए-अज़ा · आज रात 8:30 बजे · इमामबाड़ा हॉल',
      textSizePreviewButton: 'सैंपल बटन',
      about: 'हमारे बारे में',
      contact: 'संपर्क करें',
      termsAndConditions: 'नियम और शर्तें',
      privacyPolicy: 'गोपनीयता नीति',
      supportEmail: 'सहायता ईमेल',
      supportPhone: 'सहायता फ़ोन / WhatsApp',
      editName: 'नाम संपादित करें',
      editDob: 'जन्म तिथि चुनें',
      selectGender: 'लिंग चुनें',
      editMobile: 'मोबाइल नंबर अपडेट करें',
      editEmail: 'ईमेल पता',
      selectLanguage: 'भाषा चुनें',
      changeAvatar: 'प्रोफ़ाइल फ़ोटो बदलें',
      confirmLogoutTitle: 'शिया अपडेट्स से लॉगआउट करें?',
      confirmLogoutMessage: 'आप अपने कार्यक्रम, उपस्थिति और अलर्ट प्रबंधित करने के लिए कभी भी पुनः साइन इन कर सकते हैं।',
      notSet: 'सेट नहीं',
      copied: 'कॉपी हो गया',
    },
    onboarding: {
      welcomeTitle: 'शिया अपडेट्स में आपका स्वागत है',
      chooseLanguage: 'अपनी पसंदीदा भाषा चुनें',
      setupProfile: 'अपनी सामुदायिक प्रोफ़ाइल पूरी करें',
      selectCity: 'अपना शहर चुनें',
      completeSetup: 'ऐप खोलें',
    },
    donation: {
      title: 'समुदाय का सहयोग करें',
      subtitle: 'आपका स्वैच्छिक सहयोग सामुदायिक आयोजनों और मंच संचालन में मदद करता है।',
      purposeLabel: 'सहयोग का उद्देश्य',
      purposes: {
        general_community: 'सामुदायिक कल्याण',
        majlis_niyaz: 'मजलिस व नियाज़ व्यवस्था',
        platform_support: 'शिया अपडेट्स मंच सहयोग',
      },
      amountLabel: 'राशि (INR)',
      methodLabel: 'भुगतान का माध्यम',
      confirmButton: 'सहयोग पूरा करें',
      receiptTitle: 'सहयोग दर्ज किया गया',
      receiptMessage: 'आपके उदार सहयोग के लिए धन्यवाद। रसीद आपके खाते में सुरक्षित है।',
      yourHistory: 'आपका पिछला सहयोग',
    },
    ads: {
      title: 'अपने व्यवसाय का प्रचार करें',
      subtitle: 'एडमिन समीक्षा के लिए 1:1 चौकोर बैनर अनुरोध भेजें। स्वीकृत बैनर होम पर Sponsored लेबल के साथ दिखेंगे।',
      businessName: 'ब्रांड का नाम',
      businessCategory: 'व्यवसाय श्रेणी',
      businessCategoryPlaceholder: 'उदा. हलाल कैटरिंग, इस्लामिक किताबें, वस्त्र',
      contactDetails: 'संपर्क फ़ोन नंबर',
      bannerTitle: 'बैनर शीर्षक',
      bannerSubtitle: 'टैगलाइन',
      websiteLink: 'लिंक (HTTPS)',
      creativeBanner: 'बैनर छवि (1:1 चौकोर)',
      uploadBannerCta: 'बैनर छवि अपलोड करें',
      changeBanner: 'बैनर बदलें',
      requiredDimension: '1:1 चौकोर क्रॉप (1080 × 1080 px) · WebP (150 KB से कम)',
      bannerRequiredError: 'कृपया अपनी 1:1 चौकोर बैनर छवि (1080 × 1080 px) अपलोड और क्रॉप करें।',
      bannerDimensionError: 'बैनर छवि 1:1 चौकोर (1080 × 1080 px) होनी चाहिए।',
      bannerTypeError: 'कृपया PNG, JPG या WebP छवि फ़ाइल अपलोड करें।',
      bannerProcessing: 'बैनर की जांच हो रही है...',
      duration: 'अवधि',
      placement: 'स्थान',
      submitRequest: 'स्वीकृति के लिए भेजें',
      myRequests: 'आपके विज्ञापन अनुरोध',
      brandName: 'ब्रांड का नाम',
      brandNamePlaceholder: 'उदा. अल-नूर कैटरर्स',
      brandNameRequiredError: 'ब्रांड का नाम आवश्यक है (अधिकतम 40 अक्षर)।',
      tagline: 'टैगलाइन (वैकल्पिक)',
      taglinePlaceholder: 'एक लाइन की छोटी टैगलाइन (अधिकतम 60 अक्षर)',
      bannerImage: 'बैनर छवि',
      bannerUploadCta: '1:1 चौकोर छवि अपलोड करें',
      bannerChangeCta: 'छवि बदलें',
      bannerHint: '1:1 चौकोर क्रॉप (1080 × 1080 px) · WebP 150 KB से कम',
      linkLabel: 'लिंक (HTTPS)',
      linkOptionalLabel: 'वेबसाइट या सोशल मीडिया लिंक (वैकल्पिक)',
      linkOptionalHint: 'बिना किसी बाहरी लिंक के प्रकाशित करने के लिए खाली छोड़ें। केवल HTTPS।',
      noExternalLink: 'कोई बाहरी लिंक नहीं',
      previewBanner: 'पूर्वावलोकन',
      linkPlaceholder: 'https://instagram.com/yourbrand',
      linkHttpsError: 'कृपया मान्य https:// लिंक दर्ज करें (वेबसाइट, इंस्टाग्राम, फेसबुक या व्हाट्सएप)।',
      cityLabel: 'शहर',
      allCities: 'सभी शहर',
      startDate: 'प्रारंभ तिथि',
      startDateError: 'प्रारंभ तिथि आज या उसके बाद की होनी चाहिए।',
      durationOptionDays: 'दिन',
      contactPhone: 'संपर्क फ़ोन (निजी)',
      contactPhonePlaceholder: '10 अंकों का मोबाइल नंबर',
      contactPhoneHint: 'निजी — यह सार्वजनिक रूप से नहीं दिखाया जाता। केवल आप और एडमिन इसे देख सकते हैं।',
      contactPhoneError: 'कृपया 10 अंकों का सही मोबाइल नंबर दर्ज करें।',
      endDate: 'समाप्ति तिथि',
      totalPrice: 'कुल शुल्क',
      priceReadOnlyNote: 'अवधि और शहर के अनुसार स्वतः गणना की गई (केवल पढ़ने के लिए)।',
      summaryTitle: 'अभियान सारांश',
      livePreviewTitle: 'होम लाइव प्रीव्यू',
      livePreviewHint: 'आपका बैनर होम पर ठीक इसी तरह दिखाई देगा।',
      leavingAppTitle: 'आप Shia Updates से बाहर जा रहे हैं',
      leavingAppMessage: 'यह प्रायोजित लिंक Shia Updates के बाहर एक बाहरी वेबसाइट खोलेगा।',
      leavingAppCancel: 'रद्द करें',
      leavingAppContinue: 'लिंक खोलें',
      statusExpired: 'समाप्त',
      adminNote: 'एडमिन नोट',
      rejectionReason: 'अस्वीकृति कारण',
      paymentStatus: 'भुगतान स्थिति',
      paymentReference: 'भुगतान संदर्भ',
      views: 'व्यूज़',
      clicks: 'क्लिक्स',
      priceLabel: 'मूल्य',
      submittedSuccess: 'आपका बिज़नेस प्रमोशन अनुरोध एडमिन समीक्षा के लिए भेज दिया गया है।',
      submitting: 'भेजा जा रहा है...',
      noRequestsYet: 'आपने अभी तक कोई प्रमोशन अनुरोध नहीं भेजा है।',
      charsRemaining: 'अधिकतम',
    },
    admin: {
      title: 'एडमिन कंट्रोल पैनल',
      overview: 'सारांश',
      events: 'कार्यक्रम प्रबंधन',
      categories: 'श्रेणियां',
      banners: 'विज्ञापन व बैनर',
      cities: 'शहर',
      users: 'उपयोगकर्ता',
      reports: 'उपस्थिति रिपोर्ट',
      donations: 'दान रिकॉर्ड',
      notifications: 'सूचनाएं भेजें',
      inteqal: 'इंतिक़ाल',
      hijriCalendar: 'हिजरी चाँद दर्शन',
      settings: 'नीति व सेटिंग्स',
    },
    inteqal: {
      menuTitle: 'इंतिक़ाल',
      formTitle: 'इंतिक़ाल फ़ॉर्म',
      formSubtitle: 'समुदाय के इंतिक़ाल अनुभाग में नमाज़-ए-जनाज़ा और दफ़न का विवरण प्रकाशित करें।',
      innaLillahi: 'इन्ना लिल्लाहि व इन्ना इलैहि राजिऊन',
      sectionTitle: 'इंतिक़ाल',
      sectionSubtitle: 'देशभर की इंतिक़ाल, नमाज़-ए-जनाज़ा और नमाज़-ए-वहशत जानकारी',
      postButton: 'इंतिक़ाल जोड़ें',
      photoLabel: 'मरहूम / मरहूमा की फ़ोटो (वैकल्पिक)',
      photoCta: 'फ़ोटो अपलोड करें',
      photoChange: 'फ़ोटो बदलें',
      photoHint: 'PNG, JPG या WebP · वैकल्पिक',
      photoTypeError: 'कृपया PNG, JPG या WebP छवि फ़ाइल अपलोड करें।',
      deceasedName: 'मरहूम / मरहूमा का नाम',
      fatherName: 'वालिद (पिता) का नाम',
      age: 'उम्र',
      ageOptional: 'उम्र (वैकल्पिक)',
      agePlaceholder: 'उदा. 68 वर्ष',
      birthDateOptional: 'जन्म तिथि (वैकल्पिक)',
      gender: 'लिंग',
      male: 'पुरुष',
      female: 'महिला',
      burialDate: 'दफ़न / जनाज़ा की तारीख़',
      burialTime: 'दफ़न का समय (नमाज़-ए-जनाज़ा)',
      applicantName: 'आवेदक का नाम',
      applicantContact: 'आवेदक का संपर्क नंबर',
      applicantRelation: 'मरहूम से आवेदक का रिश्ता',
      otherRelationPlaceholder: 'रिश्ता लिखें',
      namazEWehshatHeading: 'नमाज़-ए-वहशत की गुज़ारिश',
      namazEWehshatBody: 'मोमिनीन से गुज़ारिश है कि दफ़न की पहली रात को नमाज़-ए-वहशत अदा करें और सूरह फ़ातिहा की तिलावत फ़रमाएं।',
      graveyardName: 'क़ब्रिस्तान का नाम',
      graveyardLocation: 'क़ब्रिस्तान का स्थान / पता',
      condolenceNotice: 'सूचना व ताज़ियत संदेश',
      condolencePlaceholder: 'यदि आवेदक मरहूम के लिए कोई अतिरिक्त संदेश लिखना चाहते हैं (जैसे सोयम, मजलिस-ए-तरहीम आदि)...',
      paymentSectionTitle: 'लिस्टिंग भुगतान',
      listingFeeLabel: 'इंतिक़ाल शुल्क',
      listingFeeNote: 'भुगतान पूरा होते ही आपकी इंतिक़ाल पोस्ट तुरंत इंतिक़ाल अनुभाग में लाइव हो जाएगी।',
      payAndPublish: 'भुगतान करें व प्रकाशित करें',
      publishedBanner: 'इंतिक़ाल अब इंतिक़ाल अनुभाग में लाइव है।',
      noListings: 'अभी कोई इंतिक़ाल पोस्ट प्रकाशित नहीं हुई है।',
      sonOf: 'सुपुत्र',
      daughterOf: 'सुपुत्री',
      applicantLabel: 'आवेदक',
      yearsSuffix: 'वर्ष',
    },
    deceased: {
      sectionTitle: 'मरहूम / मरहूमा का विवरण (Deceased Person Details)',
      sectionSubtitle: 'सही संबंध स्वतः दिखाने के लिए कृपया क्रम से विवरण भरें।',
      photoLabel: 'मरहूम / मरहूमा की तस्वीर अपलोड करें',
      photoCta: 'तस्वीर अपलोड करें',
      photoChange: 'तस्वीर बदलें',
      photoHint: 'वैकल्पिक पोर्ट्रेट तस्वीर (JPG / PNG)।',
      genderLabel: 'मरहूम / मरहूमा का लिंग',
      male: 'पुरुष',
      female: 'महिला',
      selectGenderHint: 'पूरा नाम और पिता का नाम दर्ज करने के लिए पहले ऊपर लिंग चुनें।',
      genderRequiredError: 'कृपया मरहूम / मरहूमा का लिंग (पुरुष या महिला) चुनें।',
      fullNameLabel: 'मरहूम / मरहूमा का पूरा नाम',
      fullNamePlaceholder: 'जैसे: मरहूम अली रज़ा / मरहूमा फ़ातिमा ज़हरा',
      fullNameRequiredError: 'कृपया मरहूम / मरहूमा का पूरा नाम दर्ज करें।',
      fatherNameLabel: 'पिता का पूरा नाम',
      fatherNamePlaceholder: 'पिता का पूरा नाम लिखें (जैसे: मोहम्मद हुसैन)',
      fatherNameRequiredError: 'इस कार्यक्रम के लिए पिता का पूरा नाम अनिवार्य है।',
      sonOf: 'सुपुत्र',
      daughterOf: 'सुपुत्री',
      previewLabel: 'स्वतः संबंध पूर्वावलोकन',
      conditionalToggleLabel: 'यह आयोजन किसी दिवंगत व्यक्ति (मरहूम / मरहूमा) की याद में है',
      conditionalToggleHint: 'यदि यह मजलिस किसी विशेष मरहूम / मरहूमा के लिए है तो उनका विवरण जोड़ने के लिए इसे चुनें।',
    },
    statusLabels: {
      draft: 'ड्राफ़्ट',
      published: 'प्रकाशित',
      cancelled: 'रद्द',
      completed: 'संपन्न',
      pending: 'लंबित',
      paymentPending: 'भुगतान लंबित',
      paymentSuccessful: 'भुगतान सफल',
      paymentFailed: 'भुगतान विफल',
      active: 'सक्रिय',
      inactive: 'निष्क्रिय',
      approved: 'स्वीकृत',
      rejected: 'अस्वीकृत',
      expired: 'समाप्त',
    },
    location: {
      withinRadius: '72 किमी दायरे में:',
      gpsActive: 'वर्तमान GPS स्थान',
      cityReference: 'शहर केंद्र',
      useCurrentGps: 'वर्तमान GPS उपयोग करें',
      detectingGps: 'स्थान खोजा जा रहा है...',
      useCityFallback: 'शहर केंद्र उपयोग करें',
      kmAway: 'दूर',
      outsideRadiusTitle: '72 किमी दायरे से बाहर',
      outsideRadiusMessage:
        'कार्यक्रम केवल आपके वर्तमान स्थान के 72 किमी के दायरे में ही देखे जा सकते हैं और उन पर कार्रवाई (उपस्थिति, साझा करना, कैलेंडर या दिशा-निर्देश) की जा सकती है।',
      noEventsInRadius: 'आपके वर्तमान स्थान के 72 किमी के भीतर कोई कार्यक्रम नहीं मिला।',
      allWithinRadius: '72 किमी के भीतर सभी',
    },
    namaz: {
      modalTitle: 'दैनिक नमाज़ समय सूचनाएं',
      modalSubtitle: 'आपके चुने हुए शहर के लिए शिया जाफ़री (इस्ना अशरी) दैनिक नमाज़ समय और अलर्ट।',
      shortLabel: 'नमाज़ अलर्ट',
      cityLabel: 'नमाज़ के समय के लिए शहर',
      followCityLabel: 'शहर बदलने पर अपने-आप अपडेट करें',
      todayScheduleTitle: 'आज की शिया नमाज़ समय-सारिणी',
      nextPrayerLabel: 'अगली नमाज़',
      enableAlertsLabel: 'दैनिक नमाज़ सूचनाओं की सदस्यता लें',
      enableAlertsHint: 'अपने चुने हुए शहर में चयनित नमाज़ों के लिए समय पर अलर्ट प्राप्त करें।',
      selectPrayersLabel: 'इन नमाज़ों के लिए सूचित करें',
      leadTimeLabel: 'अलर्ट समय',
      atPrayerTime: 'नमाज़ के समय पर',
      tenMinBefore: '10 मिनट पहले',
      fifteenMinBefore: '15 मिनट पहले',
      browserNotificationsLabel: 'ब्राउज़र पुश अलर्ट',
      browserAllowCta: 'ब्राउज़र अलर्ट अनुमति दें',
      browserGranted: 'ब्राउज़र अलर्ट सक्षम हैं',
      browserBlocked: 'ब्राउज़र सेटिंग्स में ब्लॉक है',
      browserUnsupported: 'इन-ऐप अलर्ट सक्रिय हैं',
      testAlertButton: 'परीक्षण अलर्ट',
      saveSubscription: 'सदस्यता सहेजें',
      savedToast: 'दैनिक नमाज़ सूचना प्राथमिकताएं सहेजी गईं।',
      unsubscribeButton: 'सदस्यता रद्द करें',
      subscribedStatus: 'सक्रिय',
      unsubscribedStatus: 'निष्क्रिय',
      signInToSync: 'सभी डिवाइस पर सिंक करने के लिए साइन इन करें।',
      methodNote: 'शिया जाफ़री मानक (फ़ज्र 16°, मग़रिब 4°, इशा 14°) पर आधारित।',
      fajr: 'फ़ज्र',
      sunrise: 'तुलू (सूर्योदय)',
      dhuhr: 'ज़ोहर',
      asr: 'अस्र',
      sunset: 'ग़ुरूब (सूर्यास्त)',
      maghrib: 'मग़रिब',
      isha: 'इशा',
      midnight: 'निस्फ़-ए-शब',
    },
    ...EXTRA_TRANSLATIONS.hi,
  },
  ur: {
    appName: 'شیعہ اپڈیٹس',
    tagline: 'کمیونٹی پروگرامز اور حاضری کی منصوبہ بندی',
    nav: {
      home: 'ہوم',
      explore: 'تلاش کریں',
      calendar: 'کیلنڈر',
      addEvent: 'پروگرامز',
      myEvents: 'پروگرامز',
      profile: 'پروفائل',
    },
    actions: {
      createEvent: 'نیا پروگرام بنائیں',
      signIn: 'سائن ان کریں',
      signInGoogle: 'Google کے ساتھ جاری رکھیں',
      loginOrSignup: 'لاگ ان / سائن اپ',
      signOut: 'سائن آؤٹ',
      save: 'محفوظ کریں',
      cancel: 'منسوخ کریں',
      edit: 'ترمیم کریں',
      publish: 'شائع کریں',
      saveDraft: 'ڈرافٹ محفوظ کریں',
      cancelEvent: 'پروگرام منسوخ کریں',
      viewAll: 'سب دیکھیں',
      getDirections: 'راستہ دیکھیں',
      addToCalendar: 'کیلنڈر میں شامل کریں',
      share: 'شیئر کریں',
      copyLink: 'لنک کاپی کریں',
      linkCopied: 'لنک کاپی ہو گیا!',
      donate: 'عطیہ دیں',
      promoteBusiness: 'کاروبار کی تشہیر',
      inteqalAnnouncement: 'انتقال',
      organizerStudio: 'منتظم ڈیش بورڈ',
      adminPanel: 'ایڈمن',
      detectLocation: 'شہر تلاش کریں',
      back: 'واپس',
      close: 'بند کریں',
      submit: 'جمع کرائیں',
      approve: 'منظور کریں',
      reject: 'مسترد کریں',
      delete: 'حذف کریں',
      exportCsv: 'CSV ڈاؤن لوڈ',
      continue: 'آگے بڑھیں',
    },
    auth: {
      modalTitle: 'لاگ ان یا سائن اپ کریں',
      modalSubtitle: 'Google کے ساتھ جاری رکھیں یا اپنے ای میل اور رابطہ تفصیلات کے ذریعے دستی رجسٹریشن کریں۔',
      welcomeTitle: 'Welcome',
      createAccountTitle: 'Create Account',
      resetPasswordTitle: 'Reset Password',
      resetPasswordSubtitle: 'پاس ورڈ ری سیٹ لنک حاصل کرنے کے لیے اپنا رجسٹرڈ ای میل پتہ درج کریں۔',
      passwordUpdatedTitle: 'Password Updated',
      passwordUpdatedSubtitle: 'اپنا ای میل ان باکس چیک کریں اور پاس ورڈ اپ ڈیٹ کرنے کے لیے ری سیٹ لنک کھولیں۔',
      sendResetLink: 'ری سیٹ لنک بھیجیں',
      backToLogin: 'لاگ ان پر واپس جائیں',
      loginTab: 'لاگ ان',
      registerTab: 'رجسٹریشن',
      orDivider: 'یا ای میل اور رابطہ نمبر استعمال کریں',
      emailLabel: 'ای میل پتہ',
      passwordLabel: 'پاس ورڈ',
      passwordHint: 'کم از کم 6 حروف',
      contactDetailsLabel: 'موبائل / رابطہ نمبر',
      loginButton: 'ای میل سے لاگ ان کریں',
      registerButton: 'اکاؤنٹ بنائیں',
      forgotPassword: 'پاس ورڈ بھول گئے؟',
      resetSent: 'پاس ورڈ ری سیٹ لنک آپ کے ای میل پر بھیج دیا گیا ہے۔',
      verifyTitle: 'اپنا ای میل پتہ تصدیق کریں',
      verifyMessage: 'ہم نے آپ کے ای میل پر تصدیقی لنک بھیجا ہے۔ براہ کرم لنک کھولیں اور پھر نیچے ریفریش پر کلک کریں۔',
      resendVerify: 'تصدیقی ای میل دوبارہ بھیجیں',
      refreshVerify: 'تصدیق ہو گئی — ریفریش کریں',
      verifyResent: 'تصدیقی ای میل دوبارہ بھیج دیا گیا ہے۔ براہ کرم ان باکس چیک کریں۔',
      verifyStillPending: 'ابھی تصدیق موصول نہیں ہوئی۔ براہ کرم پہلے اپنے ای میل میں موجود لنک پر کلک کریں۔',
      continueWithPhone: 'موبائل نمبر کے ساتھ جاری رکھیں',
      phoneLoginTitle: 'موبائل نمبر لاگ ان',
      phoneRegisterTitle: 'موبائل نمبر سے رجسٹریشن',
      mobileLabel: 'موبائل نمبر',
      sendOtp: 'OTP بھیجیں',
      verifyOtp: 'تصدیق کریں اور آگے بڑھیں',
      otpLabel: '6 ہندسوں کا OTP کوڈ',
      otpSentTo: 'تصدیقی کوڈ اس نمبر پر بھیجا گیا:',
      resendOtp: 'OTP دوبارہ بھیجیں',
      changeNumber: 'نمبر تبدیل کریں',
      newUserPrompt: 'نئے صارف ہیں؟',
      createAccountLink: 'اکاؤنٹ بنائیں',
      alreadyHaveAccount: 'پہلے سے اکاؤنٹ ہے؟',
      signInLink: 'سائن ان کریں',
    },
    audience: {
      all: 'تمام پروگرام',
      women: 'خواتین',
      men: 'مرد',
      both: 'دونوں',
      womenOnly: 'خواتین',
      menOnly: 'مرد',
      forBoth: 'دونوں',
    },
    home: {
      todaysEvents: 'آج کے پروگرام',
      upcomingEvents: 'آنے والے پروگرام',
      popularEvents: 'اہم کمیونٹی پروگرام',
      browseCategories: 'زمرے کے مطابق دیکھیں',
      sponsored: 'اسپانسرڈ',
      communityGraphic: 'کمیونٹی اپڈیٹ',
      announcement: 'اعلان',
      noTodayEvents: 'آج کوئی پروگرام نہیں ہے۔',
      noUpcomingEvents: 'منتخب کردہ فلٹرز کے لیے کوئی آنے والا پروگرام نہیں ملا۔',
      viewUpcoming: 'آنے والے پروگرام دیکھیں',
      allCitiesPrompt: 'منتخب شہر کے پروگرام:',
      eventsInCity: 'پروگرام —',
    },
    explore: {
      searchPlaceholder: 'پروگرام، نام یا مقام تلاش کریں...',
      allCities: 'تمام شہر',
      allCategories: 'تمام زمرے',
      todayTab: 'آج',
      upcomingTab: 'آنے والے',
      allEventsTab: 'تمام پروگرام',
      pastHistoryTab: 'گزشتہ پروگرام (تاریخ)',
      foodAvailableOnly: 'تبرک / نیاز دستیاب',
      filterByDate: 'تاریخ',
      noResults: 'کوئی پروگرام نہیں ملا۔ براہ کرم تلاش یا فلٹر تبدیل کر کے دیکھیں۔',
      noUpcomingResults: 'اس وقت کوئی آنے والا پروگرام دستیاب نہیں ہے۔',
      filtersButton: 'فلٹرز',
      applyFilters: 'فلٹرز لاگو کریں',
      clearFilters: 'فلٹرز صاف کریں',
      clearAll: 'سب صاف کریں',
      clearAllFilters: 'تمام فلٹرز صاف کریں',
      mainCategoryLabel: 'بنیادی زمرہ',
      eventTypeLabel: 'پروگرام کی قسم',
      allEventTypes: 'تمام اقسام',
      locationLabel: 'مقام',
      areaLabel: 'علاقہ / محلہ',
      areaPlaceholder: 'مثلاً ڈونگری، باندرہ، کیمپ...',
      audienceLabel: 'شرکاء',
      audienceAll: 'سب',
      audienceEveryone: 'دونوں',
      audienceEveryoneShort: 'دونوں',
      audienceMen: 'مرد',
      audienceWomen: 'خواتین',
      customDateRange: 'مخصوص تاریخیں',
      fromDateLabel: 'از',
      toDateLabel: 'تا',
      recentSearches: 'حالیہ تلاش',
      clearHistory: 'تاریخ صاف کریں',
      suggestionsLabel: 'تجاویز',
      loadMore: 'مزید پروگرام دیکھیں',
      loadingEvents: 'پروگرام لوڈ ہو رہے ہیں...',
    },
    calendar: {
      title: 'شیعہ اسلامی و کمیونٹی کیلنڈر',
      subtitle: 'ہندوستانی شیعہ رویتِ ہلال کے مطابق مشترکہ عیسوی و ہجری کیلنڈر',
      eventsOnDate: 'کمیونٹی پروگرامز —',
      noEventsOnDate: 'اس تاریخ کو کوئی کمیونٹی پروگرام طے نہیں ہے۔',
      multiDay: 'کئی دن',
      today: 'آج',
      hijriTitle: 'ہندوستانی شیعہ ہجری کیلنڈر',
      hijriSubtitle: 'ایک ہی کیلنڈر میں انگریزی اور ہندوستانی شیعہ ہجری تاریخیں',
      religiousOccasions: 'شیعہ مذہبی ایام و مواقع',
      noOccasionsOnDate: 'اس ہجری تاریخ کو کوئی اہم مذہبی موقع درج نہیں ہے۔',
      upcomingOccasions: 'آنے والے اہم شیعہ مذہبی ایام',
      confirmedStatus: 'تصدیق شدہ (ہندوستانی رویتِ ہلال)',
      estimatedStatus: 'ممکنہ / متوقع (چاند نظر آنے سے مشروط)',
      estimatedNote: 'ابتدائی ہندوستانی قمری اندازہ — ہلال کمیٹی کے اعلان کے بعد ایڈمن تصدیق سے خودکار طور پر اپڈیٹ ہوتا ہے۔',
      moonSightingSource: 'رویتِ ہلال کا ذریعہ',
      authorityLabel: 'ہندوستانی شیعہ ہلال اتھارٹی',
      confirmedOn: 'تاریخِ تصدیق',
      monthLengthDays: 'دن کا ہجری مہینہ',
      addEventOnDate: 'اس تاریخ پر پروگرام شامل کریں',
      offlineCached: 'آف لائن محفوظ کیلنڈر',
      historicalSignificance: 'تاریخی و مذہبی اہمیت',
      legendTitle: 'مذہبی ایام و تاریخ کے اشارے',
      wiladatLabel: 'ولادت',
      shahadatLabel: 'شہادت',
      wafatLabel: 'وفات',
      eidLabel: 'عید',
      occasionLabel: 'دیگر مواقع',
      swipeHint: 'مہینہ بدلنے کے لیے بائیں یا دائیں سوائپ کریں',
      aajButton: 'آج',
      hijriOn: 'ہجری آن',
      hijriOff: 'ہجری آف',
      digitsUrdu: 'اردو ہندسے',
      digitsEnglish: '123',
      eventDotLegend: 'پروگرامز',
    },
    details: {
      attendanceHeading: 'کیا آپ اس پروگرام میں شرکت کریں گے؟',
      attendanceSubheading: 'آپ کے جواب سے منتظمین کو کھانے، پانی اور بیٹھنے کے مناسب انتظام میں مدد ملتی ہے۔',
      yesLabel: 'ہاں – میں شرکت کروں گا / کروں گی',
      noLabel: 'نہیں – میں شرکت نہیں کروں گا',
      maybeLabel: 'شاید – آ سکتا ہوں',
      yesShort: 'ہاں',
      maybeShort: 'شاید',
      noShort: 'نہیں',
      confirmedEstimate: 'متوقع حاضری (ہاں)',
      maybeNote: 'شاید کے جوابات الگ شمار ہوتے ہیں اور حتمی حاضری میں شامل نہیں کیے جاتے۔',
      totalResponses: 'کل جوابات',
      dateAndTime: 'تاریخ اور وقت',
      duration: 'دورانیہ',
      preacher: 'ذاکر / مقرر',
      madhkhwan: 'مدح خواں / شاعر',
      nauhakhwan: 'نوحہ خواں',
      anjumanSangat: 'انجمن / سنگت اور نوحہ خواں',
      organizer: 'منتظم',
      venueAndMap: 'مقام اور پتہ',
      graveyardName: 'قبرستان کا نام',
      expiredDate: 'تاریخِ وفات',
      fatehaRequestShort: 'سورۂ فاتحہ کی گزارش',
      fatehaRequestNote: 'سورۂ فاتحہ کی گزارش · وقت کی پابندی نہیں',
      contact: 'رابطہ نمبر',
      foodAndNiyaz: 'نذر / نیاز',
      foodProvided: 'نذر / نیاز',
      noFoodInfo: 'تفصیل درج نہیں',
      niyazDineIn: 'ڈائن ان',
      niyazTakeAway: 'ٹیک اوے',
      parkingLabel: 'پارکنگ کی دستیابی',
      parkingTwoWheeler: 'دو پہیہ گاڑی',
      parkingBoth: 'دو اور چار پہیہ دونوں',
      parkingNotAvailable: 'پارکنگ دستیاب نہیں',
      additionalNotes: 'مزید معلومات',
      signInToRsvp: 'حاضری درج کرنے کے لیے لاگ ان یا سائن اپ کریں',
      cancelledBanner: 'منتظم کی جانب سے یہ پروگرام منسوخ کر دیا گیا ہے۔',
      pastBanner: 'یہ پروگرام مکمل ہو چکا ہے اور تاریخ میں محفوظ ہے۔',
    },
    myEvents: {
      allResponded: 'آنے والے',
      attendingYes: 'شرکت (ہاں)',
      attendingMaybe: 'شاید',
      attendingNo: 'نہیں',
      createdByMe: 'میرے بنائے ہوئے',
      history: 'سابقہ پروگرام',
      tabMyEvents: 'میری لسٹنگز',
      tabInterested: 'دلچسپی',
      tabDraft: 'ڈرافٹ',
      tabPending: 'زیرِ التواء',
      tabPublished: 'منظور شدہ',
      emptyAll: 'آپ نے ابھی تک کسی آنے والے پروگرام پر ہاں، شاید یا نہیں منتخب نہیں کیا۔',
      emptyAttending: 'آپ نے ابھی تک کسی آنے والے پروگرام کے لیے ہاں منتخب نہیں کیا۔',
      emptyMaybe: 'شاید کے طور پر کوئی پروگرام محفوظ نہیں۔',
      emptyNo: 'نہیں کے طور پر کوئی آنے والا پروگرام محفوظ نہیں۔',
      emptyCreated: 'آپ نے ابھی تک کوئی پروگرام نہیں بنایا۔',
      emptyHistory: 'آپ کی تاریخ میں کوئی گزشتہ پروگرام موجود نہیں۔',
      emptyInterested: 'ابھی تک کسی پروگرام میں دلچسپی (ہاں یا شاید) درج نہیں کی گئی۔',
      emptyDraft: 'ابھی کوئی ڈرافٹ پروگرام محفوظ نہیں ہے۔',
      emptyPending: 'منظوری کے لیے کوئی پروگرام زیرِ التواء نہیں ہے۔',
      emptyPublished: 'اس وقت کوئی لائیو منظور شدہ لسٹنگ نہیں ہے۔',
    },
    organizer: {
      title: 'منتظم ڈیش بورڈ',
      subtitle: 'پروگرام شائع کریں اور حاضری کے اعدادوشمار دیکھیں',
      upcoming: 'آنے والے',
      past: 'گزشتہ',
      published: 'شائع شدہ',
      drafts: 'ڈرافٹس',
      cancelled: 'منسوخ شدہ',
      attendanceReports: 'حاضری رپورٹس',
      estimatedAttendees: 'متوقع شرکاء (ہاں)',
      retentionNote: 'مکمل شدہ پروگرام خودکار طور پر گزشتہ پروگرامز میں منتقل ہو جاتے ہیں۔',
    },
    profile: {
      title: 'پروفائل اور ترتیبات',
      fullName: 'پورا نام',
      mobile: 'موبائل نمبر',
      email: 'ای میل پتہ',
      gender: 'جنس',
      male: 'مرد',
      female: 'خاتون',
      preferNotToSay: 'ظاہر نہ کریں',
      city: 'منتخب شہر',
      language: 'پسندیدہ زبان',
      notifications: 'اطلاعات اور الرٹس',
      cityAlerts: 'میرے شہر کے نئے پروگرام',
      eventReminders: 'پروگرام کی یاد دہانی اور تبدیلیاں',
      privacy: 'رازداری کی ترتیبات',
      showProfileToOrganizers: 'انفرادی حاضری نجی رکھیں',
      savedSuccess: 'ترتیبات کامیابی سے محفوظ ہو گئیں۔',
      location: 'علاقہ / لوکیشن',
      accountCreated: 'اکاؤنٹ بننے کی تاریخ',
      verificationStatus: 'تصدیق کی حیثیت',
      verified: 'تصدیق شدہ',
      notVerified: 'غیر تصدیق شدہ',
      notProvided: 'درج نہیں',
      myProfile: 'میرا پروفائل',
      myEvents: 'میرے پروگرام',
      addNewEvent: 'پروگرام شامل کریں',
      draftEvents: 'ڈرافٹ پروگرام',
      pendingApproval: 'منظوری زیرِ التواء',
      publishedEvents: 'شائع شدہ پروگرام',
      settings: 'ترتیبات',
      logout: 'لاگ آؤٹ',
      deleteAccount: 'اکاؤنٹ حذف کریں',
      dob: 'تاریخِ پیدائش',
      avatar: 'پروفائل تصویر',
      textSize: 'تحریر کا سائز (Text Size)',
      textSizeSmall: 'چھوٹا',
      textSizeNormal: 'درمیانہ',
      textSizeLarge: 'بڑا',
      textSizePreviewTitle: 'لائیو ٹیکسٹ اور بٹن پریویو',
      textSizePreviewBody: 'مجلسِ عزا · آج رات 8:30 بجے · امام بارگاہ ہال',
      textSizePreviewButton: 'نمونہ بٹن',
      about: 'ہمارے بارے میں',
      contact: 'رابطہ کریں',
      termsAndConditions: 'شرائط و ضوابط',
      privacyPolicy: 'رازداری کی پالیسی',
      supportEmail: 'سپورٹ ای میل',
      supportPhone: 'سپورٹ فون / واٹس ایپ',
      editName: 'نام تبدیل کریں',
      editDob: 'تاریخِ پیدائش منتخب کریں',
      selectGender: 'جنس منتخب کریں',
      editMobile: 'موبائل نمبر اپڈیٹ کریں',
      editEmail: 'ای میل پتہ',
      selectLanguage: 'زبان منتخب کریں',
      changeAvatar: 'پروفائل تصویر تبدیل کریں',
      confirmLogoutTitle: 'شیعہ اپڈیٹس سے لاگ آؤٹ کریں؟',
      confirmLogoutMessage: 'آپ اپنے پروگرامز، حاضری اور الرٹس کے انتظام کے لیے کسی بھی وقت دوبارہ سائن ان کر سکتے ہیں۔',
      notSet: 'درج نہیں',
      copied: 'کاپی ہو گیا',
    },
    onboarding: {
      welcomeTitle: 'شیعہ اپڈیٹس میں خوش آمدید',
      chooseLanguage: 'اپنی پسندیدہ زبان منتخب کریں',
      setupProfile: 'اپنا کمیونٹی پروفائل مکمل کریں',
      selectCity: 'اپنا بنیادی شہر منتخب کریں',
      completeSetup: 'ایپ شروع کریں',
    },
    donation: {
      title: 'کمیونٹی کی معاونت کریں',
      subtitle: 'آپ کا رضاکارانہ تعاون کمیونٹی پروگرامز اور پلیٹ فارم کے انتظام میں مددگار ہے۔',
      purposeLabel: 'تعاون کا مقصد',
      purposes: {
        general_community: 'عمومی کمیونٹی فلاح',
        majlis_niyaz: 'مجلس و نیاز کے انتظامات',
        platform_support: 'شیعہ اپڈیٹس پلیٹ فارم تعاون',
      },
      amountLabel: 'رقم (INR)',
      methodLabel: 'ادائیگی کا طریقہ',
      confirmButton: 'تعاون مکمل کریں',
      receiptTitle: 'تعاون محفوظ ہو گیا',
      receiptMessage: 'آپ کے تعاون کا شکریہ۔ آپ کی نجی رسید اکاؤنٹ میں محفوظ ہے۔',
      yourHistory: 'آپ کی گزشتہ معاونت',
    },
    ads: {
      title: 'اپنے کاروبار کی تشہیر کریں',
      subtitle: 'ایڈمن کی منظوری کے لیے 1:1 مربع بینر جمع کرائیں۔ منظور شدہ بینر ہوم پر Sponsored لیبل کے ساتھ دکھائے جائیں گے۔',
      businessName: 'برانڈ کا نام',
      businessCategory: 'کاروبار کی قسم',
      businessCategoryPlaceholder: 'مثلاً حلال کیٹرنگ، اسلامی کتب، ملبوسات',
      contactDetails: 'رابطہ فون نمبر',
      bannerTitle: 'بینر کا عنوان',
      bannerSubtitle: 'ٹیگ لائن',
      websiteLink: 'لنک (HTTPS)',
      creativeBanner: 'بینر تصویر (1:1 مربع)',
      uploadBannerCta: 'بینر تصویر اپلوڈ کریں',
      changeBanner: 'بینر تبدیل کریں',
      requiredDimension: '1:1 مربع کراپ (1080 × 1080 px) · WebP 150 KB سے کم',
      bannerRequiredError: 'براہ کرم اپنی 1:1 مربع بینر تصویر (1080 × 1080 px) اپلوڈ اور کراپ کریں۔',
      bannerDimensionError: 'بینر تصویر 1:1 مربع (1080 × 1080 px) ہونی چاہیے۔',
      bannerTypeError: 'براہ کرم PNG، JPG یا WebP تصویر کی فائل اپلوڈ کریں۔',
      bannerProcessing: 'بینر کی جانچ ہو رہی ہے...',
      duration: 'مدت',
      placement: 'مقام',
      submitRequest: 'منظوری کے لیے بھیجیں',
      myRequests: 'آپ کی اشتہاری درخواستیں',
      brandName: 'برانڈ کا نام',
      brandNamePlaceholder: 'مثلاً النور کیٹررز',
      brandNameRequiredError: 'برانڈ کا نام لازمی ہے (زیادہ سے زیادہ 40 حروف)۔',
      tagline: 'ٹیگ لائن (اختیاری)',
      taglinePlaceholder: 'ایک سطر کی مختصر ٹیگ لائن (زیادہ سے زیادہ 60 حروف)',
      bannerImage: 'بینر تصویر',
      bannerUploadCta: '1:1 مربع تصویر اپلوڈ کریں',
      bannerChangeCta: 'تصویر تبدیل کریں',
      bannerHint: '1:1 مربع کراپ (1080 × 1080 px) · WebP 150 KB سے کم',
      linkLabel: 'لنک (HTTPS)',
      linkOptionalLabel: 'ویب سائٹ یا سوشل میڈیا لنک (اختیاری)',
      linkOptionalHint: 'بغیر کسی بیرونی لنک کے شائع کرنے کے لیے خالی چھوڑیں۔ صرف HTTPS۔',
      noExternalLink: 'کوئی بیرونی لنک نہیں',
      previewBanner: 'پیش نظارہ',
      linkPlaceholder: 'https://instagram.com/yourbrand',
      linkHttpsError: 'براہ کرم درست https:// لنک درج کریں (ویب سائٹ، انسٹاگرام، فیس بک یا واٹس ایپ)۔',
      cityLabel: 'شہر',
      allCities: 'تمام شہر',
      startDate: 'آغاز کی تاریخ',
      startDateError: 'آغاز کی تاریخ آج یا اس کے بعد ہونی چاہیے۔',
      durationOptionDays: 'دن',
      contactPhone: 'رابطہ فون (نجی)',
      contactPhonePlaceholder: '10 ہندسوں کا موبائل نمبر',
      contactPhoneHint: 'نجی — عوامی طور پر ظاہر نہیں کیا جاتا۔ صرف آپ اور ایڈمن دیکھ سکتے ہیں۔',
      contactPhoneError: 'براہ کرم درست 10 ہندسوں کا موبائل نمبر درج کریں۔',
      endDate: 'اختتامی تاریخ',
      totalPrice: 'کل قیمت',
      priceReadOnlyNote: 'مدت اور شہر کے مطابق خودکار حساب شدہ (صرف مطالعہ کے لیے)۔',
      summaryTitle: 'مہم کا خلاصہ',
      livePreviewTitle: 'ہوم لائیو پیش نظارہ',
      livePreviewHint: 'آپ کا بینر ہوم پر بالکل اسی طرح نظر آئے گا۔',
      leavingAppTitle: 'آپ Shia Updates سے باہر جا رہے ہیں',
      leavingAppMessage: 'یہ اسپانسرڈ لنک Shia Updates کے باہر ایک بیرونی ویب سائٹ کھولے گا۔',
      leavingAppCancel: 'منسوخ کریں',
      leavingAppContinue: 'لنک کھولیں',
      statusExpired: 'مدت ختم',
      adminNote: 'ایڈمن نوٹ',
      rejectionReason: 'مسترد کرنے کی وجہ',
      paymentStatus: 'ادائیگی کی کیفیت',
      paymentReference: 'ادائیگی کا حوالہ',
      views: 'ویوز',
      clicks: 'کلکس',
      priceLabel: 'قیمت',
      submittedSuccess: 'آپ کی پروموشن درخواست ایڈمن کے جائزے کے لیے جمع ہو گئی ہے۔',
      submitting: 'جمع ہو رہا ہے...',
      noRequestsYet: 'آپ نے ابھی تک کوئی پروموشن درخواست جمع نہیں کرائی۔',
      charsRemaining: 'زیادہ سے زیادہ',
    },
    admin: {
      title: 'ایڈمن کنٹرول پینل',
      overview: 'جائزہ',
      events: 'پروگرامز اور منظوری',
      categories: 'زمرے',
      banners: 'اشتہارات اور بینرز',
      cities: 'شہر',
      users: 'صارفین اور اختیارات',
      reports: 'حاضری رپورٹس',
      donations: 'عطیات کا ریکارڈ',
      notifications: 'اطلاعات بھیجیں',
      inteqal: 'انتقال',
      hijriCalendar: 'ہجری رویتِ ہلال',
      settings: 'پالیسی اور ترتیبات',
    },
    inteqal: {
      menuTitle: 'انتقال',
      formTitle: 'انتقال فارم',
      formSubtitle: 'کمیونٹی کے انتقال سیکشن میں نمازِ جنازہ اور تدفین کی تفصیلات شائع کریں۔',
      innaLillahi: 'انا للہ و انا الیہ راجعون',
      sectionTitle: 'انتقال',
      sectionSubtitle: 'ملک بھر کے انتقال، نمازِ جنازہ اور نمازِ وحشت کی تفصیلات',
      postButton: 'انتقال شائع کریں',
      photoLabel: 'مرحوم / مرحومہ کی تصویر (اختیاری)',
      photoCta: 'تصویر اپلوڈ کریں',
      photoChange: 'تصویر تبدیل کریں',
      photoHint: 'PNG، JPG یا WebP · اختیاری',
      photoTypeError: 'براہ کرم PNG، JPG یا WebP تصویر کی فائل اپلوڈ کریں۔',
      deceasedName: 'مرحوم / مرحومہ کا نام',
      fatherName: 'والد کا نام',
      age: 'عمر',
      ageOptional: 'عمر (اختیاری)',
      agePlaceholder: 'مثلاً 68 سال',
      birthDateOptional: 'تاریخِ پیدائش (اختیاری)',
      gender: 'جنس',
      male: 'مرد',
      female: 'خاتون',
      burialDate: 'تدفین / جنازہ کی تاریخ',
      burialTime: 'تدفین کا وقت (نمازِ جنازہ)',
      applicantName: 'درخواست گزار کا نام',
      applicantContact: 'درخواست گزار کا رابطہ نمبر',
      applicantRelation: 'مرحوم سے درخواست گزار کا رشتہ',
      otherRelationPlaceholder: 'رشتہ تحریر کریں',
      namazEWehshatHeading: 'نمازِ وحشت کی گزارش',
      namazEWehshatBody: 'مومنین سے گزارش ہے کہ تدفین کی پہلی رات نمازِ وحشت ادا کریں اور سورہ فاتحہ کی تلاوت فرمائیں۔',
      graveyardName: 'قبرستان کا نام',
      graveyardLocation: 'قبرستان کا مقام / پتہ',
      condolenceNotice: 'اعلان اور تعزیتی پیغام',
      condolencePlaceholder: 'اگر درخواست گزار مرحوم کے لیے کوئی اضافی پیغام لکھنا چاہیں (مثلاً سوئم، مجلسِ ترحیم وغیرہ)...',
      paymentSectionTitle: 'لسٹنگ کی ادائیگی',
      listingFeeLabel: 'انتقال فیس',
      listingFeeNote: 'ادائیگی مکمل ہوتے ہی آپ کی انتقال پوسٹ فوراً انتقال سیکشن میں لائیو ہو جائے گی۔',
      payAndPublish: 'ادائیگی کریں اور شائع کریں',
      publishedBanner: 'انتقال اب انتقال سیکشن میں لائیو ہے۔',
      noListings: 'ابھی تک کوئی انتقال پوسٹ شائع نہیں ہوئی۔',
      sonOf: 'ولد',
      daughterOf: 'بنتِ',
      applicantLabel: 'اعلان کنندہ',
      yearsSuffix: 'سال',
    },
    deceased: {
      sectionTitle: 'مرحوم / مرحومہ کی تفصیلات',
      sectionSubtitle: 'درست رشتہ خودکار دکھانے کے لیے ترتیب وار تفصیلات درج کریں۔',
      photoLabel: 'مرحوم / مرحومہ کی تصویر اپلوڈ کریں',
      photoCta: 'تصویر اپلوڈ کریں',
      photoChange: 'تصویر تبدیل کریں',
      photoHint: 'اختیاری پورٹریٹ تصویر (JPG / PNG)۔',
      genderLabel: 'مرحوم / مرحومہ کی جنس',
      male: 'مرد',
      female: 'خاتون',
      selectGenderHint: 'پورا نام اور والد کا نام درج کرنے کے لیے پہلے اوپر جنس منتخب کریں۔',
      genderRequiredError: 'براہ کرم مرحوم / مرحومہ کی جنس (مرد یا خاتون) منتخب کریں۔',
      fullNameLabel: 'مرحوم / مرحومہ کا پورا نام',
      fullNamePlaceholder: 'مثلاً: مرحوم علی رضا / مرحومہ فاطمہ زہرا',
      fullNameRequiredError: 'براہ کرم مرحوم / مرحومہ کا پورا نام درج کریں۔',
      fatherNameLabel: 'والد کا پورا نام',
      fatherNamePlaceholder: 'والد کا پورا نام درج کریں (مثلاً: محمد حسین)',
      fatherNameRequiredError: 'اس پروگرام کے لیے والد کا پورا نام لازمی ہے۔',
      sonOf: 'ولد',
      daughterOf: 'بنتِ',
      previewLabel: 'خودکار رشتے کا پیش نظارہ',
      conditionalToggleLabel: 'یہ اجتماع کسی مخصوص مرحوم / مرحومہ کے لیے ہے',
      conditionalToggleHint: 'اگر یہ مجلس کسی مرحوم / مرحومہ کے ایصالِ ثواب کے لیے ہے تو ان کی تفصیلات شامل کرنے کے لیے اسے منتخب کریں۔',
    },
    statusLabels: {
      draft: 'ڈرافٹ',
      published: 'شائع شدہ',
      cancelled: 'منسوخ',
      completed: 'مکمل',
      pending: 'زیرِ التواء',
      paymentPending: 'ادائیگی زیرِ التوا',
      paymentSuccessful: 'ادائیگی کامیاب',
      paymentFailed: 'ادائیگی ناکام',
      active: 'فعال',
      inactive: 'غیر فعال',
      approved: 'منظور شدہ',
      rejected: 'مسترد',
      expired: 'مدت ختم',
    },
    location: {
      withinRadius: '72 کلومیٹر کے دائرے میں:',
      gpsActive: 'موجودہ GPS مقام',
      cityReference: 'شہر کا مرکز',
      useCurrentGps: 'موجودہ GPS استعمال کریں',
      detectingGps: 'مقام تلاش کیا جا رہا ہے...',
      useCityFallback: 'شہر کا مرکز استعمال کریں',
      kmAway: 'دور',
      outsideRadiusTitle: '72 کلومیٹر کے دائرے سے باہر',
      outsideRadiusMessage:
        'پروگرام صرف آپ کے موجودہ مقام سے 72 کلومیٹر کے دائرے میں ہی دیکھے جا سکتے ہیں اور ان پر کارروائی (شرکت، شیئرنگ، کیلنڈر یا راستہ) کی جا سکتی ہے۔',
      noEventsInRadius: 'آپ کے موجودہ مقام سے 72 کلومیٹر کے اندر کوئی پروگرام نہیں ملا۔',
      allWithinRadius: '72 کلومیٹر کے اندر تمام',
    },
    namaz: {
      modalTitle: 'روزانہ نماز کے اوقات کی اطلاعات',
      modalSubtitle: 'آپ کے منتخب شہر کے لیے شیعہ جعفری (اثنا عشری) روزانہ نماز کے اوقات اور الرٹس۔',
      shortLabel: 'نماز الرٹس',
      cityLabel: 'نماز کے اوقات کے لیے شہر',
      followCityLabel: 'شہر تبدیل کرنے پر خودکار اپڈیٹ کریں',
      todayScheduleTitle: 'آج کے شیعہ نماز کے اوقات',
      nextPrayerLabel: 'اگلی نماز',
      enableAlertsLabel: 'روزانہ نماز کی اطلاعات سبسکرائب کریں',
      enableAlertsHint: 'اپنے منتخب شہر میں منتخب نمازوں کے لیے بروقت الرٹس حاصل کریں۔',
      selectPrayersLabel: 'ان نمازوں کے لیے مطلع کریں',
      leadTimeLabel: 'یاد دہانی کا وقت',
      atPrayerTime: 'نماز کے وقت پر',
      tenMinBefore: '10 منٹ پہلے',
      fifteenMinBefore: '15 منٹ پہلے',
      browserNotificationsLabel: 'براؤزر پش الرٹس',
      browserAllowCta: 'براؤزر الرٹس کی اجازت دیں',
      browserGranted: 'براؤزر الرٹس فعال ہیں',
      browserBlocked: 'براؤزر سیٹنگز میں بلاک ہے',
      browserUnsupported: 'ان ایپ الرٹس فعال ہیں',
      testAlertButton: 'آزمائشی الرٹ',
      saveSubscription: 'سبسکرپشن محفوظ کریں',
      savedToast: 'روزانہ نماز الرٹ کی ترجیحات محفوظ ہو گئیں۔',
      unsubscribeButton: 'سبسکرپشن ختم کریں',
      subscribedStatus: 'سبسکرائب شدہ',
      unsubscribedStatus: 'غیر فعال',
      signInToSync: 'اپنے اکاؤنٹ کے ساتھ محفوظ کرنے کے لیے سائن ان کریں۔',
      methodNote: 'شیعہ جعفری معیار (فجر 16°، مغرب 4°، عشاء 14°) کے مطابق۔',
      fajr: 'فجر',
      sunrise: 'طلوعِ آفتاب',
      dhuhr: 'ظہر',
      asr: 'عصر',
      sunset: 'غروبِ آفتاب',
      maghrib: 'مغرب',
      isha: 'عشاء',
      midnight: 'نصفِ شب',
    },
    ...EXTRA_TRANSLATIONS.ur,
  },
  hinglish: {
    appName: 'Shia Updates',
    tagline: 'Community Events aur Attendance',
    nav: {
      home: 'Home',
      explore: 'Search',
      calendar: 'Calendar',
      addEvent: 'Events',
      myEvents: 'Events',
      profile: 'Profile',
    },
    actions: {
      createEvent: 'Event Add Karein',
      signIn: 'Log in Karein',
      signInGoogle: 'Continue with Google',
      loginOrSignup: 'Login / Sign-up',
      signOut: 'Logout Karein',
      save: 'Save Karein',
      cancel: 'Cancel',
      edit: 'Edit Karein',
      publish: 'Publish Karein',
      saveDraft: 'Draft Save Karein',
      cancelEvent: 'Event Cancel Karein',
      viewAll: 'Sab Dekhein',
      getDirections: 'Rasta Dekhein',
      addToCalendar: 'Calendar Mein Jodein',
      share: 'Share Karein',
      copyLink: 'Link Copy Karein',
      linkCopied: 'Link Copy Ho Gaya!',
      donate: 'Donate',
      promoteBusiness: 'Business Promote Karein',
      inteqalAnnouncement: 'Inteqal',
      organizerStudio: 'Organizer Dashboard',
      adminPanel: 'Admin',
      detectLocation: 'City Detect Karein',
      back: 'Wapas',
      close: 'Band Karein',
      submit: 'Submit Karein',
      approve: 'Approve Karein',
      reject: 'Reject Karein',
      delete: 'Delete Karein',
      exportCsv: 'CSV Download',
      continue: 'Aage Badhein',
    },
    auth: {
      modalTitle: 'Login ya Sign Up Karein',
      modalSubtitle: 'Google se continue karein ya apna email aur mobile number darj karein.',
      welcomeTitle: 'Khush Aamdeed',
      createAccountTitle: 'Account Banayein',
      resetPasswordTitle: 'Password Reset Karein',
      resetPasswordSubtitle: 'Password reset link ke liye apna registered email darj karein.',
      passwordUpdatedTitle: 'Password Update Ho Gaya',
      passwordUpdatedSubtitle: 'Apna email inbox check karein aur reset link khol kar password update karein.',
      sendResetLink: 'Reset Link Bhejein',
      backToLogin: 'Login Par Wapas Jayein',
      loginTab: 'Login',
      registerTab: 'Register',
      orDivider: 'ya email aur contact details use karein',
      emailLabel: 'Email Address',
      passwordLabel: 'Password',
      passwordHint: 'Kam se kam 6 characters',
      contactDetailsLabel: 'Mobile / Contact Number',
      loginButton: 'Log in',
      registerButton: 'Account Banayein',
      forgotPassword: 'Password bhool gaye?',
      resetSent: 'Password reset link aapke email par bhej diya gaya hai.',
      verifyTitle: 'Apna email verify karein',
      verifyMessage: 'Humne aapke email par verification link bheja hai. Verify karne ke baad neeche Refresh dabayein.',
      resendVerify: 'Verification Email Dobara Bhejein',
      refreshVerify: 'Maine Verify Kar Liya — Refresh',
      verifyResent: 'Verification email dobara bhej diya gaya hai. Inbox ya spam check karein.',
      verifyStillPending: 'Abhi verification detect nahi hua. Pehle email ka link kholein.',
      continueWithPhone: 'Mobile Number Se Continue Karein',
      phoneLoginTitle: 'Mobile Number Login',
      phoneRegisterTitle: 'Mobile Number Se Register Karein',
      mobileLabel: 'Mobile Number',
      sendOtp: 'OTP Bhejein',
      verifyOtp: 'Verify Karein aur Aage Badhein',
      otpLabel: '6-Digit Verification Code (OTP)',
      otpSentTo: 'Humne SMS verification code bheja hai:',
      resendOtp: 'OTP Dobara Bhejein',
      changeNumber: 'Mobile Number Badlein',
      newUserPrompt: 'Naye user hain?',
      createAccountLink: 'Account Banayein',
      alreadyHaveAccount: 'Pehle se account hai?',
      signInLink: 'Log in Karein',
    },
    audience: {
      all: 'Sabhi Events',
      women: 'Women',
      men: 'Men',
      both: 'Both',
      womenOnly: 'Women',
      menOnly: 'Men',
      forBoth: 'Both',
    },
    home: {
      todaysEvents: 'Aaj ke Events',
      upcomingEvents: 'Aane Wale Events',
      popularEvents: 'Popular Community Gatherings',
      browseCategories: 'Category ke Hisaab se Dekhein',
      sponsored: 'Sponsored',
      communityGraphic: 'Community Update',
      announcement: 'Ailan',
      noTodayEvents: 'Aaj koi event nahi hai.',
      noUpcomingEvents: 'Chune gaye filters ke hisaab se koi event nahi mila.',
      viewUpcoming: 'Aane wale events dekhein',
      allCitiesPrompt: 'Events dikh rahe hain:',
      eventsInCity: 'Events in',
    },
    explore: {
      searchPlaceholder: 'Events, naam ya jagah search karein...',
      allCities: 'Sabhi Cities',
      allCategories: 'Sabhi Categories',
      todayTab: 'Aaj',
      upcomingTab: 'Aane Wale',
      allEventsTab: 'Sabhi Events',
      pastHistoryTab: 'Pichle Events (History)',
      foodAvailableOnly: 'Tabarruk / Niyaz Available',
      filterByDate: 'Tareekh',
      noResults: 'Koi matching event nahi mila. Search ya filters badal kar dekhein.',
      noUpcomingResults: 'Abhi koi aane wala event available nahi hai.',
      filtersButton: 'Filters',
      applyFilters: 'Filters Lagayein',
      clearFilters: 'Filters Hatayein',
      clearAll: 'Sab Hatayein',
      clearAllFilters: 'Sabhi Filters Hatayein',
      mainCategoryLabel: 'Main Category',
      eventTypeLabel: 'Event Type',
      allEventTypes: 'Sabhi Event Types',
      locationLabel: 'Location',
      areaLabel: 'Ilaka / Area',
      areaPlaceholder: 'jaise Dongri, Bandra, Camp...',
      audienceLabel: 'Event Audience',
      audienceAll: 'Sabhi',
      audienceEveryone: 'Both',
      audienceEveryoneShort: 'Both',
      audienceMen: 'Men',
      audienceWomen: 'Women',
      customDateRange: 'Custom Tareekh Chunein',
      fromDateLabel: 'Se',
      toDateLabel: 'Tak',
      recentSearches: 'Haal ke Searches',
      clearHistory: 'History Saaf Karein',
      suggestionsLabel: 'Suggestions',
      loadMore: 'Aur Events Dekhein',
      loadingEvents: 'Events load ho rahe hain...',
    },
    calendar: {
      title: 'Shia Islamic & Community Calendar',
      subtitle: 'India moon-sighting ke mutabiq Gregorian aur Shia Hijri Calendar',
      eventsOnDate: 'Is Tareekh ke Events:',
      noEventsOnDate: 'Is din koi event nahi.',
      multiDay: 'Kayi Din',
      today: 'Aaj',
      hijriTitle: 'India Shia Hijri Calendar',
      hijriSubtitle: 'Gregorian aur Indian Shia Hijri tareekhein ek saath',
      religiousOccasions: 'Shia Religious Occasions',
      noOccasionsOnDate: 'Is Hijri tareekh par koi khas aham din darj nahi hai.',
      upcomingOccasions: 'Upcoming Shia Religious Occasions',
      confirmedStatus: 'Confirmed (India Moon-Sighting)',
      estimatedStatus: 'Estimated (India Hilal ke Mutabiq)',
      estimatedNote: 'Yeh India ke moon-sighting ka andaza hai — Indian Shia committees ke ailan ke baad khud update hoga.',
      moonSightingSource: 'Moon-Sighting Source',
      authorityLabel: 'Indian Shia Hilal Authority',
      confirmedOn: 'Confirmed tareekh:',
      monthLengthDays: 'din ka Hijri mahina',
      addEventOnDate: 'Is Tareekh Par Event Jodein',
      offlineCached: 'Offline Cached Calendar',
      historicalSignificance: 'Tareekhi aur Mazhabi Ahmiyat',
      legendTitle: 'Occasion Indicators',
      wiladatLabel: 'Wiladat',
      shahadatLabel: 'Shahadat',
      wafatLabel: 'Wafat',
      eidLabel: 'Eid',
      occasionLabel: 'Khas Occasion',
      swipeHint: 'Mahina badalne ke liye left ya right swipe karein',
      aajButton: 'Aaj',
      hijriOn: 'Hijri On',
      hijriOff: 'Hijri Off',
      digitsUrdu: 'Urdu Digits',
      digitsEnglish: '123',
      eventDotLegend: 'Community Events',
    },
    details: {
      attendanceHeading: 'Kya aap is event mein shirkat karenge?',
      attendanceSubheading: 'Aapke jawab se organizers ko baithne, paani aur niyaz ka sahi intezam karne mein madad milti hai.',
      yesLabel: 'HAAN – Main aunga',
      noLabel: 'NAHI – Main nahi aa sakta',
      maybeLabel: 'SHAYAD – Aa sakta hoon',
      yesShort: 'Yes',
      maybeShort: 'Maybe',
      noShort: 'No',
      confirmedEstimate: 'Confirmed Shirkat (YES)',
      maybeNote: 'Maybe responses alag track hote hain, confirmed count mein shamil nahi hote.',
      totalResponses: 'Kul Responses',
      dateAndTime: 'Tareekh aur Waqt',
      duration: 'Muddat',
      preacher: 'Zakir / Khateeb',
      madhkhwan: 'Madhkhwan / Shayar',
      nauhakhwan: 'Nauhakhwan',
      anjumanSangat: 'Anjuman / Sangat aur Nauhakhwan',
      organizer: 'Organizer',
      venueAndMap: 'Jagah aur Pata',
      graveyardName: 'Kabrastan ka Naam',
      expiredDate: 'Inteqal ki Tareekh',
      fatehaRequestShort: 'Surah Fatiha ki Guzarish',
      fatehaRequestNote: 'Surah Fatiha ki Guzarish · Waqt zaroori nahi',
      contact: 'Rabta',
      foodAndNiyaz: 'Nazar / Niyaz',
      foodProvided: 'Nazar / Niyaz',
      noFoodInfo: 'Darj nahi hai',
      niyazDineIn: 'Dine In',
      niyazTakeAway: 'Take Away',
      parkingLabel: 'Parking ki Sahulat',
      parkingTwoWheeler: 'Two-Wheeler',
      parkingBoth: 'Two aur Four-Wheeler Dono',
      parkingNotAvailable: 'Parking Available Nahi Hai',
      additionalNotes: 'Mazeed Maloomat',
      signInToRsvp: 'Shirkat confirm karne ke liye login ya sign up karein',
      cancelledBanner: 'Organizer ne yeh event cancel kar diya hai.',
      pastBanner: 'Yeh event mukammal ho chuka hai aur history mein mehfooz hai.',
    },
    myEvents: {
      allResponded: 'Aane Wale',
      attendingYes: 'Shirkat (Yes)',
      attendingMaybe: 'Shayad (Maybe)',
      attendingNo: 'Nahi (No)',
      createdByMe: 'Mere Banaye Hue',
      history: 'History',
      tabMyEvents: 'My Listings',
      tabInterested: 'Interested',
      tabDraft: 'Draft',
      tabPending: 'Pending',
      tabPublished: 'Approved',
      emptyAll: 'Aapne abhi kisi aane wale event par Yes, Maybe ya No nahi chuna.',
      emptyAttending: 'Aapne abhi kisi aane wale event par YES mark nahi kiya hai.',
      emptyMaybe: 'Koi event Maybe mein nahi hai.',
      emptyNo: 'Koi event No mein nahi hai.',
      emptyCreated: 'Aapne abhi tak koi event create nahi kiya hai.',
      emptyHistory: 'Aapki history mein koi pichla event nahi hai.',
      emptyInterested: 'Abhi kisi event par Yes ya Maybe mark nahi kiya hai.',
      emptyDraft: 'Abhi koi draft save nahi hai.',
      emptyPending: 'Approval ke liye koi event pending nahi hai.',
      emptyPublished: 'Abhi koi approved live listing nahi hai.',
    },
    organizer: {
      title: 'Organizer Dashboard',
      subtitle: 'Events publish karein aur attendance estimate dekhein',
      upcoming: 'Aane Wale',
      past: 'Pichle',
      published: 'Published',
      drafts: 'Drafts',
      cancelled: 'Cancelled',
      attendanceReports: 'Attendance Reports',
      estimatedAttendees: 'Andazan Confirmed Hazireen (YES)',
      retentionNote: 'Mukammal events khud Past Events mein chale jate hain.',
    },
    profile: {
      title: 'Profile & Settings',
      fullName: 'Pura Naam',
      mobile: 'Mobile Number',
      email: 'Email Address',
      gender: 'Gender',
      male: 'Male',
      female: 'Female',
      preferNotToSay: 'Batana nahi chahte',
      city: 'Chuna Hua City',
      language: 'Pasandeeda Zaban',
      notifications: 'Notifications & Alerts',
      cityAlerts: 'Mere city ke naye events',
      eventReminders: 'Aane wale events ke reminders aur updates',
      privacy: 'Privacy Settings',
      showProfileToOrganizers: 'Meri individual haziri private rakhein',
      savedSuccess: 'Aapki settings account mein save ho gayi hain.',
      location: 'Area / Ilaka',
      accountCreated: 'Account Bana',
      verificationStatus: 'Verification Status',
      verified: 'Verified',
      notVerified: 'Verified Nahi Hai',
      notProvided: 'Darj nahi hai',
      myProfile: 'Meri Profile',
      myEvents: 'Mere Events',
      addNewEvent: 'Event Add Karein',
      draftEvents: 'Draft Events',
      pendingApproval: 'Pending Approval',
      publishedEvents: 'Published Events',
      settings: 'Settings',
      logout: 'Logout',
      deleteAccount: 'Account Delete Karein',
      dob: 'Date of Birth',
      avatar: 'Profile Photo',
      textSize: 'Text Size',
      textSizeSmall: 'Chhota',
      textSizeNormal: 'Normal',
      textSizeLarge: 'Bada',
      textSizePreviewTitle: 'Sample Event Card Preview',
      textSizePreviewBody: 'Majlis-e-Aza · Aaj Raat 8:30 PM · Imambargah Hall',
      textSizePreviewButton: 'Sample Button',
      about: 'App ke Baare Mein',
      contact: 'Rabta Karein',
      termsAndConditions: 'Terms and Conditions',
      privacyPolicy: 'Privacy Policy',
      supportEmail: 'Support Email',
      supportPhone: 'Support Phone / WhatsApp',
      editName: 'Naam Badlein',
      editDob: 'Date of Birth Chunein',
      selectGender: 'Gender Chunein',
      editMobile: 'Mobile Number Update Karein',
      editEmail: 'Email Address',
      selectLanguage: 'Zaban Chunein',
      changeAvatar: 'Photo Update Karein',
      confirmLogoutTitle: 'Shia Updates se Logout karein?',
      confirmLogoutMessage: 'Aap kabhi bhi wapas login karke apne events aur alerts dekh sakte hain.',
      notSet: 'Set nahi hai',
      copied: 'Copy ho gaya',
    },
    onboarding: {
      welcomeTitle: 'Shia Updates mein Khush Aamdeed',
      chooseLanguage: 'Apni pasandeeda zaban chunein',
      setupProfile: 'Apni profile mukammal karein',
      selectCity: 'Apna city chunein',
      completeSetup: 'Shia Updates Kholen',
    },
    donation: {
      title: 'Community ki Madad Karein',
      subtitle: 'Aapka taawun local majalis aur platform ko chalane mein madad karta hai.',
      purposeLabel: 'Taawun ka Maqsad',
      purposes: {
        general_community: 'Community Falah aur Behbood',
        majlis_niyaz: 'Majlis aur Niyaz ka Intezam',
        platform_support: 'Shia Updates Platform Support',
      },
      amountLabel: 'Raqam (INR)',
      methodLabel: 'Payment ka Tareeqa',
      confirmButton: 'Madad Mukammal Karein',
      receiptTitle: 'Taawun Darj Ho Gaya',
      receiptMessage: 'Aapke taawun ka shukriya. Aapka transaction reference account mein save ho gaya hai.',
      yourHistory: 'Aapke Pichle Taawun',
    },
    ads: {
      title: 'Apna Business Promote Karein',
      subtitle: 'Admin approval ke liye 1:1 square banner submit karein. Approval ke baad yeh Home par Sponsored label ke sath dikhega.',
      businessName: 'Brand ka Naam',
      businessCategory: 'Business Category',
      businessCategoryPlaceholder: 'jaise Halal Catering, Islamic Books, Apparel',
      contactDetails: 'Contact Phone',
      bannerTitle: 'Banner Headline',
      bannerSubtitle: 'Tagline',
      websiteLink: 'Link (HTTPS)',
      creativeBanner: 'Banner Image (1:1 Square)',
      uploadBannerCta: 'Banner Image Upload Karein',
      changeBanner: 'Banner Badlein',
      requiredDimension: '1:1 square crop (1080 × 1080 px) · WebP 150 KB se kam',
      bannerRequiredError: 'Kripya apna 1:1 square banner image (1080 × 1080 px) upload aur crop karein.',
      bannerDimensionError: 'Banner 1:1 square (1080 × 1080 px) hona chahiye.',
      bannerTypeError: 'Kripya PNG, JPG ya WebP image upload karein.',
      bannerProcessing: 'Banner check aur process ho raha hai...',
      duration: 'Muddat',
      placement: 'Jagah',
      submitRequest: 'Admin Approval ke Liye Bhejein',
      myRequests: 'Aapki Promotion Requests',
      brandName: 'Brand ka Naam',
      brandNamePlaceholder: 'jaise Al-Noor Caterers',
      brandNameRequiredError: 'Brand ka naam zaroori hai (max 40 chars).',
      tagline: 'Tagline (Optional)',
      taglinePlaceholder: 'Ek line ki chhoti tagline (max 60 chars)',
      bannerImage: 'Banner Image',
      bannerUploadCta: '1:1 Square Image Upload Karein',
      bannerChangeCta: 'Image Badlein',
      bannerHint: 'Fixed 1:1 square crop (1080 × 1080 px) · WebP 150 KB se kam',
      linkLabel: 'Link (HTTPS)',
      linkOptionalLabel: 'Website ya Social Media Link (Optional)',
      linkOptionalHint: 'Bina external link publish karne ke liye khali chhod dein. Sirf HTTPS.',
      noExternalLink: 'Koi external link nahi',
      previewBanner: 'Preview',
      linkPlaceholder: 'https://instagram.com/yourbrand',
      linkHttpsError: 'Kripya sahi https:// link darj karein (website, Instagram, Facebook ya WhatsApp).',
      cityLabel: 'Shehar',
      allCities: 'All cities',
      startDate: 'Start Date',
      startDateError: 'Start date aaj ya uske baad ki honi chahiye.',
      durationOptionDays: 'din',
      contactPhone: 'Contact Phone (Private)',
      contactPhonePlaceholder: '10-digit mobile number',
      contactPhoneHint: 'Private — public ko kabhi nahi dikhega. Sirf aap aur Admin dekh sakte hain.',
      contactPhoneError: 'Kripya sahi 10-digit mobile number darj karein.',
      endDate: 'End Date',
      totalPrice: 'Kul Price',
      priceReadOnlyNote: 'Muddat aur shehar ke hisaab se calculate kiya gaya (read-only).',
      summaryTitle: 'Campaign Summary',
      livePreviewTitle: 'Live Home Preview',
      livePreviewHint: 'Aapka banner Home par bilkul aisa hi dikhega.',
      leavingAppTitle: 'You are leaving Shia Updates',
      leavingAppMessage: 'Yeh sponsored link Shia Updates ke bahar ek external website kholega.',
      leavingAppCancel: 'Cancel',
      leavingAppContinue: 'Open Link',
      statusExpired: 'Expired',
      adminNote: 'Admin Note',
      rejectionReason: 'Rejection Reason',
      paymentStatus: 'Payment Status',
      paymentReference: 'Payment Reference',
      views: 'Views',
      clicks: 'Clicks',
      priceLabel: 'Price',
      submittedSuccess: 'Aapki business promotion request Admin review ke liye submit ho gayi hai.',
      submitting: 'Submit ho raha hai...',
      noRequestsYet: 'Aapne abhi tak koi promotion request submit nahi ki hai.',
      charsRemaining: 'max',
    },
    admin: {
      title: 'Admin Control Panel',
      overview: 'Overview',
      events: 'Events & Moderation',
      categories: 'Categories',
      banners: 'Ads & Banners',
      cities: 'Cities',
      users: 'Users & Roles',
      reports: 'Attendance Reports',
      donations: 'Donation Records',
      notifications: 'Notifications',
      inteqal: 'Inteqal',
      hijriCalendar: 'Hijri Moon-Sighting',
      settings: 'Retention & Settings',
    },
    inteqal: {
      menuTitle: 'Inteqal',
      formTitle: 'Inteqal Post Karein',
      formSubtitle: 'Namaz-e-Janaza aur tadfeen ka ailan Inteqal section mein post karein.',
      innaLillahi: 'Inna Lillahi Wa Inna Ilayhi Raji’un',
      sectionTitle: 'Inteqal',
      sectionSubtitle: 'Inteqal, Namaz-e-Janaza aur Fatiha ke ailan',
      postButton: 'Post Inteqal',
      photoLabel: 'Marhoom / Marhuma ki Photo',
      photoCta: 'Photo Upload Karein',
      photoChange: 'Photo Badlein',
      photoHint: 'PNG, JPG ya WebP',
      photoTypeError: 'Kripya PNG, JPG ya WebP image upload karein.',
      deceasedName: 'Marhoom / Marhuma ka Naam',
      fatherName: 'Walid ka Naam',
      age: 'Umar',
      ageOptional: 'Umar (Optional)',
      agePlaceholder: 'jaise 68 Saal',
      birthDateOptional: 'Paidaish ki Tareekh (Optional)',
      gender: 'Gender',
      male: 'Male',
      female: 'Female',
      burialDate: 'Janaza / Tadfeen ki Tareekh',
      burialTime: 'Namaz-e-Janaza ka Waqt',
      applicantName: 'Post Karne Wale ka Naam',
      applicantContact: 'Contact Number',
      applicantRelation: 'Marhoom se Rishta',
      otherRelationPlaceholder: 'Rishta likhein',
      namazEWehshatHeading: 'Namaz-e-Wehshat aur Fatiha ki Guzarish',
      namazEWehshatBody: 'Dafn ki pehli raat Namaz-e-Wehshat aur Surah Fatiha ki guzarish hai.',
      graveyardName: 'Kabrastan ka Naam',
      graveyardLocation: 'Kabrastan ka Pata / Location',
      condolenceNotice: 'Mazeed Ailan / Tazeeyati Paigham',
      condolencePlaceholder: 'Agar Soyem, Majlis-e-Tarheem ya family ki taraf se koi paigham likhna ho...',
      paymentSectionTitle: 'Listing Payment',
      listingFeeLabel: 'Inteqal Fee',
      listingFeeNote: 'Submit karne ke baad admin approval ke sath listing live ho jayegi.',
      payAndPublish: 'Submit Karein',
      publishedBanner: 'Inteqal ailan Inteqal section mein live hai.',
      noListings: 'Abhi koi Inteqal listing nahi hai.',
      sonOf: 'S/o',
      daughterOf: 'D/o',
      applicantLabel: 'Submitted by',
      yearsSuffix: 'saal',
    },
    deceased: {
      sectionTitle: 'Marhoom / Marhuma ki Tafseelat',
      sectionSubtitle: 'Rishta sahi dikhane ke liye zaroori tafseelat bharein.',
      photoLabel: 'Marhoom / Marhuma ki Photo Upload Karein',
      photoCta: 'Photo Upload Karein',
      photoChange: 'Photo Badlein',
      photoHint: 'Portrait photo (3:4) upload karein.',
      genderLabel: 'Gender',
      male: 'Male',
      female: 'Female',
      selectGenderHint: 'Naam aur walid ka naam likhne ke liye upar gender chunein.',
      genderRequiredError: 'Kripya gender chunein (Male ya Female).',
      fullNameLabel: 'Marhoom / Marhuma ka Pura Naam',
      fullNamePlaceholder: 'jaise Marhoom Ali Raza / Marhuma Fatima Zahra',
      fullNameRequiredError: 'Kripya pura naam darj karein.',
      fatherNameLabel: 'Walid ka Pura Naam',
      fatherNamePlaceholder: 'Walid ka pura naam darj karein',
      fatherNameRequiredError: 'Walid ka pura naam zaroori hai.',
      sonOf: 'S/o',
      daughterOf: 'D/o',
      previewLabel: 'Rishte ka Preview',
      conditionalToggleLabel: 'Yeh majlis kisi Marhoom / Marhuma ke naam par hai',
      conditionalToggleHint: 'Agar yeh majlis kisi marhoom ke isal-e-sawab ke liye hai to ise chunein.',
    },
    statusLabels: {
      draft: 'Draft',
      published: 'Published',
      cancelled: 'Cancelled',
      completed: 'Completed',
      pending: 'Pending',
      paymentPending: 'Payment Pending',
      paymentSuccessful: 'Payment Successful',
      paymentFailed: 'Payment Failed',
      active: 'Active',
      inactive: 'Inactive',
      approved: 'Approved',
      rejected: 'Rejected',
      expired: 'Expired',
    },
    location: {
      withinRadius: 'Daire mein:',
      gpsActive: 'Current GPS Location',
      cityReference: 'City Center',
      useCurrentGps: 'Use Current GPS',
      detectingGps: 'Locating...',
      useCityFallback: 'Use City Center',
      kmAway: 'door',
      outsideRadiusTitle: 'Radius se Bahar',
      outsideRadiusMessage: 'Events sirf aapki chuni hui radius ke andar hi dekhe ja sakte hain.',
      noEventsInRadius: 'Is area mein abhi koi event nahi.',
      allWithinRadius: 'Is radius ke sabhi events',
    },
    namaz: {
      modalTitle: 'Rozana Namaz ke Auqat',
      modalSubtitle: "Aapke chune hue city ke liye Shia Ja'fari namaz ke auqat aur alerts.",
      shortLabel: 'Namaz Alerts',
      cityLabel: 'Namaz ke Liye City',
      followCityLabel: 'City badalne par khud update ho',
      todayScheduleTitle: 'Aaj ke Shia Namaz ke Auqat',
      nextPrayerLabel: 'Agli Namaz',
      enableAlertsLabel: 'Rozana Namaz alerts chalu karein',
      enableAlertsHint: 'Apne city mein namaz ke waqt se pehle alert payein.',
      selectPrayersLabel: 'Kin namazon ka alert chahiye',
      leadTimeLabel: 'Reminder waqt',
      atPrayerTime: 'Namaz ke waqt par',
      tenMinBefore: '10 min pehle',
      fifteenMinBefore: '15 min pehle',
      browserNotificationsLabel: 'Browser alerts',
      browserAllowCta: 'Alerts ki Ijazat Dein',
      browserGranted: 'Browser alerts chalu hain',
      browserBlocked: 'Browser settings mein band hai',
      browserUnsupported: 'In-app alerts chalu hain',
      testAlertButton: 'Test Alert',
      saveSubscription: 'Save Karein',
      savedToast: 'Namaz alert settings save ho gayi hain.',
      unsubscribeButton: 'Band Karein',
      subscribedStatus: 'Chalu hai',
      unsubscribedStatus: 'Band hai',
      signInToSync: 'Sabhi devices par save karne ke liye login karein.',
      methodNote: "Shia Ja'fari hisab ke mutabiq (Fajr 16°, Maghrib 4°, Isha 14°).",
      fajr: 'Fajr',
      sunrise: 'Tulu (Sunrise)',
      dhuhr: 'Zuhr',
      asr: 'Asr',
      sunset: 'Ghurub (Sunset)',
      maghrib: 'Maghrib',
      isha: 'Isha',
      midnight: 'Nisf-e-Shab',
    },
    ...EXTRA_TRANSLATIONS.hinglish,
  },
};

export function getTranslations(lang?: LanguageCode): TranslationDictionary {
  if (lang && lang in TRANSLATIONS) {
    return TRANSLATIONS[lang];
  }
  return TRANSLATIONS.en;
}
