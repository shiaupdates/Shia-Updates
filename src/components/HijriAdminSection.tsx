import { useMemo, useState } from 'react';
import { CheckCircle2, Clock, MoonStar, Plus, Trash2 } from 'lucide-react';
import type {
  HijriConfirmationStatus,
  HijriMonthStartRecord,
  IndianShiaAuthorityId,
} from '../types';
import {
  buildIndianShiaTimeline,
  estimateIndianCrescentStartDate,
  getAuthorityOption,
  getHijriMonthMeta,
  HIJRI_MONTHS,
  INDIAN_SHIA_AUTHORITIES,
  validateMonthStartTransition,
} from '../utils/indianShiaHijri';
import { getTodayDateStr } from '../utils/formatters';

interface HijriAdminSectionProps {
  records: HijriMonthStartRecord[];
  onSaveMonthStart: (
    input: Omit<HijriMonthStartRecord, 'id' | 'updatedByUid' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteMonthStart: (monthId: string) => Promise<void>;
}

export function HijriAdminSection({
  records,
  onSaveMonthStart,
  onDeleteMonthStart,
}: HijriAdminSectionProps) {
  const todayStr = getTodayDateStr();

  const [authorityId, setAuthorityId] = useState<IndianShiaAuthorityId>('primary_india');
  const [hijriYear, setHijriYear] = useState<number>(1448);
  const [hijriMonth, setHijriMonth] = useState<number>(7); // Rajab 1448 default next month to confirm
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

  const previewTimeline = useMemo(
    () => buildIndianShiaTimeline(records, authorityId, 1447, 1450),
    [records, authorityId]
  );

  const handleMonthOrYearSelect = (nextYear: number, nextMonth: number, nextAuth = authorityId) => {
    setHijriYear(nextYear);
    setHijriMonth(nextMonth);
    setAuthorityId(nextAuth);
    const existing = records.find(
      (r) => r.hijriYear === nextYear && r.hijriMonth === nextMonth && r.authorityId === nextAuth
    );
    if (existing) {
      setStartDate(existing.startDate);
      setStatus(existing.status);
      setSourceLabel(existing.sourceLabel);
      setConfirmationDate(existing.confirmationDate);
      setExpectedLengthDays(
        existing.expectedLengthDays ? String(existing.expectedLengthDays) as '29' | '30' : 'auto'
      );
      setNotes(existing.notes || '');
    } else {
      const fromTimeline = buildIndianShiaTimeline(records, nextAuth, nextYear - 1, nextYear + 1).find(
        (m) => m.hijriYear === nextYear && m.hijriMonth === nextMonth
      );
      setStartDate(fromTimeline?.startDate || estimateIndianCrescentStartDate(nextYear, nextMonth));
      setStatus('confirmed');
      setSourceLabel(getAuthorityOption(nextAuth).name);
      setConfirmationDate(todayStr);
      setExpectedLengthDays('auto');
      setNotes('');
    }
    setErrorMsg(null);
    setSuccessMsg(null);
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[#075B45] flex items-center gap-2">
          <MoonStar className="w-6 h-6 text-[#BD984B]" />
          <span>India Shia Hijri Calendar & Moon-Sighting Management</span>
        </h1>
        <p className="text-sm text-[#4E5B61] mt-1">
          Confirm or adjust Hijri month start dates based on verified Indian Shia moon-sighting
          announcements. Updating a month start automatically recalculates 29/30-day month lengths,
          upcoming months, and Shia religious occasion Gregorian dates.
        </p>
      </div>

      {/* Confirm / Adjust Month Start Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 p-5 sm:p-6 space-y-4 text-sm shadow-sm"
      >
        <div className="text-base font-semibold text-[#075B45]">
          Confirm or Update Hijri Month Start
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#263238]">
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
              className="w-full h-11 px-3 rounded-xl border border-[#BD984B]/40 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
            >
              {INDIAN_SHIA_AUTHORITIES.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#263238]">Hijri Year (AH)</label>
            <input
              type="number"
              min={1440}
              max={1460}
              required
              value={hijriYear}
              onChange={(e) => handleMonthOrYearSelect(Number(e.target.value), hijriMonth)}
              className="w-full h-11 px-3 rounded-xl border border-[#BD984B]/40 bg-[#FAF7F0] text-[#263238] tabular-nums focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#263238]">Hijri Month</label>
            <select
              value={hijriMonth}
              onChange={(e) => handleMonthOrYearSelect(hijriYear, Number(e.target.value))}
              className="w-full h-11 px-3 rounded-xl border border-[#BD984B]/40 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
            >
              {HIJRI_MONTHS.map((m) => (
                <option key={m.number} value={m.number}>
                  {m.number}. {m.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#263238]">
              1st of Month Gregorian Start Date
            </label>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-[#BD984B]/40 bg-[#FAF7F0] text-[#263238] tabular-nums focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#263238]">Confirmation Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as HijriConfirmationStatus)}
              className="w-full h-11 px-3 rounded-xl border border-[#BD984B]/40 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
            >
              <option value="confirmed">Confirmed (Indian Crescent Sighted)</option>
              <option value="estimated">Estimated (Provisional)</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#263238]">
              Announcement / Confirmation Date
            </label>
            <input
              type="date"
              required
              value={confirmationDate}
              onChange={(e) => setConfirmationDate(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-[#BD984B]/40 bg-[#FAF7F0] text-[#263238] tabular-nums focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
            />
          </div>

          <div className="space-y-1 sm:col-span-2">
            <label className="text-xs font-semibold text-[#263238]">
              Official Announcement Source / Citation
            </label>
            <input
              type="text"
              required
              maxLength={240}
              value={sourceLabel}
              onChange={(e) => setSourceLabel(e.target.value)}
              placeholder="e.g. Markazi Shia Chand Committee (Lucknow) Official Hilal Statement"
              className="w-full h-11 px-3 rounded-xl border border-[#BD984B]/40 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#263238]">
              Month Length Override (Before Next Month Confirmed)
            </label>
            <select
              value={expectedLengthDays}
              onChange={(e) =>
                setExpectedLengthDays(e.target.value as 'auto' | '29' | '30')
              }
              className="w-full h-11 px-3 rounded-xl border border-[#BD984B]/40 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
            >
              <option value="auto">Auto (Calculated from Next Month / Crescent)</option>
              <option value="29">29 Days</option>
              <option value="30">30 Days</option>
            </select>
          </div>

          <div className="space-y-1 sm:col-span-2 lg:col-span-3">
            <label className="text-xs font-semibold text-[#263238]">
              Public Notes (Optional — sighting cities, witness details, etc.)
            </label>
            <input
              type="text"
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Crescent verified in Lucknow, Moradabad, and Mumbai after Maghrib."
              className="w-full h-11 px-3 rounded-xl border border-[#BD984B]/40 bg-[#FAF7F0] text-[#263238] focus:outline-none focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15"
            />
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="p-3 rounded-xl bg-[#075B45]/10 border border-[#075B45]/30 text-xs text-[#075B45] font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Month-Start Decision'}</span>
        </button>
      </form>

      {/* Active Calculated Indian Shia Timeline Table (Shows Confirmed vs Estimated + Quick Edit) */}
      <div className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 overflow-hidden shadow-sm">
        <div className="p-4 sm:p-5 border-b border-[#BD984B]/25 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#075B45]">
              Active Timeline Preview ({getAuthorityOption(authorityId).shortName})
            </h2>
            <p className="text-xs text-[#4E5B61]">
              Click Edit on any row to confirm or update its start date.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left tabular-nums">
            <thead className="bg-[#FAF7F0] border-b border-[#BD984B]/30 text-xs text-[#4E5B61]">
              <tr>
                <th className="py-3 px-4 font-semibold">Hijri Month</th>
                <th className="py-3 px-4 font-semibold">1st Day (Gregorian)</th>
                <th className="py-3 px-4 font-semibold">Last Day</th>
                <th className="py-3 px-4 font-semibold">Length</th>
                <th className="py-3 px-4 font-semibold">Status & Source</th>
                <th className="py-3 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#BD984B]/20">
              {previewTimeline
                .filter((m) => m.hijriYear === hijriYear || m.hijriYear === hijriYear - 1)
                .slice(-14)
                .map((m) => (
                  <tr key={`${m.hijriYear}-${m.hijriMonth}`} className="hover:bg-[#FAF7F0]/70">
                    <td className="py-3 px-4 font-semibold text-[#263238]">
                      {m.monthName} {m.hijriYear} AH
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-[#075B45]">{m.startDate}</td>
                    <td className="py-3 px-4 text-xs text-[#4E5B61]">{m.endDate}</td>
                    <td className="py-3 px-4 text-xs font-medium text-[#263238]">{m.lengthDays} days</td>
                    <td className="py-3 px-4 text-xs">
                      {m.status === 'confirmed' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#075B45]/10 text-[#075B45] font-semibold">
                          <CheckCircle2 className="w-3 h-3" /> Confirmed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FCF6E8] border border-[#BD984B]/40 text-[#755718] font-medium">
                          <Clock className="w-3 h-3" /> Estimated
                        </span>
                      )}
                      <div className="text-[11px] text-[#4E5B61] mt-0.5 max-w-xs truncate">
                        {m.sourceLabel}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleMonthOrYearSelect(m.hijriYear, m.hijriMonth)}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#BD984B]/40 bg-[#FAF7F0] text-xs font-medium text-[#263238] hover:bg-[#F2ECE0] cursor-pointer"
                      >
                        Edit / Confirm
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Saved Firestore Month-Start Records Audit Log */}
      <div className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 overflow-hidden shadow-sm">
        <div className="p-4 sm:p-5 border-b border-[#BD984B]/25">
          <h2 className="text-base font-semibold text-[#075B45]">
            Recorded Indian Shia Moon-Sighting Decisions ({records.length})
          </h2>
        </div>
        {records.length === 0 ? (
          <div className="p-6 text-center text-sm text-[#4E5B61]">
            No custom moon-sighting overrides recorded in Firestore yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left tabular-nums">
              <thead className="bg-[#FAF7F0] border-b border-[#BD984B]/30 text-xs text-[#4E5B61]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Hijri Month</th>
                  <th className="py-3 px-4 font-semibold">Authority</th>
                  <th className="py-3 px-4 font-semibold">Start Date</th>
                  <th className="py-3 px-4 font-semibold">Confirmed On</th>
                  <th className="py-3 px-4 font-semibold">Source</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#BD984B]/20">
                {records.map((rec) => (
                  <tr key={rec.id} className="hover:bg-[#FAF7F0]/70">
                    <td className="py-3 px-4 font-semibold text-[#263238]">
                      {getHijriMonthMeta(rec.hijriMonth).name} {rec.hijriYear} AH
                    </td>
                    <td className="py-3 px-4 text-xs text-[#263238]">{rec.authorityName}</td>
                    <td className="py-3 px-4 text-xs font-semibold text-[#075B45]">
                      {rec.startDate}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#4E5B61]">{rec.confirmationDate}</td>
                    <td className="py-3 px-4 text-xs text-[#4E5B61] max-w-xs truncate">
                      {rec.sourceLabel}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            handleMonthOrYearSelect(rec.hijriYear, rec.hijriMonth, rec.authorityId)
                          }
                          className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#BD984B]/40 bg-[#FAF7F0] text-xs font-medium text-[#263238] hover:bg-[#F2ECE0] cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteMonthStart(rec.id)}
                          aria-label={`Delete ${rec.id}`}
                          className="min-h-[36px] min-w-[36px] p-1.5 rounded-lg text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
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
    </div>
  );
}
