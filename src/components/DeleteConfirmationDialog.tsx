import { useEffect } from 'react';
import { AlertTriangle, Loader2, Trash2, X } from 'lucide-react';

interface DeleteConfirmationDialogProps {
  isOpen: boolean;
  title?: string;
  itemTitle: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDeleting?: boolean;
  errorMessage?: string | null;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}

export function DeleteConfirmationDialog({
  isOpen,
  title = 'Delete Event',
  itemTitle,
  description,
  confirmLabel = 'Delete',
  cancelLabel = 'Keep Event',
  isDeleting = false,
  errorMessage = null,
  onCancel,
  onConfirm,
}: DeleteConfirmationDialogProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isDeleting, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-confirmation-dialog-title"
      className="fixed inset-0 z-[70] bg-[#043D2E]/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        e.stopPropagation();
        if (!isDeleting) onCancel();
      }}
    >
      <div
        className="w-full max-w-md bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/50 shadow-2xl p-5 sm:p-6 space-y-4 text-left"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2
                id="delete-confirmation-dialog-title"
                className="text-base sm:text-lg font-bold text-[#263238] leading-snug"
              >
                {title}
              </h2>
              <p className="text-xs text-[#4E5B61] truncate">{itemTitle}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="w-9 h-9 rounded-full hover:bg-[#F2ECE0] text-[#4E5B61] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#263238] leading-relaxed break-words">
          {description ?? (
            <>
              Are you sure you want to permanently delete{' '}
              <strong className="font-semibold text-[#075B45]">&ldquo;{itemTitle}&rdquo;</strong>?
              All associated event details will be removed immediately and cannot be undone.
            </>
          )}
        </p>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-800 break-words"
          >
            {errorMessage}
          </div>
        )}

        <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#BD984B]/50 bg-[#FAF7F0] text-sm font-semibold text-[#263238] hover:bg-[#F2ECE0] transition-colors cursor-pointer disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => void onConfirm()}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 shadow-xs"
          >
            {isDeleting ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <Trash2 className="w-4 h-4 shrink-0" />
            )}
            <span>{isDeleting ? 'Deleting...' : confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
