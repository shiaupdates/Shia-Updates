import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  MessageSquare,
  Phone,
  Send,
  X,
} from 'lucide-react';
import type { ContactRequestRecord, LanguageCode } from '../types';
import { getTranslations } from '../i18n/translations';
import { sendContactRequest } from '../services/firestoreService';
import { Icon } from './ui';

export interface ContactRequestTarget {
  targetType: 'event' | 'inteqal';
  targetId: string;
  targetTitle: string;
  targetCity?: string;
  organizerUid: string;
  organizerName?: string;
  sober?: boolean;
}

export function ContactRequestModal({
  isOpen,
  target,
  isSignedIn,
  defaultSenderName,
  existingRequests = [],
  onRequireSignIn,
  onClose,
  lang = 'en',
}: {
  isOpen: boolean;
  target: ContactRequestTarget | null;
  isSignedIn: boolean;
  defaultSenderName?: string;
  existingRequests?: ContactRequestRecord[];
  onRequireSignIn: () => void;
  onClose: () => void;
  lang?: LanguageCode;
}) {
  const t = getTranslations(lang);
  const [senderName, setSenderName] = useState(defaultSenderName || '');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentSuccess, setSentSuccess] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSenderName(defaultSenderName || '');
    setMessage('');
    setError(null);
    setSentSuccess(false);
  }, [isOpen, target?.targetId, defaultSenderName]);

  if (!isOpen || !target) return null;

  const sober = Boolean(target.sober);
  const matchingRequests = existingRequests.filter(
    (r) => r.targetType === target.targetType && r.targetId === target.targetId
  );

  const primaryBtn = sober
    ? 'bg-mourning hover:bg-mourning-deep text-white'
    : 'bg-primary hover:bg-primary-hover text-white';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await sendContactRequest({
        targetType: target.targetType,
        targetId: target.targetId,
        targetTitle: target.targetTitle,
        targetCity: target.targetCity,
        organizerUid: target.organizerUid,
        organizerName: target.organizerName,
        requesterName: senderName.trim(),
        message: message.trim(),
      });
      setSentSuccess(true);
      setMessage('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t.contactPrivacy.sendError
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.contactPrivacy.modalTitle}
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-bg rounded-t-3xl sm:rounded-2xl border border-accent/40 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`px-5 py-4 flex items-center justify-between gap-3 ${
            sober ? 'bg-mourning text-white' : 'bg-primary text-white'
          }`}
        >
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold truncate">
              {t.contactPrivacy.modalTitle}
            </h2>
            <p className="text-xs text-white/80 truncate">{target.targetTitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Icon icon={X} size="sm" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-white border border-slate-200 text-xs text-text-secondary leading-relaxed">
            <Icon icon={Lock} size="sm" className="text-primary mt-0.5" />
            <span>
              {t.contactPrivacy.modalIntro}
            </span>
          </div>

          {matchingRequests.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                {t.contactPrivacy.previousRequests}
              </div>
              {matchingRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-text-primary">
                      Status:{' '}
                      {req.status === 'replied'
                        ? t.contactPrivacy.repliedBadge
                        : req.status === 'declined'
                        ? t.contactPrivacy.notSharedBadge
                        : t.contactPrivacy.waitingReplyBadge}
                    </span>
                    {req.contactShared && req.sharedContactNumber && (
                      <a
                        href={`tel:${req.sharedContactNumber}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary text-white font-semibold tabular-nums hover:bg-primary-hover"
                      >
                        <Icon icon={Phone} size="sm" />
                        <span>{req.sharedContactNumber}</span>
                      </a>
                    )}
                  </div>
                  <p className="text-text-secondary">{t.contactPrivacy.yourMessageLabel} &ldquo;{req.message}&rdquo;</p>
                  {req.replyMessage && (
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-text-primary">
                      <span className="font-semibold">{t.contactPrivacy.organizerReplyLabel}</span> {req.replyMessage}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {!isSignedIn ? (
            <div className="p-4 rounded-xl bg-white border border-slate-200 text-center space-y-3">
              <p className="text-sm text-text-primary font-medium">
                {t.contactPrivacy.signInPrompt}
              </p>
              <button
                type="button"
                onClick={onRequireSignIn}
                className={`min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer ${primaryBtn}`}
              >
                {t.contactPrivacy.signInButton}
              </button>
            </div>
          ) : sentSuccess ? (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-sm">
                <Icon icon={CheckCircle2} size="md" className="text-emerald-700" />
                <span>{t.contactPrivacy.requestSentTitle}</span>
              </div>
              <p className="text-xs leading-relaxed">
                {t.contactPrivacy.requestSentDesc}
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="block text-sm font-medium text-text-primary mb-1">
                  {t.contactPrivacy.yourNameLabel}
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder={t.contactPrivacy.yourNamePlaceholder}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white border border-accent/40 text-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary min-h-12"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-text-primary mb-1">
                  {t.contactPrivacy.shortMessageLabel}
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={2}
                  maxLength={400}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={t.contactPrivacy.shortMessagePlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-accent/40 text-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary resize-none min-h-12"
                />
                <div className="flex justify-between text-xs text-text-secondary mt-1">
                  <span className="inline-flex items-center gap-1">
                    <Icon icon={MessageSquare} size="sm" />
                    <span>{t.contactPrivacy.organizerCanReplyNote}</span>
                  </span>
                  <span className="tabular-nums">{message.length}/400</span>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium text-text-primary hover:bg-slate-50 cursor-pointer"
                >
                  {t.actions.cancel}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 ${primaryBtn}`}
                >
                  <Icon icon={Send} size="sm" />
                  <span>{submitting ? t.contactPrivacy.sending : t.contactPrivacy.sendRequest}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
