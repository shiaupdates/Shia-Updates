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
import { sendContactRequest } from '../services/firestoreService';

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
    ? 'bg-[#1F2937] hover:bg-[#111827] text-white'
    : 'bg-[#075B45] hover:bg-[#054A38] text-white';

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
          : 'Message request bhejne mein masla aaya. Dobara koshish karein.'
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
      aria-label="Sampark karein"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-[#FAF7F0] rounded-t-3xl sm:rounded-2xl border border-[#BD984B]/40 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`px-5 py-4 flex items-center justify-between gap-3 ${
            sober ? 'bg-[#1F2937] text-white' : 'bg-[#075B45] text-white'
          }`}
        >
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold truncate">
              Sampark karein
            </h2>
            <p className="text-xs text-white/80 truncate">{target.targetTitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-white border border-slate-200 text-xs text-[#4E5B61] leading-relaxed">
            <Lock className="w-4 h-4 text-[#075B45] shrink-0 mt-0.5" />
            <span>
              Privacy ke liye phone number chhupa hua hai. Aap yahan message request bhej sakte hain; organizer jawab dekar app ke andar number share kar sakta hai.
            </span>
          </div>

          {matchingRequests.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wide text-[#4E5B61]">
                Aapki pichhli requests
              </div>
              {matchingRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#263238]">
                      Status:{' '}
                      {req.status === 'replied'
                        ? 'Jawab mila'
                        : req.status === 'declined'
                        ? 'Share nahi kiya gaya'
                        : 'Pending'}
                    </span>
                    {req.contactShared && req.sharedContactNumber && (
                      <a
                        href={`tel:${req.sharedContactNumber}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#075B45] text-white font-semibold tabular-nums hover:bg-[#054A38]"
                      >
                        <Phone className="w-3 h-3" />
                        <span>{req.sharedContactNumber}</span>
                      </a>
                    )}
                  </div>
                  <p className="text-[#4E5B61]">Aapka message: &ldquo;{req.message}&rdquo;</p>
                  {req.replyMessage && (
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[#263238]">
                      <span className="font-semibold">Organizer jawab:</span> {req.replyMessage}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {!isSignedIn ? (
            <div className="p-4 rounded-xl bg-white border border-slate-200 text-center space-y-3">
              <p className="text-sm text-[#263238] font-medium">
                Sampark request bhejne ke liye apna account login karein.
              </p>
              <button
                type="button"
                onClick={onRequireSignIn}
                className={`min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer ${primaryBtn}`}
              >
                Sign In Karein
              </button>
            </div>
          ) : sentSuccess ? (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-sm">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                <span>Request bhej di gayi hai</span>
              </div>
              <p className="text-xs leading-relaxed">
                Organizer ko aapki request aur naam ki notification mil gayi hai. Jawab aur shared number aapko Profile &gt; Notifications mein dikhega.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="block text-sm font-medium text-[#263238] mb-1">
                  Aapka Naam
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Apna naam likhein"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white border border-[#BD984B]/40 text-sm text-[#263238] focus:outline-none focus:ring-2 focus:ring-[#075B45]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#263238] mb-1">
                  Chhota Message
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={2}
                  maxLength={400}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Jaise: Assalam Alaikum, mujhe venue ya timing ke baare mein maloomat chahiye."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#BD984B]/40 text-sm text-[#263238] focus:outline-none focus:ring-2 focus:ring-[#075B45] resize-none"
                />
                <div className="flex justify-between text-[11px] text-[#4E5B61] mt-1">
                  <span className="inline-flex items-center gap-1">
                    <MessageSquare className="w-3 h-3" />
                    <span>Organizer app mein jawab de sakega</span>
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
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium text-[#263238] hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 ${primaryBtn}`}
                >
                  <Send className="w-4 h-4" />
                  <span>{submitting ? 'Bheja ja raha hai...' : 'Request Bhejein'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
