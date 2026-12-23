import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Icon } from './Icon';

export type ButtonVariant = 'primary' | 'secondary' | 'mourning' | 'mourning-outline' | 'danger' | 'ghost';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-bg hover:bg-primary-hover border border-transparent',
  secondary: 'bg-surface text-primary border border-primary/40 hover:bg-surface-subtle hover:border-primary',
  mourning: 'bg-mourning text-mourning-surface hover:bg-mourning-deep border border-transparent',
  'mourning-outline':
    'bg-mourning-surface text-mourning border border-mourning-border hover:bg-mourning-tint hover:border-mourning',
  danger: 'bg-danger text-mourning-surface hover:bg-danger/90 border border-transparent',
  ghost: 'bg-transparent text-text-primary hover:bg-surface-subtle border border-transparent',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  fullWidth?: boolean;
  icon?: LucideIcon;
  iconPosition?: 'start' | 'end';
  children?: ReactNode;
}

/**
 * Shared Button primitive: 48px minimum height, 12px radius, 1rem semibold text,
 * 20px outline icon inheriting text color with 8px gap.
 */
export function Button({
  variant = 'primary',
  fullWidth = false,
  icon,
  iconPosition = 'start',
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`min-h-12 px-4 rounded-xl ds-btn-text inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.99] ${
        fullWidth ? 'w-full' : ''
      } ${VARIANT_CLASSES[variant]} ${className}`.trim()}
      {...rest}
    >
      {icon && iconPosition === 'start' && <Icon icon={icon} size="md" />}
      {children}
      {icon && iconPosition === 'end' && <Icon icon={icon} size="md" />}
    </button>
  );
}
