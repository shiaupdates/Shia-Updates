import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { Icon } from './Icon';

export type ChipTone = 'primary' | 'mourning' | 'maroon' | 'accent';

export interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  tone?: ChipTone;
  icon?: LucideIcon;
  count?: number;
}

const INACTIVE_STYLES: Record<ChipTone, string> = {
  primary:
    'border border-border bg-surface text-text-primary hover:border-primary/45 hover:text-primary',
  mourning:
    'border border-mourning-border bg-mourning-surface text-mourning hover:border-mourning/50 hover:bg-mourning-tint',
  maroon:
    'border border-maroon/30 bg-surface text-maroon hover:border-maroon/60 hover:bg-maroon-soft',
  accent:
    'border border-accent/45 bg-surface-cream text-accent-ink hover:border-accent',
};

const ACTIVE_STYLES: Record<ChipTone, string> = {
  primary: 'border border-primary bg-primary text-bg shadow-xs',
  mourning: 'border border-mourning bg-mourning text-mourning-surface shadow-xs',
  maroon: 'border border-maroon bg-maroon text-white shadow-xs',
  accent: 'border border-accent-ink bg-accent text-mourning-deep shadow-xs',
};

export const Chip: React.FC<ChipProps> = ({
  active = false,
  tone = 'primary',
  icon,
  count,
  className = '',
  children,
  type = 'button',
  ...props
}) => {
  return (
    <button
      type={type}
      aria-pressed={active}
      className={[
        'inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors disabled:opacity-50 disabled:pointer-events-none cursor-pointer',
        active ? ACTIVE_STYLES[tone] : INACTIVE_STYLES[tone],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {icon && <Icon icon={icon} size="sm" />}
      <span>{children}</span>
      {typeof count === 'number' && (
        <span
          className={[
            'inline-flex min-w-5 items-center justify-center rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums',
            active ? 'bg-white/20 text-current' : 'bg-surface-subtle text-text-secondary',
          ].join(' ')}
        >
          {count}
        </span>
      )}
    </button>
  );
};
