export const ASIA_KOLKATA_TIMEZONE = 'Asia/Kolkata';

export const NON_FATEHA_PAST_DATE_ERROR =
  'Past dates are not allowed. Please select today or a future date.';

export const FATEHA_FUTURE_DATE_ERROR =
  'Date of Death cannot be a future date. Please select today or an earlier date.';

export const END_DATE_BEFORE_START_ERROR =
  'Event End Date cannot be earlier than Event Start Date.';

export const INVALID_DATE_FORMAT_ERROR =
  'Please enter a valid date in YYYY-MM-DD format.';

export interface DateFieldValidationResult {
  valid: boolean;
  error?: string;
}

export interface EventDatesPayloadInput {
  kind?: 'event' | 'inteqal';
  categoryId?: string;
  categoryName?: string;
  eventDate?: string;
  endDate?: string;
  expiredDate?: string;
  burialDate?: string;
  todayIst?: string;
}

export interface EventDatesValidationResponse {
  valid: boolean;
  field?: 'eventDate' | 'endDate' | 'expiredDate' | 'burialDate';
  error?: string;
  todayIst: string;
}

export function getIstTodayDateStr(now: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: ASIA_KOLKATA_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);

    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;

    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Fallback below uses deterministic IST offset (+05:30)
  }

  const istMs = now.getTime() + 330 * 60 * 1000;
  const ist = new Date(istMs);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidCalendarDate(dateStr: unknown): dateStr is string {
  if (typeof dateStr !== 'string') return false;
  const trimmed = dateStr.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function addDaysCalendarStr(baseDate: string, days: number): string {
  const cleaned = (baseDate || '').trim();
  if (!isValidCalendarDate(cleaned)) {
    const fallbackToday = getIstTodayDateStr();
    if (!isValidCalendarDate(fallbackToday)) return cleaned;
    return addDaysCalendarStr(fallbackToday, days);
  }
  const [y, m, d] = cleaned.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate()
  ).padStart(2, '0')}`;
}

export function isFatehaCategoryLike(categoryId?: string, categoryName?: string): boolean {
  if (categoryId === 'cat_esal_e_sawab' || categoryId === 'cat_fateha') return true;
  if (!categoryName) return false;
  return /\b(esal[\s-]*e[\s-]*sawab|esale[\s-]*sawab|isal[\s-]*e[\s-]*sawab|fateha|fatiha|fatihah)\b/i.test(
    categoryName.trim()
  );
}

export function validateNonFatehaStartDate(
  dateStr: string | undefined | null,
  todayIst = getIstTodayDateStr()
): DateFieldValidationResult {
  const trimmed = (dateStr ?? '').trim();
  if (!trimmed) {
    return { valid: false, error: 'Please select event start date.' };
  }
  if (!isValidCalendarDate(trimmed)) {
    return { valid: false, error: INVALID_DATE_FORMAT_ERROR };
  }
  if (trimmed < todayIst) {
    return { valid: false, error: NON_FATEHA_PAST_DATE_ERROR };
  }
  return { valid: true };
}

export function validateNonFatehaEndDate(
  endDateStr: string | undefined | null,
  startDateStr?: string | undefined | null,
  todayIst = getIstTodayDateStr()
): DateFieldValidationResult {
  const trimmed = (endDateStr ?? '').trim();
  if (!trimmed) {
    // End Date is optional for non-Fateha events
    return { valid: true };
  }
  if (!isValidCalendarDate(trimmed)) {
    return { valid: false, error: INVALID_DATE_FORMAT_ERROR };
  }
  if (trimmed < todayIst) {
    return { valid: false, error: NON_FATEHA_PAST_DATE_ERROR };
  }
  const cleanStart = (startDateStr ?? '').trim();
  if (cleanStart && isValidCalendarDate(cleanStart) && trimmed < cleanStart) {
    return { valid: false, error: END_DATE_BEFORE_START_ERROR };
  }
  return { valid: true };
}

export function validateFatehaDateOfDeath(
  dateStr: string | undefined | null,
  todayIst = getIstTodayDateStr()
): DateFieldValidationResult {
  const trimmed = (dateStr ?? '').trim();
  if (!trimmed) {
    return { valid: false, error: 'Please select Date of Death.' };
  }
  if (!isValidCalendarDate(trimmed)) {
    return { valid: false, error: INVALID_DATE_FORMAT_ERROR };
  }
  if (trimmed > todayIst) {
    return { valid: false, error: FATEHA_FUTURE_DATE_ERROR };
  }
  return { valid: true };
}

export function validateInteqalBurialDate(
  dateStr: string | undefined | null,
  todayIst = getIstTodayDateStr()
): DateFieldValidationResult {
  const trimmed = (dateStr ?? '').trim();
  if (!trimmed) {
    return { valid: false, error: 'Please specify the burial date.' };
  }
  if (!isValidCalendarDate(trimmed)) {
    return { valid: false, error: INVALID_DATE_FORMAT_ERROR };
  }
  if (trimmed < todayIst) {
    return { valid: false, error: NON_FATEHA_PAST_DATE_ERROR };
  }
  return { valid: true };
}

export function validateEventDatesPayload(
  input: EventDatesPayloadInput
): EventDatesValidationResponse {
  const todayIst =
    input.todayIst && isValidCalendarDate(input.todayIst)
      ? input.todayIst.trim()
      : getIstTodayDateStr();

  if (input.kind === 'inteqal') {
    const burialCheck = validateInteqalBurialDate(input.burialDate, todayIst);
    if (!burialCheck.valid) {
      return {
        valid: false,
        field: 'burialDate',
        error: burialCheck.error,
        todayIst,
      };
    }
    return { valid: true, todayIst };
  }

  if (isFatehaCategoryLike(input.categoryId, input.categoryName)) {
    const dodCheck = validateFatehaDateOfDeath(input.expiredDate, todayIst);
    if (!dodCheck.valid) {
      return {
        valid: false,
        field: 'expiredDate',
        error: dodCheck.error,
        todayIst,
      };
    }
    if (input.eventDate && !isValidCalendarDate(input.eventDate)) {
      return {
        valid: false,
        field: 'eventDate',
        error: INVALID_DATE_FORMAT_ERROR,
        todayIst,
      };
    }
    return { valid: true, todayIst };
  }

  const startCheck = validateNonFatehaStartDate(input.eventDate, todayIst);
  if (!startCheck.valid) {
    return {
      valid: false,
      field: 'eventDate',
      error: startCheck.error,
      todayIst,
    };
  }

  const endCheck = validateNonFatehaEndDate(input.endDate, input.eventDate, todayIst);
  if (!endCheck.valid) {
    return {
      valid: false,
      field: 'endDate',
      error: endCheck.error,
      todayIst,
    };
  }

  return { valid: true, todayIst };
}
