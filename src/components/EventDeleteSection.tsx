import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { DeleteConfirmationDialog } from './DeleteConfirmationDialog';

interface EventDeleteSectionProps {
  itemTitle: string;
  heading?: string;
  description?: string;
  editLabel?: string;
  buttonLabel?: string;
  confirmButtonLabel?: string;
  cancelButtonLabel?: string;
  variant?: 'card' | 'inline';
  onEdit?: () => void;
  onConfirmDelete?: () => Promise<void>;
}

export function EventDeleteSection({
  itemTitle,
  heading = 'Manage Event',
  description = 'As the publisher, you can edit or permanently delete this listing from Shia Updates.',
  editLabel = 'Edit',
  buttonLabel = 'Delete Event',
  confirmButtonLabel = 'Yes, Delete Permanently',
  cancelButtonLabel = 'Keep Event',
  variant = 'card',
  onEdit,
  onConfirmDelete,
}: EventDeleteSectionProps) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!onEdit && !onConfirmDelete) return null;

  const handleDelete = async () => {
    if (!onConfirmDelete) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      await onConfirmDelete();
      setConfirming(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Could not delete this event. Please verify your permissions and try again.'
      );
    } finally {
      setDeleting(false);
    }
  };

  const containerClass =
    variant === 'inline'
      ? 'rounded-2xl border border-[#BD984B]/45 bg-[#FAF7F0] p-4 space-y-3'
      : 'rounded-[20px] border border-[#BD984B]/45 bg-[#FFFDF8] shadow-xs p-4 sm:p-6 space-y-4';

  const resolvedHeading = onEdit ? heading : buttonLabel;
  const resolvedDescription = onEdit
    ? description
    : 'Permanently remove this listing from Shia Updates. This action cannot be undone.';

  return (
    <>
      <section aria-label={resolvedHeading} className={containerClass}>
        <div className="space-y-1">
          <h2 className="text-sm sm:text-base font-bold text-[#075B45] leading-snug">
            {resolvedHeading}
          </h2>
          <p className="text-xs sm:text-sm text-[#4E5B61] leading-relaxed break-words">
            {resolvedDescription}
          </p>
        </div>

        <div
          className={
            onEdit && onConfirmDelete
              ? 'grid grid-cols-2 gap-2.5 sm:gap-3'
              : 'flex items-center'
          }
        >
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="min-h-[44px] w-full px-3 sm:px-4 py-2.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-xs sm:text-sm font-semibold hover:bg-[#054635] transition-colors inline-flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer whitespace-nowrap"
            >
              <Pencil className="w-4 h-4 shrink-0" />
              <span className="truncate">{editLabel}</span>
            </button>
          )}

          {onConfirmDelete && (
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setConfirming(true);
              }}
              className="min-h-[44px] w-full px-3 sm:px-4 py-2.5 rounded-xl border border-red-300 bg-red-50 text-red-800 hover:bg-red-700 hover:text-white hover:border-red-700 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 sm:gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span className="truncate">{buttonLabel}</span>
            </button>
          )}
        </div>
      </section>

      {onConfirmDelete && (
        <DeleteConfirmationDialog
          isOpen={confirming}
          title={buttonLabel}
          itemTitle={itemTitle}
          confirmLabel={confirmButtonLabel}
          cancelLabel={cancelButtonLabel}
          isDeleting={deleting}
          errorMessage={errorMsg}
          onCancel={() => {
            setConfirming(false);
            setErrorMsg(null);
          }}
          onConfirm={handleDelete}
        />
      )}
    </>
  );
}
