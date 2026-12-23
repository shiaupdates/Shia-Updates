import {
  Bell,
  Calendar,
  ChevronDown,
  MapPin,
  Plus,
  Search,
  User as UserIcon,
} from 'lucide-react';
import type { LanguageCode } from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import { Icon } from './ui';

export type DesktopNavActiveSection =
  | 'home'
  | 'calendar'
  | 'explore'
  | 'profile'
  | 'about'
  | 'prayer'
  | 'none';

interface DesktopTopNavProps {
  lang: LanguageCode;
  activeSection: DesktopNavActiveSection;
  activeCityName: string;
  radiusKm: number;
  isSignedIn: boolean;
  userDisplayName?: string;
  unreadNotifCount: number;
  activityDotColor: 'red' | 'maroon' | 'green' | null;
  onNavigateHome: () => void;
  onNavigateCalendar: () => void;
  onNavigatePrayer: () => void;
  onNavigateAbout: () => void;
  onNavigateContact: () => void;
  onNavigateSearch: () => void;
  onOpenCityModal: () => void;
  onOpenAddEvent: () => void;
  onNavigateNotifications: () => void;
  onNavigateProfile: () => void;
}

export function DesktopTopNav({
  lang,
  activeSection,
  activeCityName,
  radiusKm,
  isSignedIn,
  userDisplayName,
  unreadNotifCount,
  activityDotColor,
  onNavigateHome,
  onNavigateCalendar,
  onNavigatePrayer,
  onNavigateAbout,
  onNavigateContact,
  onNavigateSearch,
  onOpenCityModal,
  onOpenAddEvent,
  onNavigateNotifications,
  onNavigateProfile,
}: DesktopTopNavProps) {
  const t = TRANSLATIONS[lang];

  const firstName = userDisplayName?.trim().split(/\s+/)[0] || '';
  const profileLabel = isSignedIn && firstName ? firstName : t.nav.profile;

  const dotClass =
    activityDotColor === 'red'
      ? 'bg-red-500'
      : activityDotColor === 'maroon'
      ? 'bg-maroon'
      : activityDotColor === 'green'
      ? 'bg-emerald-600'
      : null;

  const navItems: Array<{
    key: DesktopNavActiveSection | 'contact';
    label: string;
    active: boolean;
    onClick: () => void;
  }> = [
    { key: 'home', label: t.nav.home, active: activeSection === 'home', onClick: onNavigateHome },
    {
      key: 'calendar',
      label: t.nav.calendar,
      active: activeSection === 'calendar',
      onClick: onNavigateCalendar,
    },
    { key: 'prayer', label: 'Prayer', active: activeSection === 'prayer', onClick: onNavigatePrayer },
    { key: 'about', label: 'About', active: activeSection === 'about', onClick: onNavigateAbout },
    { key: 'contact', label: 'Contact', active: false, onClick: onNavigateContact },
  ];

  return (
    <header className="hidden lg:block bg-bg/95 backdrop-blur-md border-b border-accent/35 shadow-[0_2px_14px_-8px_rgba(7,91,69,0.16)]">
      <div className="max-w-[1360px] mx-auto px-6 xl:px-8 h-[72px] flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onNavigateHome}
          className="flex items-center gap-2.5 shrink-0 cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-xl py-1 pr-1"
          title="Shia Updates"
        >
          <img
            src="/assets/shia-updates-logo-green.webp"
            alt="Shia Updates"
            className="w-10 h-10 rounded-xl object-contain shrink-0 transition-transform group-hover:scale-[1.03]"
          />
          <div className="flex flex-col items-start leading-none">
            <span className="font-heading text-[19px] font-bold tracking-tight text-primary whitespace-nowrap">
              Shia Updates
            </span>
            <span className="text-[11px] font-medium tracking-wide text-accent-ink whitespace-nowrap mt-0.5">
              Community Portal
            </span>
          </div>
        </button>

        <nav
          aria-label="Desktop Navigation"
          className="flex items-center gap-1 xl:gap-2 min-w-0 shrink-0"
        >
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              className={`relative px-3 xl:px-3.5 h-10 rounded-lg text-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                item.active
                  ? 'text-primary font-semibold bg-primary/6'
                  : 'text-text-secondary hover:text-primary hover:bg-surface-subtle font-medium'
              }`}
            >
              <span>{item.label}</span>
              {item.active && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 inset-x-3 h-[2px] rounded-full bg-accent"
                />
              )}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 xl:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenCityModal}
            aria-label={`Location: ${activeCityName}, ${radiusKm} km`}
            title={`${activeCityName} (${radiusKm} km)`}
            className="h-10 max-w-[148px] xl:max-w-[172px] px-3 rounded-xl border border-accent/45 bg-surface hover:border-primary hover:bg-surface-subtle text-sm font-medium text-primary inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Icon icon={MapPin} size="sm" className="text-accent shrink-0" />
            <span className="truncate">{activeCityName}</span>
            <Icon icon={ChevronDown} size="sm" className="text-accent-ink shrink-0" />
          </button>

          <button
            type="button"
            onClick={onNavigateSearch}
            aria-label="Search nearby events"
            className={`h-10 px-3 rounded-xl border text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              activeSection === 'explore'
                ? 'border-primary bg-primary/8 text-primary font-semibold'
                : 'border-border bg-surface hover:border-primary/50 hover:text-primary text-text-primary'
            }`}
          >
            <Icon icon={Search} size="sm" />
            <span className="hidden xl:inline">{t.nav.explore}</span>
          </button>

          <button
            type="button"
            onClick={onOpenAddEvent}
            className="h-10 px-4 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-semibold shadow-sm inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary"
          >
            <Icon icon={Plus} size="sm" />
            <span>Add Event</span>
          </button>

          {isSignedIn && (
            <button
              type="button"
              onClick={onNavigateNotifications}
              aria-label={
                unreadNotifCount > 0
                  ? `Notifications (${unreadNotifCount} unread)`
                  : 'Notifications'
              }
              title="Notifications"
              className="relative w-10 h-10 rounded-xl border border-border bg-surface hover:border-primary/50 hover:text-primary text-text-secondary flex items-center justify-center cursor-pointer transition-colors shrink-0"
            >
              <Icon icon={Bell} size="md" />
              {unreadNotifCount > 0 ? (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-maroon text-white text-[10px] font-bold flex items-center justify-center tabular-nums ring-2 ring-bg">
                  {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                </span>
              ) : (
                dotClass && (
                  <span
                    aria-hidden="true"
                    className={`absolute top-2 right-2 w-2 h-2 rounded-full ${dotClass} ring-2 ring-surface`}
                  />
                )
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onNavigateProfile}
            aria-label={t.nav.profile}
            className={`relative h-10 px-3 rounded-xl border text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              activeSection === 'profile'
                ? 'border-primary bg-primary/8 text-primary font-semibold'
                : 'border-border bg-surface hover:border-primary/50 hover:text-primary text-text-primary'
            }`}
          >
            <span className="relative inline-flex items-center justify-center">
              <Icon icon={UserIcon} size="sm" />
              {!isSignedIn && dotClass && (
                <span
                  aria-hidden="true"
                  className={`absolute -top-0.5 -right-1 w-2 h-2 rounded-full ${dotClass} ring-1 ring-surface`}
                />
              )}
            </span>
            <span className="max-w-[96px] truncate">{profileLabel}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
