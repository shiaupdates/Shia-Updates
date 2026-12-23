import type { LucideIcon } from 'lucide-react';

export type IconSize = 'sm' | 'md' | 'lg';
export type IconBoxTone = 'primary' | 'muted' | 'mourning' | 'maroon' | 'danger';

const ICON_SIZE_CLASSES: Record<IconSize, string> = {
  sm: 'ds-icon-sm',
  md: 'ds-icon-md',
  lg: 'ds-icon-lg',
};

const ICON_BOX_TONES: Record<IconBoxTone, string> = {
  primary: 'bg-primary/10 text-primary border border-primary/20',
  muted: 'bg-surface-subtle text-text-secondary border border-border',
  mourning: 'bg-mourning-tint text-mourning border border-mourning-border',
  maroon: 'bg-maroon-soft text-maroon border border-maroon/25',
  danger: 'bg-danger-soft text-danger border border-danger/25',
};

export interface IconProps {
  icon: LucideIcon;
  size?: IconSize;
  /** Render inside a standard 40px (2.5rem) tinted container with a 20px (1.25rem) icon */
  box?: boolean;
  boxTone?: IconBoxTone;
  className?: string;
  label?: string;
}

/**
 * Shared Icon primitive: Lucide outline style, stroke 1.75px, rem-scaled sizes
 * (sm=1rem/16px, md=1.25rem/20px, lg=1.5rem/24px), inherits currentColor.
 */
export function Icon({
  icon: LucideComp,
  size = 'md',
  box = false,
  boxTone = 'primary',
  className = '',
  label,
}: IconProps) {
  const effectiveSize: IconSize = box ? 'md' : size;
  const glyph = (
    <LucideComp
      strokeWidth={1.75}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      className={ICON_SIZE_CLASSES[effectiveSize]}
    />
  );

  if (box) {
    return (
      <span className={`ds-icon-box ${ICON_BOX_TONES[boxTone]} ${className}`.trim()}>
        {glyph}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 ${ICON_SIZE_CLASSES[effectiveSize]} ${className}`.trim()}
    >
      {glyph}
    </span>
  );
}
