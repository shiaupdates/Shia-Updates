import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { Icon } from './Icon';

export type BadgeTone =
  | 'primary'
  | 'muted'
  | 'mourning'
  | 'maroon'
  | 'danger'
  | 'accent'
  | 'success';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  icon?: LucideIcon;
  solid?: boolean;
}

const SOFT_TONES: Record<BadgeTone, string> = {
  primary: 'bg-primary/10 text-primary border border-primary/25',
  muted: 'bg-surface-subtle text-text-secondary border border-border-neutral',
  mourning: 'bg-mourning-tint text-mourning border border-mourning-border',
  maroon: 'bg-maroon-soft text-maroon border border-maroon/25',
  danger: 'bg-danger-soft text-danger border border-danger/25',
  accent: 'bg-accent/15 text-accent-ink border border-accent/45',
  success: 'bg-success-soft text-success-deep border border-success-border',
};

const SOLID_TONES: Record<BadgeTone, string> = {
  primary: 'bg-primary text-bg border border-primary',
  muted: 'bg-text-secondary text-white border border-text-secondary',
  mourning: 'bg-mourning text-mourning-surface border border-mourning',
  maroon: 'bg-maroon text-white border border-maroon',
  danger: 'bg-danger text-white border border-danger',
  accent: 'bg-accent text-mourning-deep border border-accent-ink/40',
  success: 'bg-success text-white border border-success',
};

export const Badge: React.FC<BadgeProps> = ({
  tone = 'muted',
  icon,
  solid = false,
  className = '',
  children,
  ...props
}) => {
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold leading-4',
        solid ? SOLID_TONES[tone] : SOFT_TONES[tone],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {icon && <Icon icon={icon} size="sm" />}
      <span>{children}</span>
    </span>
  );
};
