import type { HTMLAttributes, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Icon } from './Icon';
import { Heading, Text } from './Typography';

export type CardVariant = 'default' | 'mourning' | 'mourning-tinted' | 'maroon' | 'muted' | 'danger';

const CARD_VARIANTS: Record<CardVariant, string> = {
  default: 'bg-surface border border-border text-text-primary shadow-xs',
  mourning: 'bg-mourning-surface border border-mourning-border text-mourning-deep shadow-xs',
  'mourning-tinted': 'bg-mourning-tint border border-mourning-border text-mourning-deep shadow-xs',
  maroon: 'bg-surface border border-maroon/25 text-text-primary shadow-xs',
  muted: 'bg-surface-subtle border border-border text-text-primary',
  danger: 'bg-danger-soft border border-danger/30 text-danger',
};

export interface CardProps extends HTMLAttributes<HTMLElement> {
  variant?: CardVariant;
  as?: 'div' | 'section' | 'article';
  noPadding?: boolean;
  interactive?: boolean;
  children: ReactNode;
}

/**
 * Shared Card primitive: 16px radius, 16px padding, token border & surface.
 */
export function Card({
  variant = 'default',
  as = 'div',
  noPadding = false,
  interactive = false,
  className = '',
  children,
  ...rest
}: CardProps) {
  const Tag = as;
  const interactiveCls = interactive
    ? variant === 'mourning' || variant === 'mourning-tinted'
      ? 'hover:border-mourning transition-colors cursor-pointer'
      : 'hover:border-primary/60 transition-colors cursor-pointer'
    : '';
  return (
    <Tag
      className={`rounded-2xl ${noPadding ? '' : 'p-4'} ${CARD_VARIANTS[variant]} ${interactiveCls} ${className}`.trim()}
      {...rest}
    >
      {children}
    </Tag>
  );
}

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  tone?: 'primary' | 'mourning' | 'maroon' | 'default';
  action?: ReactNode;
  className?: string;
}

/**
 * Shared SectionHeader: H2 (1.25rem/1.75rem semibold), optional 20px icon with 8px gap,
 * optional concise subtitle and right-aligned action.
 */
export function SectionHeader({
  title,
  subtitle,
  icon,
  tone = 'primary',
  action,
  className = '',
}: SectionHeaderProps) {
  const iconToneClass =
    tone === 'mourning'
      ? 'text-mourning'
      : tone === 'maroon'
      ? 'text-maroon'
      : tone === 'default'
      ? 'text-text-secondary'
      : 'text-primary';

  return (
    <div className={`flex items-start justify-between gap-3 ${className}`.trim()}>
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-start gap-2 min-w-0">
          {icon && (
            <span className={`inline-flex items-center h-7 shrink-0 ${iconToneClass}`}>
              <Icon icon={icon} size="md" />
            </span>
          )}
          <Heading level={2} tone={tone === 'default' ? 'default' : tone} className="break-words">
            {title}
          </Heading>
        </div>
        {subtitle && (
          <Text variant="caption" className="break-words">
            {subtitle}
          </Text>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export interface InfoRowProps {
  icon: LucideIcon;
  label: string;
  value?: ReactNode;
  sub?: ReactNode;
  tone?: 'default' | 'mourning';
  singleLineLabel?: boolean;
  className?: string;
}

/**
 * Shared InfoRow pattern aligned with EventMetaRow:
 * 20px icon aligned with first line of text, 8px gap, caption label above
 * regular-weight muted dark value (0.875rem) and optional caption subline.
 */
export function InfoRow({
  icon,
  label,
  value,
  sub,
  tone = 'default',
  singleLineLabel = false,
  className = '',
}: InfoRowProps) {
  const iconColor = tone === 'mourning' ? 'text-mourning-muted' : 'text-text-secondary';
  const valueColor = tone === 'mourning' ? 'text-mourning-deep' : 'text-text-primary';

  return (
    <div className={`flex items-start gap-2 min-w-0 ${className}`.trim()}>
      <span className={`inline-flex items-center h-5 shrink-0 ${iconColor}`}>
        <Icon icon={icon} size="md" />
      </span>
      <div className="min-w-0 flex-1 space-y-0.5">
        <Text
          variant="caption"
          as="div"
          className={`${tone === 'mourning' ? 'text-mourning-muted' : 'text-text-secondary'} ${
            singleLineLabel ? 'truncate' : 'break-words'
          }`}
        >
          {label}
        </Text>
        {value !== undefined && value !== null && value !== '' && (
          <Text
            variant="label"
            as="div"
            className={`font-normal ${valueColor} break-words tabular-nums`}
          >
            {value}
          </Text>
        )}
        {sub && (
          <Text
            variant="caption"
            as="div"
            className={`${tone === 'mourning' ? 'text-mourning-muted' : 'text-text-secondary'} break-words tabular-nums`}
          >
            {sub}
          </Text>
        )}
      </div>
    </div>
  );
}
