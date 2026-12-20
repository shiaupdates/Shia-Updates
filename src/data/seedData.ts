import type {
  CityItem,
  CommunityEvent,
  EventCategory,
  EventSubcategory,
  PromotionalBanner,
} from '../types';
import { addDaysToDateStr, getTodayDateStr } from '../utils/formatters';

export const GENERATED_IMAGES = {
  majlisBanner: '/src/assets/images/banner_muharram_majlis_1794843732115.jpg',
  iftarBanner: '/src/assets/images/banner_iftar_gathering_1794843731823.jpg',
  businessBanner: '/src/assets/images/banner_community_business_1794843732413.jpg',
  shabEDariPoster: '/src/assets/images/event_shab_e_dari_1794843732389.jpg',
  communityHallPoster: '/src/assets/images/event_community_hall_1794843733160.jpg',
};

export const POSTER_PRESETS: Array<{ label: string; url: string }> = [
  { label: 'Imambargah Majlis Hall', url: GENERATED_IMAGES.majlisBanner },
  { label: 'Courtyard Shabbedari', url: GENERATED_IMAGES.shabEDariPoster },
  { label: 'Community Iftar Table', url: GENERATED_IMAGES.iftarBanner },
  { label: 'Community Auditorium', url: GENERATED_IMAGES.communityHallPoster },
  { label: 'Artisan Attar & Crafts', url: GENERATED_IMAGES.businessBanner },
];

export const INITIAL_CITIES: CityItem[] = [
  { id: 'city_mumbai', name: 'Mumbai', state: 'Maharashtra', country: 'India', isActive: true, sortOrder: 1 },
  { id: 'city_pune', name: 'Pune', state: 'Maharashtra', country: 'India', isActive: true, sortOrder: 2 },
  { id: 'city_ahmedabad', name: 'Ahmedabad', state: 'Gujarat', country: 'India', isActive: true, sortOrder: 3 },
  { id: 'city_hyderabad', name: 'Hyderabad', state: 'Telangana', country: 'India', isActive: true, sortOrder: 4 },
  { id: 'city_delhi', name: 'Delhi', state: 'Delhi NCR', country: 'India', isActive: true, sortOrder: 5 },
  { id: 'city_lucknow', name: 'Lucknow', state: 'Uttar Pradesh', country: 'India', isActive: true, sortOrder: 6 },
  { id: 'city_bengaluru', name: 'Bengaluru', state: 'Karnataka', country: 'India', isActive: true, sortOrder: 7 },
  { id: 'city_chennai', name: 'Chennai', state: 'Tamil Nadu', country: 'India', isActive: true, sortOrder: 8 },
];

export const DEFAULT_MAJLIS_SUBCATEGORIES: EventSubcategory[] = [
  { id: 'sub_majlis_shahadat_wafat', name: 'Shahadat/Wafat', isActive: true, sortOrder: 1 },
  { id: 'sub_majlis_esal_e_sawab', name: 'Esal E Sawab', isActive: true, sortOrder: 2 },
  { id: 'sub_majlis_teejah', name: 'Teejah', isActive: true, sortOrder: 3 },
  { id: 'sub_majlis_daswan', name: 'Daswan', isActive: true, sortOrder: 4 },
  { id: 'sub_majlis_beeswan', name: 'Beeswan', isActive: true, sortOrder: 5 },
  { id: 'sub_majlis_teeswan', name: 'Teeswan', isActive: true, sortOrder: 6 },
  { id: 'sub_majlis_chaliswan', name: 'Chaliswan', isActive: true, sortOrder: 7 },
  { id: 'sub_majlis_barsi', name: 'Barsi', isActive: true, sortOrder: 8 },
];

export const DEFAULT_JULOOS_SUBCATEGORIES: EventSubcategory[] = [
  { id: 'sub_juloos_ayyam', name: 'Ayyam', isActive: true, sortOrder: 1 },
  { id: 'sub_juloos_wiladat', name: 'Wiladat', isActive: true, sortOrder: 2 },
];

export const DEFAULT_RAMZAN_SUBCATEGORIES: EventSubcategory[] = [
  { id: 'sub_ramzan_sehri', name: 'Sehri', isActive: true, sortOrder: 1 },
  { id: 'sub_ramzan_iftaar', name: 'Iftaar', isActive: true, sortOrder: 2 },
];

export const DEFAULT_ESAL_E_SAWAB_SUBCATEGORIES: EventSubcategory[] = [
  { id: 'sub_esal_teeja', name: 'Teeja', isActive: true, sortOrder: 1 },
  { id: 'sub_esal_chaliswa', name: 'Chaliswa', isActive: true, sortOrder: 2 },
  { id: 'sub_esal_barsi', name: 'Barsi', isActive: true, sortOrder: 3 },
  { id: 'sub_esal_other', name: 'Other', isActive: true, sortOrder: 4 },
];

export function getDefaultSubcategoriesForCategory(
  categoryId: string,
  categoryName?: string
): EventSubcategory[] {
  const normalizedName = (categoryName || '').trim().toLowerCase();
  if (categoryId === 'cat_majlis' || normalizedName === 'majlis') {
    return DEFAULT_MAJLIS_SUBCATEGORIES.map((s) => ({ ...s }));
  }
  if (categoryId === 'cat_juloos' || normalizedName === 'juloos') {
    return DEFAULT_JULOOS_SUBCATEGORIES.map((s) => ({ ...s }));
  }
  if (categoryId === 'cat_ramzan' || /^ram[az]an$/.test(normalizedName)) {
    return DEFAULT_RAMZAN_SUBCATEGORIES.map((s) => ({ ...s }));
  }
  if (
    categoryId === 'cat_esal_e_sawab' ||
    categoryId === 'cat_fateha' ||
    /\b(esal[\s-]*e[\s-]*sawab|esale[\s-]*sawab|fateha|fatiha)\b/i.test(normalizedName)
  ) {
    return DEFAULT_ESAL_E_SAWAB_SUBCATEGORIES.map((s) => ({ ...s }));
  }
  return [];
}

export function resolveCategorySubcategories(cat?: Pick<EventCategory, 'id' | 'name' | 'subcategories'>): EventSubcategory[] {
  if (!cat) return [];
  const raw = Array.isArray(cat.subcategories)
    ? cat.subcategories
    : getDefaultSubcategoriesForCategory(cat.id, cat.name);
  return [...raw].sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
}

export const INITIAL_CATEGORIES: EventCategory[] = [
  {
    id: 'cat_majlis',
    name: 'Majlis',
    nameHi: 'मजलिस',
    nameUr: 'مجلس',
    iconName: 'mic',
    colorHex: '#064E3B',
    isActive: true,
    sortOrder: 1,
    subcategories: DEFAULT_MAJLIS_SUBCATEGORIES.map((s) => ({ ...s })),
  },
  {
    id: 'cat_juloos',
    name: 'Juloos',
    nameHi: 'जुलूस',
    nameUr: 'جلوس',
    iconName: 'flag',
    colorHex: '#1E293B',
    isActive: true,
    sortOrder: 2,
    subcategories: DEFAULT_JULOOS_SUBCATEGORIES.map((s) => ({ ...s })),
  },
  {
    id: 'cat_amaal',
    name: 'Amaal',
    nameHi: 'आमाल',
    nameUr: 'اعمال',
    iconName: 'book',
    colorHex: '#B4832E',
    isActive: true,
    sortOrder: 4,
  },
  {
    id: 'cat_shab_e_dari',
    name: 'Shabbedari',
    nameHi: 'शब्बेदारी',
    nameUr: 'شبداری',
    iconName: 'moon',
    colorHex: '#0F172A',
    isActive: true,
    sortOrder: 5,
  },
  {
    id: 'cat_ramzan',
    name: 'Ramzan',
    nameHi: 'रमज़ान',
    nameUr: 'رمضان',
    iconName: 'moon',
    colorHex: '#0F172A',
    isActive: true,
    sortOrder: 6,
    subcategories: DEFAULT_RAMZAN_SUBCATEGORIES.map((s) => ({ ...s })),
  },
  {
    id: 'cat_intaqal',
    name: 'Inteqal',
    nameHi: 'इंतिक़ाल',
    nameUr: 'انتقال',
    iconName: 'grave',
    colorHex: '#1F2937',
    isActive: true,
    sortOrder: 7,
  },
  {
    id: 'cat_esal_e_sawab',
    name: 'Esal E Sawab',
    nameHi: 'ईसाल-ए-सवाब',
    nameUr: 'ایصالِ ثواب',
    iconName: 'prayer_hands',
    colorHex: '#1F2937',
    isActive: true,
    sortOrder: 8,
    subcategories: DEFAULT_ESAL_E_SAWAB_SUBCATEGORIES.map((s) => ({ ...s })),
  },
  {
    id: 'cat_dastarkhwan',
    name: 'Dastarkhwan',
    nameHi: 'दस्तरख़्वान',
    nameUr: 'دسترخوان',
    iconName: 'utensils',
    colorHex: '#065F46',
    isActive: true,
    sortOrder: 9,
  },
  {
    id: 'cat_jashan',
    name: 'Mehfil',
    nameHi: 'महफ़िल',
    nameUr: 'محفل',
    iconName: 'sparkles',
    colorHex: '#B4832E',
    isActive: true,
    sortOrder: 10,
  },
];

export function buildStarterBanners(adminUid = 'seed_admin'): PromotionalBanner[] {
  const today = getTodayDateStr();
  const nextMonth = addDaysToDateStr(today, 30);
  return [
    {
      id: 'banner_mumbai_majlis',
      title: 'Weekly Thursday Majlis & Dua-e-Kumail — Dongri',
      subtitle: 'Confirm your attendance early so trustees can prepare Niyaz & seating thoughtfully.',
      type: 'community',
      imageUrl: GENERATED_IMAGES.majlisBanner,
      city: 'Mumbai',
      startDate: today,
      endDate: nextMonth,
      durationDays: 30,
      placement: 'home_carousel',
      status: 'active',
      submittedByUid: adminUid,
      clicks: 42,
    },
    {
      id: 'banner_community_iftar',
      title: 'Community Hospitality & Niyaz Zero-Wastage Drive',
      subtitle: 'Mark Yes, No, or Maybe on every Mumbai Imambargah gathering to help reduce food surplus.',
      type: 'announcement',
      imageUrl: GENERATED_IMAGES.iftarBanner,
      city: 'Mumbai',
      startDate: today,
      endDate: nextMonth,
      durationDays: 30,
      placement: 'home_carousel',
      status: 'active',
      submittedByUid: adminUid,
      clicks: 28,
    },
    {
      id: 'banner_sponsored_attar',
      title: 'Al-Kauthar Attar & Islamic Calligraphy Studio',
      subtitle: 'Hand-blended alcohol-free Kannauj attar, wooden tasbih, and framed Kufic art in Crawford Market.',
      type: 'sponsored',
      businessName: 'Al-Kauthar Artisans Mumbai',
      businessCategory: 'Islamic Books & Crafts',
      contactDetails: '+91 98201 44510 · Crawford Market, Mumbai',
      imageUrl: GENERATED_IMAGES.businessBanner,
      linkUrl: 'https://maps.google.com/?q=Crawford+Market+Mumbai',
      city: 'Mumbai',
      startDate: today,
      endDate: nextMonth,
      durationDays: 30,
      placement: 'home_carousel',
      status: 'active',
      submittedByUid: adminUid,
      clicks: 19,
    },
  ];
}

export function buildStarterEvents(adminUid = 'seed_admin'): CommunityEvent[] {
  const today = getTodayDateStr();
  const tomorrow = addDaysToDateStr(today, 1);
  const inFiveDays = addDaysToDateStr(today, 5);
  const inSevenDays = addDaysToDateStr(today, 7);
  const twoDaysAgo = addDaysToDateStr(today, -2);

  return [
    {
      id: 'ev_mumbai_majlis_today',
      title: 'Majlis-e-Aza & Dua-e-Kumail',
      categoryId: 'cat_majlis',
      categoryName: 'Majlis',
      description:
        'Evening Majlis followed by Ziyarat-e-Ashura and collective Dua-e-Kumail recitation. Dedicated upper gallery seating arranged for ladies and elders with elevator access.',
      posterUrl: GENERATED_IMAGES.majlisBanner,
      audienceType: 'both',
      eventDate: today,
      startTime: '20:00',
      endTime: '21:45',
      preacherName: 'Maulana Syed Ali Raza Zaidi',
      organizerId: adminUid,
      organizerName: 'Anjuman-e-Imamia Dongri',
      contactNumber: '+91 98204 11209',
      contactVisibility: 'hidden',
      city: 'Mumbai',
      venueName: 'Mughal Masjid & Imambargah',
      address: 'Imamwada Road, Dongri, Mumbai 400009',
      mapQuery: 'Mughal Masjid Dongri Mumbai',
      latitude: 18.9585,
      longitude: 72.8384,
      foodAvailable: true,
      foodDetails: 'Take Away',
      additionalInfo: 'Please mark YES in advance so Niyaz boxes are prepared accurately.',
      status: 'published',
      moderationStatus: 'approved',
      yesCount: 148,
      noCount: 12,
      maybeCount: 29,
      totalResponses: 189,
    },
    {
      id: 'ev_mumbai_women_amaal',
      title: 'Ladies Special Amaal & Hadith-e-Kisa',
      categoryId: 'cat_amaal',
      categoryName: 'Amaal',
      description:
        'Afternoon spiritual gathering exclusively for women featuring Surah Yasin, Hadith-e-Kisa, and a reflective talk on family harmony in the light of Nahjul Balagha.',
      posterUrl: GENERATED_IMAGES.communityHallPoster,
      audienceType: 'women',
      eventDate: today,
      startTime: '15:30',
      endTime: '17:00',
      preacherName: 'Zakira Kaniz Fatima Naqvi',
      organizerId: adminUid,
      organizerName: 'Zainabiya Women Welfare Wing',
      contactNumber: '+91 98211 67320',
      contactVisibility: 'hidden',
      city: 'Mumbai',
      venueName: 'Khoja Shia Ithna-Asheri Hall',
      address: 'Samuel Street, Dongri, Mumbai 400009',
      mapQuery: 'Samuel Street Dongri Mumbai',
      latitude: 18.957,
      longitude: 72.8371,
      foodAvailable: true,
      foodDetails: 'Dine In',
      additionalInfo: 'Childcare volunteers available near the ground courtyard.',
      status: 'published',
      moderationStatus: 'approved',
      yesCount: 86,
      noCount: 9,
      maybeCount: 18,
      totalResponses: 113,
    },
    {
      id: 'ev_mumbai_shab_e_dari',
      title: 'Shabbedari & Nauha Khwani — Bandra',
      categoryId: 'cat_shab_e_dari',
      categoryName: 'Shabbedari',
      description:
        'Two-night solemn Shabbedari gathering bringing together Matami Anjumans from Bandra, Jogeshwari, and Kurla. Separate enclosed halls for men and women.',
      posterUrl: GENERATED_IMAGES.shabEDariPoster,
      audienceType: 'men',
      eventDate: tomorrow,
      endDate: addDaysToDateStr(tomorrow, 1),
      startTime: '21:30',
      endTime: '23:45',
      preacherName: 'Maulana Sadiq Hasan Rizvi',
      organizerId: adminUid,
      organizerName: 'Bandra Imamia Youth Council',
      contactNumber: '+91 98190 55412',
      contactVisibility: 'hidden',
      city: 'Mumbai',
      venueName: 'Imambargah-e-Hussaini',
      address: 'Hill Road Lane 4, Bandra West, Mumbai 400050',
      mapQuery: 'Hill Road Bandra West Mumbai',
      latitude: 19.0596,
      longitude: 72.8295,
      foodAvailable: true,
      foodDetails: 'Dine In',
      additionalInfo: 'Two-wheeler parking available inside the adjacent school gate.',
      status: 'published',
      moderationStatus: 'approved',
      yesCount: 214,
      noCount: 19,
      maybeCount: 44,
      totalResponses: 277,
    },
    {
      id: 'ev_mumbai_iftar_fellowship',
      title: 'Community Iftaar & Youth Fellowship',
      categoryId: 'cat_ramzan',
      categoryName: 'Ramzan',
      category: 'Ramzan',
      subcategory: 'Iftaar',
      description:
        'Open community Iftaar gathering after Maghribain prayers in the courtyard. Please confirm YES at least 24 hours prior to assist the kitchen committee with exact plate counts.',
      posterUrl: GENERATED_IMAGES.iftarBanner,
      audienceType: 'both',
      eventDate: inFiveDays,
      startTime: '18:30',
      endTime: '20:30',
      preacherName: 'Maulana Murtaza Kazmi',
      organizerId: adminUid,
      organizerName: 'Mira Road Imamia Trust',
      contactNumber: '+91 98672 90814',
      contactVisibility: 'hidden',
      city: 'Mumbai',
      venueName: 'Al-Mahdi Community Courtyard',
      address: 'Shanti Park, Mira Road East, Mumbai 401107',
      mapQuery: 'Shanti Park Mira Road East',
      latitude: 19.2813,
      longitude: 72.878,
      foodAvailable: true,
      foodDetails: 'Dine In',
      additionalInfo: 'Family seating zones clearly marked.',
      status: 'published',
      moderationStatus: 'approved',
      yesCount: 310,
      noCount: 22,
      maybeCount: 54,
      totalResponses: 386,
    },
    {
      id: 'ev_pune_juloos_procession',
      title: 'Peaceful Unity Juloos & Ziyarat Gathering',
      categoryId: 'cat_juloos',
      categoryName: 'Juloos',
      description:
        'Disciplined community procession starting from Camp Imambargah with volunteer hydration stations and medical support along the route.',
      posterUrl: GENERATED_IMAGES.majlisBanner,
      audienceType: 'both',
      eventDate: inSevenDays,
      startTime: '16:00',
      endTime: '19:00',
      preacherName: 'Maulana Haider Mehdi',
      organizerId: adminUid,
      organizerName: 'Pune Imamia Welfare Committee',
      contactNumber: '+91 98230 77105',
      contactVisibility: 'hidden',
      city: 'Pune',
      venueName: 'Camp Imambargah',
      address: 'MG Road, Camp, Pune 411001',
      mapQuery: 'MG Road Camp Pune',
      latitude: 18.5158,
      longitude: 73.8794,
      foodAvailable: true,
      foodDetails: 'Take Away',
      additionalInfo: 'Volunteers report at 3:15 PM.',
      status: 'published',
      moderationStatus: 'approved',
      yesCount: 240,
      noCount: 15,
      maybeCount: 40,
      totalResponses: 295,
    },
    {
      id: 'ev_mumbai_past_majlis',
      title: 'Majlis-e-Soyem & Esal-e-Sawab',
      categoryId: 'cat_intaqal',
      categoryName: 'Inteqal',
      description:
        'Quran Khwani and Majlis-e-Tarheem held in memory of Marhum Haji Asghar Ali Merchant. Retained in past event history for organizer records.',
      posterUrl: GENERATED_IMAGES.shabEDariPoster,
      audienceType: 'both',
      eventDate: twoDaysAgo,
      startTime: '17:00',
      endTime: '18:30',
      preacherName: 'Maulana Jafar Askari',
      organizerId: adminUid,
      organizerName: 'Merchant Family & Dongri Trust',
      contactNumber: '+91 98200 19843',
      contactVisibility: 'hidden',
      city: 'Mumbai',
      venueName: 'Khoja Masjid Hall',
      address: 'Pala Gully, Dongri, Mumbai 400009',
      mapQuery: 'Khoja Masjid Dongri Mumbai',
      latitude: 18.9576,
      longitude: 72.8365,
      foodAvailable: true,
      foodDetails: 'Take Away',
      additionalInfo: 'Completed gathering archived in History.',
      status: 'completed',
      moderationStatus: 'approved',
      yesCount: 162,
      noCount: 8,
      maybeCount: 14,
      totalResponses: 184,
    },
  ];
}
