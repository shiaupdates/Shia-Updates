import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Flag, Loader2, X } from 'lucide-react';
import type { LanguageCode, ReportReason } from '../types';
import { BLUEPRINT_LIMITS } from '../types';

export const REPORT_REASON_OPTIONS: Array<{
  value: ReportReason;
  label: string;
  description: string;
}> = [
  {
    value: 'spam',
    label: 'Spam',
    description: 'Fake listing, promotion ya baar-baar aane wala spam',
  },
  {
    value: 'wrong_info',
    label: 'Galat jaankari',
    description: 'Date, waqt, jagah ya naam mein galat details',
  },
  {
    value: 'objectionable',
    label: 'Aitraaz wali cheez',
    description: 'Na-munasib photo, lafz ya community ke khilaf content',
  },
  {
    value: 'other',
    label: 'Other',
    description: 'Koi aur wajah (neeche detail likhein)',
  },
];

export function getReportReasonLabel(reason: ReportReason): string {
  const match = REPORT_REASON_OPTIONS.find((opt) => opt.value === reason);
  return match ? match.label : 'Other';
}

interface ReportListingModalProps {
  isOpen: boolean;
  targetTitle: string;
  targetType: 'event' | 'inteqal';
  lang: LanguageCode;
  isSignedIn: boolean;
  onRequireSignIn: () => void;
  onClose: () => void;
  onSubmitReport: (reason: ReportReason, details: string) => Promise<{
    autoFlagged: boolean;
    reportCount: number;
  }>;
}

export function ReportListingModal({
  isOpen,
  targetTitle,
  targetType,
  isSignedIn,
  onRequireSignIn,
  onClose,
  onSubmitReport,
}: ReportListingModalProps) {
  const [reason, setReason] = useState<ReportReason>('spam');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    autoFlagged: boolean;
    reportCount: number;
  } | null>(null);

  if (!isOpen) return null;

  const handleClose = () => {
    if (submitting) return;
    setError(null);
    setSubmittedResult(null);
    setDetails('');
    setReason('spam');
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await onSubmitReport(
        reason,
        details.trim().slice(0, BLUEPRINT_LIMITS.reportDetailsMax)
      );
      setSubmittedResult(res);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Report submit nahi ho saka. Kripya dubara koshish karein.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-listing-title"
      onClick={handleClose}
      className="fixed inset-0 z-50 bg-[#043D2E]/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[#FFFDF8] border border-[#BD984B]/45 shadow-2xl p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center shrink-0">
              <Flag className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2
                id="report-listing-title"
                className="text-base font-bold text-[#263238]"
              >
                {targetType === 'inteqal' ? 'Report Inteqal Listing' : 'Report Listing'}
              </h2>
              <p className="text-xs text-[#4E5B61] truncate">{targetTitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            aria-label="Close"
            className="w-8 h-8 rounded-lg border border-[#BD984B]/35 bg-[#FAF7F0] text-[#4E5B61] hover:text-[#263238] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submittedResult ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-emerald-50 border border-[#075B45]/25 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#075B45] shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs sm:text-sm text-[#263238]">
                <div className="font-bold text-[#075B45]">Report darj ho gaya</div>
                <p className="leading-relaxed text-[#4E5B61]">
                  {submittedResult.autoFlagged
                    ? '3 ya usse zyada reports aane par yeh listing automatically Admin review mein chali gayi hai.'
                    : 'Shukriya. Admin team is report ka jaiza legi.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] cursor-pointer transition-colors"
            >
              Theek hai
            </button>
          </div>
        ) : !isSignedIn ? (
          <div className="space-y-4">
            <p className="text-xs sm:text-sm text-[#4E5B61] leading-relaxed">
              Kisi listing ko report karne ke liye kripya apne account se sign in karein.
            </p>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#BD984B]/40 bg-[#FAF7F0] text-sm font-medium text-[#263238] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onRequireSignIn();
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] cursor-pointer"
              >
                Sign In Karein
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#263238]">
                Report ki wajah chunein *
              </div>
              <div className="space-y-2">
                {REPORT_REASON_OPTIONS.map((opt) => {
                  const selected = reason === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#075B45]/8 border-[#075B45]'
                          : 'bg-[#FAF7F0] border-[#BD984B]/30 hover:border-[#BD984B]/60'
                      }`}
                    >
                      <input
                        type="radio"
                        name="report-reason"
                        value={opt.value}
                        checked={selected}
                        onChange={() => setReason(opt.value)}
                        className="mt-0.5 accent-[#075B45]"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#263238]">
                          {opt.label}
                        </div>
                        <div className="text-xs text-[#4E5B61] leading-snug">
                          {opt.description}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="report-details-input"
                className="block text-xs font-semibold text-[#263238]"
              >
                Additional note (optional)
              </label>
              <textarea
                id="report-details-input"
                rows={3}
                maxLength={BLUEPRINT_LIMITS.reportDetailsMax}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Kuch aur batana chahein to yahan likhein..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#BD984B]/40 bg-[#FAF7F0] text-sm text-[#263238] focus:outline-none focus:border-[#075B45]"
              />
              <div className="text-[11px] text-[#4E5B61] text-right tabular-nums">
                {details.length}/{BLUEPRINT_LIMITS.reportDetailsMax}
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={handleClose}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#BD984B]/40 bg-[#FAF7F0] text-sm font-medium text-[#263238] hover:bg-[#F3EDE0] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Flag className="w-4 h-4" />
                )}
                <span>{submitting ? 'Submitting...' : 'Submit Report'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
