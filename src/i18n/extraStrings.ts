import type { LanguageCode } from '../types';

export interface ExtraTranslationSections {
  eventForm: {
    dailyLimitReached: string;
    dailyLimitBadge: string;
    draftRestored: string;
    draftDiscarded: string;
    autoSaveOn: string;
    discardDraft: string;
    categoryChangedRecrop: string;
    errTitleRequired: string;
    errStartTimeRequired: string;
    errContactRequired: string;
    errLocationRequired: string;
    privateLiveBadge: string;
    privateLiveTitle: string;
    privateLiveDesc: string;
    publicLiveTitle: string;
    publicLiveAdminDesc: string;
    publicLiveVerifiedDesc: string;
    pendingTitle: string;
    pendingDescPrefix: string;
    pendingWord: string;
    pendingDescSuffix: string;
    privateInviteText: string;
    viewMyListings: string;
    stepCategoryHeading: string;
    selectCategoryPlaceholder: string;
    customSubcategoryPlaceholder: string;
    nextStepLabel: string;
    photoUploadLabel: string;
    nextStepFatehaDesc: string;
    nextStepLandscapeDesc: string;
    photoRatioPortraitNote: string;
    photoRatioLandscapeNote: string;
    recropPhoto: string;
    faceGuideCenter: string;
    deceasedPhotoUploadLabel: string;
    repeatWeeklyLabel: string;
    repeatWeeklyHint: string;
    visibilityPublicLabel: string;
    visibilityPublicDesc: string;
    visibilityPrivateLabel: string;
    visibilityPrivateDesc: string;
    privateToPublicNote: string;
    deceasedFallback: string;
    visibilitySwitchPendingNote: string;
    privateInstantLiveLabel: string;
    privateInstantLiveNote: string;
    verifiedOrganizerNote: string;
    freeListingNote: string;
  };
  inteqalForm: {
    dailyLimitReached: string;
    dailyLimitBadge: string;
    deceasedPhotoLabel: string;
    deceasedFallback: string;
    parentFallback: string;
    categoryChangedRecrop: string;
    photoRequiredError: string;
    liveTitle: string;
    liveDesc: string;
    viewInteqalSection: string;
    submittedTitle: string;
    submittedDescPrefix: string;
    urgentPendingQueue: string;
    submittedDescSuffix: string;
    viewMyListings: string;
    stepCategoryHeading: string;
    nextStepDescPrefix: string;
    photoRatioBold: string;
    requiredParen: string;
    portraitRequiredTag: string;
    photoRatioTitle: string;
    photoSpecsHint: string;
    recropPhoto: string;
    faceGuideCenter: string;
    parentPlaceholder: string;
    liveFor24hAfterJanaza: string;
    legacyTwoWheeler: string;
    legacyTwoAndFourWheeler: string;
    verifiedSubmissionNote: string;
    freeUrgentNote: string;
    urgentPendingNote: string;
    namazEWehshatNote: string;
    janazaTimeRequiredError: string;
    invalidBurialScheduleError: string;
    graveyardLocationRequiredError: string;
    applicantDetailsRequiredError: string;
    applicantRelationRequiredError: string;
    parkingOptionalLabel: string;
    parkingSelectOption: string;
    parkingAvailableOption: string;
    parkingLimitedOption: string;
    parkingNotAvailableOption: string;
    parkingNoteOptionalLabel: string;
    parkingNotePlaceholder: string;
    applicantSectionTitle: string;
    applicantNamePlaceholder: string;
    cardPreviewTitle: string;
    updateInteqalHeading: string;
    directAdminPublishHeading: string;
    graveyardPlaceholder: string;
    parentFullNameLabel: string;
    photoSpecsShortHint: string;
  };
  contactPrivacy: {
    hiddenLabel: string;
    hiddenSubtitle: string;
    yesAttendeesLabel: string;
    yesAttendeesSubtitleEvent: string;
    yesAttendeesSubtitleInteqal: string;
    publicLabel: string;
    publicSubtitle: string;
    questionLabel: string;
    defaultBadge: string;
    publicWarningTitle: string;
    publicWarningWomenBoth: string;
    modalTitle: string;
    modalIntro: string;
    previousRequests: string;
    repliedBadge: string;
    notSharedBadge: string;
    waitingReplyBadge: string;
    yourMessageLabel: string;
    organizerReplyLabel: string;
    signInPrompt: string;
    signInButton: string;
    requestSentTitle: string;
    requestSentDesc: string;
    yourNameLabel: string;
    yourNamePlaceholder: string;
    shortMessageLabel: string;
    shortMessagePlaceholder: string;
    organizerCanReplyNote: string;
    sending: string;
    sendRequest: string;
    sendError: string;
    contactButton: string;
    noNumberSaved: string;
    tapYesToViewNumber: string;
    signInToViewNumber: string;
    hiddenForPrivacy: string;
    sharedByOrganizer: string;
    sharedByFamily: string;
    privacyUpdateTitle: string;
    privacyUpdateBody: string;
    viewListings: string;
    gotIt: string;
    legacyNoticeBannerPrefix: string;
    legacyNoticeBannerSuffix: string;
  };
  privateInvite: {
    badge: string;
    privateBadgeFull: string;
    verifying: string;
    loginRequiredTitle: string;
    loginRequiredDesc: string;
    backToHome: string;
    invalidTitle: string;
    invalidDefaultError: string;
    linkEnabledToast: string;
    linkDisabledToast: string;
    linkRegeneratedToast: string;
    switchedToPublicToast: string;
    switchedToPrivateToast: string;
    controlsTitle: string;
    inviteGreeting: string;
    linkPausedNote: string;
    regenerateLink: string;
    regenerateNote: string;
    visibilityPrefix: string;
    publicOptionLabel: string;
    privateOptionLabel: string;
    switchToPublicHint: string;
    switchToPrivateHint: string;
    makePublicButton: string;
    makePrivateButton: string;
    updating: string;
    confirmPublicBody: string;
    confirmPublicButton: string;
    statusHidden: string;
    statusPending: string;
    statusRejected: string;
    statusLive: string;
    statusPast: string;
    onlyVisibleToYou: string;
    noGuestResponses: string;
  };
  activity: {
    replyError: string;
    emptyListings: string;
    emptyFilteredListings: string;
    defaultRejectionReason: string;
    emptyRsvp: string;
    emptyFilteredRsvp: string;
    inboxHeading: string;
    yourReplyLabel: string;
    replyPlaceholder: string;
    replyAndShare: string;
    replyOnly: string;
    decline: string;
    sentRequestsHeading: string;
    reminderHint: string;
    signInNotificationsHint: string;
    emptyNotifications: string;
    contactNotifPrefix: string;
    directMessageFallback: string;
    repostButton: string;
  };
  report: {
    spamLabel: string;
    spamDesc: string;
    wrongInfoLabel: string;
    wrongInfoDesc: string;
    objectionableLabel: string;
    objectionableDesc: string;
    otherLabel: string;
    otherDesc: string;
    submitError: string;
    submittedTitle: string;
    submittedAutoReview: string;
    submittedThanks: string;
    signInPrompt: string;
    signInButton: string;
    reasonLabel: string;
    autoReviewToast: string;
  };
  profileUi: {
    enterPasswordError: string;
    typeDeleteError: string;
    shareAppText: string;
    appLinkCopied: string;
    donateHelpSubtitle: string;
    shareWithCommunity: string;
    deleteAccountWarning: string;
    enterPasswordLabel: string;
    enterPasswordPlaceholder: string;
    confirmDeleteInstructionPrefix: string;
    confirmDeleteInstructionSuffix: string;
    namePlaceholder: string;
    onlyVisibleToYou: string;
    homeDefaultLabel: string;
    optionalParen: string;
    noneOption: string;
    homeDefaultHint: string;
    urduRtlNote: string;
    wrongCredentials: string;
    passwordMismatch: string;
    browseWithoutLogin: string;
    wrongCurrentPassword: string;
    tooManyAttempts: string;
    reloginToDelete: string;
    googleVerifyCancelled: string;
    gpsUnavailable: string;
    gpsDetectFailed: string;
    noCityFound: string;
    donateSubtitle: string;
    donateScreenshotHint: string;
  };
  commonMisc: {
    offlineBanner: string;
    calendarFileDownloaded: string;
    imageSaved: string;
    imageSaveFailed: string;
    saveImage: string;
    deleteFailed: string;
    yearsSuffix: string;
    parentPrefix: string;
    moonNoteEmpty: string;
    tapToViewDate: string;
    mourningGroup: string;
    celebrationGroup: string;
    communityBrands: string;
    togetherWithZuhr: string;
    zuhrAndAsrCombined: string;
    uploadLargerClearPhoto: string;
    createInteqalTitle: string;
    editInteqalTitle: string;
    installButton: string;
    closeButton: string;
    safariHintPrefix: string;
    safariHintSteps: string;
    androidHintAddHome: string;
    reminderInTwoHours: string;
    reminderInMinutes: string;
    reminderStartingSoon: string;
    sharePrivatePrefix: string;
    verifiedApprovedToast: string;
    eventPublishedAdminToast: string;
    eventPendingVerifiedToast: string;
    inteqalAutoApprovedToast: string;
    reportSignInRequired: string;
    reportAlreadySubmitted: string;
    reportUnavailable: string;
    verifiedGrantedNotif: string;
    verifiedRevokedNotif: string;
    contactReqSignIn: string;
    contactReqOwnListing: string;
    contactReqNameRequired: string;
    contactReqMsgRequired: string;
    contactReqNotifTitlePrefix: string;
    contactReqMissingNumber: string;
    contactReplySharedDefault: string;
    contactReplyDeclinedDefault: string;
    contactReplyAckDefault: string;
    contactReplyNotifTitlePrefix: string;
    contactReplySharedNotifBody: string;
    contactReplyGenericNotifBody: string;
    inviteOnlyPrivateError: string;
    rejectedCannotPrivateError: string;
    visitWebsite: string;
    loadingEventForEdit: string;
    inteqalUpdatedActiveToast: string;
    inteqalUpdatedExpiredToast: string;
    profileMyActivity: string;
    profileMyActivitySubtitle: string;
    profileRejectedBadge: string;
    profileLanguageDisplay: string;
    profileDonate: string;
    profileShareApp: string;
    profileHelpAbout: string;
    profileHelpSubtitle: string;
    profileSignOutSubtitle: string;
    profileDeletePermanentSubtitle: string;
    venueNameOptionalLabel: string;
    additionalInfoTitle: string;
    additionalNotesOptionalLabel: string;
    listingSubmissionStatusTitle: string;
  };
  adminUi: {
    todaysEventsLabel: string;
    todaysEventsSub: string;
    todaysReportsLabel: string;
    privateEventsTitle: string;
    privateEventsEmpty: string;
    bannerDesktopHint: string;
    moonSightingPlaceholder: string;
    categoryRecropNotice: string;
    faceGuideCenter: string;
  };
}

export const EXTRA_TRANSLATIONS: Record<LanguageCode, ExtraTranslationSections> = {
  en: {
    eventForm: {
      dailyLimitReached: "Today's limit has been reached. Please try again tomorrow.",
      dailyLimitBadge: "Today's limit: {count}/{max} listings",
      draftRestored: 'Your last saved draft has been restored.',
      draftDiscarded: 'Draft discarded.',
      autoSaveOn: 'Auto-save is on — your form saves automatically.',
      discardDraft: 'Discard draft',
      categoryChangedRecrop: 'Photo aspect ratio changed after switching category. Please crop again.',
      errTitleRequired: 'Event title is required (at least 3 characters).',
      errStartTimeRequired: 'Event start time is required.',
      errContactRequired: 'Please enter a valid contact number (at least 6 digits).',
      errLocationRequired: 'Venue location (Google Maps / GPS) and city are required.',
      privateLiveBadge: 'Private Event · Live',
      privateLiveTitle: 'Your Private Event is live!',
      privateLiveDesc: 'This event will not appear on Home, Search, or Calendar. Only invited guests with your private link can view it after signing in.',
      publicLiveTitle: 'Event submitted and live!',
      publicLiveAdminDesc: 'Your admin submission has been approved and is now live for everyone.',
      publicLiveVerifiedDesc: 'Verified Organizer — your event has been auto-approved and is now live.',
      pendingTitle: 'Event submitted for approval!',
      pendingDescPrefix: 'Your listing is currently in ',
      pendingWord: 'Pending',
      pendingDescSuffix: ' status. It will go live and be visible to everyone once approved.',
      privateInviteText: '{name} has invited you to a private event.',
      viewMyListings: 'View My Listings',
      stepCategoryHeading: '1. Choose Category and Subcategory',
      selectCategoryPlaceholder: '-- Select Category --',
      customSubcategoryPlaceholder: "e.g. Soyem, Dasva, Bisva, Qurani Khwani (shows 'Other' if left blank)",
      nextStepLabel: 'Next step:',
      photoUploadLabel: 'Photo Upload',
      nextStepFatehaDesc: 'For Esal E Sawab, a 3:4 portrait photo is used (Optional).',
      nextStepLandscapeDesc: 'For this category, a 16:9 landscape photo is used (Optional).',
      photoRatioPortraitNote: 'Photo uses a 3:4 portrait ratio',
      photoRatioLandscapeNote: 'Photo uses a 16:9 landscape ratio',
      recropPhoto: 'Crop Again',
      faceGuideCenter: 'Keep face centered in frame',
      deceasedPhotoUploadLabel: 'Deceased Photo (3:4 Portrait · WebP < 150 KB)',
      repeatWeeklyLabel: 'Repeat Weekly',
      repeatWeeklyHint: 'After this event ends, a new event will be created automatically for next week (+7 days).',
      visibilityPublicLabel: 'Public Event',
      visibilityPublicDesc: 'Visible to everyone; goes live after admin approval.',
      visibilityPrivateLabel: 'Private Event',
      visibilityPrivateDesc: 'Visible only to invited guests. Goes live immediately upon submit.',
      privateToPublicNote: 'Switching from Private to Public moves the event to Pending for admin approval. The old private invite link will stop working.',
      deceasedFallback: 'Deceased',
      visibilitySwitchPendingNote: 'Switching to Public will move this listing to Pending for admin approval.',
      privateInstantLiveLabel: 'Private Event · Goes Live Instantly',
      privateInstantLiveNote: 'No admin approval needed — a unique invite link is created on submit. Counts toward the daily limit of {max} listings.',
      verifiedOrganizerNote: 'No payment required. With your Verified Organizer badge, this listing enters the Pending approval queue (daily limit: {max}/day).',
      freeListingNote: 'All listings are currently free. Your event will go live after admin approval.',
    },
    inteqalForm: {
      dailyLimitReached: "Today's limit has been reached. Please try again tomorrow.",
      dailyLimitBadge: "Today's limit: {count}/{max} listings",
      deceasedPhotoLabel: 'Deceased Photo',
      deceasedFallback: 'Deceased',
      parentFallback: 'Parent Name',
      categoryChangedRecrop: 'Photo aspect ratio changed after switching category. Please crop again.',
      photoRequiredError: 'A 3:4 portrait photo of the deceased is required for an Inteqal listing.',
      liveTitle: 'Inteqal Announcement Is Live',
      liveDesc: 'With your Verified Organizer status, this Inteqal announcement was auto-approved and is now live.',
      viewInteqalSection: 'View Inteqal Section',
      submittedTitle: 'Inteqal Announcement Submitted',
      submittedDescPrefix: 'Your Inteqal announcement has been sent to the ',
      urgentPendingQueue: 'Urgent Pending Approvals',
      submittedDescSuffix: ' queue. It will go live immediately after approval.',
      viewMyListings: 'View My Listings',
      stepCategoryHeading: '1. Choose Category',
      nextStepDescPrefix: 'Next step is ',
      photoRatioBold: 'a 3:4 portrait photo',
      requiredParen: '(Required)',
      portraitRequiredTag: '3:4 Portrait · Required',
      photoRatioTitle: 'Photo uses a 3:4 portrait ratio',
      photoSpecsHint: '600 × 800 px · WebP · under 150 KB · Required for Inteqal',
      recropPhoto: 'Crop Again',
      faceGuideCenter: 'Keep face centered in frame',
      parentPlaceholder: "Father's or mother's full name",
      liveFor24hAfterJanaza: 'Live for 24 hours after Namaz-e-Janaza',
      legacyTwoWheeler: 'Two-Wheeler (Legacy setting)',
      legacyTwoAndFourWheeler: 'Two & Four-Wheeler (Legacy setting)',
      verifiedSubmissionNote: 'With your Verified Organizer badge, this Inteqal listing goes to Pending review (max {max}/day) and goes live once approved by an admin.',
      freeUrgentNote: 'All Inteqal listings are currently free and sent to the Urgent Pending queue.',
      urgentPendingNote: 'Inteqal announcements are routed to the Urgent Pending queue and go live after approval.',
      namazEWehshatNote: 'Please recite Namaz-e-Wehshat and Surah Fatiha on the first night after Tadfeen.',
      janazaTimeRequiredError: 'Please specify the Namaz-e-Janaza time.',
      invalidBurialScheduleError: 'Please enter a valid burial date and Namaz-e-Janaza time.',
      graveyardLocationRequiredError: 'Please search and select the Qabristan location on Google Maps or tap Auto Locate (GPS), and confirm the Qabristan name.',
      applicantDetailsRequiredError: 'Please enter a valid applicant name and contact number.',
      applicantRelationRequiredError: 'Please specify the applicant relation with the deceased person.',
      parkingOptionalLabel: 'Parking (Optional)',
      parkingSelectOption: 'Select Parking (Optional)',
      parkingAvailableOption: 'Available',
      parkingLimitedOption: 'Limited',
      parkingNotAvailableOption: 'Not available',
      parkingNoteOptionalLabel: 'Parking Note (Optional)',
      parkingNotePlaceholder: 'e.g. 2-wheeler space near gate',
      applicantSectionTitle: 'Applicant Details & Contact Privacy',
      applicantNamePlaceholder: 'Your full name',
      cardPreviewTitle: 'Card Preview',
      updateInteqalHeading: 'Update Inteqal Announcement',
      directAdminPublishHeading: 'Direct Admin Publishing',
      graveyardPlaceholder: 'e.g. Rahmatabad Qabristan / Khoja Qabristan',
      parentFullNameLabel: 'Father / Mother\'s Full Name',
      photoSpecsShortHint: '3:4 passport portrait (600 × 800 px) · WebP · < 150 KB',
    },
    contactPrivacy: {
      hiddenLabel: 'Hidden',
      hiddenSubtitle: 'Number is hidden on cards and detail pages. People can reach out using Contact.',
      yesAttendeesLabel: 'Only Yes Attendees',
      yesAttendeesSubtitleEvent: 'Only signed-in users who tapped "Yes" on this event can view the contact number.',
      yesAttendeesSubtitleInteqal: 'Only users who tapped Yes/Confirm can view the number; others can use Contact.',
      publicLabel: 'Visible to Everyone',
      publicSubtitle: 'All signed-in users can view this contact number.',
      questionLabel: 'Who can view the contact number?',
      defaultBadge: 'Default',
      publicWarningTitle: 'This number will be visible to all signed-in users.',
      publicWarningWomenBoth: 'For privacy at Women or Both events, choosing "Hidden" or "Only Yes Attendees" is recommended.',
      modalTitle: 'Contact',
      modalIntro: 'This phone number is hidden for privacy. You can send a message request here; the organizer can reply and share the number inside the app.',
      previousRequests: 'Your previous requests',
      repliedBadge: 'Replied',
      notSharedBadge: 'Not shared',
      waitingReplyBadge: 'Waiting for reply',
      yourMessageLabel: 'Your message:',
      organizerReplyLabel: 'Organizer reply:',
      signInPrompt: 'Please sign in to send a contact request.',
      signInButton: 'Sign In',
      requestSentTitle: 'Request sent',
      requestSentDesc: 'The organizer has been notified of your request. Any reply or shared number will appear in Profile > My Activity.',
      yourNameLabel: 'Your Name',
      yourNamePlaceholder: 'Enter your name',
      shortMessageLabel: 'Short Message',
      shortMessagePlaceholder: 'e.g. Assalam Alaikum, I would like details about the venue or timing.',
      organizerCanReplyNote: 'The organizer can reply inside the app',
      sending: 'Sending...',
      sendRequest: 'Send Request',
      sendError: 'Could not send message request. Please try again.',
      contactButton: 'Contact',
      noNumberSaved: 'No number saved',
      tapYesToViewNumber: 'Tap {yes} to view the phone number.',
      signInToViewNumber: 'Sign in to view the phone number.',
      hiddenForPrivacy: 'Phone number is hidden for privacy.',
      sharedByOrganizer: 'Shared by organizer',
      sharedByFamily: 'Shared by family',
      privacyUpdateTitle: 'Contact Number Privacy Update',
      privacyUpdateBody: 'For your safety, phone numbers on your older listings have been set to "Hidden" by default. You can change this anytime by editing your listing.',
      viewListings: 'View Listings',
      gotIt: 'Got it',
      legacyNoticeBannerPrefix: 'Phone numbers on older listings have been set to ',
      legacyNoticeBannerSuffix: ' by default. You can edit any listing to change this setting.',
    },
    privateInvite: {
      badge: 'Private Event',
      privateBadgeFull: 'Private Event',
      verifying: 'Verifying Private Event...',
      loginRequiredTitle: 'Sign in required to open this link',
      loginRequiredDesc: 'This is a private event for invited guests only. Please sign in to view the event details.',
      backToHome: 'Back to Home',
      invalidTitle: 'Invite Link Unavailable',
      invalidDefaultError: 'This private invite link has been disabled or is invalid.',
      linkEnabledToast: 'Invite link has been re-enabled.',
      linkDisabledToast: 'Invite link disabled. New visitors can no longer open this event with this link.',
      linkRegeneratedToast: 'A new private invite link has been generated. The old link will no longer work.',
      switchedToPublicToast: 'Event sent to Pending approval to become Public.',
      switchedToPrivateToast: 'Event is now Private and live.',
      controlsTitle: 'Private Event · Invite Controls',
      inviteGreeting: '{name} has invited you to a private event.',
      linkPausedNote: 'The invite link is currently paused. Enable it or generate a new link to invite guests.',
      regenerateLink: 'Generate new link',
      regenerateNote: 'Generating a new link or disabling the link immediately invalidates the old link.',
      visibilityPrefix: 'Visibility:',
      publicOptionLabel: 'Public Event',
      privateOptionLabel: 'Private Event',
      switchToPublicHint: 'Switching to Public sends this event to Pending review before going live.',
      switchToPrivateHint: 'Switching to Private removes it from the public feed and search; only invited guests can view it.',
      makePublicButton: 'Make Public',
      makePrivateButton: 'Make Private',
      updating: 'Updating...',
      confirmPublicBody: 'Are you sure you want to make this private event public? It will move to Pending review and go live after admin approval.',
      confirmPublicButton: 'Yes, make Public',
      statusHidden: 'Private Event · Hidden',
      statusPending: 'Private Event · Pending',
      statusRejected: 'Private Event · Rejected',
      statusLive: 'Private Event · Live',
      statusPast: 'Private Event · {past}',
      onlyVisibleToYou: 'Visible only to you',
      noGuestResponses: 'No guest responses yet.',
    },
    activity: {
      replyError: 'Could not send reply. Please try again.',
      emptyListings: 'You have not added any listings yet.',
      emptyFilteredListings: 'No {filter} listings found.',
      defaultRejectionReason: 'Listing did not meet admin guidelines.',
      emptyRsvp: 'You have not responded Yes, Maybe, or No to any event yet.',
      emptyFilteredRsvp: 'No events match this filter.',
      inboxHeading: 'Contact Requests Inbox',
      yourReplyLabel: 'Your reply:',
      replyPlaceholder: 'Write a short reply (optional)...',
      replyAndShare: 'Reply & Share Number',
      replyOnly: 'Reply Only',
      decline: 'Decline',
      sentRequestsHeading: 'Your Sent Requests',
      reminderHint: 'Selecting Yes or Maybe sends a reminder 2 hours before the event starts.',
      signInNotificationsHint: 'Sign in to sync your account alerts.',
      emptyNotifications: 'No notifications yet.',
      contactNotifPrefix: 'Contact',
      directMessageFallback: 'Direct Message',
      repostButton: 'Repost',
    },
    report: {
      spamLabel: 'Spam',
      spamDesc: 'Fake listing, promotion, or repeated spam',
      wrongInfoLabel: 'Wrong Information',
      wrongInfoDesc: 'Incorrect date, time, venue, or name details',
      objectionableLabel: 'Objectionable Content',
      objectionableDesc: 'Inappropriate photo, wording, or harmful content',
      otherLabel: 'Other',
      otherDesc: 'Another reason (add details below)',
      submitError: 'Could not submit report. Please try again.',
      submittedTitle: 'Report submitted',
      submittedAutoReview: 'After 3 or more reports, this listing has been automatically moved to Admin review.',
      submittedThanks: 'Thank you. Our admin team will review this report.',
      signInPrompt: 'Please sign in to report a listing.',
      signInButton: 'Sign In',
      reasonLabel: 'Reason for reporting *',
      autoReviewToast: 'Thank you. After 3 reports, this listing has been sent to Admin review.',
    },
    profileUi: {
      enterPasswordError: 'Please enter your current password to delete your account.',
      typeDeleteError: 'Please type DELETE in the box below to confirm.',
      shareAppText: 'Shia Updates — Majlis, Jashan, Inteqal, Namaz timings, and Shia Hijri Calendar in one place.\n{url}',
      appLinkCopied: 'App link copied.',
      donateHelpSubtitle: 'Help keep this app running',
      shareWithCommunity: 'Share with friends and community',
      deleteAccountWarning: 'Deleting your account will permanently remove your profile data and login access. This action cannot be undone.',
      enterPasswordLabel: 'Enter password *',
      enterPasswordPlaceholder: 'Enter your current password',
      confirmDeleteInstructionPrefix: 'Type ',
      confirmDeleteInstructionSuffix: ' to confirm *',
      namePlaceholder: 'Enter your name',
      onlyVisibleToYou: 'Visible only to you',
      homeDefaultLabel: 'Show first on Home',
      optionalParen: '(Optional)',
      noneOption: 'None',
      homeDefaultHint: 'When "None" is selected, all events appear first on Home.',
      urduRtlNote: 'Selecting Urdu switches the entire app to RTL layout.',
      wrongCredentials: 'Incorrect email or password.',
      passwordMismatch: 'Password and Confirm Password do not match.',
      browseWithoutLogin: 'Browse events without signing in',
      wrongCurrentPassword: 'Incorrect password. Please enter the right password.',
      tooManyAttempts: 'Too many attempts. Please try again shortly.',
      reloginToDelete: 'For security, please sign in again before deleting your account.',
      googleVerifyCancelled: 'Google verification was cancelled.',
      gpsUnavailable: 'GPS is not available in this browser. Please select a city below.',
      gpsDetectFailed: 'Could not detect your current GPS location. Please select a city manually.',
      noCityFound: 'No city found.',
      donateSubtitle: 'Help keep this app running.',
      donateScreenshotHint: 'After donating, you may optionally share the payment screenshot with the admin.',
    },
    commonMisc: {
      offlineBanner: 'You are offline — showing saved data',
      calendarFileDownloaded: 'Calendar file downloaded.',
      imageSaved: 'Image saved.',
      imageSaveFailed: 'Could not save image.',
      saveImage: 'Save image',
      deleteFailed: 'Could not delete listing. Please try again.',
      yearsSuffix: 'yrs',
      parentPrefix: 'Parent',
      moonNoteEmpty: 'Note: No separate moon-sighting note recorded.',
      tapToViewDate: 'Tap to view date',
      mourningGroup: 'Mourning',
      celebrationGroup: 'Celebration',
      communityBrands: 'Community Brands',
      togetherWithZuhr: 'Combined with Zuhr',
      zuhrAndAsrCombined: 'Zuhr & Asr combined',
      uploadLargerClearPhoto: 'Please upload a clearer, higher-resolution photo.',
      createInteqalTitle: 'Post Inteqal',
      editInteqalTitle: 'Edit Inteqal',
      installButton: 'Install',
      closeButton: 'Close',
      safariHintPrefix: 'In Safari',
      safariHintSteps: 'Tap Share and select “Add to Home Screen”.',
      androidHintAddHome: 'Select “Add to Home screen”.',
      reminderInTwoHours: 'starts in about 2 hours',
      reminderInMinutes: 'starts in {minutes} minutes',
      reminderStartingSoon: 'is starting soon',
      sharePrivatePrefix: 'Private Event',
      verifiedApprovedToast: 'Verified Organizer: Inteqal announcement was auto-approved and is now live!',
      eventPublishedAdminToast: 'Admin listing published and live!',
      eventPendingVerifiedToast: 'Verified Organizer: Your event has been submitted for Pending approval.',
      inteqalAutoApprovedToast: 'Verified Organizer: Inteqal announcement was auto-approved and is now live!',
      reportSignInRequired: 'Please sign in before submitting a report.',
      reportAlreadySubmitted: 'You have already reported this listing.',
      reportUnavailable: 'This listing is not available for reporting.',
      verifiedGrantedNotif: 'An admin has marked you as a Verified Organizer. Your listings (max 3/day) will now be auto-approved.',
      verifiedRevokedNotif: 'An admin has removed your Verified Organizer status. Future listings will require approval before going live.',
      contactReqSignIn: 'Please sign in before sending a contact request.',
      contactReqOwnListing: 'You cannot send a contact request to your own listing.',
      contactReqNameRequired: 'Please enter your name.',
      contactReqMsgRequired: 'Please write a short message (at least 2 characters).',
      contactReqNotifTitlePrefix: 'New Contact Request',
      contactReqMissingNumber: 'No contact number found for this listing; please save a valid number in Edit Listing first.',
      contactReplySharedDefault: 'You can now contact the organizer using the shared number.',
      contactReplyDeclinedDefault: 'The number cannot be shared right now.',
      contactReplyAckDefault: 'Your message has been received.',
      contactReplyNotifTitlePrefix: 'Contact Reply',
      contactReplySharedNotifBody: 'The organizer shared their contact number in the app. Check Profile > My Activity.',
      contactReplyGenericNotifBody: 'The organizer replied to your contact request.',
      inviteOnlyPrivateError: 'Invite links are only available for Private events.',
      rejectedCannotPrivateError: 'A rejected listing cannot be switched to Private.',
      visitWebsite: 'Visit Website',
      loadingEventForEdit: 'Loading event for editing...',
      inteqalUpdatedActiveToast: 'Inteqal updated and publicly active until 24 hours after Namaz-e-Janaza.',
      inteqalUpdatedExpiredToast: 'Inteqal updated. Because its Namaz-e-Janaza + 24h window has elapsed, it remains visible only in My Events.',
      profileMyActivity: 'My Activity',
      profileMyActivitySubtitle: 'My Events, Interested & Notifications',
      profileRejectedBadge: 'Rejected',
      profileLanguageDisplay: 'Language & Display',
      profileDonate: 'Donate',
      profileShareApp: 'Share this app',
      profileHelpAbout: 'Help & About',
      profileHelpSubtitle: 'Privacy Policy, Terms, Contact',
      profileSignOutSubtitle: 'Sign out of your account',
      profileDeletePermanentSubtitle: 'Permanent account deletion',
      venueNameOptionalLabel: 'Venue Name (Optional)',
      additionalInfoTitle: 'Additional Information',
      additionalNotesOptionalLabel: 'Additional Notes (Optional)',
      listingSubmissionStatusTitle: 'Listing Submission & Status',
    },
    adminUi: {
      todaysEventsLabel: "Today's events",
      todaysEventsSub: 'Live and scheduled events today',
      todaysReportsLabel: "Today's reports",
      privateEventsTitle: 'Private Events',
      privateEventsEmpty: 'There are no private events yet.',
      bannerDesktopHint: 'Optional 2:1 landscape crop. If left blank, the 1:1 mobile image will be center-cropped.',
      moonSightingPlaceholder: 'e.g. Crescent sighted in Mumbai on the 14th',
      categoryRecropNotice: 'Photo selected. Choose a Category below — the cropper will open with the right aspect ratio.',
      faceGuideCenter: 'Keep face centered in frame',
    },
  },
  hinglish: {
    eventForm: {
      dailyLimitReached: 'Aaj ki limit poori ho gayi, kal try karein.',
      dailyLimitBadge: 'Aaj ki limit: {count}/{max} listings',
      draftRestored: 'Pichhla saved draft restore ho gaya hai.',
      draftDiscarded: 'Draft discard kar diya gaya hai.',
      autoSaveOn: 'Auto-save on — aapka form automatically save hota rahega.',
      discardDraft: 'Draft discard karein',
      categoryChangedRecrop: 'Category badalne se photo ka ratio badla hai, dobara crop karein.',
      errTitleRequired: 'Event Title zaroori hai (kam se kam 3 letters).',
      errStartTimeRequired: 'Event Start Time zaroori hai.',
      errContactRequired: 'Valid Contact Number darj karein (kam se kam 6 digits).',
      errLocationRequired: 'Venue location (Google Maps / GPS) aur City zaroori hai.',
      privateLiveBadge: 'Khaas Dawat (Private) · Live',
      privateLiveTitle: 'Khaas Dawat Turant Live ho gayi!',
      privateLiveDesc: 'Ye event Home, Search ya Calendar mein nahi dikhega. Sirf invited log aapke private link se (login karne ke baad) dekh sakenge.',
      publicLiveTitle: 'Event Submit aur Live ho gaya!',
      publicLiveAdminDesc: 'Admin submission seedha approve hokar live ho gayi hai aur sabko dikhai de rahi hai.',
      publicLiveVerifiedDesc: 'Verified Organizer — Aapka event submit hote hi auto-approve hokar live ho gaya hai!',
      pendingTitle: 'Event Approval ke liye Submit ho gaya!',
      pendingDescPrefix: 'Aapki listing abhi ',
      pendingWord: 'Pending',
      pendingDescSuffix: ' status mein hai. Approval ke baad event live hoga aur sabko dikhne lagega.',
      privateInviteText: '{name} ne aapko khaas dawat di hai.',
      viewMyListings: 'My Listings dekhein',
      stepCategoryHeading: '1. Category aur Subcategory Chunein',
      selectCategoryPlaceholder: '-- Category Chunein --',
      customSubcategoryPlaceholder: "e.g. Soyem, Dasva, Bisva, Qurani Khwani (khali chhodne par 'Other' dikhega)",
      nextStepLabel: 'Agla step',
      photoUploadLabel: 'Photo Upload',
      nextStepFatehaDesc: 'Esal E Sawab ke liye Photo 3:4 (passport jaisi) rahegi (Optional).',
      nextStepLandscapeDesc: 'Is category ke liye Photo 16:9 (landscape) rahegi (Optional).',
      photoRatioPortraitNote: 'Photo 3:4 (passport jaisi) rahegi',
      photoRatioLandscapeNote: 'Photo 16:9 (landscape) rahegi',
      recropPhoto: 'Dobara Crop Karein',
      faceGuideCenter: 'Chehra frame ke beech mein rakhein',
      deceasedPhotoUploadLabel: 'Marhoom / Marhooma Photo (3:4 Portrait · WebP < 150 KB)',
      repeatWeeklyLabel: 'Har hafte dohraein (Repeat Weekly)',
      repeatWeeklyHint: 'Event khatam hone ke baad agle hafte ki date (+7 days) par naya event apne aap ban jayega.',
      visibilityPublicLabel: 'Aam Dawat (Public)',
      visibilityPublicDesc: 'Sabko dikhe, admin approval ke baad live.',
      visibilityPrivateLabel: 'Khaas Dawat (Private)',
      visibilityPrivateDesc: 'Sirf invited logon ko dikhe. Submit hote hi turant live.',
      privateToPublicNote: 'Private se Public karne par event Pending mein jayega aur Admin approval ke baad hi sabko dikhega. Purana private invite link band ho jayega.',
      deceasedFallback: 'Marhoom / Marhooma',
      visibilitySwitchPendingNote: 'Public karne par ye listing Admin approval ke liye Pending mein jayegi.',
      privateInstantLiveLabel: 'Khaas Dawat (Private) · Turant Live',
      privateInstantLiveNote: 'Admin approval ki zaroorat nahi — submit hote hi unique invite link banega. Rozana max {max} listings limit mein count hogi.',
      verifiedOrganizerNote: 'No payment required. Verified Organizer badge ke saath aapki listing Admin approval ke liye Pending queue mein jayegi (aaj ki limit: {max}/day).',
      freeListingNote: 'Abhi sabhi listings bilkul free hain. Submit karne ke baad Admin approval ke baad live hogi.',
    },
    inteqalForm: {
      dailyLimitReached: 'Aaj ki limit poori ho gayi, kal try karein.',
      dailyLimitBadge: 'Aaj ki limit: {count}/{max} listings',
      deceasedPhotoLabel: 'Marhoom / Marhooma Photo',
      deceasedFallback: 'Marhoom / Marhooma',
      parentFallback: 'Walid / Walida',
      categoryChangedRecrop: 'Category badalne se photo ka ratio badla hai, dobara crop karein.',
      photoRequiredError: 'Inteqal listing ke liye Marhoom / Marhooma ki 3:4 portrait photo zaroori hai.',
      liveTitle: 'Inteqal Announcement Live ho gaya',
      liveDesc: 'Verified Organizer status ke saath yeh Inteqal ittilaa auto-approve hokar seedha live ho gayi hai.',
      viewInteqalSection: 'Inteqal Section dekhein',
      submittedTitle: 'Inteqal Announcement Submit ho gaya',
      submittedDescPrefix: 'Aapki Inteqal ittilaa ',
      urgentPendingQueue: 'Urgent Pending Approvals',
      submittedDescSuffix: ' queue mein bhej di gayi hai. Approval ke foran baad yeh live dikhai degi.',
      viewMyListings: 'My Listings dekhein',
      stepCategoryHeading: '1. Category Chunein',
      nextStepDescPrefix: 'Agla step Photo Upload hai: Inteqal ke liye ',
      photoRatioBold: 'Photo 3:4 (passport jaisi) rahegi',
      requiredParen: '(Zaroori)',
      portraitRequiredTag: '3:4 Portrait · Zaroori',
      photoRatioTitle: 'Photo 3:4 (passport jaisi) rahegi',
      photoSpecsHint: '600 × 800 px · WebP · 150 KB se kam · Inteqal ke liye zaroori',
      recropPhoto: 'Dobara Crop Karein',
      faceGuideCenter: 'Chehra frame ke beech mein rakhein',
      parentPlaceholder: 'Walid ya Walida ka poora naam',
      liveFor24hAfterJanaza: 'Namaz-e-Janaza ke 24 ghante baad tak live',
      legacyTwoWheeler: 'Two-Wheeler (Purani setting)',
      legacyTwoAndFourWheeler: 'Two & Four-Wheeler (Purani setting)',
      verifiedSubmissionNote: 'Verified Organizer badge ke saath aapki Inteqal listing Pending review mein jayegi (rozana max {max} listings). Admin approval ke baad yeh live hogi.',
      freeUrgentNote: 'Abhi sabhi Inteqal listings bilkul free hain. Urgent priority ke saath Pending queue mein bheja jayega.',
      urgentPendingNote: 'Inteqal announcements ko Urgent priority ke saath Pending queue mein bheja jata hai. Approval ke baad yeh live ho jayega.',
      namazEWehshatNote: 'Tadfeen ki pehli raat Namaz-e-Wehshat aur Surah Fatiha ki guzarish hai.',
      janazaTimeRequiredError: 'Baraye meherbani Namaz-e-Janaza ka waqt likhein.',
      invalidBurialScheduleError: 'Baraye meherbani sahi Tadfeen ki tarikh aur Namaz-e-Janaza ka waqt daalein.',
      graveyardLocationRequiredError: 'Google Maps par Qabristan ki location select karein ya Auto Locate (GPS) tap karein, aur Qabristan ka naam confirm karein.',
      applicantDetailsRequiredError: 'Baraye meherbani applicant ka sahi naam aur contact number daalein.',
      applicantRelationRequiredError: 'Baraye meherbani marhoom/marhooma ke saath apna rishta likhein.',
      parkingOptionalLabel: 'Parking (Optional)',
      parkingSelectOption: 'Parking Chunein (Optional)',
      parkingAvailableOption: 'Available',
      parkingLimitedOption: 'Limited',
      parkingNotAvailableOption: 'Available nahi',
      parkingNoteOptionalLabel: 'Parking Note (Optional)',
      parkingNotePlaceholder: 'Masalan: Gate ke paas 2-wheeler parking',
      applicantSectionTitle: 'Applicant Details aur Contact Privacy',
      applicantNamePlaceholder: 'Aapka poora naam',
      cardPreviewTitle: 'Card Preview',
      updateInteqalHeading: 'Inteqal Announcement Update Karein',
      directAdminPublishHeading: 'Seedha Admin Publishing',
      graveyardPlaceholder: 'Masalan: Rahmatabad Qabristan / Khoja Qabristan',
      parentFullNameLabel: 'Walid / Walida ka Poora Naam',
      photoSpecsShortHint: '3:4 passport portrait (600 × 800 px) · WebP · < 150 KB',
    },
    contactPrivacy: {
      hiddenLabel: 'Chhupa hua',
      hiddenSubtitle: 'Number card aur detail page par nahi dikhega. Log "Sampark karein" se message bhej sakenge.',
      yesAttendeesLabel: 'Sirf Yes dabane walon ko',
      yesAttendeesSubtitleEvent: 'Sirf wahi login users number dekh sakenge jinhone is event par "Yes" dabaya ho.',
      yesAttendeesSubtitleInteqal: 'Sirf un users ko dikhega jinhone Yes/confirm kiya ho, baaki "Sampark karein" use karenge.',
      publicLabel: 'Sabko dikhe',
      publicSubtitle: 'Login kiye hue sabhi users contact number dekh sakenge.',
      questionLabel: 'Number kaun dekh sakta hai?',
      defaultBadge: 'Default',
      publicWarningTitle: 'Ye number sabhi users ko dikhega.',
      publicWarningWomenBoth: 'Women aur Both events mein suraksha ke liye "Chhupa hua" ya "Sirf Yes dabane walon ko" chunna behtar hai.',
      modalTitle: 'Sampark karein',
      modalIntro: 'Privacy ke liye phone number chhupa hua hai. Aap yahan message request bhej sakte hain; organizer jawab dekar app ke andar number share kar sakta hai.',
      previousRequests: 'Aapki pichhli requests',
      repliedBadge: 'Jawab mila',
      notSharedBadge: 'Share nahi kiya gaya',
      waitingReplyBadge: 'Organizer ke jawab ka intezar',
      yourMessageLabel: 'Aapka message:',
      organizerReplyLabel: 'Organizer jawab:',
      signInPrompt: 'Sampark request bhejne ke liye apna account login karein.',
      signInButton: 'Sign In Karein',
      requestSentTitle: 'Request bhej di gayi hai',
      requestSentDesc: 'Organizer ko aapki request aur naam ki notification mil gayi hai. Jawab aur shared number aapko Profile > My Activity mein dikhega.',
      yourNameLabel: 'Aapka Naam',
      yourNamePlaceholder: 'Apna naam likhein',
      shortMessageLabel: 'Chhota Message',
      shortMessagePlaceholder: 'Jaise: Assalam Alaikum, mujhe venue ya timing ke baare mein maloomat chahiye.',
      organizerCanReplyNote: 'Organizer app mein jawab de sakega',
      sending: 'Bheja ja raha hai...',
      sendRequest: 'Request Bhejein',
      sendError: 'Message request bhejne mein masla aaya. Dobara koshish karein.',
      contactButton: 'Sampark karein',
      noNumberSaved: 'Koi number save nahi',
      tapYesToViewNumber: 'Number dekhne ke liye {yes} dabayein.',
      signInToViewNumber: 'Number dekhne ke liye sign in karein.',
      hiddenForPrivacy: 'Privacy ke liye number chhupa hua hai.',
      sharedByOrganizer: 'Organizer dwara share kiya gaya',
      sharedByFamily: 'Family dwara share kiya gaya',
      privacyUpdateTitle: 'Contact Number Privacy Update',
      privacyUpdateBody: 'Hifazat ke liye aapki purani listings ke contact numbers ab default "Chhupa hua" kar diye gaye hain. Aap apni listing edit karke kabhi bhi ise badal sakte hain.',
      viewListings: 'Listings Dekhein',
      gotIt: 'Samajh gaya',
      legacyNoticeBannerPrefix: 'Purani listings ka contact number ab default ',
      legacyNoticeBannerSuffix: ' set kar diya gaya hai. Aap apni listing Edit karke ise badal sakte hain.',
    },
    privateInvite: {
      badge: 'Khaas Dawat',
      privateBadgeFull: 'Khaas Dawat (Private Event)',
      verifying: 'Khaas Dawat verify ho rahi hai...',
      loginRequiredTitle: 'Link kholne ke liye login zaroori hai',
      loginRequiredDesc: 'Yeh ek Khaas Dawat hai jo sirf invited mehmaano ke liye hai. Event ki tafseelat dekhne ke liye pehle apne account se login karein.',
      backToHome: 'Home par wapas jayein',
      invalidTitle: 'Invite Link Kaam Nahi Kar Raha',
      invalidDefaultError: 'Ye Khaas Dawat link band kar diya gaya hai ya valid nahi hai.',
      linkEnabledToast: 'Invite link phir se chalu ho gaya hai.',
      linkDisabledToast: 'Invite link band kar diya gaya hai. Ab naye log is link se open nahi kar sakenge.',
      linkRegeneratedToast: 'Naya private invite link ban gaya hai. Purana link ab kaam nahi karega.',
      switchedToPublicToast: 'Event ab Aam Dawat (Public) ke liye Pending approval mein bhej diya gaya hai.',
      switchedToPrivateToast: 'Event ab Khaas Dawat (Private) ban gaya hai aur live hai.',
      controlsTitle: 'Khaas Dawat · Invite Controls',
      inviteGreeting: '{name} ne aapko khaas dawat di hai.',
      linkPausedNote: 'Invite link abhi band hai. Mehmaano ko invite karne ke liye link chalu karein ya naya link banayein.',
      regenerateLink: 'Naya link banao',
      regenerateNote: 'Naya link banane ya link band karne par purana link turant kaam karna band kar deta hai.',
      visibilityPrefix: 'Visibility:',
      publicOptionLabel: 'Aam Dawat (Public)',
      privateOptionLabel: 'Khaas Dawat (Private)',
      switchToPublicHint: 'Public karne par event Pending mein jayega aur Admin approval ke baad live hoga.',
      switchToPrivateHint: 'Private karne par event public feed aur search se hat kar sirf invited logon ko dikhega.',
      makePublicButton: 'Aam Dawat (Public) banayein',
      makePrivateButton: 'Khaas Dawat (Private) banayein',
      updating: 'Updating...',
      confirmPublicBody: 'Kya aap is Khaas Dawat ko Aam Dawat (Public) karna chahte hain? Public karne par event Pending approval mein jayega aur Admin approval ke baad hi sabko dikhega.',
      confirmPublicButton: 'Haan, Public karein',
      statusHidden: 'Khaas Dawat · Hidden',
      statusPending: 'Khaas Dawat · Pending',
      statusRejected: 'Khaas Dawat · Rejected',
      statusLive: 'Khaas Dawat · Live',
      statusPast: 'Khaas Dawat · {past}',
      onlyVisibleToYou: 'Sirf aapko dikhta hai',
      noGuestResponses: 'Abhi tak kisi guest ka response nahi aaya hai.',
    },
    activity: {
      replyError: 'Jawab bhejne mein masla aaya.',
      emptyListings: 'Aapne abhi tak koi listing add nahi ki hai.',
      emptyFilteredListings: 'Koi {filter} listing nahi hai.',
      defaultRejectionReason: 'Listing admin guidelines ke mutabik nahi thi.',
      emptyRsvp: 'Aapne abhi tak kisi event par Yes, Maybe ya No nahi dabaya hai.',
      emptyFilteredRsvp: 'Is filter ke liye koi event nahi mila.',
      inboxHeading: 'Sampark Requests Inbox',
      yourReplyLabel: 'Aapka jawab:',
      replyPlaceholder: 'Apna chhota jawab likhein (optional)...',
      replyAndShare: 'Jawab dein & Number Share karein',
      replyOnly: 'Sirf Jawab dein',
      decline: 'Mana karein',
      sentRequestsHeading: 'Aapki Bheji Hui Requests',
      reminderHint: 'Yes ya Maybe karne par event shuru hone se 2 ghante pehle reminder aayega.',
      signInNotificationsHint: 'Account alerts sync karne ke liye sign in karein.',
      emptyNotifications: 'Abhi koi notification nahi hai.',
      contactNotifPrefix: 'Sampark',
      directMessageFallback: 'Direct Message',
      repostButton: 'Dobara post karein',
    },
    report: {
      spamLabel: 'Spam',
      spamDesc: 'Fake listing, promotion ya baar-baar aane wala spam',
      wrongInfoLabel: 'Galat jaankari',
      wrongInfoDesc: 'Date, waqt, jagah ya naam mein galat details',
      objectionableLabel: 'Aitraaz wali cheez',
      objectionableDesc: 'Na-munasib photo, lafz ya community ke khilaf content',
      otherLabel: 'Other',
      otherDesc: 'Koi aur wajah (neeche detail likhein)',
      submitError: 'Report submit nahi ho saka. Kripya dubara koshish karein.',
      submittedTitle: 'Report darj ho gaya',
      submittedAutoReview: '3 ya usse zyada reports aane par yeh listing automatically Admin review mein chali gayi hai.',
      submittedThanks: 'Shukriya. Admin team is report ka jaiza legi.',
      signInPrompt: 'Kisi listing ko report karne ke liye kripya apne account se sign in karein.',
      signInButton: 'Sign In Karein',
      reasonLabel: 'Report ki wajah chunein *',
      autoReviewToast: 'Shukriya. 3 reports hone ke baad ye listing Admin review mein bhej di gayi hai.',
    },
    profileUi: {
      enterPasswordError: 'Account delete karne ke liye apna current password darj karein.',
      typeDeleteError: 'Confirm karne ke liye neeche box mein DELETE type karein.',
      shareAppText: 'Shia Updates — Majlis, Jashan, Inteqal, Namaz timings aur Shia Hijri Calendar ek jagah.\n{url}',
      appLinkCopied: 'App link copy ho gaya hai.',
      donateHelpSubtitle: 'Is app ko chalaye rakhne mein madad karein',
      shareWithCommunity: 'Apne doston aur community ke saath share karein',
      deleteAccountWarning: 'Account delete karne par aapka profile data aur login access hamesha ke liye khatam ho jayega. Yeh action wapas nahi ho sakta.',
      enterPasswordLabel: 'Password darj karein *',
      enterPasswordPlaceholder: 'Apna current password likhein',
      confirmDeleteInstructionPrefix: 'Confirm karne ke liye ',
      confirmDeleteInstructionSuffix: ' type karein *',
      namePlaceholder: 'Apna naam likhein',
      onlyVisibleToYou: 'Sirf aapko dikhta hai',
      homeDefaultLabel: 'Home par shuru mein dikhao',
      optionalParen: '(Optional)',
      noneOption: 'Koi nahi',
      homeDefaultHint: '"Koi nahi" chune rehne par shuru mein sabhi events dikhte hain.',
      urduRtlNote: 'Urdu chunne par app poora RTL layout mein badal jata hai.',
      wrongCredentials: 'Email ya password galat hai',
      passwordMismatch: 'Password aur Confirm Password match nahi kar rahe.',
      browseWithoutLogin: 'Bina login ke events dekhein',
      wrongCurrentPassword: 'Galat password. Kripya sahi password darj karein.',
      tooManyAttempts: 'Bahut zyada koshish ki gayi. Thodi der baad dobara try karein.',
      reloginToDelete: 'Security ke liye dubara login karke account delete karein.',
      googleVerifyCancelled: 'Google verification cancel kar di gayi.',
      gpsUnavailable: 'Browser mein GPS available nahi hai. Neeche se city select karein.',
      gpsDetectFailed: 'Current GPS location detect nahi ho paya. City manually select karein.',
      noCityFound: 'Koi city nahi mili.',
      donateSubtitle: 'Is app ko chalaye rakhne mein madad karein.',
      donateScreenshotHint: 'Donation ke baad payment ka screenshot admin ko bhej sakte hain (optional).',
    },
    commonMisc: {
      offlineBanner: 'Internet nahi hai, purana data dikh raha hai',
      calendarFileDownloaded: 'Calendar file download ho gayi.',
      imageSaved: 'Image save ho gayi.',
      imageSaveFailed: 'Image save nahi ho saki.',
      saveImage: 'Image save karein',
      deleteFailed: 'Listing delete nahi ho saki. Dobara koshish karein.',
      yearsSuffix: 'Saal',
      parentPrefix: 'Walid/Walida',
      moonNoteEmpty: 'Note: Koi alag moon-sighting note darj nahi hai.',
      tapToViewDate: 'Tap karke date dekhein',
      mourningGroup: 'Mourning',
      celebrationGroup: 'Celebration',
      communityBrands: 'Community Brands',
      togetherWithZuhr: 'Zuhr ke saath',
      zuhrAndAsrCombined: 'Zuhr & Asr saath',
      uploadLargerClearPhoto: 'Saaf, badi photo upload karein',
      createInteqalTitle: 'Inteqal Post Karein',
      editInteqalTitle: 'Inteqal Edit Karein',
      installButton: 'Install karein',
      closeButton: 'Band karein',
      safariHintPrefix: 'Safari mein',
      safariHintSteps: 'Share par tap karein aur “Add to Home Screen” chunein.',
      androidHintAddHome: '“Add to Home screen” chunein.',
      reminderInTwoHours: 'lagbhag 2 ghante mein shuru hoga',
      reminderInMinutes: '{minutes} minute mein shuru hoga',
      reminderStartingSoon: 'abhi shuru hone wala hai',
      sharePrivatePrefix: 'Khaas Dawat',
      verifiedApprovedToast: 'Verified Organizer: Inteqal announcement auto-approve hokar live ho gaya!',
      eventPublishedAdminToast: 'Admin listing publish hokar live ho gayi!',
      eventPendingVerifiedToast: 'Verified Organizer: Aapka event Pending approval mein bhej diya gaya hai.',
      inteqalAutoApprovedToast: 'Verified Organizer: Inteqal announcement auto-approve hokar live ho gaya!',
      reportSignInRequired: 'Report submit karne ke liye pehle apna account sign in karein.',
      reportAlreadySubmitted: 'Aap is listing ko pehle hi report kar chuke hain.',
      reportUnavailable: 'Ye listing report karne ke liye uplabdh nahi hai.',
      verifiedGrantedNotif: 'Admin ne aapko Verified Organizer mark kiya hai. Ab aapki listings (max 3/day) auto-approve hokar live hongi.',
      verifiedRevokedNotif: 'Admin ne aapka Verified Organizer status hata diya hai. Aage se listings approval ke baad live hongi.',
      contactReqSignIn: 'Sampark request bhejne ke liye pehle login karein.',
      contactReqOwnListing: 'Aap apni hi listing par sampark request nahi bhej sakte.',
      contactReqNameRequired: 'Apna naam darj karein.',
      contactReqMsgRequired: 'Chhota sa message likhein (kam se kam 2 akshar).',
      contactReqNotifTitlePrefix: 'Nayi Sampark Request',
      contactReqMissingNumber: 'Listing ka contact number nahi mila; pehle listing Edit mein valid number save karein.',
      contactReplySharedDefault: 'Aap ab diye gaye number par sampark kar sakte hain.',
      contactReplyDeclinedDefault: 'Abhi number share nahi kiya ja sakta.',
      contactReplyAckDefault: 'Aapka message mil gaya hai.',
      contactReplyNotifTitlePrefix: 'Sampark Jawab',
      contactReplySharedNotifBody: 'Organizer ne aapki request par apna contact number app mein share kiya hai. Notifications/Inbox mein dekhein.',
      contactReplyGenericNotifBody: 'Organizer ne aapki sampark request par jawab diya hai.',
      inviteOnlyPrivateError: 'Invite links sirf Khaas Dawat (Private) events ke liye hain.',
      rejectedCannotPrivateError: 'Rejected listing ko Khaas Dawat (Private) nahi banaya ja sakta.',
      visitWebsite: 'Website Dekhein',
      loadingEventForEdit: 'Edit karne ke liye event load ho raha hai...',
      inteqalUpdatedActiveToast: 'Inteqal update ho gaya hai aur Namaz-e-Janaza ke 24 ghante baad tak public rahega.',
      inteqalUpdatedExpiredToast: 'Inteqal update ho gaya hai. Namaz-e-Janaza + 24 ghante ka waqt guzar chuka hai, isliye yeh sirf My Events mein dikhega.',
      profileMyActivity: 'Meri Activity',
      profileMyActivitySubtitle: 'My Events, Interested aur Notifications',
      profileRejectedBadge: 'Rejected',
      profileLanguageDisplay: 'Language & Display',
      profileDonate: 'Donate',
      profileShareApp: 'Yeh app share karein',
      profileHelpAbout: 'Help aur Jankari',
      profileHelpSubtitle: 'Privacy Policy, Terms, Contact',
      profileSignOutSubtitle: 'Apne account se sign out karein',
      profileDeletePermanentSubtitle: 'Account hamesha ke liye delete karein',
      venueNameOptionalLabel: 'Jagah ka Naam (Optional)',
      additionalInfoTitle: 'Aur Jankari',
      additionalNotesOptionalLabel: 'Extra Notes (Optional)',
      listingSubmissionStatusTitle: 'Listing Submission aur Status',
    },
    adminUi: {
      todaysEventsLabel: 'Aaj ke events',
      todaysEventsSub: 'Aaj ke live aur scheduled events',
      todaysReportsLabel: 'Aaj ki reports',
      privateEventsTitle: 'Private Events (Khaas Dawat)',
      privateEventsEmpty: 'Abhi koi private event (Khaas Dawat) nahi hai.',
      bannerDesktopHint: 'Optional 2:1 landscape crop. Agar khali chhodein to 1:1 mobile image center-crop hokar use hogi.',
      moonSightingPlaceholder: 'Chand Mumbai mein 14 tareekh ko dekha gaya',
      categoryRecropNotice: 'Photo select ho gayi hai. Ab neeche Category chunein — sahi ratio ke saath crop khul jayega.',
      faceGuideCenter: 'Chehra frame ke beech mein rakhein',
    },
  },
  hi: {
    eventForm: {
      dailyLimitReached: 'आज की सीमा पूरी हो गई है, कल फिर प्रयास करें।',
      dailyLimitBadge: 'आज की सीमा: {count}/{max} लिस्टिंग',
      draftRestored: 'आपका पिछला सहेजा गया ड्राफ्ट वापस आ गया है।',
      draftDiscarded: 'ड्राफ्ट हटा दिया गया है।',
      autoSaveOn: 'ऑटो-सेव चालू है — आपका फ़ॉर्म अपने आप सेव होता रहेगा।',
      discardDraft: 'ड्राफ्ट हटाएं',
      categoryChangedRecrop: 'कैटेगरी बदलने से फ़ोटो का अनुपात बदल गया है, कृपया दोबारा क्रॉप करें।',
      errTitleRequired: 'इवेंट का शीर्षक ज़रूरी है (कम से कम 3 अक्षर)।',
      errStartTimeRequired: 'इवेंट शुरू होने का समय ज़रूरी है।',
      errContactRequired: 'सही संपर्क नंबर दर्ज करें (कम से कम 6 अंक)।',
      errLocationRequired: 'स्थान (Google Maps / GPS) और शहर ज़रूरी हैं।',
      privateLiveBadge: 'निजी कार्यक्रम · लाइव',
      privateLiveTitle: 'निजी कार्यक्रम तुरंत लाइव हो गया!',
      privateLiveDesc: 'यह कार्यक्रम Home, Search या Calendar में नहीं दिखेगा। केवल आमंत्रित लोग आपके निजी लिंक से (लॉगिन के बाद) देख सकेंगे।',
      publicLiveTitle: 'इवेंट सबमिट और लाइव हो गया!',
      publicLiveAdminDesc: 'एडमिन सबमिशन सीधे स्वीकृत होकर लाइव हो गया है और सभी को दिख रहा है।',
      publicLiveVerifiedDesc: 'सत्यापित आयोजक — आपका इवेंट सबमिट होते ही ऑटो-अप्रूव होकर लाइव हो गया है!',
      pendingTitle: 'इवेंट मंज़ूरी के लिए सबमिट हो गया!',
      pendingDescPrefix: 'आपकी लिस्टिंग अभी ',
      pendingWord: 'Pending',
      pendingDescSuffix: ' स्थिति में है। मंज़ूरी के बाद यह लाइव होकर सभी को दिखेगी।',
      privateInviteText: '{name} ने आपको एक निजी कार्यक्रम में आमंत्रित किया है।',
      viewMyListings: 'मेरी लिस्टिंग देखें',
      stepCategoryHeading: '1. कैटेगरी और सब-कैटेगरी चुनें',
      selectCategoryPlaceholder: '-- कैटेगरी चुनें --',
      customSubcategoryPlaceholder: "जैसे: सोयम, दसवां, बीसवां, कुरआन ख्वानी (खाली छोड़ने पर 'Other' दिखेगा)",
      nextStepLabel: 'अगला चरण',
      photoUploadLabel: 'फ़ोटो अपलोड',
      nextStepFatehaDesc: 'Esal E Sawab के लिए 3:4 पोर्ट्रेट फ़ोटो उपयोग होगी (वैकल्पिक)।',
      nextStepLandscapeDesc: 'इस कैटेगरी के लिए 16:9 लैंडस्केप फ़ोटो उपयोग होगी (वैकल्पिक)।',
      photoRatioPortraitNote: 'फ़ोटो 3:4 (पासपोर्ट आकार) अनुपात में रहेगी',
      photoRatioLandscapeNote: 'फ़ोटो 16:9 (लैंडस्केप) अनुपात में रहेगी',
      recropPhoto: 'दोबारा क्रॉप करें',
      faceGuideCenter: 'चेहरा फ़्रेम के बीच में रखें',
      deceasedPhotoUploadLabel: 'मरहूम / मरहूमा फ़ोटो (3:4 पोर्ट्रेट · WebP < 150 KB)',
      repeatWeeklyLabel: 'हर हफ्ते दोहराएं',
      repeatWeeklyHint: 'इवेंट खत्म होने के बाद अगले हफ्ते (+7 दिन) के लिए नया इवेंट अपने आप बन जाएगा।',
      visibilityPublicLabel: 'सार्वजनिक कार्यक्रम',
      visibilityPublicDesc: 'सभी को दिखेगा; एडमिन मंज़ूरी के बाद लाइव।',
      visibilityPrivateLabel: 'निजी कार्यक्रम',
      visibilityPrivateDesc: 'केवल आमंत्रित लोगों को दिखेगा। सबमिट होते ही तुरंत लाइव।',
      privateToPublicNote: 'निजी से सार्वजनिक करने पर इवेंट Pending में जाएगा और एडमिन मंज़ूरी के बाद ही सभी को दिखेगा। पुराना निजी लिंक बंद हो जाएगा।',
      deceasedFallback: 'मरहूम / मरहूमा',
      visibilitySwitchPendingNote: 'सार्वजनिक करने पर यह लिस्टिंग एडमिन मंज़ूरी के लिए Pending में जाएगी।',
      privateInstantLiveLabel: 'निजी कार्यक्रम · तुरंत लाइव',
      privateInstantLiveNote: 'एडमिन मंज़ूरी की ज़रूरत नहीं — सबमिट होते ही यूनिक इनवाइट लिंक बनेगा। प्रतिदिन अधिकतम {max} लिस्टिंग की सीमा में गिनती होगी।',
      verifiedOrganizerNote: 'कोई शुल्क नहीं। सत्यापित आयोजक बैज के साथ आपकी लिस्टिंग Pending कतार में जाएगी (सीमा: {max}/दिन)।',
      freeListingNote: 'अभी सभी लिस्टिंग बिल्कुल मुफ़्त हैं। एडमिन मंज़ूरी के बाद लाइव होंगी।',
    },
    inteqalForm: {
      dailyLimitReached: 'आज की सीमा पूरी हो गई है, कल फिर प्रयास करें।',
      dailyLimitBadge: 'आज की सीमा: {count}/{max} लिस्टिंग',
      deceasedPhotoLabel: 'मरहूम / मरहूमा फ़ोटो',
      deceasedFallback: 'मरहूम / मरहूमा',
      parentFallback: 'पिता / माता का नाम',
      categoryChangedRecrop: 'कैटेगरी बदलने से फ़ोटो का अनुपात बदल गया है, कृपया दोबारा क्रॉप करें।',
      photoRequiredError: 'Inteqal लिस्टिंग के लिए मरहूम / मरहूमा की 3:4 पोर्ट्रेट फ़ोटो ज़रूरी है।',
      liveTitle: 'Inteqal सूचना लाइव हो गई',
      liveDesc: 'सत्यापित आयोजक स्थिति के कारण यह Inteqal सूचना स्वतः स्वीकृत होकर लाइव हो गई है।',
      viewInteqalSection: 'Inteqal सेक्शन देखें',
      submittedTitle: 'Inteqal सूचना सबमिट हो गई',
      submittedDescPrefix: 'आपकी Inteqal सूचना ',
      urgentPendingQueue: 'अति आवश्यक Pending स्वीकृति',
      submittedDescSuffix: ' कतार में भेज दी गई है। मंज़ूरी के तुरंत बाद यह लाइव दिखेगी।',
      viewMyListings: 'मेरी लिस्टिंग देखें',
      stepCategoryHeading: '1. कैटेगरी चुनें',
      nextStepDescPrefix: 'अगला चरण फ़ोटो अपलोड है: Inteqal के लिए ',
      photoRatioBold: '3:4 पोर्ट्रेट फ़ोटो',
      requiredParen: '(ज़रूरी)',
      portraitRequiredTag: '3:4 पोर्ट्रेट · ज़रूरी',
      photoRatioTitle: 'फ़ोटो 3:4 (पासपोर्ट आकार) अनुपात में रहेगी',
      photoSpecsHint: '600 × 800 px · WebP · 150 KB से कम · Inteqal के लिए ज़रूरी',
      recropPhoto: 'दोबारा क्रॉप करें',
      faceGuideCenter: 'चेहरा फ़्रेम के बीच में रखें',
      parentPlaceholder: 'पिता या माता का पूरा नाम',
      liveFor24hAfterJanaza: 'Namaz-e-Janaza के 24 घंटे बाद तक लाइव',
      legacyTwoWheeler: 'टू-व्हीलर (पुरानी सेटिंग)',
      legacyTwoAndFourWheeler: 'टू और फोर-व्हीलर (पुरानी सेटिंग)',
      verifiedSubmissionNote: 'सत्यापित आयोजक बैज के साथ यह Inteqal लिस्टिंग Pending समीक्षा में जाएगी (अधिकतम {max}/दिन) और एडमिन मंज़ूरी के बाद लाइव होगी।',
      freeUrgentNote: 'अभी सभी Inteqal लिस्टिंग मुफ़्त हैं और अति आवश्यक कतार में भेजी जाती हैं।',
      urgentPendingNote: 'Inteqal सूचनाएं अति आवश्यक प्राथमिकता के साथ Pending कतार में भेजी जाती हैं।',
      namazEWehshatNote: 'Tadfeen की पहली रात नमाज़-ए-वहशत और सूरह फ़ातिहा की गुज़ारिश है।',
      janazaTimeRequiredError: 'कृपया Namaz-e-Janaza का समय लिखें।',
      invalidBurialScheduleError: 'कृपया सही Tadfeen की तारीख़ और Namaz-e-Janaza का समय दर्ज करें।',
      graveyardLocationRequiredError: 'कृपया Google Maps पर Qabristan का स्थान चुनें या Auto Locate (GPS) दबाएं, और Qabristan का नाम पुष्टि करें।',
      applicantDetailsRequiredError: 'कृपया आवेदक का सही नाम और संपर्क नंबर दर्ज करें।',
      applicantRelationRequiredError: 'कृपया मरहूम/मरहूमा के साथ आवेदक का संबंध लिखें।',
      parkingOptionalLabel: 'पार्किंग (वैकल्पिक)',
      parkingSelectOption: 'पार्किंग चुनें (वैकल्पिक)',
      parkingAvailableOption: 'उपलब्ध',
      parkingLimitedOption: 'सीमित',
      parkingNotAvailableOption: 'उपलब्ध नहीं',
      parkingNoteOptionalLabel: 'पार्किंग नोट (वैकल्पिक)',
      parkingNotePlaceholder: 'जैसे: गेट के पास 2-व्हीलर की जगह',
      applicantSectionTitle: 'आवेदक विवरण और संपर्क गोपनीयता',
      applicantNamePlaceholder: 'आपका पूरा नाम',
      cardPreviewTitle: 'कार्ड पूर्वावलोकन',
      updateInteqalHeading: 'Inteqal सूचना अपडेट करें',
      directAdminPublishHeading: 'सीधा एडमिन प्रकाशन',
      graveyardPlaceholder: 'जैसे: रहमताबाद Qabristan / खोजा Qabristan',
      parentFullNameLabel: 'पिता / माता का पूरा नाम',
      photoSpecsShortHint: '3:4 पासपोर्ट पोर्ट्रेट (600 × 800 px) · WebP · < 150 KB',
    },
    contactPrivacy: {
      hiddenLabel: 'छुपा हुआ',
      hiddenSubtitle: 'नंबर कार्ड और विवरण पृष्ठ पर नहीं दिखेगा। लोग "संपर्क करें" से संदेश भेज सकेंगे।',
      yesAttendeesLabel: 'सिर्फ Yes दबाने वालों को',
      yesAttendeesSubtitleEvent: 'केवल वही लॉगिन उपयोगकर्ता नंबर देख सकेंगे जिन्होंने इस इवेंट पर "Yes" दबाया है।',
      yesAttendeesSubtitleInteqal: 'केवल वही देख सकेंगे जिन्होंने Yes/पुष्टि की है; बाकी लोग "संपर्क करें" का उपयोग करेंगे।',
      publicLabel: 'सबको दिखे',
      publicSubtitle: 'सभी लॉगिन उपयोगकर्ता संपर्क नंबर देख सकेंगे।',
      questionLabel: 'नंबर कौन देख सकता है?',
      defaultBadge: 'डिफ़ॉल्ट',
      publicWarningTitle: 'यह नंबर सभी लॉगिन उपयोगकर्ताओं को दिखेगा।',
      publicWarningWomenBoth: 'महिलाओं और दोनों के कार्यक्रमों में सुरक्षा के लिए "छुपा हुआ" या "सिर्फ Yes दबाने वालों को" चुनना बेहतर है।',
      modalTitle: 'संपर्क करें',
      modalIntro: 'गोपनीयता के लिए फ़ोन नंबर छुपा है। आप यहां संदेश अनुरोध भेज सकते हैं; आयोजक जवाब देकर ऐप के अंदर नंबर साझा कर सकते हैं।',
      previousRequests: 'आपके पिछले अनुरोध',
      repliedBadge: 'जवाब मिला',
      notSharedBadge: 'साझा नहीं किया गया',
      waitingReplyBadge: 'आयोजक के जवाब का इंतज़ार',
      yourMessageLabel: 'आपका संदेश:',
      organizerReplyLabel: 'आयोजक का जवाब:',
      signInPrompt: 'संपर्क अनुरोध भेजने के लिए कृपया साइन इन करें।',
      signInButton: 'साइन इन करें',
      requestSentTitle: 'अनुरोध भेजा गया',
      requestSentDesc: 'आयोजक को आपके अनुरोध की सूचना मिल गई है। जवाब और साझा नंबर Profile > My Activity में दिखेगा।',
      yourNameLabel: 'आपका नाम',
      yourNamePlaceholder: 'अपना नाम लिखें',
      shortMessageLabel: 'संक्षिप्त संदेश',
      shortMessagePlaceholder: 'जैसे: अस्सलाम अलैकुम, मुझे स्थान या समय के बारे में जानकारी चाहिए।',
      organizerCanReplyNote: 'आयोजक ऐप के अंदर जवाब दे सकते हैं',
      sending: 'भेजा जा रहा है...',
      sendRequest: 'अनुरोध भेजें',
      sendError: 'संदेश अनुरोध भेजने में समस्या आई। कृपया पुनः प्रयास करें।',
      contactButton: 'संपर्क करें',
      noNumberSaved: 'कोई नंबर सहेजा नहीं गया',
      tapYesToViewNumber: 'नंबर देखने के लिए {yes} दबाएं।',
      signInToViewNumber: 'नंबर देखने के लिए साइन इन करें।',
      hiddenForPrivacy: 'गोपनीयता के लिए नंबर छुपा हुआ है।',
      sharedByOrganizer: 'आयोजक द्वारा साझा किया गया',
      sharedByFamily: 'परिवार द्वारा साझा किया गया',
      privacyUpdateTitle: 'कॉन्टैक्ट नंबर प्राइवेसी अपडेट',
      privacyUpdateBody: 'सुरक्षा के लिए आपकी पुरानी लिस्टिंग के नंबर अब डिफ़ॉल्ट रूप से "छुपा हुआ" कर दिए गए हैं। आप अपनी लिस्टिंग एडिट करके कभी भी इसे बदल सकते हैं।',
      viewListings: 'लिस्टिंग देखें',
      gotIt: 'समझ गया',
      legacyNoticeBannerPrefix: 'पुरानी लिस्टिंग के संपर्क नंबर अब डिफ़ॉल्ट रूप से ',
      legacyNoticeBannerSuffix: ' कर दिए गए हैं। आप लिस्टिंग एडिट करके इसे बदल सकते हैं।',
    },
    privateInvite: {
      badge: 'निजी कार्यक्रम',
      privateBadgeFull: 'निजी कार्यक्रम',
      verifying: 'निजी कार्यक्रम सत्यापित हो रहा है...',
      loginRequiredTitle: 'लिंक खोलने के लिए लॉगिन ज़रूरी है',
      loginRequiredDesc: 'यह केवल आमंत्रित मेहमानों के लिए एक निजी कार्यक्रम है। विवरण देखने के लिए पहले साइन इन करें।',
      backToHome: 'होम पर वापस जाएं',
      invalidTitle: 'इनवाइट लिंक काम नहीं कर रहा',
      invalidDefaultError: 'यह निजी इनवाइट लिंक बंद कर दिया गया है या अमान्य है।',
      linkEnabledToast: 'इनवाइट लिंक फिर से चालू हो गया है।',
      linkDisabledToast: 'इनवाइट लिंक बंद कर दिया गया है। अब नए लोग इस लिंक से नहीं खोल पाएंगे।',
      linkRegeneratedToast: 'नया निजी इनवाइट लिंक बन गया है। पुराना लिंक अब काम नहीं करेगा।',
      switchedToPublicToast: 'इवेंट सार्वजनिक करने के लिए Pending मंज़ूरी में भेज दिया गया है।',
      switchedToPrivateToast: 'इवेंट अब निजी है और लाइव है।',
      controlsTitle: 'निजी कार्यक्रम · इनवाइट नियंत्रण',
      inviteGreeting: '{name} ने आपको एक निजी कार्यक्रम में आमंत्रित किया है।',
      linkPausedNote: 'इनवाइट लिंक अभी बंद है। मेहमानों को बुलाने के लिए लिंक चालू करें या नया बनाएं।',
      regenerateLink: 'नया लिंक बनाएं',
      regenerateNote: 'नया लिंक बनाने या लिंक बंद करने पर पुराना लिंक तुरंत निष्क्रिय हो जाता है।',
      visibilityPrefix: 'दृश्यता:',
      publicOptionLabel: 'सार्वजनिक कार्यक्रम',
      privateOptionLabel: 'निजी कार्यक्रम',
      switchToPublicHint: 'सार्वजनिक करने पर इवेंट Pending में जाएगा और एडमिन मंज़ूरी के बाद लाइव होगा।',
      switchToPrivateHint: 'निजी करने पर इवेंट पब्लिक फ़ीड और सर्च से हटकर केवल आमंत्रित लोगों को दिखेगा।',
      makePublicButton: 'सार्वजनिक करें',
      makePrivateButton: 'निजी करें',
      updating: 'अपडेट हो रहा है...',
      confirmPublicBody: 'क्या आप इस निजी कार्यक्रम को सार्वजनिक करना चाहते हैं? यह Pending में जाएगा और एडमिन मंज़ूरी के बाद ही सभी को दिखेगा।',
      confirmPublicButton: 'हाँ, सार्वजनिक करें',
      statusHidden: 'निजी · छुपा हुआ',
      statusPending: 'निजी · Pending',
      statusRejected: 'निजी · अस्वीकृत',
      statusLive: 'निजी · लाइव',
      statusPast: 'निजी · {past}',
      onlyVisibleToYou: 'केवल आपको दिखता है',
      noGuestResponses: 'अभी तक किसी मेहमान का जवाब नहीं आया है।',
    },
    activity: {
      replyError: 'जवाब भेजने में समस्या आई।',
      emptyListings: 'आपने अभी तक कोई लिस्टिंग नहीं जोड़ी है।',
      emptyFilteredListings: 'कोई {filter} लिस्टिंग नहीं है।',
      defaultRejectionReason: 'लिस्टिंग एडमिन दिशानिर्देशों के अनुरूप नहीं थी।',
      emptyRsvp: 'आपने अभी तक किसी इवेंट पर Yes, Maybe या No नहीं दबाया है।',
      emptyFilteredRsvp: 'इस फ़िल्टर के लिए कोई इवेंट नहीं मिला।',
      inboxHeading: 'संपर्क अनुरोध इनबॉक्स',
      yourReplyLabel: 'आपका जवाब:',
      replyPlaceholder: 'संक्षिप्त जवाब लिखें (वैकल्पिक)...',
      replyAndShare: 'जवाब दें और नंबर साझा करें',
      replyOnly: 'सिर्फ जवाब दें',
      decline: 'मना करें',
      sentRequestsHeading: 'आपके भेजे गए अनुरोध',
      reminderHint: 'Yes या Maybe करने पर इवेंट शुरू होने से 2 घंटे पहले रिमाइंडर आएगा।',
      signInNotificationsHint: 'अकाउंट अलर्ट सिंक करने के लिए साइन इन करें।',
      emptyNotifications: 'अभी कोई सूचना नहीं है।',
      contactNotifPrefix: 'संपर्क',
      directMessageFallback: 'सीधा संदेश',
      repostButton: 'दोबारा पोस्ट करें',
    },
    report: {
      spamLabel: 'स्पैम',
      spamDesc: 'फ़र्ज़ी लिस्टिंग, प्रचार या बार-बार आने वाला स्पैम',
      wrongInfoLabel: 'गलत जानकारी',
      wrongInfoDesc: 'तारीख, समय, स्थान या नाम में गलत विवरण',
      objectionableLabel: 'आपत्तिजनक सामग्री',
      objectionableDesc: 'अनुचित फ़ोटो, भाषा या समुदाय के विरुद्ध सामग्री',
      otherLabel: 'अन्य',
      otherDesc: 'कोई अन्य कारण (नीचे विवरण लिखें)',
      submitError: 'रिपोर्ट सबमिट नहीं हो सकी। कृपया पुनः प्रयास करें।',
      submittedTitle: 'रिपोर्ट दर्ज हो गई',
      submittedAutoReview: '3 या अधिक रिपोर्ट मिलने पर यह लिस्टिंग स्वतः एडमिन समीक्षा में भेज दी गई है।',
      submittedThanks: 'धन्यवाद। एडमिन टीम इस रिपोर्ट की जांच करेगी।',
      signInPrompt: 'किसी लिस्टिंग की रिपोर्ट करने के लिए कृपया साइन इन करें।',
      signInButton: 'साइन इन करें',
      reasonLabel: 'रिपोर्ट का कारण चुनें *',
      autoReviewToast: 'धन्यवाद। 3 रिपोर्ट होने के बाद यह लिस्टिंग एडमिन समीक्षा में भेज दी गई है।',
    },
    profileUi: {
      enterPasswordError: 'अकाउंट हटाने के लिए अपना वर्तमान पासवर्ड दर्ज करें।',
      typeDeleteError: 'पुष्टि करने के लिए नीचे बॉक्स में DELETE टाइप करें।',
      shareAppText: 'Shia Updates — Majlis, Jashan, Inteqal, नमाज़ के समय और शिया हिजरी कैलेंडर एक जगह।\n{url}',
      appLinkCopied: 'ऐप लिंक कॉपी हो गया है।',
      donateHelpSubtitle: 'इस ऐप को चलाए रखने में मदद करें',
      shareWithCommunity: 'दोस्तों और समुदाय के साथ साझा करें',
      deleteAccountWarning: 'अकाउंट हटाने पर आपका प्रोफ़ाइल डेटा और लॉगिन एक्सेस हमेशा के लिए मिट जाएगा। यह कार्रवाई वापस नहीं ली जा सकती।',
      enterPasswordLabel: 'पासवर्ड दर्ज करें *',
      enterPasswordPlaceholder: 'अपना वर्तमान पासवर्ड लिखें',
      confirmDeleteInstructionPrefix: 'पुष्टि के लिए ',
      confirmDeleteInstructionSuffix: ' टाइप करें *',
      namePlaceholder: 'अपना नाम लिखें',
      onlyVisibleToYou: 'केवल आपको दिखता है',
      homeDefaultLabel: 'होम पर शुरुआत में दिखाएं',
      optionalParen: '(वैकल्पिक)',
      noneOption: 'कोई नहीं',
      homeDefaultHint: '"कोई नहीं" चुनने पर शुरुआत में सभी इवेंट दिखते हैं।',
      urduRtlNote: 'उर्दू चुनने पर पूरा ऐप RTL लेआउट में बदल जाता है।',
      wrongCredentials: 'ईमेल या पासवर्ड गलत है।',
      passwordMismatch: 'पासवर्ड और कन्फ़र्म पासवर्ड मेल नहीं खा रहे।',
      browseWithoutLogin: 'बिना लॉगिन के इवेंट देखें',
      wrongCurrentPassword: 'गलत पासवर्ड। कृपया सही पासवर्ड दर्ज करें।',
      tooManyAttempts: 'बहुत अधिक प्रयास किए गए। थोड़ी देर बाद पुनः प्रयास करें।',
      reloginToDelete: 'सुरक्षा के लिए कृपया दोबारा लॉगिन करके अकाउंट हटाएं।',
      googleVerifyCancelled: 'Google सत्यापन रद्द कर दिया गया।',
      gpsUnavailable: 'इस ब्राउज़र में GPS उपलब्ध नहीं है। नीचे से शहर चुनें।',
      gpsDetectFailed: 'वर्तमान GPS स्थान नहीं मिल सका। कृपया शहर मैन्युअल रूप से चुनें।',
      noCityFound: 'कोई शहर नहीं मिला।',
      donateSubtitle: 'इस ऐप को चलाए रखने में मदद करें।',
      donateScreenshotHint: 'दान के बाद आप वैकल्पिक रूप से पेमेंट का स्क्रीनशॉट एडमिन को भेज सकते हैं।',
    },
    commonMisc: {
      offlineBanner: 'इंटरनेट बंद है — पुराना डेटा दिख रहा है',
      calendarFileDownloaded: 'कैलेंडर फ़ाइल डाउनलोड हो गई।',
      imageSaved: 'इमेज सेव हो गई।',
      imageSaveFailed: 'इमेज सेव नहीं हो सकी।',
      saveImage: 'इमेज सेव करें',
      deleteFailed: 'लिस्टिंग हटाई नहीं जा सकी। कृपया पुनः प्रयास करें।',
      yearsSuffix: 'वर्ष',
      parentPrefix: 'पिता/माता',
      moonNoteEmpty: 'नोट: चाँद दिखने से जुड़ा कोई अलग नोट दर्ज नहीं है।',
      tapToViewDate: 'तारीख देखने के लिए टैप करें',
      mourningGroup: 'शोक / अज़ादारी',
      celebrationGroup: 'जश्न / खुशी',
      communityBrands: 'कम्युनिटी ब्रांड्स',
      togetherWithZuhr: 'ज़ुहर के साथ',
      zuhrAndAsrCombined: 'ज़ुहर व अस्र साथ',
      uploadLargerClearPhoto: 'कृपया साफ़ और बड़ी फ़ोटो अपलोड करें।',
      createInteqalTitle: 'Inteqal पोस्ट करें',
      editInteqalTitle: 'Inteqal एडिट करें',
      installButton: 'इंस्टॉल करें',
      closeButton: 'बंद करें',
      safariHintPrefix: 'Safari में',
      safariHintSteps: 'Share पर टैप करें और “Add to Home Screen” चुनें।',
      androidHintAddHome: '“Add to Home screen” चुनें।',
      reminderInTwoHours: 'लगभग 2 घंटे में शुरू होगा',
      reminderInMinutes: '{minutes} मिनट में शुरू होगा',
      reminderStartingSoon: 'जल्द शुरू होने वाला है',
      sharePrivatePrefix: 'निजी कार्यक्रम',
      verifiedApprovedToast: 'सत्यापित आयोजक: Inteqal सूचना स्वतः स्वीकृत होकर लाइव हो गई!',
      eventPublishedAdminToast: 'एडमिन लिस्टिंग प्रकाशित होकर लाइव हो गई!',
      eventPendingVerifiedToast: 'सत्यापित आयोजक: आपका इवेंट Pending मंज़ूरी के लिए भेज दिया गया है।',
      inteqalAutoApprovedToast: 'सत्यापित आयोजक: Inteqal सूचना स्वतः स्वीकृत होकर लाइव हो गई!',
      reportSignInRequired: 'रिपोर्ट सबमिट करने से पहले कृपया साइन इन करें।',
      reportAlreadySubmitted: 'आप इस लिस्टिंग को पहले ही रिपोर्ट कर चुके हैं।',
      reportUnavailable: 'यह लिस्टिंग रिपोर्ट के लिए उपलब्ध नहीं है।',
      verifiedGrantedNotif: 'एडमिन ने आपको सत्यापित आयोजक चिह्नित किया है। अब आपकी लिस्टिंग (अधिकतम 3/दिन) स्वतः स्वीकृत होंगी।',
      verifiedRevokedNotif: 'एडमिन ने आपका सत्यापित आयोजक दर्जा हटा दिया है। आगे से लिस्टिंग मंज़ूरी के बाद लाइव होंगी।',
      contactReqSignIn: 'संपर्क अनुरोध भेजने के लिए पहले लॉगिन करें।',
      contactReqOwnListing: 'आप अपनी ही लिस्टिंग पर संपर्क अनुरोध नहीं भेज सकते।',
      contactReqNameRequired: 'अपना नाम दर्ज करें।',
      contactReqMsgRequired: 'संक्षिप्त संदेश लिखें (कम से कम 2 अक्षर)।',
      contactReqNotifTitlePrefix: 'नया संपर्क अनुरोध',
      contactReqMissingNumber: 'लिस्टिंग का संपर्क नंबर नहीं मिला; पहले Edit में सही नंबर सहेजें।',
      contactReplySharedDefault: 'अब आप दिए गए नंबर पर संपर्क कर सकते हैं।',
      contactReplyDeclinedDefault: 'अभी नंबर साझा नहीं किया जा सकता।',
      contactReplyAckDefault: 'आपका संदेश मिल गया है।',
      contactReplyNotifTitlePrefix: 'संपर्क जवाब',
      contactReplySharedNotifBody: 'आयोजक ने अपना संपर्क नंबर ऐप में साझा किया है। Profile > My Activity में देखें।',
      contactReplyGenericNotifBody: 'आयोजक ने आपके संपर्क अनुरोध का जवाब दिया है।',
      inviteOnlyPrivateError: 'इनवाइट लिंक केवल निजी कार्यक्रमों के लिए उपलब्ध हैं।',
      rejectedCannotPrivateError: 'अस्वीकृत लिस्टिंग को निजी नहीं किया जा सकता।',
      visitWebsite: 'वेबसाइट देखें',
      loadingEventForEdit: 'संपादन के लिए कार्यक्रम लोड हो रहा है...',
      inteqalUpdatedActiveToast: 'Inteqal अपडेट हो गया है और Namaz-e-Janaza के 24 घंटे बाद तक सार्वजनिक रहेगा।',
      inteqalUpdatedExpiredToast: 'Inteqal अपडेट हो गया है। Namaz-e-Janaza + 24 घंटे का समय पूरा होने के कारण यह केवल My Events में दिखेगा।',
      profileMyActivity: 'मेरी गतिविधि',
      profileMyActivitySubtitle: 'मेरे कार्यक्रम, रुचि और सूचनाएं',
      profileRejectedBadge: 'अस्वीकृत',
      profileLanguageDisplay: 'भाषा और डिस्प्ले',
      profileDonate: 'दान करें',
      profileShareApp: 'इस ऐप को साझा करें',
      profileHelpAbout: 'सहायता और जानकारी',
      profileHelpSubtitle: 'गोपनीयता नीति, शर्तें, संपर्क',
      profileSignOutSubtitle: 'अपने खाते से साइन आउट करें',
      profileDeletePermanentSubtitle: 'खाता स्थायी रूप से हटाएं',
      venueNameOptionalLabel: 'स्थान का नाम (वैकल्पिक)',
      additionalInfoTitle: 'अतिरिक्त जानकारी',
      additionalNotesOptionalLabel: 'अतिरिक्त नोट्स (वैकल्पिक)',
      listingSubmissionStatusTitle: 'लिस्टिंग सबमिशन और स्थिति',
    },
    adminUi: {
      todaysEventsLabel: 'आज के इवेंट',
      todaysEventsSub: 'आज के लाइव और निर्धारित इवेंट',
      todaysReportsLabel: 'आज की रिपोर्ट',
      privateEventsTitle: 'निजी कार्यक्रम',
      privateEventsEmpty: 'अभी कोई निजी कार्यक्रम नहीं है।',
      bannerDesktopHint: 'वैकल्पिक 2:1 लैंडस्केप क्रॉप। खाली छोड़ने पर 1:1 मोबाइल इमेज सेंटर-क्रॉप होगी।',
      moonSightingPlaceholder: 'जैसे: मुंबई में 14 तारीख को चाँद दिखा',
      categoryRecropNotice: 'फ़ोटो चुन ली गई है। अब नीचे कैटेगरी चुनें — सही अनुपात में क्रॉपर खुल जाएगा।',
      faceGuideCenter: 'चेहरा फ़्रेम के बीच में रखें',
    },
  },
  ur: {
    eventForm: {
      dailyLimitReached: 'آج کی حد پوری ہو گئی ہے، کل دوبارہ کوشش کریں۔',
      dailyLimitBadge: 'آج کی حد: {count}/{max} لسٹنگز',
      draftRestored: 'آپ کا پچھلا محفوظ شدہ ڈرافٹ بحال ہو گیا ہے۔',
      draftDiscarded: 'ڈرافٹ ختم کر دیا گیا ہے۔',
      autoSaveOn: 'آٹو سیو آن ہے — آپ کا فارم خود بخود محفوظ ہوتا رہے گا۔',
      discardDraft: 'ڈرافٹ ختم کریں',
      categoryChangedRecrop: 'کیٹگری تبدیل ہونے سے تصویر کا تناسب بدل گیا ہے، دوبارہ کراپ کریں۔',
      errTitleRequired: 'ایونٹ کا عنوان ضروری ہے (کم از کم 3 حروف)۔',
      errStartTimeRequired: 'ایونٹ شروع ہونے کا وقت ضروری ہے۔',
      errContactRequired: 'درست رابطہ نمبر درج کریں (کم از کم 6 ہندسے)۔',
      errLocationRequired: 'مقام (Google Maps / GPS) اور شہر ضروری ہیں۔',
      privateLiveBadge: 'نجی تقریب · لائیو',
      privateLiveTitle: 'نجی تقریب فوراً لائیو ہو گئی!',
      privateLiveDesc: 'یہ تقریب Home، Search یا Calendar میں نہیں نظر آئے گی۔ صرف مدعو افراد آپ کے نجی لنک سے (لاگ ان کے بعد) دیکھ سکیں گے۔',
      publicLiveTitle: 'ایونٹ جمع اور لائیو ہو گیا!',
      publicLiveAdminDesc: 'ایڈمن سبمشن فوراً منظور ہو کر لائیو ہو گیا ہے اور سب کو نظر آ رہا ہے۔',
      publicLiveVerifiedDesc: 'تصدیق شدہ منتظم — آپ کا ایونٹ جمع ہوتے ہی خودکار طور پر منظور ہو کر لائیو ہو گیا ہے!',
      pendingTitle: 'ایونٹ منظوری کے لیے جمع ہو گیا!',
      pendingDescPrefix: 'آپ کی لسٹنگ اس وقت ',
      pendingWord: 'Pending',
      pendingDescSuffix: ' حالت میں ہے۔ منظوری کے بعد یہ لائیو ہو کر سب کو نظر آئے گی۔',
      privateInviteText: '{name} نے آپ کو ایک نجی تقریب میں مدعو کیا ہے۔',
      viewMyListings: 'میری لسٹنگز دیکھیں',
      stepCategoryHeading: '1. کیٹگری اور ذیلی کیٹگری منتخب کریں',
      selectCategoryPlaceholder: '-- کیٹگری منتخب کریں --',
      customSubcategoryPlaceholder: "مثلاً: سوئم، دسواں، بیسواں، قرآن خوانی (خالی چھوڑنے پر 'Other' نظر آئے گا)",
      nextStepLabel: 'اگلا مرحلہ',
      photoUploadLabel: 'تصویر اپ لوڈ',
      nextStepFatehaDesc: 'Esal E Sawab کے لیے 3:4 پورٹریٹ تصویر استعمال ہو گی (اختیاری)۔',
      nextStepLandscapeDesc: 'اس کیٹگری کے لیے 16:9 لینڈاسکیپ تصویر استعمال ہو گی (اختیاری)۔',
      photoRatioPortraitNote: 'تصویر 3:4 (پاسپورٹ سائز) تناسب میں رہے گی',
      photoRatioLandscapeNote: 'تصویر 16:9 (لینڈاسکیپ) تناسب میں رہے گی',
      recropPhoto: 'دوبارہ کراپ کریں',
      faceGuideCenter: 'چہرہ فریم کے درمیان رکھیں',
      deceasedPhotoUploadLabel: 'مرحوم / مرحومہ تصویر (3:4 پورٹریٹ · WebP < 150 KB)',
      repeatWeeklyLabel: 'ہر ہفتے دہرائیں',
      repeatWeeklyHint: 'ایونٹ ختم ہونے کے بعد اگلے ہفتے (+7 دن) کا نیا ایونٹ خودکار بن جائے گا۔',
      visibilityPublicLabel: 'عوامی تقریب',
      visibilityPublicDesc: 'سب کو نظر آئے گا؛ ایڈمن منظوری کے بعد لائیو۔',
      visibilityPrivateLabel: 'نجی تقریب',
      visibilityPrivateDesc: 'صرف مدعو افراد کو نظر آئے گا۔ جمع ہوتے ہی فوراً لائیو۔',
      privateToPublicNote: 'نجی سے عوامی کرنے پر ایونٹ Pending میں جائے گا اور ایڈمن منظوری کے بعد ہی سب کو نظر آئے گا۔ پرانا نجی لنک بند ہو جائے گا۔',
      deceasedFallback: 'مرحوم / مرحومہ',
      visibilitySwitchPendingNote: 'عوامی کرنے پر یہ لسٹنگ ایڈمن منظوری کے لیے Pending میں جائے گی۔',
      privateInstantLiveLabel: 'نجی تقریب · فوراً لائیو',
      privateInstantLiveNote: 'ایڈمن منظوری کی ضرورت نہیں — جمع ہوتے ہی منفرد لنک بنے گا۔ روزانہ زیادہ سے زیادہ {max} لسٹنگز کی حد میں شمار ہوگا۔',
      verifiedOrganizerNote: 'کوئی ادائیگی نہیں۔ تصدیق شدہ منتظم بیج کے ساتھ یہ لسٹنگ Pending قطار میں جائے گی (حد: {max}/دن)۔',
      freeListingNote: 'اس وقت تمام لسٹنگز بالکل مفت ہیں۔ ایڈمن منظوری کے بعد لائیو ہوں گی۔',
    },
    inteqalForm: {
      dailyLimitReached: 'آج کی حد پوری ہو گئی ہے، کل دوبارہ کوشش کریں۔',
      dailyLimitBadge: 'آج کی حد: {count}/{max} لسٹنگز',
      deceasedPhotoLabel: 'مرحوم / مرحومہ تصویر',
      deceasedFallback: 'مرحوم / مرحومہ',
      parentFallback: 'والد / والدہ کا نام',
      categoryChangedRecrop: 'کیٹگری تبدیل ہونے سے تصویر کا تناسب بدل گیا ہے، دوبارہ کراپ کریں۔',
      photoRequiredError: 'Inteqal لسٹنگ کے لیے مرحوم / مرحومہ کی 3:4 پورٹریٹ تصویر ضروری ہے۔',
      liveTitle: 'Inteqal اطلاع لائیو ہو گئی',
      liveDesc: 'تصدیق شدہ منتظم حیثیت کے باعث یہ Inteqal اطلاع خودکار منظور ہو کر لائیو ہو گئی ہے۔',
      viewInteqalSection: 'Inteqal سیکشن دیکھیں',
      submittedTitle: 'Inteqal اطلاع جمع ہو گئی',
      submittedDescPrefix: 'آپ کی Inteqal اطلاع ',
      urgentPendingQueue: 'فوری Pending منظوری',
      submittedDescSuffix: ' قطار میں بھیج دی گئی ہے۔ منظوری کے فوراً بعد یہ لائیو نظر آئے گی۔',
      viewMyListings: 'میری لسٹنگز دیکھیں',
      stepCategoryHeading: '1. کیٹگری منتخب کریں',
      nextStepDescPrefix: 'اگلا مرحلہ تصویر اپ لوڈ ہے: Inteqal کے لیے ',
      photoRatioBold: '3:4 پورٹریٹ تصویر',
      requiredParen: '(ضروری)',
      portraitRequiredTag: '3:4 پورٹریٹ · ضروری',
      photoRatioTitle: 'تصویر 3:4 (پاسپورٹ سائز) تناسب میں رہے گی',
      photoSpecsHint: '600 × 800 px · WebP · 150 KB سے کم · Inteqal کے لیے ضروری',
      recropPhoto: 'دوبارہ کراپ کریں',
      faceGuideCenter: 'چہرہ فریم کے درمیان رکھیں',
      parentPlaceholder: 'والد یا والدہ کا پورا نام',
      liveFor24hAfterJanaza: 'Namaz-e-Janaza کے 24 گھنٹے بعد تک لائیو',
      legacyTwoWheeler: 'ٹو وہیلر (پرانی ترتیب)',
      legacyTwoAndFourWheeler: 'ٹو اور فور وہیلر (پرانی ترتیب)',
      verifiedSubmissionNote: 'تصدیق شدہ منتظم بیج کے ساتھ یہ Inteqal لسٹنگ Pending جائزے میں جائے گی (زیادہ سے زیادہ {max}/دن)۔',
      freeUrgentNote: 'اس وقت تمام Inteqal لسٹنگز مفت ہیں اور فوری Pending قطار میں بھیجی جاتی ہیں۔',
      urgentPendingNote: 'Inteqal اطلاعات فوری ترجیح کے ساتھ Pending قطار میں بھیجی جاتی ہیں۔',
      namazEWehshatNote: 'Tadfeen کی پہلی رات نمازِ وحشت اور سورہ فاتحہ کی گزارش ہے۔',
      janazaTimeRequiredError: 'براہ کرم Namaz-e-Janaza کا وقت درج کریں۔',
      invalidBurialScheduleError: 'براہ کرم درست Tadfeen کی تاریخ اور Namaz-e-Janaza کا وقت درج کریں۔',
      graveyardLocationRequiredError: 'براہ کرم Google Maps پر Qabristan کا مقام منتخب کریں یا Auto Locate (GPS) دبائیں اور Qabristan کا نام تصدیق کریں۔',
      applicantDetailsRequiredError: 'براہ کرم درخواست دہندہ کا درست نام اور رابطہ نمبر درج کریں۔',
      applicantRelationRequiredError: 'براہ کرم مرحوم/مرحومہ کے ساتھ رشتہ واضح کریں۔',
      parkingOptionalLabel: 'پارکنگ (اختیاری)',
      parkingSelectOption: 'پارکنگ منتخب کریں (اختیاری)',
      parkingAvailableOption: 'دستیاب',
      parkingLimitedOption: 'محدود',
      parkingNotAvailableOption: 'دستیاب نہیں',
      parkingNoteOptionalLabel: 'پارکنگ نوٹ (اختیاری)',
      parkingNotePlaceholder: 'مثلاً: گیٹ کے قریب 2-وہیلر پارکنگ',
      applicantSectionTitle: 'درخواست دہندہ کی تفصیلات اور رازداری',
      applicantNamePlaceholder: 'آپ کا پورا نام',
      cardPreviewTitle: 'کارڈ کا پیش نظارہ',
      updateInteqalHeading: 'Inteqal اطلاع اپڈیٹ کریں',
      directAdminPublishHeading: 'براہِ راست ایڈمن پبلشنگ',
      graveyardPlaceholder: 'مثلاً: رحمت آباد Qabristan / خوجہ Qabristan',
      parentFullNameLabel: 'والد / والدہ کا پورا نام',
      photoSpecsShortHint: '3:4 پاسپورٹ پورٹریٹ (600 × 800 px) · WebP · < 150 KB',
    },
    contactPrivacy: {
      hiddenLabel: 'پوشیدہ',
      hiddenSubtitle: 'نمبر کارڈ اور تفصیلی صفحے پر نظر نہیں آئے گا۔ لوگ "رابطہ کریں" سے پیغام بھیج سکیں گے۔',
      yesAttendeesLabel: 'صرف Yes دبانے والوں کو',
      yesAttendeesSubtitleEvent: 'صرف وہی لاگ ان صارفین نمبر دیکھ سکیں گے جنہوں نے اس ایونٹ پر "Yes" دبایا ہو۔',
      yesAttendeesSubtitleInteqal: 'صرف وہی دیکھ سکیں گے جنہوں نے Yes/تصدیق کی ہو؛ باقی "رابطہ کریں" استعمال کریں گے۔',
      publicLabel: 'سب کو نظر آئے',
      publicSubtitle: 'تمام لاگ ان صارفین رابطہ نمبر دیکھ سکیں گے۔',
      questionLabel: 'نمبر کون دیکھ سکتا ہے؟',
      defaultBadge: 'ڈیفالٹ',
      publicWarningTitle: 'یہ نمبر تمام لاگ ان صارفین کو نظر آئے گا۔',
      publicWarningWomenBoth: 'خواتین اور دونوں کے پروگراموں میں رازداری کے لیے "پوشیدہ" یا "صرف Yes دبانے والوں کو" بہتر ہے۔',
      modalTitle: 'رابطہ کریں',
      modalIntro: 'رازداری کے لیے فون نمبر پوشیدہ ہے۔ آپ یہاں پیغام کی درخواست بھیج سکتے ہیں؛ منتظم جواب دے کر ایپ کے اندر نمبر شیئر کر سکتا ہے۔',
      previousRequests: 'آپ کی پچھلی درخواستیں',
      repliedBadge: 'جواب ملا',
      notSharedBadge: 'شیئر نہیں کیا گیا',
      waitingReplyBadge: 'منتظم کے جواب کا انتظار',
      yourMessageLabel: 'آپ کا پیغام:',
      organizerReplyLabel: 'منتظم کا جواب:',
      signInPrompt: 'رابطے کی درخواست بھیجنے کے لیے سائن ان کریں۔',
      signInButton: 'سائن ان کریں',
      requestSentTitle: 'درخواست بھیج دی گئی',
      requestSentDesc: 'منتظم کو آپ کی درخواست کی اطلاع مل گئی ہے۔ جواب اور نمبر Profile > My Activity میں نظر آئے گا۔',
      yourNameLabel: 'آپ کا نام',
      yourNamePlaceholder: 'اپنا نام درج کریں',
      shortMessageLabel: 'مختصر پیغام',
      shortMessagePlaceholder: 'مثلاً: السلام علیکم، مجھے مقام یا وقت کے بارے میں معلومات درکار ہیں۔',
      organizerCanReplyNote: 'منتظم ایپ کے اندر جواب دے سکتا ہے',
      sending: 'بھیجا جا رہا ہے...',
      sendRequest: 'درخواست بھیجیں',
      sendError: 'درخواست بھیجنے میں مسئلہ آیا۔ دوبارہ کوشش کریں۔',
      contactButton: 'رابطہ کریں',
      noNumberSaved: 'کوئی نمبر محفوظ نہیں',
      tapYesToViewNumber: 'نمبر دیکھنے کے لیے {yes} دبائیں۔',
      signInToViewNumber: 'نمبر دیکھنے کے لیے سائن ان کریں۔',
      hiddenForPrivacy: 'رازداری کے لیے نمبر پوشیدہ ہے۔',
      sharedByOrganizer: 'منتظم کی جانب سے شیئر کیا گیا',
      sharedByFamily: 'خاندان کی جانب سے شیئر کیا گیا',
      privacyUpdateTitle: 'رابطہ نمبر پرائیویسی اپڈیٹ',
      privacyUpdateBody: 'حفاظت کے لیے آپ کی پرانی لسٹنگز کے نمبر ڈیفالٹ طور پر "پوشیدہ" کر دیے گئے ہیں۔ آپ ایڈٹ کر کے کبھی بھی تبدیل کر سکتے ہیں۔',
      viewListings: 'لسٹنگز دیکھیں',
      gotIt: 'سمجھ گیا',
      legacyNoticeBannerPrefix: 'پرانی لسٹنگز کا رابطہ نمبر اب ڈیفالٹ طور پر ',
      legacyNoticeBannerSuffix: ' کر دیا گیا ہے۔ آپ لسٹنگ ایڈٹ کر کے تبدیل کر سکتے ہیں۔',
    },
    privateInvite: {
      badge: 'نجی تقریب',
      privateBadgeFull: 'نجی تقریب',
      verifying: 'نجی تقریب کی تصدیق ہو رہی ہے...',
      loginRequiredTitle: 'لنک کھولنے کے لیے لاگ ان ضروری ہے',
      loginRequiredDesc: 'یہ صرف مدعو مہمانوں کے لیے ایک نجی تقریب ہے۔ تفصیل دیکھنے کے لیے پہلے سائن ان کریں۔',
      backToHome: 'ہوم پر واپس جائیں',
      invalidTitle: 'دعوتی لنک دستیاب نہیں',
      invalidDefaultError: 'یہ نجی لنک بند کر دیا گیا ہے یا درست نہیں ہے۔',
      linkEnabledToast: 'دعوتی لنک دوبارہ فعال کر دیا گیا ہے۔',
      linkDisabledToast: 'دعوتی لنک بند کر دیا گیا ہے۔ نئے لوگ اب اس لنک سے نہیں کھول سکیں گے۔',
      linkRegeneratedToast: 'نیا نجی دعوتی لنک بن گیا ہے۔ پرانا لنک اب کام نہیں کرے گا۔',
      switchedToPublicToast: 'ایونٹ عوامی کرنے کے لیے Pending منظوری میں بھیج دیا گیا ہے۔',
      switchedToPrivateToast: 'ایونٹ اب نجی ہے اور لائیو ہے۔',
      controlsTitle: 'نجی تقریب · دعوتی کنٹرولز',
      inviteGreeting: '{name} نے آپ کو ایک نجی تقریب میں مدعو کیا ہے۔',
      linkPausedNote: 'دعوتی لنک فی الحال بند ہے۔ مہمانوں کو مدعو کرنے کے لیے فعال کریں یا نیا لنک بنائیں۔',
      regenerateLink: 'نیا لنک بنائیں',
      regenerateNote: 'نیا لنک بنانے یا لنک بند کرنے پر پرانا لنک فوراً کام کرنا بند کر دیتا ہے۔',
      visibilityPrefix: 'ظاہری حالت:',
      publicOptionLabel: 'عوامی تقریب',
      privateOptionLabel: 'نجی تقریب',
      switchToPublicHint: 'عوامی کرنے پر ایونٹ Pending میں جائے گا اور ایڈمن منظوری کے بعد لائیو ہوگا۔',
      switchToPrivateHint: 'نجی کرنے پر ایونٹ عوامی فیڈ اور سرچ سے ہٹ کر صرف مدعو افراد کو نظر آئے گا۔',
      makePublicButton: 'عوامی کریں',
      makePrivateButton: 'نجی کریں',
      updating: 'اپڈیٹ ہو رہا ہے...',
      confirmPublicBody: 'کیا آپ واقعی اس نجی تقریب کو عوامی کرنا چاہتے ہیں؟ یہ Pending میں جائے گی اور ایڈمن منظوری کے بعد سب کو نظر آئے گی۔',
      confirmPublicButton: 'جی ہاں، عوامی کریں',
      statusHidden: 'نجی · پوشیدہ',
      statusPending: 'نجی · Pending',
      statusRejected: 'نجی · مسترد',
      statusLive: 'نجی · لائیو',
      statusPast: 'نجی · {past}',
      onlyVisibleToYou: 'صرف آپ کو نظر آتا ہے',
      noGuestResponses: 'ابھی تک کسی مہمان کا جواب نہیں آیا۔',
    },
    activity: {
      replyError: 'جواب بھیجنے میں مسئلہ آیا۔',
      emptyListings: 'آپ نے ابھی تک کوئی لسٹنگ شامل نہیں کی ہے۔',
      emptyFilteredListings: 'کوئی {filter} لسٹنگ نہیں ہے۔',
      defaultRejectionReason: 'لسٹنگ ایڈمن رہنما اصولوں کے مطابق نہیں تھی۔',
      emptyRsvp: 'آپ نے ابھی تک کسی ایونٹ پر Yes، Maybe یا No نہیں دبایا۔',
      emptyFilteredRsvp: 'اس فلٹر کے لیے کوئی ایونٹ نہیں ملا۔',
      inboxHeading: 'رابطے کی درخواستیں',
      yourReplyLabel: 'آپ کا جواب:',
      replyPlaceholder: 'مختصر جواب لکھیں (اختیاری)...',
      replyAndShare: 'جواب دیں اور نمبر شیئر کریں',
      replyOnly: 'صرف جواب دیں',
      decline: 'معذرت کریں',
      sentRequestsHeading: 'آپ کی بھیجی گئی درخواستیں',
      reminderHint: 'Yes یا Maybe کرنے پر ایونٹ شروع ہونے سے 2 گھنٹے پہلے یاد دہانی ملے گی۔',
      signInNotificationsHint: 'اکاؤنٹ اطلاعات کے لیے سائن ان کریں۔',
      emptyNotifications: 'ابھی کوئی اطلاع نہیں ہے۔',
      contactNotifPrefix: 'رابطہ',
      directMessageFallback: 'براہ راست پیغام',
      repostButton: 'دوبارہ پوسٹ کریں',
    },
    report: {
      spamLabel: 'اسپام',
      spamDesc: 'جعلی لسٹنگ، تشہیر یا بار بار اسپام',
      wrongInfoLabel: 'غلط معلومات',
      wrongInfoDesc: 'تاریخ، وقت، مقام یا نام میں غلط تفصیلات',
      objectionableLabel: 'قابلِ اعتراض مواد',
      objectionableDesc: 'نامناسب تصویر، الفاظ یا نقصان دہ مواد',
      otherLabel: 'دیگر',
      otherDesc: 'کوئی اور وجہ (نیچے تفصیل لکھیں)',
      submitError: 'رپورٹ جمع نہیں ہو سکی۔ دوبارہ کوشش کریں۔',
      submittedTitle: 'رپورٹ درج ہو گئی',
      submittedAutoReview: '3 یا زیادہ رپورٹس آنے پر یہ لسٹنگ خودکار طور پر ایڈمن جائزے میں بھیج دی گئی ہے۔',
      submittedThanks: 'شکریہ۔ ایڈمن ٹیم اس رپورٹ کا جائزہ لے گی۔',
      signInPrompt: 'کسی لسٹنگ کی رپورٹ کے لیے برائے مہربانی سائن ان کریں۔',
      signInButton: 'سائن ان کریں',
      reasonLabel: 'رپورٹ کی وجہ منتخب کریں *',
      autoReviewToast: 'شکریہ۔ 3 رپورٹس کے بعد یہ لسٹنگ ایڈمن جائزے میں بھیج دی گئی ہے۔',
    },
    profileUi: {
      enterPasswordError: 'اکاؤنٹ حذف کرنے کے لیے موجودہ پاسورڈ درج کریں۔',
      typeDeleteError: 'تصدیق کے لیے نیچے باکس میں DELETE لکھیں۔',
      shareAppText: 'Shia Updates — Majlis، Jashan، Inteqal، نماز کے اوقات اور شیعہ ہجری کیلنڈر ایک جگہ۔\n{url}',
      appLinkCopied: 'ایپ لنک کاپی ہو گیا۔',
      donateHelpSubtitle: 'اس ایپ کو چلاتے رہنے میں مدد کریں',
      shareWithCommunity: 'دوستوں اور کمیونٹی کے ساتھ شیئر کریں',
      deleteAccountWarning: 'اکاؤنٹ حذف کرنے پر آپ کا پروفائل ڈیٹا اور لاگ ان رسائی مستقل طور پر ختم ہو جائے گی۔ یہ عمل واپس نہیں ہو سکتا۔',
      enterPasswordLabel: 'پاسورڈ درج کریں *',
      enterPasswordPlaceholder: 'اپنا موجودہ پاسورڈ لکھیں',
      confirmDeleteInstructionPrefix: 'تصدیق کے لیے ',
      confirmDeleteInstructionSuffix: ' لکھیں *',
      namePlaceholder: 'اپنا نام درج کریں',
      onlyVisibleToYou: 'صرف آپ کو نظر آتا ہے',
      homeDefaultLabel: 'ہوم پر شروع میں دکھائیں',
      optionalParen: '(اختیاری)',
      noneOption: 'کوئی نہیں',
      homeDefaultHint: '"کوئی نہیں" منتخب ہونے پر تمام ایونٹس شروع میں دکھائی دیتے ہیں۔',
      urduRtlNote: 'اردو منتخب کرنے پر پوری ایپ RTL لے آؤٹ میں بدل جاتی ہے۔',
      wrongCredentials: 'ای میل یا پاسورڈ غلط ہے۔',
      passwordMismatch: 'پاسورڈ اور کنفرم پاسورڈ مطابقت نہیں رکھتے۔',
      browseWithoutLogin: 'لاگ ان کے بغیر ایونٹس دیکھیں',
      wrongCurrentPassword: 'غلط پاسورڈ۔ درست پاسورڈ درج کریں۔',
      tooManyAttempts: 'بہت زیادہ کوششیں ہوئیں۔ تھوڑی دیر بعد کوشش کریں۔',
      reloginToDelete: 'حفاظت کے لیے اکاؤنٹ حذف کرنے سے پہلے دوبارہ لاگ ان کریں۔',
      googleVerifyCancelled: 'Google تصدیق منسوخ کر دی گئی۔',
      gpsUnavailable: 'اس براؤزر میں GPS دستیاب نہیں۔ نیچے سے شہر منتخب کریں۔',
      gpsDetectFailed: 'موجودہ GPS مقام معلوم نہیں ہو سکا۔ شہر دستی طور پر منتخب کریں۔',
      noCityFound: 'کوئی شہر نہیں ملا۔',
      donateSubtitle: 'اس ایپ کو چلاتے رہنے میں مدد کریں۔',
      donateScreenshotHint: 'عطیہ کے بعد آپ اختیاری طور پر ادائیگی کا اسکرین شاٹ ایڈمن کو بھیج سکتے ہیں۔',
    },
    commonMisc: {
      offlineBanner: 'انٹرنیٹ بند ہے — محفوظ شدہ ڈیٹا نظر آ رہا ہے',
      calendarFileDownloaded: 'کیلنڈر فائل ڈاؤن لوڈ ہو گئی۔',
      imageSaved: 'تصویر محفوظ ہو گئی۔',
      imageSaveFailed: 'تصویر محفوظ نہیں ہو سکی۔',
      saveImage: 'تصویر محفوظ کریں',
      deleteFailed: 'لسٹنگ حذف نہیں ہو سکی۔ دوبارہ کوشش کریں۔',
      yearsSuffix: 'سال',
      parentPrefix: 'والد/والدہ',
      moonNoteEmpty: 'نوٹ: چاند دیکھنے کا کوئی الگ نوٹ درج نہیں ہے۔',
      tapToViewDate: 'تاریخ دیکھنے کے لیے ٹیپ کریں',
      mourningGroup: 'سوگ / عزاداری',
      celebrationGroup: 'جشن / خوشی',
      communityBrands: 'کمیونٹی برانڈز',
      togetherWithZuhr: 'ظہر کے ساتھ',
      zuhrAndAsrCombined: 'ظہر و عصر ساتھ',
      uploadLargerClearPhoto: 'برائے مہربانی صاف اور بڑی تصویر اپ لوڈ کریں۔',
      createInteqalTitle: 'Inteqal پوسٹ کریں',
      editInteqalTitle: 'Inteqal ایڈٹ کریں',
      installButton: 'انسٹال کریں',
      closeButton: 'بند کریں',
      safariHintPrefix: 'Safari میں',
      safariHintSteps: 'Share پر ٹیپ کریں اور “Add to Home Screen” منتخب کریں۔',
      androidHintAddHome: '“Add to Home screen” منتخب کریں۔',
      reminderInTwoHours: 'تقریباً 2 گھنٹے میں شروع ہوگا',
      reminderInMinutes: '{minutes} منٹ میں شروع ہوگا',
      reminderStartingSoon: 'جلد شروع ہونے والا ہے',
      sharePrivatePrefix: 'نجی تقریب',
      verifiedApprovedToast: 'تصدیق شدہ منتظم: Inteqal اطلاع خودکار منظور ہو کر لائیو ہو گئی!',
      eventPublishedAdminToast: 'ایڈمن لسٹنگ شائع ہو کر لائیو ہو گئی!',
      eventPendingVerifiedToast: 'تصدیق شدہ منتظم: آپ کا ایونٹ Pending منظوری کے لیے بھیج دیا گیا ہے۔',
      inteqalAutoApprovedToast: 'تصدیق شدہ منتظم: Inteqal اطلاع خودکار منظور ہو کر لائیو ہو گئی!',
      reportSignInRequired: 'رپورٹ جمع کرنے سے پہلے سائن ان کریں۔',
      reportAlreadySubmitted: 'آپ اس لسٹنگ کی پہلے ہی رپورٹ کر چکے ہیں۔',
      reportUnavailable: 'یہ لسٹنگ رپورٹ کے لیے دستیاب نہیں ہے۔',
      verifiedGrantedNotif: 'ایڈمن نے آپ کو تصدیق شدہ منتظم قرار دیا ہے۔ اب آپ کی لسٹنگز (زیادہ سے زیادہ 3/دن) خودکار منظور ہوں گی۔',
      verifiedRevokedNotif: 'ایڈمن نے آپ کی تصدیق شدہ منتظم حیثیت ہٹا دی ہے۔ آئندہ لسٹنگز منظوری کے بعد لائیو ہوں گی۔',
      contactReqSignIn: 'رابطے کی درخواست بھیجنے سے پہلے لاگ ان کریں۔',
      contactReqOwnListing: 'آپ اپنی ہی لسٹنگ پر رابطے کی درخواست نہیں بھیج سکتے۔',
      contactReqNameRequired: 'اپنا نام درج کریں۔',
      contactReqMsgRequired: 'مختصر پیغام لکھیں (کم از کم 2 حروف)۔',
      contactReqNotifTitlePrefix: 'نئی رابطہ درخواست',
      contactReqMissingNumber: 'لسٹنگ کا رابطہ نمبر نہیں ملا؛ پہلے ایڈٹ میں درست نمبر محفوظ کریں۔',
      contactReplySharedDefault: 'اب آپ دیے گئے نمبر پر رابطہ کر سکتے ہیں۔',
      contactReplyDeclinedDefault: 'فی الحال نمبر شیئر نہیں کیا جا سکتا۔',
      contactReplyAckDefault: 'آپ کا پیغام موصول ہو گیا ہے۔',
      contactReplyNotifTitlePrefix: 'رابطہ جواب',
      contactReplySharedNotifBody: 'منتظم نے اپنا رابطہ نمبر ایپ میں شیئر کیا ہے۔ Profile > My Activity میں دیکھیں۔',
      contactReplyGenericNotifBody: 'منتظم نے آپ کی رابطے کی درخواست کا جواب دیا ہے۔',
      inviteOnlyPrivateError: 'دعوتی لنکس صرف نجی تقریبات کے لیے دستیاب ہیں۔',
      rejectedCannotPrivateError: 'مسترد شدہ لسٹنگ کو نجی نہیں کیا جا سکتا۔',
      visitWebsite: 'ویب سائٹ دیکھیں',
      loadingEventForEdit: 'ترمیم کے لیے ایونٹ لوڈ ہو رہا ہے...',
      inteqalUpdatedActiveToast: 'Inteqal اپڈیٹ ہو گیا ہے اور Namaz-e-Janaza کے 24 گھنٹے بعد تک عوامی رہے گا۔',
      inteqalUpdatedExpiredToast: 'Inteqal اپڈیٹ ہو گیا ہے۔ Namaz-e-Janaza + 24 گھنٹے کا وقت گزرنے کی وجہ سے یہ صرف My Events میں نظر آئے گا۔',
      profileMyActivity: 'میری سرگرمی',
      profileMyActivitySubtitle: 'میرے ایونٹس، دلچسپی اور اطلاعات',
      profileRejectedBadge: 'مسترد',
      profileLanguageDisplay: 'زبان اور ڈسپلے',
      profileDonate: 'عطیہ دیں',
      profileShareApp: 'یہ ایپ شیئر کریں',
      profileHelpAbout: 'مدد اور معلومات',
      profileHelpSubtitle: 'رازداری کی پالیسی، شرائط، رابطہ',
      profileSignOutSubtitle: 'اپنے اکاؤنٹ سے سائن آؤٹ کریں',
      profileDeletePermanentSubtitle: 'اکاؤنٹ مستقل طور پر حذف کریں',
      venueNameOptionalLabel: 'مقام کا نام (اختیاری)',
      additionalInfoTitle: 'اضافی معلومات',
      additionalNotesOptionalLabel: 'اضافی نوٹس (اختیاری)',
      listingSubmissionStatusTitle: 'لسٹنگ جمع اور حیثیت',
    },
    adminUi: {
      todaysEventsLabel: 'آج کے ایونٹس',
      todaysEventsSub: 'آج کے لائیو اور مقررہ ایونٹس',
      todaysReportsLabel: 'آج کی رپورٹس',
      privateEventsTitle: 'نجی تقریبات',
      privateEventsEmpty: 'ابھی کوئی نجی تقریب نہیں ہے۔',
      bannerDesktopHint: 'اختیاری 2:1 لینڈاسکیپ کراپ۔ خالی چھوڑنے پر 1:1 موبائل تصویر سینٹر کراپ ہوگی۔',
      moonSightingPlaceholder: 'مثلاً: ممبئی میں 14 تاریخ کو چاند نظر آیا',
      categoryRecropNotice: 'تصویر منتخب ہو گئی ہے۔ نیچے کیٹگری منتخب کریں — درست تناسب کے ساتھ کراپر کھل جائے گا۔',
      faceGuideCenter: 'چہرہ فریم کے درمیان رکھیں',
    },
  },
};

export function interpolate(
  template: string,
  vars: Record<string, string | number>
): string {
  return template.replace(/\{(\w+)\}/g, (_, k) =>
    vars[k] !== undefined ? String(vars[k]) : `{${k}}`
  );
}
