import { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  MoonStar,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {
  HijriConfirmationStatus,
  HijriMonthStartRecord,
  IndianShiaAuthorityId,
  ShiaOccasionCategory,
  ShiaOccasionItem,
} from '../types';
import {
  addDaysIso,
  buildIndianShiaTimeline,
  estimateIndianCrescentStartDate,
  getAuthorityOption,
  getHijriMonthMeta,
  HIJRI_MONTHS,
  INDIAN_SHIA_AUTHORITIES,
  mergeShiaOccasions,
  OCCASION_CATEGORY_STYLES,
  URDU_SCRIPT_MONTH_NAMES,
  validateMonthStartTransition,
} from '../utils/indianShiaHijri';
import { SHIA_RELIGIOUS_OCCASIONS } from '../data/shiaOccasions';
import { getTodayDateStr } from '../utils/formatters';
import { Icon } from './ui';

interface HijriAdminSectionProps {
  records: HijriMonthStartRecord[];
  shiaOccasionOverrides?: ShiaOccasionItem[];
  onSaveMonthStart: (
    input: Omit<HijriMonthStartRecord, 'id' | 'updatedByUid' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteMonthStart: (monthId: string) => Promise<void>;
  onSaveShiaOccasion?: (
    input: Omit<ShiaOccasionItem, 'updatedByUid' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteShiaOccasion?: (occasion: ShiaOccasionItem, isBuiltInDefault: boolean) => Promise<void>;
}

const BUILT_IN_OCCASION_IDS = new Set(SHIA_RELIGIOUS_OCCASIONS.map((o) => o.id));

export function HijriAdminSection({
  records,
  shiaOccasionOverrides = [],
  onSaveMonthStart,
  onDeleteMonthStart,
  onSaveShiaOccasion,
  onDeleteShiaOccasion,
}: HijriAdminSectionProps) {
  const todayStr = getTodayDateStr();
  const [activeTab, setActiveTab] = useState<'moon' | 'occasions'>('moon');

  // --- Moon Sighting Adjustment State ---
  const [authorityId, setAuthorityId] = useState<IndianShiaAuthorityId>('primary_india');
  const [hijriYear, setHijriYear] = useState<number>(1448);
  const [hijriMonth, setHijriMonth] = useState<number>(7);
  const [adjustmentDays, setAdjustmentDays] = useState<-1 | 0 | 1>(0);
  const [startDate, setStartDate] = useState<string>(() =>
    estimateIndianCrescentStartDate(1448, 7)
  );
  const [status, setStatus] = useState<HijriConfirmationStatus>('confirmed');
  const [sourceLabel, setSourceLabel] = useState<string>(
    'Markazi Shia Chand Committee (Lucknow) & Mumbai Hilal Confirmation'
  );
  const [confirmationDate, setConfirmationDate] = useState<string>(todayStr);
  const [expectedLengthDays, setExpectedLengthDays] = useState<'auto' | '29' | '30'>('auto');
  const [notes, setNotes] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // --- Shia Occasions Management State ---
  const [occFilterMonth, setOccFilterMonth] = useState<number | 'all'>('all');
  const [editingOccId, setEditingOccId] = useState<string | null>(null);
  const [occMonth, setOccMonth] = useState<number>(1);
  const [occDay, setOccDay] = useState<number>(1);
  const [occEndDay, setOccEndDay] = useState<string>('');
  const [occCategory, setOccCategory] = useState<ShiaOccasionCategory>('occasion');
  const [occTitle, setOccTitle] = useState<string>('');
  const [occTitleHi, setOccTitleHi] = useState<string>('');
  const [occTitleUr, setOccTitleUr] = useState<string>('');
  const [occDesc, setOccDesc] = useState<string>('');
  const [occNote, setOccNote] = useState<string>('');
  const [occSaving, setOccSaving] = useState(false);
  const [occMsg, setOccMsg] = useState<string | null>(null);
  const [occErr, setOccErr] = useState<string | null>(null);

  const previewTimeline = useMemo(
    () => buildIndianShiaTimeline(records, authorityId, 1447, 1450),
    [records, authorityId]
  );

  // Baseline start date for a month without its own override (used for clean -1 / 0 / +1 toggles)
  const getUnadjustedBaseStart = (
    year: number,
    month: number,
    auth: IndianShiaAuthorityId
  ): string => {
    const filteredRecords = records.filter(
      (r) => !(r.hijriYear === year && r.hijriMonth === month && r.authorityId === auth)
    );
    const tl = buildIndianShiaTimeline(filteredRecords, auth, year - 1, year + 1);
    const entry = tl.find((m) => m.hijriYear === year && m.hijriMonth === month);
    return entry?.startDate || estimateIndianCrescentStartDate(year, month);
  };

  const handleMonthOrYearSelect = (nextYear: number, nextMonth: number, nextAuth = authorityId) => {
    setHijriYear(nextYear);
    setHijriMonth(nextMonth);
    setAuthorityId(nextAuth);
    const existing = records.find(
      (r) => r.hijriYear === nextYear && r.hijriMonth === nextMonth && r.authorityId === nextAuth
    );
    if (existing) {
      setStartDate(existing.startDate);
      setAdjustmentDays(existing.adjustmentDays ?? 0);
      setStatus(existing.status);
      setSourceLabel(existing.sourceLabel);
      setConfirmationDate(existing.confirmationDate);
      setExpectedLengthDays(
        existing.expectedLengthDays ? (String(existing.expectedLengthDays) as '29' | '30') : 'auto'
      );
      setNotes(existing.notes || '');
    } else {
      const baseDate = getUnadjustedBaseStart(nextYear, nextMonth, nextAuth);
      setStartDate(baseDate);
      setAdjustmentDays(0);
      setStatus('confirmed');
      setSourceLabel(getAuthorityOption(nextAuth).name);
      setConfirmationDate(todayStr);
      setExpectedLengthDays('auto');
      setNotes('');
    }
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSelectAdjustment = (adj: -1 | 0 | 1) => {
    setAdjustmentDays(adj);
    const baseDate = getUnadjustedBaseStart(hijriYear, hijriMonth, authorityId);
    setStartDate(addDaysIso(baseDate, adj));
  };

  const handleQuickMonthAdjust = async (
    targetYear: number,
    targetMonth: number,
    adj: -1 | 0 | 1
  ) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const baseDate = getUnadjustedBaseStart(targetYear, targetMonth, authorityId);
    const nextStart = addDaysIso(baseDate, adj);
    const existing = records.find(
      (r) =>
        r.hijriYear === targetYear &&
        r.hijriMonth === targetMonth &&
        r.authorityId === authorityId
    );
    const authOption = getAuthorityOption(authorityId);

    setSaving(true);
    try {
      await onSaveMonthStart({
        hijriYear: targetYear,
        hijriMonth: targetMonth,
        startDate: nextStart,
        status: 'confirmed',
        authorityId,
        authorityName: authOption.name,
        sourceLabel: existing?.sourceLabel || authOption.name,
        confirmationDate: existing?.confirmationDate || todayStr,
        adjustmentDays: adj,
        ...(existing?.expectedLengthDays
          ? { expectedLengthDays: existing.expectedLengthDays }
          : {}),
        ...(existing?.notes ? { notes: existing.notes } : {}),
      });
      if (targetYear === hijriYear && targetMonth === hijriMonth) {
        setAdjustmentDays(adj);
        setStartDate(nextStart);
      }
      setSuccessMsg(
        `${getHijriMonthMeta(targetMonth).name} ${targetYear} AH moon adjustment saved (${adj > 0 ? `+${adj}` : adj} day).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save adjustment.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (status === 'confirmed') {
      const transitionErr = validateMonthStartTransition(
        hijriYear,
        hijriMonth,
        startDate,
        authorityId,
        records
      );
      if (transitionErr) {
        setErrorMsg(transitionErr);
        return;
      }
    }

    if (!sourceLabel.trim()) {
      setErrorMsg('Please enter the announcement source or committee reference.');
      return;
    }

    setSaving(true);
    try {
      const authOption = getAuthorityOption(authorityId);
      await onSaveMonthStart({
        hijriYear,
        hijriMonth,
        startDate,
        status,
        authorityId,
        authorityName: authOption.name,
        sourceLabel: sourceLabel.trim(),
        confirmationDate,
        adjustmentDays,
        ...(expectedLengthDays === '29' || expectedLengthDays === '30'
          ? { expectedLengthDays: Number(expectedLengthDays) as 29 | 30 }
          : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      setSuccessMsg(
        `${getHijriMonthMeta(hijriMonth).name} ${hijriYear} AH (${authOption.shortName}) saved as ${status}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save month confirmation.');
    } finally {
      setSaving(false);
    }
  };

  // --- Occasions Helpers ---
  const mergedOccasions = useMemo(
    () => mergeShiaOccasions(shiaOccasionOverrides),
    [shiaOccasionOverrides]
  );

  const inactiveBuiltIns = useMemo(() => {
    const inactiveMap = new Map<string, ShiaOccasionItem>();
    for (const ov of shiaOccasionOverrides) {
      if (ov.isActive === false && BUILT_IN_OCCASION_IDS.has(ov.id)) {
        inactiveMap.set(ov.id, ov);
      }
    }
    return Array.from(inactiveMap.values());
  }, [shiaOccasionOverrides]);

  const filteredOccasions = useMemo(() => {
    if (occFilterMonth === 'all') return mergedOccasions;
    return mergedOccasions.filter((o) => o.hijriMonth === occFilterMonth);
  }, [mergedOccasions, occFilterMonth]);

  const resetOccasionForm = () => {
    setEditingOccId(null);
    setOccMonth(occFilterMonth === 'all' ? 1 : occFilterMonth);
    setOccDay(1);
    setOccEndDay('');
    setOccCategory('occasion');
    setOccTitle('');
    setOccTitleHi('');
    setOccTitleUr('');
    setOccDesc('');
    setOccNote('');
    setOccErr(null);
  };

  const startEditOccasion = (item: ShiaOccasionItem) => {
    setEditingOccId(item.id);
    setOccMonth(item.hijriMonth);
    setOccDay(item.hijriDay);
    setOccEndDay(item.endDay ? String(item.endDay) : '');
    setOccCategory(item.category);
    setOccTitle(item.title);
    setOccTitleHi(item.titleHi || '');
    setOccTitleUr(item.titleUr || '');
    setOccDesc(item.shortDescription);
    setOccNote(item.historicalNote || '');
    setOccErr(null);
    setOccMsg(null);
  };

  const handleSaveOccasionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveShiaOccasion) return;
    setOccErr(null);
    setOccMsg(null);

    if (!occTitle.trim() || !occDesc.trim()) {
      setOccErr('Please enter both occasion title and short description.');
      return;
    }

    const parsedEnd = occEndDay.trim() ? Number(occEndDay) : undefined;
    if (
      parsedEnd !== undefined &&
      (!Number.isInteger(parsedEnd) || parsedEnd < occDay || parsedEnd > 30)
    ) {
      setOccErr('Optional end day must be between start day and 30.');
      return;
    }

    setOccSaving(true);
    try {
      const id =
        editingOccId ||
        `occ_custom_${occMonth}_${occDay}_${Date.now().toString(36)}`;
      await onSaveShiaOccasion({
        id,
        hijriMonth: occMonth,
        hijriDay: occDay,
        ...(parsedEnd ? { endDay: parsedEnd } : {}),
        category: occCategory,
        title: occTitle.trim(),
        ...(occTitleHi.trim() ? { titleHi: occTitleHi.trim() } : {}),
        ...(occTitleUr.trim() ? { titleUr: occTitleUr.trim() } : {}),
        shortDescription: occDesc.trim(),
        historicalNote: occNote.trim(),
        isActive: true,
      });
      setOccMsg(
        editingOccId
          ? 'Shia occasion updated across the calendar.'
          : 'New Shia occasion added to the calendar.'
      );
      resetOccasionForm();
    } catch (err) {
      setOccErr(err instanceof Error ? err.message : 'Unable to save occasion.');
    } finally {
      setOccSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-primary flex items-center gap-2">
            <Icon icon={MoonStar} size="lg" className="text-accent" />
            <span>Shia Calendar, Moon Sighting & Occasions</span>
          </h1>
          <p className="text-sm text-text-secondary mt-1">
            Adjust Hijri month starts (-1 / 0 / +1 day), publish sighting notes, and add, edit, or
            delete Shia occasions.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-accent/40 bg-surface p-1 self-start">
          <button
            type="button"
            onClick={() => setActiveTab('moon')}
            className={`px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === 'moon'
                ? 'bg-primary text-bg'
                : 'text-text-primary hover:bg-bg'
            }`}
          >
            <Icon icon={MoonStar} size="sm" />
            <span>Moon Sighting Adjustment</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('occasions')}
            className={`px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === 'occasions'
                ? 'bg-primary text-bg'
                : 'text-text-primary hover:bg-bg'
            }`}
          >
            <Icon icon={BookOpen} size="sm" />
            <span>Shia Occasions ({mergedOccasions.length})</span>
          </button>
        </div>
      </div>

      {activeTab === 'moon' ? (
        <>
          {/* Quick -1 / 0 / +1 Day Moon Sighting Adjustment per Hijri Month */}
          <div className="bg-surface rounded-2xl border border-accent/40 p-5 space-y-4 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-primary">
                  Moon Sighting Adjustment ({hijriYear} AH)
                </h2>
                <p className="text-xs text-text-secondary">
                  Tap -1, 0, or +1 day for any Hijri month to update Hijri dates across the entire
                  app.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-sm font-semibold text-text-primary">Hijri Year:</label>
                <input
                  type="number"
                  min={1440}
                  max={1460}
                  value={hijriYear}
                  onChange={(e) => handleMonthOrYearSelect(Number(e.target.value), hijriMonth)}
                  className="w-24 min-h-12 px-3 rounded-xl border border-accent/40 bg-bg text-base font-semibold text-text-primary tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {HIJRI_MONTHS.map((m) => {
                const resolvedMonth = previewTimeline.find(
                  (tm) => tm.hijriYear === hijriYear && tm.hijriMonth === m.number
                );
                const existingRec = records.find(
                  (r) =>
                    r.hijriYear === hijriYear &&
                    r.hijriMonth === m.number &&
                    r.authorityId === authorityId
                );
                const currentAdj = existingRec?.adjustmentDays ?? 0;

                return (
                  <div
                    key={`${hijriYear}-${m.number}`}
                    className="rounded-xl border border-accent/30 bg-bg p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-text-primary">
                          {m.number}. {m.name}
                        </div>
                        <div className="font-urdu text-xs text-primary" dir="rtl" lang="ur">
                          {URDU_SCRIPT_MONTH_NAMES[m.number]}
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-text-secondary tabular-nums">
                        {resolvedMonth?.startDate}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      {([-1, 0, 1] as const).map((adjVal) => (
                        <button
                          key={adjVal}
                          type="button"
                          disabled={saving}
                          onClick={() => void handleQuickMonthAdjust(hijriYear, m.number, adjVal)}
                          className={`min-h-[38px] rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                            currentAdj === adjVal
                              ? 'bg-primary text-bg border-primary'
                              : 'bg-surface text-text-primary border-accent/40 hover:bg-surface-subtle'
                          }`}
                        >
                          {adjVal === 0 ? '0' : adjVal > 0 ? '+1' : '-1'} day
                        </button>
                      ))}
                    </div>

                    {existingRec?.notes && (
                      <div className="text-xs text-primary truncate">
                        {existingRec.notes}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Confirm / Adjust Month Start & Public Note Form */}
          <form
            onSubmit={handleSubmit}
            className="bg-surface rounded-2xl border border-accent/40 p-5 sm:p-6 space-y-4 text-sm shadow-sm"
          >
            <div className="text-base font-semibold text-primary">
              Detailed Month Sighting Confirmation & Note
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="text-sm font-semibold text-text-primary">
                  Indian Shia Moon-Sighting Authority
                </label>
                <select
                  value={authorityId}
                  onChange={(e) =>
                    handleMonthOrYearSelect(
                      hijriYear,
                      hijriMonth,
                      e.target.value as IndianShiaAuthorityId
                    )
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-accent/40 bg-bg text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                >
                  {INDIAN_SHIA_AUTHORITIES.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-sm font-semibold text-text-primary">Hijri Month</label>
                <select
                  value={hijriMonth}
                  onChange={(e) => handleMonthOrYearSelect(hijriYear, Number(e.target.value))}
                  className="w-full min-h-12 px-3 rounded-xl border border-accent/40 bg-bg text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                >
                  {HIJRI_MONTHS.map((m) => (
                    <option key={m.number} value={m.number}>
                      {m.number}. {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-sm font-semibold text-text-primary">
                  Moon Sighting Day Offset
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {([-1, 0, 1] as const).map((adj) => (
                    <button
                      key={adj}
                      type="button"
                      onClick={() => handleSelectAdjustment(adj)}
                      className={`h-11 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                        adjustmentDays === adj
                          ? 'bg-primary text-bg border-primary'
                          : 'bg-bg text-text-primary border-accent/40 hover:bg-surface-subtle'
                      }`}
                    >
                      {adj === 0 ? '0' : adj > 0 ? '+1' : '-1'} day
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-sm font-semibold text-text-primary">
                  1st of Month Gregorian Start Date
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full min-h-12 px-3 rounded-xl border border-accent/40 bg-bg text-text-primary tabular-nums focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
              </div>

              <div className="space-y-1">
                <label className="text-sm font-semibold text-text-primary">Confirmation Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as HijriConfirmationStatus)}
                  className="w-full min-h-12 px-3 rounded-xl border border-accent/40 bg-bg text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                >
                  <option value="confirmed">Confirmed (Indian Crescent Sighted)</option>
                  <option value="estimated">Estimated (Provisional)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-sm font-semibold text-text-primary">
                  Announcement / Confirmation Date
                </label>
                <input
                  type="date"
                  required
                  value={confirmationDate}
                  onChange={(e) => setConfirmationDate(e.target.value)}
                  className="w-full min-h-12 px-3 rounded-xl border border-accent/40 bg-bg text-text-primary tabular-nums focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="text-sm font-semibold text-text-primary">
                  Official Announcement Source / Citation
                </label>
                <input
                  type="text"
                  required
                  maxLength={240}
                  value={sourceLabel}
                  onChange={(e) => setSourceLabel(e.target.value)}
                  placeholder="e.g. Markazi Shia Chand Committee (Lucknow) Official Hilal Statement"
                  className="w-full min-h-12 px-3 rounded-xl border border-accent/40 bg-bg text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
              </div>

              <div className="space-y-1">
                <label className="text-sm font-semibold text-text-primary">
                  Month Length Override
                </label>
                <select
                  value={expectedLengthDays}
                  onChange={(e) =>
                    setExpectedLengthDays(e.target.value as 'auto' | '29' | '30')
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-accent/40 bg-bg text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                >
                  <option value="auto">Auto (29/30 Calculated)</option>
                  <option value="29">29 Days</option>
                  <option value="30">30 Days</option>
                </select>
              </div>

              <div className="space-y-1 sm:col-span-2 lg:col-span-3">
                <label className="text-sm font-semibold text-text-primary">
                  Moon Sighting Note (Public — shown on Calendar)
                </label>
                <input
                  type="text"
                  maxLength={500}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Crescent sighted in Mumbai on the 14th"
                  className="w-full min-h-12 px-3 rounded-xl border border-accent/40 bg-bg text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="p-3 rounded-xl bg-primary/10 border border-primary/30 text-xs text-primary font-medium flex items-center gap-2">
                <Icon icon={CheckCircle2} size="sm" />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
            >
              <Icon icon={Plus} size="sm" />
              <span>{saving ? 'Saving...' : 'Save Month-Start Decision'}</span>
            </button>
          </form>

          {/* Active Calculated Indian Shia Timeline Table */}
          <div className="bg-surface rounded-2xl border border-accent/40 overflow-hidden shadow-sm">
            <div className="p-4 sm:p-5 border-b border-accent/25">
              <h2 className="text-base font-semibold text-primary">
                Active Timeline Preview ({getAuthorityOption(authorityId).shortName})
              </h2>
              <p className="text-xs text-text-secondary">
                Click Edit on any row to update its start date, -1/0/+1 offset, or sighting note.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left tabular-nums">
                <thead className="bg-bg border-b border-accent/30 text-xs text-text-secondary">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Hijri Month</th>
                    <th className="py-3 px-4 font-semibold">1st Day</th>
                    <th className="py-3 px-4 font-semibold">Last Day</th>
                    <th className="py-3 px-4 font-semibold">Length</th>
                    <th className="py-3 px-4 font-semibold">Status & Source</th>
                    <th className="py-3 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-accent/20">
                  {previewTimeline
                    .filter((m) => m.hijriYear === hijriYear || m.hijriYear === hijriYear - 1)
                    .slice(-14)
                    .map((m) => (
                      <tr key={`${m.hijriYear}-${m.hijriMonth}`} className="hover:bg-bg/70">
                        <td className="py-3 px-4 font-semibold text-text-primary">
                          {m.monthName} {m.hijriYear} AH
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold text-primary">
                          {m.startDate}
                        </td>
                        <td className="py-3 px-4 text-xs text-text-secondary">{m.endDate}</td>
                        <td className="py-3 px-4 text-xs font-medium text-text-primary">
                          {m.lengthDays} days
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {m.status === 'confirmed' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-primary/10 text-primary font-semibold">
                              <Icon icon={CheckCircle2} size="sm" /> Confirmed
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-accent-soft border border-accent/40 text-accent-ink font-medium">
                              <Icon icon={Clock} size="sm" /> Estimated
                            </span>
                          )}
                          <div className="text-xs text-text-secondary mt-0.5 max-w-xs truncate">
                            {m.notes || m.sourceLabel}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleMonthOrYearSelect(m.hijriYear, m.hijriMonth)}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg border border-accent/40 bg-bg text-xs font-medium text-text-primary hover:bg-surface-subtle cursor-pointer"
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Saved Firestore Month-Start Records Audit Log */}
          <div className="bg-surface rounded-2xl border border-accent/40 overflow-hidden shadow-sm">
            <div className="p-4 sm:p-5 border-b border-accent/25">
              <h2 className="text-base font-semibold text-primary">
                Recorded Moon-Sighting Overrides ({records.length})
              </h2>
            </div>
            {records.length === 0 ? (
              <div className="p-6 text-center text-sm text-text-secondary">
                No custom moon-sighting overrides recorded in Firestore yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left tabular-nums">
                  <thead className="bg-bg border-b border-accent/30 text-xs text-text-secondary">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Hijri Month</th>
                      <th className="py-3 px-4 font-semibold">Offset</th>
                      <th className="py-3 px-4 font-semibold">Start Date</th>
                      <th className="py-3 px-4 font-semibold">Note / Source</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-accent/20">
                    {records.map((rec) => (
                      <tr key={rec.id} className="hover:bg-bg/70">
                        <td className="py-3 px-4 font-semibold text-text-primary">
                          {getHijriMonthMeta(rec.hijriMonth).name} {rec.hijriYear} AH
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold text-primary">
                          {typeof rec.adjustmentDays === 'number'
                            ? `${rec.adjustmentDays > 0 ? `+${rec.adjustmentDays}` : rec.adjustmentDays}d`
                            : 'Custom'}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold text-primary">
                          {rec.startDate}
                        </td>
                        <td className="py-3 px-4 text-xs text-text-secondary max-w-xs truncate">
                          {rec.notes || rec.sourceLabel}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleMonthOrYearSelect(
                                  rec.hijriYear,
                                  rec.hijriMonth,
                                  rec.authorityId
                                )
                              }
                              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-accent/40 bg-bg text-xs font-medium text-text-primary hover:bg-surface-subtle cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDeleteMonthStart(rec.id)}
                              aria-label={`Delete ${rec.id}`}
                              className="min-h-[36px] min-w-[36px] p-1.5 rounded-lg text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                            >
                              <Icon icon={Trash2} size="sm" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        /* Shia Occasions Add / Edit / Delete Tab */
        <div className="space-y-6">
          <form
            onSubmit={handleSaveOccasionSubmit}
            className="bg-surface rounded-2xl border border-accent/40 p-5 sm:p-6 space-y-4 text-sm shadow-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-base font-semibold text-primary">
                {editingOccId ? 'Edit Shia Occasion' : 'Add New Shia Occasion'}
              </div>
              {editingOccId && (
                <button
                  type="button"
                  onClick={resetOccasionForm}
                  className="text-xs font-semibold text-accent-ink hover:underline cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1">
                <label className="text-sm font-semibold text-text-primary">Hijri Month</label>
                <select
                  value={occMonth}
                  onChange={(e) => setOccMonth(Number(e.target.value))}
                  className="w-full min-h-12 px-3 rounded-xl border border-accent/40 bg-bg text-text-primary"
                >
                  {HIJRI_MONTHS.map((m) => (
                    <option key={m.number} value={m.number}>
                      {m.number}. {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-sm font-semibold text-text-primary">Hijri Day (1–30)</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  required
                  value={occDay}
                  onChange={(e) => setOccDay(Number(e.target.value))}
                  className="w-full min-h-12 px-3 rounded-xl border border-accent/40 bg-bg text-text-primary tabular-nums"
                />
              </div>

              <div className="space-y-1">
                <label className="text-sm font-semibold text-text-primary">
                  End Day (Optional Range)
                </label>
                <input
                  type="number"
                  min={occDay}
                  max={30}
                  value={occEndDay}
                  onChange={(e) => setOccEndDay(e.target.value)}
                  placeholder="e.g. 10 for 1–10"
                  className="w-full min-h-12 px-3 rounded-xl border border-accent/40 bg-bg text-text-primary tabular-nums"
                />
              </div>

              <div className="space-y-1">
                <label className="text-sm font-semibold text-text-primary">Category</label>
                <select
                  value={occCategory}
                  onChange={(e) => setOccCategory(e.target.value as ShiaOccasionCategory)}
                  className="w-full min-h-12 px-3 rounded-xl border border-accent/40 bg-bg text-text-primary"
                >
                  <option value="wiladat">Wiladat</option>
                  <option value="shahadat">Shahadat</option>
                  <option value="wafat">Wafat</option>
                  <option value="eid">Eid</option>
                  <option value="occasion">Religious Occasion</option>
                </select>
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="text-sm font-semibold text-text-primary">Title (English) <span className="ds-required">*</span></label>
                <input
                  type="text"
                  required
                  maxLength={180}
                  value={occTitle}
                  onChange={(e) => setOccTitle(e.target.value)}
                  placeholder="e.g. 18th Zilhijja — Eid-e-Ghadeer"
                  className="w-full min-h-12 px-3 rounded-xl border border-accent/40 bg-bg text-text-primary"
                />
              </div>

              <div className="space-y-1">
                <label className="text-sm font-semibold text-text-primary">Title (Hindi)</label>
                <input
                  type="text"
                  maxLength={180}
                  value={occTitleHi}
                  onChange={(e) => setOccTitleHi(e.target.value)}
                  placeholder="Optional Hindi title"
                  className="w-full min-h-12 px-3 rounded-xl border border-accent/40 bg-bg text-text-primary"
                />
              </div>

              <div className="space-y-1">
                <label className="text-sm font-semibold text-text-primary">Title (Urdu)</label>
                <input
                  type="text"
                  dir="rtl"
                  maxLength={180}
                  value={occTitleUr}
                  onChange={(e) => setOccTitleUr(e.target.value)}
                  placeholder="اختیاری اردو عنوان"
                  className="w-full min-h-12 px-3 rounded-xl border border-accent/40 bg-bg text-text-primary font-urdu"
                />
              </div>

              <div className="space-y-1 sm:col-span-2 lg:col-span-4">
                <label className="text-sm font-semibold text-text-primary">
                  Short Summary *
                </label>
                <input
                  type="text"
                  required
                  maxLength={500}
                  value={occDesc}
                  onChange={(e) => setOccDesc(e.target.value)}
                  placeholder="Brief 1-line summary shown when tapping this date on the calendar."
                  className="w-full min-h-12 px-3 rounded-xl border border-accent/40 bg-bg text-text-primary"
                />
              </div>

              <div className="space-y-1 sm:col-span-2 lg:col-span-4">
                <label className="text-sm font-semibold text-text-primary">
                  Tafseel / Historical Significance
                </label>
                <textarea
                  rows={3}
                  maxLength={1500}
                  value={occNote}
                  onChange={(e) => setOccNote(e.target.value)}
                  placeholder="Historical details and significance shown in the calendar detail panel."
                  className="w-full p-3 rounded-xl border border-accent/40 bg-bg text-text-primary min-h-12"
                />
              </div>
            </div>

            {occErr && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                {occErr}
              </div>
            )}
            {occMsg && (
              <div className="p-3 rounded-xl bg-primary/10 border border-primary/30 text-xs text-primary font-medium flex items-center gap-2">
                <Icon icon={CheckCircle2} size="sm" />
                <span>{occMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={occSaving || !onSaveShiaOccasion}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
            >
              <Icon icon={Plus} size="sm" />
              <span>{occSaving ? 'Saving...' : editingOccId ? 'Update Occasion' : 'Add Occasion'}</span>
            </button>
          </form>

          {/* Occasions List & Filter */}
          <div className="bg-surface rounded-2xl border border-accent/40 overflow-hidden shadow-sm">
            <div className="p-4 sm:p-5 border-b border-accent/25 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <h2 className="text-base font-semibold text-primary">
                Shia Occasions Directory ({filteredOccasions.length})
              </h2>
              <select
                value={occFilterMonth}
                onChange={(e) =>
                  setOccFilterMonth(e.target.value === 'all' ? 'all' : Number(e.target.value))
                }
                className="min-h-12 px-3 rounded-xl border border-accent/40 bg-bg text-base font-semibold text-text-primary"
              >
                <option value="all">All 12 Hijri Months</option>
                {HIJRI_MONTHS.map((m) => (
                  <option key={m.number} value={m.number}>
                    {m.number}. {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="divide-y divide-accent/20">
              {filteredOccasions.map((occ) => {
                const st = OCCASION_CATEGORY_STYLES[occ.category];
                const isBuiltIn = BUILT_IN_OCCASION_IDS.has(occ.id);
                return (
                  <div
                    key={occ.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-bg/60"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold border ${st.badgeBgClass} ${st.badgeTextClass}`}
                        >
                          <span>{st.markerSymbol}</span>
                          <span>{st.label}</span>
                        </span>
                        <span className="text-xs font-bold text-primary tabular-nums">
                          {occ.hijriDay}
                          {occ.endDay ? `–${occ.endDay}` : ''}{' '}
                          {getHijriMonthMeta(occ.hijriMonth).name}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-text-primary break-words">
                        {occ.title}
                      </div>
                      <p className="text-xs text-text-secondary break-words">{occ.shortDescription}</p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          startEditOccasion(occ);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-accent/40 bg-bg text-xs font-semibold text-text-primary hover:bg-surface-subtle inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Icon icon={Pencil} size="sm" />
                        <span>Edit</span>
                      </button>
                      {onDeleteShiaOccasion && (
                        <button
                          type="button"
                          onClick={() => void onDeleteShiaOccasion(occ, isBuiltIn)}
                          aria-label={`Delete ${occ.title}`}
                          className="min-h-[38px] min-w-[38px] p-1.5 rounded-lg text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                        >
                          <Icon icon={Trash2} size="sm" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {inactiveBuiltIns.length > 0 && onSaveShiaOccasion && (
              <div className="p-4 border-t border-accent/25 bg-bg/70 space-y-2">
                <div className="text-xs font-semibold text-text-secondary">
                  Removed Built-in Occasions (Tap to Restore)
                </div>
                <div className="flex flex-wrap gap-2">
                  {inactiveBuiltIns.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void onSaveShiaOccasion({ ...item, isActive: true })}
                      className="min-h-[36px] px-3 py-1 rounded-lg border border-accent/40 bg-surface text-xs font-medium text-primary inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Icon icon={RotateCcw} size="sm" />
                      <span>{item.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
