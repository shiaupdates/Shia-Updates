import { Check } from 'lucide-react';
import { Icon } from './ui';

interface VerifiedOrganizerBadgeProps {
  showLabel?: boolean;
  label?: string;
  size?: 'xs' | 'sm';
  className?: string;
}

export function VerifiedOrganizerBadge({
  showLabel = false,
  label = 'Verified',
  size = 'xs',
  className = '',
}: VerifiedOrganizerBadgeProps) {
  return (
    <span
      title="Verified Organizer"
      aria-label="Verified Organizer"
      className={`inline-flex items-center gap-1 shrink-0 align-middle text-primary ${className}`}
    >
      <span
        className="w-5 h-5 rounded-full bg-primary/10 text-primary border border-primary/25 inline-flex items-center justify-center"
        aria-hidden="true"
      >
        <Icon icon={Check} size={size === 'sm' ? 'sm' : 'sm'} />
      </span>
      {showLabel && (
        <span className="ds-caption font-semibold text-primary leading-none">
          {label}
        </span>
      )}
    </span>
  );
}
