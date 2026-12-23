import { ExternalLink, ShieldAlert, X } from 'lucide-react';
import { Button, Heading, Icon, Text } from './ui';

interface ExternalLinkNoticeDialogProps {
  open: boolean;
  url: string;
  brandName: string;
  title: string;
  message: string;
  cancelLabel: string;
  continueLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ExternalLinkNoticeDialog({
  open,
  url,
  brandName,
  title,
  message,
  cancelLabel,
  continueLabel,
  onCancel,
  onConfirm,
}: ExternalLinkNoticeDialogProps) {
  if (!open || !url) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-primary-deep/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="external-link-notice-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-surface rounded-2xl border border-border shadow-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Icon icon={ShieldAlert} size="md" box boxTone="primary" />
            <Heading level={2} id="external-link-notice-title" tone="primary">
              {title}
            </Heading>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label={cancelLabel}
            className="min-h-12 min-w-12 -mr-2 -mt-2 rounded-xl hover:bg-surface-subtle text-text-secondary flex items-center justify-center cursor-pointer transition-colors"
          >
            <Icon icon={X} size="md" />
          </button>
        </div>

        <div className="space-y-2">
          <Text variant="body">{message}</Text>
          {brandName && (
            <Text variant="value" className="truncate">
              {brandName}
            </Text>
          )}
          <div className="p-3 rounded-xl bg-bg border border-border break-all">
            <Text variant="caption" className="font-mono">
              {url}
            </Text>
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2">
          <Button variant="secondary" onClick={onCancel} className="sm:flex-1">
            {cancelLabel}
          </Button>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onConfirm}
            className="sm:flex-1 min-h-12 px-4 rounded-xl bg-primary text-bg hover:bg-primary-hover ds-btn-text inline-flex items-center justify-center gap-2 transition-colors"
          >
            <span>{continueLabel}</span>
            <Icon icon={ExternalLink} size="md" />
          </a>
        </div>
      </div>
    </div>
  );
}
