import type { ReactNode } from 'react';
import { Navigation, type LucideIcon } from 'lucide-react';
import { Icon } from './Icon';
import { Text } from './Typography';

export interface EventMetaRowProps {
  icon: LucideIcon;
  text: ReactNode;
  /** Optional caption label displayed above the text (used on detail pages). */
  label?: string;
  /** Optional caption displayed underneath the text (e.g. Hijri date below English date). */
  sub?: ReactNode;
  /** Truncate main text to a single line with ellipsis. */
  singleLine?: boolean;
  /** Use tabular numerals for dates, times, and distances. */
  tabular?: boolean;
  /** Visual palette tone matching the enclosing card. */
  tone?: 'default' | 'mourning';
  /** Optional primary/accent icon emphasis (e.g. Calendar icon on Upcoming Events). */
  iconTone?: 'default' | 'primary' | 'mourning';
  /** Optional directions link rendered with a guaranteed 48x48px tap target. */
  directionsHref?: string;
  directionsAriaLabel?: string;
  /** Optional trailing distance or suffix displayed inline next to single-line text. */
  inlineSuffix?: ReactNode;
  className?: string;
}

/**
 * Shared metadata row matching the Upcoming Events card (`EventCard` homeEventCard):
 * - 20px (1.25rem) outline icon aligned with the first line of text
 * - 8px (gap-2) horizontal gap
 * - 0.875rem / 1.25rem regular-weight muted text (`ds-label font-normal`)
 * - Optional caption (`ds-caption`, >= 12px) underneath (e.g. Hijri date)
 * - Optional directions action maintaining a minimum 48x48px tap area
 */
export function EventMetaRow({
  icon,
  text,
  label,
  sub,
  singleLine = false,
  tabular = false,
  tone = 'default',
  iconTone = 'default',
  directionsHref,
  directionsAriaLabel,
  inlineSuffix,
  className = '',
}: EventMetaRowProps) {
  const iconColor =
    iconTone === 'primary'
      ? 'text-primary'
      : iconTone === 'mourning'
      ? 'text-mourning'
      : tone === 'mourning'
      ? 'text-mourning-muted'
      : 'text-text-secondary';

  const textColor =
    tone === 'mourning' ? 'text-mourning-deep' : 'text-text-secondary';

  const subColor =
    tone === 'mourning' ? 'text-mourning-muted' : 'text-text-secondary';

  const textClasses = `font-normal ${textColor} ${tabular ? 'tabular-nums' : ''} ${
    singleLine ? 'truncate' : 'break-words'
  }`;

  const content = (
    <div className="flex items-start gap-2 min-w-0 flex-1">
      <span className={`inline-flex items-center h-5 shrink-0 ${iconColor}`}>
        <Icon icon={icon} size="md" />
      </span>
      <div className="min-w-0 flex-1 space-y-0.5">
        {label && (
          <Text variant="caption" as="div" className={`${subColor} break-words`}>
            {label}
          </Text>
        )}
        <div className="flex items-center gap-1.5 min-w-0">
          <Text variant="label" as="span" className={`${textClasses} min-w-0 ${singleLine ? 'flex-1' : ''}`}>
            {text}
          </Text>
          {inlineSuffix && <span className="shrink-0">{inlineSuffix}</span>}
        </div>
        {sub && (
          <Text
            variant="caption"
            as="div"
            className={`${subColor} ${tabular ? 'tabular-nums' : ''} break-words`}
          >
            {sub}
          </Text>
        )}
      </div>
    </div>
  );

  if (directionsHref) {
    const hoverBg =
      tone === 'mourning' ? 'hover:bg-mourning-tint' : 'hover:bg-surface-subtle';
    const navColor = tone === 'mourning' ? 'text-mourning' : 'text-primary';

    return (
      <div className={`flex items-center gap-1 min-w-0 ${className}`.trim()}>
        <a
          href={directionsHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          aria-label={directionsAriaLabel}
          className={`flex items-center justify-between gap-1 min-w-0 flex-1 min-h-12 -my-1.5 -mx-1 px-1 rounded-xl ${hoverBg} transition-colors group/loc`}
        >
          <div className="flex items-center min-w-0 flex-1 py-1">
            {content}
          </div>
          <span
            className={`w-12 h-12 min-w-12 min-h-12 rounded-xl flex items-center justify-center shrink-0 ${navColor}`}
            aria-hidden="true"
          >
            <Icon icon={Navigation} size="sm" />
          </span>
        </a>
      </div>
    );
  }

  return <div className={`min-w-0 ${className}`.trim()}>{content}</div>;
}
