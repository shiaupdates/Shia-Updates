import type { AudienceType, CommunityEvent, EventCategory, EventSubcategory } from '../types';

export const RAMZAN_CATEGORY_ID = 'cat_ramzan';
export const ESAL_E_SAWAB_CATEGORY_ID = 'cat_esal_e_sawab';
export const LEGACY_FATEHA_CATEGORY_ID = 'cat_fateha';
export const LEGACY_SEHRI_CATEGORY_ID = 'cat_sehri';
export const LEGACY_IFTAR_CATEGORY_IDS = new Set(['cat_iftar', 'cat_iftaar']);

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

export const CANONICAL_RAMZAN_CATEGORY: EventCategory = {
  id: RAMZAN_CATEGORY_ID,
  name: 'Ramzan',
  nameHi: 'रमज़ान',
  nameUr: 'رمضان',
  iconName: 'moon',
  colorHex: '#0F172A',
  isActive: true,
  sortOrder: 6,
  subcategories: DEFAULT_RAMZAN_SUBCATEGORIES.map((s) => ({ ...s })),
};

export const CANONICAL_ESAL_E_SAWAB_CATEGORY: EventCategory = {
  id: ESAL_E_SAWAB_CATEGORY_ID,
  name: 'Esal E Sawab',
  nameHi: 'ईसाल-ए-सवाब',
  nameUr: 'ایصالِ ثواب',
  iconName: 'prayer_hands',
  colorHex: '#1F2937',
  isActive: true,
  sortOrder: 8,
  subcategories: DEFAULT_ESAL_E_SAWAB_SUBCATEGORIES.map((s) => ({ ...s })),
};

const ESAL_E_SAWAB_NAME_RE =
  /\b(esal[\s-]*e[\s-]*sawab|esale[\s-]*sawab|isal[\s-]*e[\s-]*sawab|isale[\s-]*sawab|fateha|fatiha|fatihah)\b/i;

export function isEsalESawabCategoryLike(categoryId?: string | null, categoryName?: string | null): boolean {
  const cleanId = (categoryId || '').trim().toLowerCase();
  if (cleanId === ESAL_E_SAWAB_CATEGORY_ID || cleanId === LEGACY_FATEHA_CATEGORY_ID) {
    return true;
  }
  const cleanName = (categoryName || '').trim();
  return cleanName ? ESAL_E_SAWAB_NAME_RE.test(cleanName) : false;
}

export function isLegacyFatehaCategoryLike(categoryId?: string | null, categoryName?: string | null): boolean {
  const cleanId = (categoryId || '').trim().toLowerCase();
  if (cleanId === LEGACY_FATEHA_CATEGORY_ID) return true;
  const cleanName = (categoryName || '').trim();
  return cleanName ? /\b(fateha|fatiha|fatihah)\b/i.test(cleanName) : false;
}

export function isLegacySehriCategoryLike(categoryId?: string | null, categoryName?: string | null): boolean {
  const cleanId = (categoryId || '').trim().toLowerCase();
  if (cleanId === LEGACY_SEHRI_CATEGORY_ID) return true;
  return (categoryName || '').trim().toLowerCase() === 'sehri';
}

export function isLegacyIftarCategoryLike(categoryId?: string | null, categoryName?: string | null): boolean {
  const cleanId = (categoryId || '').trim().toLowerCase();
  if (LEGACY_IFTAR_CATEGORY_IDS.has(cleanId)) return true;
  return /^iftaa?r$/i.test((categoryName || '').trim());
}

export function isRamzanCategoryLike(categoryId?: string | null, categoryName?: string | null): boolean {
  const cleanId = (categoryId || '').trim().toLowerCase();
  if (cleanId === RAMZAN_CATEGORY_ID) return true;
  return /^ram[az]an$/i.test((categoryName || '').trim());
}

export function isLegacyRemovedCategory(cat: Pick<EventCategory, 'id' | 'name'>): boolean {
  const cleanId = (cat.id || '').trim().toLowerCase();
  const cleanName = (cat.name || '').trim().toLowerCase();
  if (cleanId === 'cat_namaz' || cleanName === 'namaz') return true;
  if (cleanId === LEGACY_FATEHA_CATEGORY_ID || /\b(fateha|fatiha|fatihah)\b/i.test(cleanName)) return true;
  if (cleanId === LEGACY_SEHRI_CATEGORY_ID || cleanName === 'sehri') return true;
  if (LEGACY_IFTAR_CATEGORY_IDS.has(cleanId) || /^iftaa?r$/.test(cleanName)) return true;
  return false;
}

export function mapLegacyFatehaSubcategory(rawSubcategory?: string | null): 'Teeja' | 'Chaliswa' | 'Barsi' | 'Other' {
  const clean = (rawSubcategory || '').trim().toLowerCase();
  if (!clean) return 'Other';
  if (/teejah?/.test(clean)) return 'Teeja';
  if (/chehlum|chahallum|chalisw/.test(clean)) return 'Chaliswa';
  if (/barsi|barsee/.test(clean)) return 'Barsi';
  if (/soyem|dasv|dasw|bisv|beesw|teesw|fateha|fatiha|other/.test(clean)) return 'Other';
  return 'Other';
}

export function getEventSubcategoryLabel(
  ev: Pick<CommunityEvent, 'subcategory' | 'subcategoryCustomName'>
): string {
  const cleanSub = (ev.subcategory || '').trim();
  if (!cleanSub) return '';
  if (cleanSub.toLowerCase() === 'other') {
    const custom = (ev.subcategoryCustomName || '').trim();
    return custom || 'Other';
  }
  return cleanSub;
}

export function normalizeCategoryList(categories: EventCategory[]): EventCategory[] {
  const out: EventCategory[] = [];
  const seenIds = new Set<string>();

  for (const raw of categories) {
    if (!raw || !raw.id) continue;
    if (isLegacyRemovedCategory(raw)) continue;

    let cat = { ...raw };
    if (cat.id === 'cat_intaqal' && cat.iconName === 'heart') {
      cat = { ...cat, iconName: 'grave', colorHex: cat.colorHex || '#1F2937' };
    }
    if (cat.id === 'cat_jashan' && (cat.name === 'Jashan' || cat.name === 'Jashn')) {
      cat = { ...cat, name: 'Mehfil', nameHi: 'महफ़िल', nameUr: 'محفل' };
    }
    if (cat.id === 'cat_shab_e_dari' && cat.name === 'Shab-e-Dari') {
      cat = { ...cat, name: 'Shabbedari', nameHi: 'शब्बेदारी', nameUr: 'شبداری' };
    }
    if (cat.id === RAMZAN_CATEGORY_ID) {
      const subs = Array.isArray(cat.subcategories) && cat.subcategories.length > 0
        ? cat.subcategories
        : DEFAULT_RAMZAN_SUBCATEGORIES.map((s) => ({ ...s }));
      cat = {
        ...CANONICAL_RAMZAN_CATEGORY,
        ...cat,
        name: cat.name || CANONICAL_RAMZAN_CATEGORY.name,
        subcategories: subs,
      };
    } else if (cat.id === ESAL_E_SAWAB_CATEGORY_ID) {
      const subs = Array.isArray(cat.subcategories) && cat.subcategories.length > 0
        ? cat.subcategories
        : DEFAULT_ESAL_E_SAWAB_SUBCATEGORIES.map((s) => ({ ...s }));
      cat = {
        ...CANONICAL_ESAL_E_SAWAB_CATEGORY,
        ...cat,
        colorHex: '#1F2937',
        name: cat.name || CANONICAL_ESAL_E_SAWAB_CATEGORY.name,
        subcategories: subs,
      };
    }

    if (!seenIds.has(cat.id)) {
      seenIds.add(cat.id);
      out.push(cat);
    }
  }

  if (!seenIds.has(RAMZAN_CATEGORY_ID)) {
    out.push({
      ...CANONICAL_RAMZAN_CATEGORY,
      subcategories: DEFAULT_RAMZAN_SUBCATEGORIES.map((s) => ({ ...s })),
    });
  }
  if (!seenIds.has(ESAL_E_SAWAB_CATEGORY_ID)) {
    out.push({
      ...CANONICAL_ESAL_E_SAWAB_CATEGORY,
      subcategories: DEFAULT_ESAL_E_SAWAB_SUBCATEGORIES.map((s) => ({ ...s })),
    });
  }

  return out.sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
}

export function normalizeEventAudienceType(raw: unknown): AudienceType {
  const clean = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (
    clean === 'women' ||
    clean === 'woman' ||
    clean === 'female' ||
    clean === 'females' ||
    clean === 'ladies' ||
    clean === 'lady' ||
    clean === 'women_only' ||
    clean === 'women only' ||
    clean === 'for_women' ||
    clean === 'khawateen' ||
    clean === 'sirf khawateen'
  ) {
    return 'women';
  }
  if (
    clean === 'men' ||
    clean === 'man' ||
    clean === 'male' ||
    clean === 'males' ||
    clean === 'gents' ||
    clean === 'gentlemen' ||
    clean === 'men_only' ||
    clean === 'men only' ||
    clean === 'for_men' ||
    clean === 'hazraat' ||
    clean === 'sirf hazraat'
  ) {
    return 'men';
  }
  return 'both';
}

export function normalizeEventCategoryFields(ev: CommunityEvent): CommunityEvent {
  const safeCity = typeof ev.city === 'string' ? ev.city : '';
  const rawCatName = ev.categoryName || ev.category || '';
  const normalizedAudience = normalizeEventAudienceType(
    ev.audienceType ?? (ev as { audience?: unknown }).audience
  );

  if (isEsalESawabCategoryLike(ev.categoryId, rawCatName)) {
    const mappedSub =
      ev.categoryId === ESAL_E_SAWAB_CATEGORY_ID &&
      (ev.subcategory === 'Teeja' ||
        ev.subcategory === 'Chaliswa' ||
        ev.subcategory === 'Barsi' ||
        ev.subcategory === 'Other')
        ? ev.subcategory
        : mapLegacyFatehaSubcategory(ev.subcategory);

    const nextExpiredDate = ev.expiredDate || ev.eventDate;
    const nextImageType = ev.imageType || 'portrait';

    const alreadyMigrated =
      ev.categoryId === ESAL_E_SAWAB_CATEGORY_ID &&
      ev.categoryName === 'Esal E Sawab' &&
      ev.category === 'Esal E Sawab' &&
      ev.subcategory === mappedSub &&
      ev.city === safeCity &&
      ev.audienceType === normalizedAudience &&
      ev.expiredDate === nextExpiredDate &&
      ev.imageType === nextImageType;

    if (alreadyMigrated) return ev;
    return {
      ...ev,
      city: safeCity,
      audienceType: normalizedAudience,
      categoryId: ESAL_E_SAWAB_CATEGORY_ID,
      categoryName: 'Esal E Sawab',
      category: 'Esal E Sawab',
      subcategory: mappedSub,
      expiredDate: nextExpiredDate,
      imageType: nextImageType,
    };
  }

  if (isLegacySehriCategoryLike(ev.categoryId, rawCatName)) {
    return {
      ...ev,
      city: safeCity,
      audienceType: normalizedAudience,
      categoryId: RAMZAN_CATEGORY_ID,
      categoryName: 'Ramzan',
      category: 'Ramzan',
      subcategory: 'Sehri',
    };
  }

  if (isLegacyIftarCategoryLike(ev.categoryId, rawCatName)) {
    return {
      ...ev,
      city: safeCity,
      audienceType: normalizedAudience,
      categoryId: RAMZAN_CATEGORY_ID,
      categoryName: 'Ramzan',
      category: 'Ramzan',
      subcategory: 'Iftaar',
    };
  }

  if (ev.categoryId === 'cat_jashan' && (ev.categoryName === 'Jashan' || ev.categoryName === 'Jashn')) {
    return {
      ...ev,
      city: safeCity,
      audienceType: normalizedAudience,
      categoryName: 'Mehfil',
      category: 'Mehfil',
    };
  }

  return ev.city === safeCity && ev.audienceType === normalizedAudience
    ? ev
    : { ...ev, city: safeCity, audienceType: normalizedAudience };
}
