import type {
  CommunityEvent,
  EventCategory,
  InteqalAnnouncement,
  InteqalGender,
  LanguageCode,
} from '../types';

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
  /\b(inteqal|intaqal|funeral|fateha|fatiha|tarheem|chaliswan|chehlum|daswan|beeswan|teeswan|teejah|teeja|barsi|barsī|esal|esale|isal|isale)\b/i;

const ALWAYS_DECEASED_SUBCATEGORY_RE =
  /\b(esal|esale|isal|isale|teejah|teeja|soyem|daswan|beeswan|teeswan|chaliswan|chehlum|barsi|barsī|fateha|fatiha|funeral|tarheem|qul)\b/i;

const CONDITIONAL_DECEASED_SUBCATEGORY_RE = /\b(shahadat|wafat)\b/i;

export function isAlwaysDeceasedCategory(
  cat?: Pick<EventCategory, 'id' | 'name'> | null
): boolean {
  if (!cat) return false;
  if (cat.id === 'cat_intaqal' || cat.id === 'cat_fateha') return true;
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
  if (ev.categoryId === 'cat_fateha') return true;
  return /\b(fateha|fatiha|fatihah)\b/i.test((ev.categoryName || '').trim());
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

  if (compact && lang === 'en') {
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

export function hasSavedDeceasedDetails(ev: Partial<CommunityEvent> | null | undefined): boolean {
  if (!ev) return false;
  return Boolean(
    ev.deceasedName?.trim() ||
      ev.deceasedFatherName?.trim() ||
      ev.deceasedGender ||
      ev.deceasedPhoto ||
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
  const photoUrl = (ev.deceasedPhoto || (isFateha ? ev.posterUrl : '') || '').trim() || undefined;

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
    gender,
    photoUrl,
    relationshipLabel,
    legacyNeutralFatherLabel,
    hasAnyDetails: Boolean(name || fatherName || gender || photoUrl),
  };
}

export function extractInteqalDeceasedInfo(
  item: Pick<InteqalAnnouncement, 'deceasedName' | 'fatherName' | 'gender' | 'photoUrl'>,
  lang: LanguageCode = 'en'
): ResolvedDeceasedInfo {
  const name = (item.deceasedName || '').trim() || undefined;
  const fatherName = (item.fatherName || '').trim() || undefined;
  const gender = normalizeDeceasedGender(item.gender);
  const photoUrl = (item.photoUrl || '').trim() || undefined;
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
    gender,
    photoUrl,
    relationshipLabel,
    legacyNeutralFatherLabel,
    hasAnyDetails: Boolean(name || fatherName || gender || photoUrl),
  };
}
