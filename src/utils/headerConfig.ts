import type {
  CommunityEvent,
  EventCategory,
  InteqalAnnouncement,
  LanguageCode,
  MainTab,
  PromotionalBanner,
} from '../types';
import type { MyEventsSubTab } from '../components/MyEventsView';
import { TRANSLATIONS } from '../i18n/translations';
import { getCategoryLabel, getEventCategoryLabel } from './formatters';
import type { DetailRoute } from './routing';

export type AuthScreenMode =
  | 'login'
  | 'register'
  | 'phone-login'
  | 'phone-register'
  | 'forgot-password'
  | 'reset-success'
  | 'verify-email';

export type ProfileSubPage = 'main' | 'edit' | 'activity' | 'language' | 'help';

export const HEADER_PAGE_TITLES = {
  home: 'Shia Updates',
  explore: 'Search',
  calendar: 'Calendar',
  myEvents: 'Events',
  myPublishedEvents: 'Events',
  profile: 'Profile',
  profileActivity: 'My Activity',
  profileLanguage: 'Language & Display',
  profileHelp: 'Help & About',
  settings: 'Settings',
  login: 'Welcome',
  register: 'Create Account',
  forgotPassword: 'Reset Password',
  resetSuccess: 'Password Updated',
  createEvent: 'Create New Event',
  editEvent: 'Edit Event',
  createInteqal: 'Inteqal Post Karein',
  editInteqal: 'Inteqal Edit Karein',
  promoteBusiness: 'Promote Your Business',
  supportCommunity: 'Donate',
  eventDetailsFallback: 'Event Details',
  inteqal: 'Inteqal',
  bannerFallback: 'Announcement',
} as const;

export interface HeaderConfigInput {
  activeTab: MainTab;
  exploreCategoryFilter: string;
  myEventsSubTab?: MyEventsSubTab;
  profileSubView?: 'profile' | 'settings';
  profileSubPage?: ProfileSubPage;
  detailRoute: DetailRoute | null;
  activeSelectedEvent: CommunityEvent | null;
  activeSelectedInteqal: InteqalAnnouncement | null;
  activeSelectedBanner: PromotionalBanner | null;
  showInteqalForm: boolean;
  editingInteqal: InteqalAnnouncement | null;
  showEventForm: boolean;
  editingEvent: CommunityEvent | null;
  showBusinessAdPage?: boolean;
  showSupportCommunityPage?: boolean;
  showAuthModal: boolean;
  authScreenMode: AuthScreenMode;
  categories: EventCategory[];
  lang: LanguageCode;
}

export interface ResolvedHeaderConfig {
  title: string;
  showBackButton: boolean;
  isHome: boolean;
  documentTitle: string;
}

function resolveAuthHeaderTitle(mode: AuthScreenMode, lang: LanguageCode): string {
  const t = TRANSLATIONS[lang];
  switch (mode) {
    case 'register':
    case 'phone-register':
      return lang === 'en' ? HEADER_PAGE_TITLES.register : t.auth.createAccountTitle;
    case 'forgot-password':
      return lang === 'en' ? HEADER_PAGE_TITLES.forgotPassword : t.auth.resetPasswordTitle;
    case 'reset-success':
      return lang === 'en' ? HEADER_PAGE_TITLES.resetSuccess : t.auth.passwordUpdatedTitle;
    case 'verify-email':
      return t.auth.verifyTitle;
    case 'login':
    case 'phone-login':
    default:
      return lang === 'en' ? HEADER_PAGE_TITLES.login : t.auth.welcomeTitle;
  }
}

export function resolveCategoryTitleById(
  categoryId: string,
  categories: EventCategory[],
  lang: LanguageCode
): string | null {
  if (!categoryId || categoryId === 'all') return null;
  const matched = categories.find((c) => c.id === categoryId);
  if (matched) {
    const label = getCategoryLabel(matched, lang).trim();
    if (label) return label;
  }
  if (categoryId === 'cat_intaqal') {
    return lang === 'hi' ? 'इंतिक़ाल' : lang === 'ur' ? 'انتقال' : HEADER_PAGE_TITLES.inteqal;
  }
  return null;
}

export function resolveAppHeaderConfig(input: HeaderConfigInput): ResolvedHeaderConfig {
  const {
    activeTab,
    exploreCategoryFilter,
    profileSubView = 'profile',
    profileSubPage = 'main',
    detailRoute,
    activeSelectedEvent,
    activeSelectedBanner,
    showInteqalForm,
    editingInteqal,
    showEventForm,
    editingEvent,
    showBusinessAdPage = false,
    showSupportCommunityPage = false,
    showAuthModal,
    authScreenMode,
    categories,
    lang,
  } = input;

  const t = TRANSLATIONS[lang];

  // 1. Authentication Screens (never display homepage title)
  if (showAuthModal) {
    const title = resolveAuthHeaderTitle(authScreenMode, lang);
    return {
      title,
      showBackButton: false,
      isHome: false,
      documentTitle: title,
    };
  }

  // 2. Dedicated Full-Page Create / Edit Event Screen
  if (showEventForm) {
    const title = editingEvent
      ? HEADER_PAGE_TITLES.editEvent
      : lang === 'en'
      ? HEADER_PAGE_TITLES.createEvent
      : t.actions.createEvent;
    return {
      title,
      showBackButton: true,
      isHome: false,
      documentTitle: `${title} — ${HEADER_PAGE_TITLES.home}`,
    };
  }

  // 3. Full-Page Inteqal Form (Create or Edit Event)
  if (showInteqalForm) {
    const title = editingInteqal
      ? HEADER_PAGE_TITLES.editInteqal
      : HEADER_PAGE_TITLES.createInteqal;
    return {
      title,
      showBackButton: true,
      isHome: false,
      documentTitle: `${title} — ${HEADER_PAGE_TITLES.home}`,
    };
  }

  // 3b. Dedicated Full-Page Promote Your Business Screen
  if (showBusinessAdPage) {
    const title = lang === 'en' ? HEADER_PAGE_TITLES.promoteBusiness : t.ads.title;
    return {
      title,
      showBackButton: true,
      isHome: false,
      documentTitle: `${title} — ${HEADER_PAGE_TITLES.home}`,
    };
  }

  // 3c. Dedicated Full-Page Donate Screen
  if (showSupportCommunityPage) {
    const title = HEADER_PAGE_TITLES.supportCommunity;
    return {
      title,
      showBackButton: true,
      isHome: false,
      documentTitle: `${title} — ${HEADER_PAGE_TITLES.home}`,
    };
  }

  // 4. Full-Page Detail Routes
  if (detailRoute) {
    if (detailRoute.kind === 'inteqal') {
      const title =
        lang === 'hi' ? 'इंतिक़ाल' : lang === 'ur' ? 'انتقال' : HEADER_PAGE_TITLES.inteqal;
      return {
        title,
        showBackButton: true,
        isHome: false,
        documentTitle: `${title} — ${HEADER_PAGE_TITLES.home}`,
      };
    }

    if (detailRoute.kind === 'banner') {
      const title = activeSelectedBanner
        ? activeSelectedBanner.type === 'sponsored'
          ? t.home.sponsored
          : activeSelectedBanner.type === 'announcement'
          ? t.home.announcement
          : t.home.communityGraphic
        : HEADER_PAGE_TITLES.bannerFallback;
      return {
        title,
        showBackButton: true,
        isHome: false,
        documentTitle: `${title} — ${HEADER_PAGE_TITLES.home}`,
      };
    }

    // detailRoute.kind === 'event': always derive from actual category in Firebase, never deceased name/description
    let categoryTitle: string = HEADER_PAGE_TITLES.eventDetailsFallback;
    if (activeSelectedEvent) {
      const matchedCat = categories.find((c) => c.id === activeSelectedEvent.categoryId);
      const resolved = getEventCategoryLabel(matchedCat, activeSelectedEvent, lang).trim();
      if (resolved) {
        categoryTitle = resolved;
      }
    }
    return {
      title: categoryTitle,
      showBackButton: true,
      isHome: false,
      documentTitle: `${categoryTitle} — ${HEADER_PAGE_TITLES.home}`,
    };
  }

  // 5. Primary Tabs
  switch (activeTab) {
    case 'explore': {
      const categoryTitle = resolveCategoryTitleById(exploreCategoryFilter, categories, lang);
      if (categoryTitle) {
        return {
          title: categoryTitle,
          showBackButton: true,
          isHome: false,
          documentTitle: `${categoryTitle} — ${HEADER_PAGE_TITLES.home}`,
        };
      }
      const title = lang === 'en' ? HEADER_PAGE_TITLES.explore : t.nav.explore;
      return {
        title,
        showBackButton: true,
        isHome: false,
        documentTitle: `${title} — ${HEADER_PAGE_TITLES.home}`,
      };
    }

    case 'calendar': {
      const title = HEADER_PAGE_TITLES.calendar;
      return {
        title,
        showBackButton: true,
        isHome: false,
        documentTitle: `${title} — ${HEADER_PAGE_TITLES.home}`,
      };
    }

    case 'my-events': {
      const title = lang === 'en' ? HEADER_PAGE_TITLES.myEvents : t.nav.myEvents;
      return {
        title,
        showBackButton: true,
        isHome: false,
        documentTitle: `${title} — ${HEADER_PAGE_TITLES.home}`,
      };
    }

    case 'profile': {
      const title =
        profileSubPage === 'activity'
          ? HEADER_PAGE_TITLES.profileActivity
          : profileSubPage === 'language'
          ? HEADER_PAGE_TITLES.profileLanguage
          : profileSubPage === 'help'
          ? HEADER_PAGE_TITLES.profileHelp
          : profileSubPage === 'edit'
          ? HEADER_PAGE_TITLES.profile
          : profileSubView === 'settings'
          ? HEADER_PAGE_TITLES.settings
          : HEADER_PAGE_TITLES.profile;
      return {
        title,
        showBackButton: true,
        isHome: false,
        documentTitle: `${title} — ${HEADER_PAGE_TITLES.home}`,
      };
    }

    case 'home':
    default:
      return {
        title: HEADER_PAGE_TITLES.home,
        showBackButton: false,
        isHome: true,
        documentTitle: `${HEADER_PAGE_TITLES.home} — ${t.tagline}`,
      };
  }
}
