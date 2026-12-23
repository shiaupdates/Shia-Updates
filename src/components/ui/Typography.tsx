import type { ReactNode } from 'react';

export type TextTone =
  | 'default'
  | 'muted'
  | 'primary'
  | 'mourning'
  | 'maroon'
  | 'danger'
  | 'inverse';

const TONE_CLASSES: Record<TextTone, string> = {
  default: 'text-text-primary',
  muted: 'text-text-secondary',
  primary: 'text-primary',
  mourning: 'text-mourning-deep',
  maroon: 'text-maroon',
  danger: 'text-danger',
  inverse: 'text-bg',
};

export interface HeadingProps {
  level: 1 | 2 | 3;
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span' | 'div';
  id?: string;
  tone?: TextTone;
  className?: string;
  children: ReactNode;
}

const HEADING_CLASSES: Record<1 | 2 | 3, string> = {
  1: 'ds-h1',
  2: 'ds-h2',
  3: 'ds-h3',
};

/**
 * Shared Heading primitive:
 * - level 1: 1.5rem / 2rem bold (page title)
 * - level 2: 1.25rem / 1.75rem semibold (section title)
 * - level 3: 1.125rem / 1.5rem semibold (card title / person name)
 */
export function Heading({
  level,
  as,
  id,
  tone = 'default',
  className = '',
  children,
}: HeadingProps) {
  const Tag = as ?? (level === 1 ? 'h1' : level === 2 ? 'h2' : 'h3');
  return (
    <Tag id={id} className={`${HEADING_CLASSES[level]} ${TONE_CLASSES[tone]} ${className}`.trim()}>
      {children}
    </Tag>
  );
}

export type TextVariant = 'body' | 'label' | 'caption' | 'value';

const TEXT_CLASSES: Record<TextVariant, string> = {
  body: 'ds-body',
  label: 'ds-label',
  caption: 'ds-caption',
  value: 'ds-value',
};

export interface TextProps {
  variant?: TextVariant;
  as?: 'p' | 'span' | 'div' | 'label' | 'footer';
  tone?: TextTone;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}

/**
 * Shared Text primitive:
 * - body: 1rem / 1.5rem regular
 * - label: 0.875rem / 1.25rem medium, muted
 * - caption: 0.75rem / 1rem regular, muted (minimum size floor)
 * - value: 1rem / 1.5rem semibold (dates, times, contact numbers)
 */
export function Text({
  variant = 'body',
  as = 'p',
  tone,
  htmlFor,
  className = '',
  children,
}: TextProps) {
  const resolvedTone: TextTone =
    tone ?? (variant === 'label' || variant === 'caption' ? 'muted' : 'default');
  const Tag = as;
  return (
    <Tag
      htmlFor={Tag === 'label' ? htmlFor : undefined}
      className={`${TEXT_CLASSES[variant]} ${TONE_CLASSES[resolvedTone]} ${className}`.trim()}
    >
      {children}
    </Tag>
  );
}
