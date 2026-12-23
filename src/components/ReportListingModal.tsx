import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Flag, Loader2, X } from 'lucide-react';
import type { LanguageCode, ReportReason } from '../types';
import { BLUEPRINT_LIMITS } from '../types';
import { getTranslations } from '../i18n/translations';
import { Icon } from './ui';

export function getReportReasonOptions(lang: LanguageCode = 'en'): Array<{
  value: ReportReason;
  label: string;
  description: string;
}> {
  const t = getTranslations(lang);
  return [
    { value: 'spam', label: t.report.spamLabel, description: t.report.spamDesc },
    { value: 'wrong_info', label: t.report.wrongInfoLabel, description: t.report.wrongInfoDesc },
    { value: 'objectionable', label: t.report.objectionableLabel, description: t.report.objectionableDesc },
    { value: 'other', label: t.report.otherLabel, description: t.report.otherDesc },
  ];
}

export const REPORT_REASON_OPTIONS = getReportReasonOptions('en');

export function getReportReasonLabel(reason: ReportReason, lang: LanguageCode = 'en'): string {
  const match = getReportReasonOptions(lang).find((opt) => opt.value === reason);
  return match ? match.label : getTranslations(lang).report.otherLabel;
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
  lang,
  isSignedIn,
  onRequireSignIn,
  onClose,
  onSubmitReport,
}: ReportListingModalProps) {
  const t = getTranslations(lang);
  const reasonOptions = getReportReasonOptions(lang);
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
        err instanceof Error && err.message ? err.message : t.report.submitError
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
      className="fixed inset-0 z-50 bg-primary-deep/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-surface border border-accent/45 shadow-2xl p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center shrink-0">
              <Icon icon={Flag} size="sm" />
            </span>
            <div className="min-w-0">
              <h2
                id="report-listing-title"
                className="text-base font-bold text-text-primary"
              >
                {targetType === 'inteqal' ? 'Report Inteqal Listing' : 'Report Listing'}
              </h2>
              <p className="text-xs text-text-secondary truncate">{targetTitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            aria-label="Close"
            className="w-8 h-8 rounded-lg border border-accent/35 bg-bg text-text-secondary hover:text-text-primary flex items-center justify-center cursor-pointer shrink-0"
          >
            <Icon icon={X} size="sm" />
          </button>
        </div>

        {submittedResult ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-emerald-50 border border-primary/25 flex items-start gap-3">
              <Icon icon={CheckCircle2} size="md" className="text-primary mt-0.5" />
              <div className="space-y-1 text-xs sm:text-sm text-text-primary">
                <div className="font-bold text-primary">{t.report.submittedTitle}</div>
                <p className="leading-relaxed text-text-secondary">
                  {submittedResult.autoFlagged
                    ? t.report.submittedAutoReview
                    : t.report.submittedThanks}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover cursor-pointer transition-colors"
            >
              {t.actions.close}
            </button>
          </div>
        ) : !isSignedIn ? (
          <div className="space-y-4">
            <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
              {t.report.signInPrompt}
            </p>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-accent/40 bg-bg text-sm font-medium text-text-primary cursor-pointer"
              >
                {t.actions.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onRequireSignIn();
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-primary text-bg text-sm font-semibold hover:bg-primary-hover cursor-pointer"
              >
                {t.report.signInButton}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-text-primary">
                {t.report.reasonLabel}
              </div>
              <div className="space-y-2">
                {reasonOptions.map((opt) => {
                  const selected = reason === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                        selected
                          ? 'bg-primary/8 border-primary'
                          : 'bg-bg border-accent/30 hover:border-accent/60'
                      }`}
                    >
                      <input
                        type="radio"
                        name="report-reason"
                        value={opt.value}
                        checked={selected}
                        onChange={() => setReason(opt.value)}
                        className="mt-0.5 accent-primary"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-text-primary">
                          {opt.label}
                        </div>
                        <div className="text-xs text-text-secondary leading-snug">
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
                className="block text-sm font-semibold text-text-primary"
              >
                Additional note (optional)
              </label>
              <textarea
                id="report-details-input"
                rows={3}
                maxLength={BLUEPRINT_LIMITS.reportDetailsMax}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Add any extra details here..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-accent/40 bg-bg text-base text-text-primary focus:outline-none focus:border-primary min-h-12"
              />
              <div className="text-xs text-text-secondary text-right tabular-nums">
                {details.length}/{BLUEPRINT_LIMITS.reportDetailsMax}
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2"
              >
                <Icon icon={AlertTriangle} size="sm" className="mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={handleClose}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-accent/40 bg-bg text-sm font-medium text-text-primary hover:bg-surface-subtle cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
              >
                {submitting ? (
                  <Icon icon={Loader2} size="sm" className="animate-spin" />
                ) : (
                  <Icon icon={Flag} size="sm" />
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
