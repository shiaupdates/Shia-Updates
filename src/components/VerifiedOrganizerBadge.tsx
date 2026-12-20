import { Check } from 'lucide-react';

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
  const iconBoxCls =
    size === 'sm' ? 'w-4 h-4' : 'w-3.5 h-3.5';
  const tickCls =
    size === 'sm' ? 'w-2.5 h-2.5' : 'w-2 h-2';

  return (
    <span
      title="Verified Organizer"
      aria-label="Verified Organizer"
      className={`inline-flex items-center gap-1 shrink-0 align-middle ${className}`}
    >
      <span
        className={`${iconBoxCls} rounded-full bg-[#15803D] text-white inline-flex items-center justify-center shadow-[0_1px_2px_rgba(0,0,0,0.12)]`}
        aria-hidden="true"
      >
        <Check className={`${tickCls} stroke-[3]`} />
      </span>
      {showLabel && (
        <span className="text-[11px] font-semibold text-[#15803D] leading-none">
          {label}
        </span>
      )}
    </span>
  );
}
