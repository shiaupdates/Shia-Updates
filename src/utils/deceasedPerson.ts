import type {
  CommunityEvent,
  EventCategory,
  InteqalAnnouncement,
  InteqalGender,
  LanguageCode,
} from '../types';
import { getEventSubcategoryLabel, isEsalESawabCategoryLike } from './categoryMigration';

export type DeceasedRequirementMode = 'always' | 'conditional' | 'none';

export interface ResolvedDeceasedInfo {
  name?: string;
  fatherName?: string;
  gender?: InteqalGender;
  photoUrl?: string;
  relationshipLabel: string | null;
  legacyNeutralFatherLabel: string | null;
  hasAnyDetails: boolean;
}

const ALWAYS_DECEASED_CATEGORY_RE =
  /\b(inteqal|intaqal|funeral|fateha|fatiha|tarheem|chaliswan?|chehlum|daswan|beeswan|teeswan|teejah|teeja|barsi|barsī|esal|esale|isal|isale)\b/i;

const ALWAYS_DECEASED_SUBCATEGORY_RE =
  /\b(esal|esale|isal|isale|teejah|teeja|soyem|daswan|beeswan|teeswan|chaliswan?|chehlum|barsi|barsī|fateha|fatiha|funeral|tarheem|qul)\b/i;

const CONDITIONAL_DECEASED_SUBCATEGORY_RE = /\b(shahadat|wafat)\b/i;

export function isAlwaysDeceasedCategory(
  cat?: Pick<EventCategory, 'id' | 'name'> | null
): boolean {
  if (!cat) return false;
  if (cat.id === 'cat_intaqal' || isEsalESawabCategoryLike(cat.id, cat.name)) return true;
  return ALWAYS_DECEASED_CATEGORY_RE.test((cat.name || '').trim());
}

export function isAlwaysDeceasedSubcategory(subcategory?: string | null): boolean {
  const clean = (subcategory || '').trim();
  if (!clean) return false;
  return ALWAYS_DECEASED_SUBCATEGORY_RE.test(clean);
}

export function isConditionalDeceasedSubcategory(subcategory?: string | null): boolean {
  const clean = (subcategory || '').trim();
  if (!clean) return false;
  return CONDITIONAL_DECEASED_SUBCATEGORY_RE.test(clean);
}

export function getDeceasedRequirementMode(params: {
  category?: Pick<EventCategory, 'id' | 'name'> | null;
  subcategory?: string | null;
}): DeceasedRequirementMode {
  if (isAlwaysDeceasedCategory(params.category)) return 'always';
  if (isAlwaysDeceasedSubcategory(params.subcategory)) return 'always';
  if (isConditionalDeceasedSubcategory(params.subcategory)) return 'conditional';
  return 'none';
}

export function normalizeDeceasedGender(raw: unknown): InteqalGender | undefined {
  if (typeof raw !== 'string') return undefined;
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'male' || normalized === 'man' || normalized === 'm') return 'male';
  if (normalized === 'female' || normalized === 'woman' || normalized === 'f') return 'female';
  return undefined;
}

export function isFatehaCategoryEvent(
  ev: Pick<CommunityEvent, 'categoryId' | 'categoryName'>
): boolean {
  return isEsalESawabCategoryLike(ev.categoryId, ev.categoryName);
}

export function getDeceasedRelationshipLabel(
  gender: InteqalGender | string | '' | undefined | null,
  fatherName: string | undefined | null,
  lang: LanguageCode = 'en',
  compact = false
): string | null {
  const cleanFather = (fatherName || '').trim();
  if (!cleanFather) return null;
  const normalizedGender = normalizeDeceasedGender(gender);
  if (!normalizedGender) return null;

  if (compact && (lang === 'en' || lang === 'hinglish')) {
    return normalizedGender === 'male' ? `S/o ${cleanFather}` : `D/o ${cleanFather}`;
  }
  if (lang === 'hi') {
    return normalizedGender === 'male' ? `सुपुत्र ${cleanFather}` : `सुपुत्री ${cleanFather}`;
  }
  if (lang === 'ur') {
    return normalizedGender === 'male' ? `ولد ${cleanFather}` : `بنتِ ${cleanFather}`;
  }
  return normalizedGender === 'male' ? `Son of ${cleanFather}` : `Daughter of ${cleanFather}`;
}

export function getDeceasedGenderLabel(
  gender: InteqalGender | string | '' | undefined | null,
  lang: LanguageCode = 'en'
): string {
  const normalizedGender = normalizeDeceasedGender(gender);
  if (normalizedGender === 'male') {
    if (lang === 'hi') return 'पुरुष';
    if (lang === 'ur') return 'مرد';
    return 'Male';
  }
  if (normalizedGender === 'female') {
    if (lang === 'hi') return 'महिला';
    if (lang === 'ur') return 'خاتون';
    return 'Female';
  }
  return '—';
}

export interface ResolvedDeceasedInfo {
  name?: string;
  fatherName?: string;
  motherOrFatherName?: string;
  gender?: InteqalGender;
  photoUrl?: string;
  thumbnailUrl?: string;
  fullPhotoUrl?: string;
  relationshipLabel: string | null;
  legacyNeutralFatherLabel: string | null;
  hasAnyDetails: boolean;
}

export function resolveEventCardImage(
  ev: Pick<
    CommunityEvent,
    'categoryId' | 'categoryName' | 'imageUrl' | 'thumbnailUrl' | 'imageType' | 'posterUrl' | 'deceasedPhoto'
  >
): { cardSrc?: string; detailSrc?: string; imageType: 'landscape' | 'portrait' } {
  const isFateha = isFatehaCategoryEvent(ev);
  const full = (ev.imageUrl || (isFateha ? ev.deceasedPhoto : '') || ev.posterUrl || (isFateha ? '' : ev.deceasedPhoto) || '').trim() || undefined;
  const thumb = (ev.thumbnailUrl || '').trim() || full;
  const imageType: 'landscape' | 'portrait' =
    ev.imageType === 'portrait' || ev.imageType === 'landscape'
      ? ev.imageType
      : isFateha
      ? 'portrait'
      : 'landscape';
  return { cardSrc: thumb, detailSrc: full, imageType };
}

export function resolveInteqalCardImage(
  item: Pick<InteqalAnnouncement, 'imageUrl' | 'thumbnailUrl' | 'photoUrl' | 'imageType'>
): { cardSrc?: string; detailSrc?: string; imageType: 'portrait' | 'landscape' } {
  const full = (item.imageUrl || item.photoUrl || '').trim() || undefined;
  const thumb = (item.thumbnailUrl || '').trim() || full;
  return {
    cardSrc: thumb,
    detailSrc: full,
    imageType: item.imageType === 'landscape' ? 'landscape' : 'portrait',
  };
}

export function hasSavedDeceasedDetails(ev: Partial<CommunityEvent> | null | undefined): boolean {
  if (!ev) return false;
  return Boolean(
    ev.deceasedName?.trim() ||
      ev.deceasedFatherName?.trim() ||
      ev.deceasedGender ||
      ev.deceasedPhoto ||
      ev.imageUrl ||
      ev.fatherName?.trim()
  );
}

export function extractEventDeceasedInfo(
  ev: Pick<
    CommunityEvent,
    | 'categoryId'
    | 'categoryName'
    | 'title'
    | 'posterUrl'
    | 'imageUrl'
    | 'thumbnailUrl'
    | 'fatherName'
    | 'deceasedPhoto'
    | 'deceasedGender'
    | 'deceasedName'
    | 'deceasedFatherName'
  > & { gender?: unknown },
  lang: LanguageCode = 'en'
): ResolvedDeceasedInfo {
  const isFateha = isFatehaCategoryEvent(ev);

  const name = (ev.deceasedName || (isFateha ? ev.title : '') || '').trim() || undefined;
  const fatherName = (ev.deceasedFatherName || ev.fatherName || '').trim() || undefined;
  const gender = normalizeDeceasedGender(ev.deceasedGender ?? ev.gender);
  const fullPhotoUrl =
    (ev.imageUrl || ev.deceasedPhoto || (isFateha ? ev.posterUrl : '') || '').trim() || undefined;
  const thumbnailUrl = (ev.thumbnailUrl || '').trim() || fullPhotoUrl;

  const relationshipLabel = getDeceasedRelationshipLabel(gender, fatherName, lang, isFateha);
  const legacyNeutralFatherLabel =
    !relationshipLabel && fatherName
      ? lang === 'hi'
        ? `पिता: ${fatherName}`
        : lang === 'ur'
        ? `والد: ${fatherName}`
        : `Father: ${fatherName}`
      : null;

  return {
    name,
    fatherName,
    motherOrFatherName: fatherName,
    gender,
    photoUrl: thumbnailUrl,
    thumbnailUrl,
    fullPhotoUrl,
    relationshipLabel,
    legacyNeutralFatherLabel,
    hasAnyDetails: Boolean(name || fatherName || gender || fullPhotoUrl),
  };
}

export function extractInteqalDeceasedInfo(
  item: Pick<
    InteqalAnnouncement,
    'deceasedName' | 'fatherName' | 'motherOrFatherName' | 'gender' | 'photoUrl' | 'imageUrl' | 'thumbnailUrl'
  >,
  lang: LanguageCode = 'en'
): ResolvedDeceasedInfo {
  const name = (item.deceasedName || '').trim() || undefined;
  const fatherName = (item.motherOrFatherName || item.fatherName || '').trim() || undefined;
  const gender = normalizeDeceasedGender(item.gender);
  const fullPhotoUrl = (item.imageUrl || item.photoUrl || '').trim() || undefined;
  const thumbnailUrl = (item.thumbnailUrl || '').trim() || fullPhotoUrl;
  const relationshipLabel = getDeceasedRelationshipLabel(gender, fatherName, lang, true);
  const legacyNeutralFatherLabel =
    !relationshipLabel && fatherName
      ? lang === 'hi'
        ? `पिता: ${fatherName}`
        : lang === 'ur'
        ? `والد: ${fatherName}`
        : `Father: ${fatherName}`
      : null;

  return {
    name,
    fatherName,
    motherOrFatherName: fatherName,
    gender,
    photoUrl: thumbnailUrl,
    thumbnailUrl,
    fullPhotoUrl,
    relationshipLabel,
    legacyNeutralFatherLabel,
    hasAnyDetails: Boolean(name || fatherName || gender || fullPhotoUrl),
  };
}

export function formatInteqalShareText(params: {
  item: InteqalAnnouncement;
  formattedJanazaTime: string;
  formattedBurialDate: string;
  shareUrl: string;
  lang?: LanguageCode;
}): string {
  const { item, formattedJanazaTime, formattedBurialDate, shareUrl, lang = 'en' } = params;
  const prefix =
    lang === 'en' ? 'Late' : item.gender === 'female' ? 'Marhooma' : 'Marhoom';
  const parent = (item.motherOrFatherName || item.fatherName || '').trim();
  const janazaVenue = item.janazaPlace?.trim() || item.city;
  const lines = [
    'إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ',
    `Inteqal Announcement: ${prefix} ${item.deceasedName}${parent ? ` (${item.gender === 'female' ? 'D/o' : 'S/o'} ${parent})` : ''}`,
    `Namaz-e-Janaza: ${formattedBurialDate} at ${formattedJanazaTime} · ${janazaVenue}`,
    `Qabristan: ${item.graveyardName}, ${item.city}`,
    shareUrl,
  ];
  return lines.filter(Boolean).join('\n');
}

export function formatFatehaShareText(params: {
  event: CommunityEvent;
  formattedDate: string;
  formattedTime?: string;
  shareUrl: string;
}): string {
  const { event, formattedDate, formattedTime, shareUrl } = params;
  const subType = getEventSubcategoryLabel(event) || 'Esal E Sawab';
  const deceased = (event.deceasedName || event.title).trim();
  const location = [event.venueName, event.city].filter(Boolean).join(', ');
  const lines = [
    'إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ',
    `${subType}: ${deceased}`,
    `Date & Time: ${formattedDate}${formattedTime ? ` · ${formattedTime}` : ''}`,
    ...(location ? [`Location: ${location}`] : []),
    shareUrl,
  ];
  return lines.filter(Boolean).join('\n');
}
