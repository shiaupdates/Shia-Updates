import { Mail, MapPin } from 'lucide-react';
import type { LanguageCode } from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import { Icon } from './ui';

interface DesktopFooterProps {
  lang: LanguageCode;
  activeCityName: string;
  supportEmail?: string;
  onNavigateHome: () => void;
  onNavigateCalendar: () => void;
  onNavigateSearch: () => void;
  onNavigatePrayer: () => void;
  onNavigateInteqal: () => void;
  onOpenAddEvent: () => void;
  onOpenPromoteBusiness: () => void;
  onOpenDonate: () => void;
  onNavigateAbout: () => void;
  onNavigateContact: () => void;
}

export function DesktopFooter({
  lang,
  activeCityName,
  supportEmail = 'shiaupdatesapp@gmail.com',
  onNavigateHome,
  onNavigateCalendar,
  onNavigateSearch,
  onNavigatePrayer,
  onNavigateInteqal,
  onOpenAddEvent,
  onOpenPromoteBusiness,
  onOpenDonate,
  onNavigateAbout,
  onNavigateContact,
}: DesktopFooterProps) {
  const t = TRANSLATIONS[lang];
  const currentYear = new Date().getFullYear();

  const linkClass =
    'text-sm text-white/80 hover:text-accent transition-colors text-left cursor-pointer whitespace-nowrap';

  return (
    <footer className="hidden lg:block bg-primary-deep text-white border-t border-accent/45 mt-14">
      <div className="max-w-[1360px] mx-auto px-6 xl:px-8 py-12">
        <div className="grid grid-cols-12 gap-8 pb-10 border-b border-white/12">
          <div className="col-span-4 space-y-4 pr-6">
            <button
              type="button"
              onClick={onNavigateHome}
              className="flex items-center gap-3 cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-xl"
            >
              <img
                src="/assets/shia-updates-logo-green.webp"
                alt="Shia Updates"
                className="w-11 h-11 rounded-xl object-contain bg-bg p-1 shrink-0"
              />
              <div>
                <div className="font-heading text-xl font-bold tracking-tight text-white leading-none">
                  Shia Updates
                </div>
                <div className="text-xs font-medium text-accent mt-1">
                  Shia Community Portal
                </div>
              </div>
            </button>
            <p className="text-sm text-white/75 leading-relaxed max-w-sm">
              Discover verified Majlis, Juloos, Wiladat, Shahadat, Ja&apos;fari prayer
              timings, and respectful Inteqal notices for your local community.
            </p>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-white/75">
              <Icon icon={MapPin} size="sm" className="text-accent" />
              <span>Showing updates near {activeCityName}</span>
            </div>
          </div>

          <div className="col-span-2 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-accent">
              Explore
            </h3>
            <ul className="space-y-2.5">
              <li>
                <button type="button" onClick={onNavigateHome} className={linkClass}>
                  {t.nav.home}
                </button>
              </li>
              <li>
                <button type="button" onClick={onNavigateCalendar} className={linkClass}>
                  {t.nav.calendar}
                </button>
              </li>
              <li>
                <button type="button" onClick={onNavigateSearch} className={linkClass}>
                  Search Nearby Events
                </button>
              </li>
              <li>
                <button type="button" onClick={onNavigatePrayer} className={linkClass}>
                  Prayer Times
                </button>
              </li>
            </ul>
          </div>

          <div className="col-span-3 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-accent">
              Community
            </h3>
            <ul className="space-y-2.5">
              <li>
                <button type="button" onClick={onOpenAddEvent} className={linkClass}>
                  Add Community Event
                </button>
              </li>
              <li>
                <button type="button" onClick={onNavigateInteqal} className={linkClass}>
                  {t.inteqal.sectionTitle}
                </button>
              </li>
              <li>
                <button type="button" onClick={onOpenPromoteBusiness} className={linkClass}>
                  Promote Your Business
                </button>
              </li>
              <li>
                <button type="button" onClick={onOpenDonate} className={linkClass}>
                  Support Community
                </button>
              </li>
            </ul>
          </div>

          <div className="col-span-3 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-accent">
              Information &amp; Support
            </h3>
            <ul className="space-y-2.5">
              <li>
                <button type="button" onClick={onNavigateAbout} className={linkClass}>
                  About, Privacy &amp; Terms
                </button>
              </li>
              <li>
                <button type="button" onClick={onNavigateContact} className={linkClass}>
                  Contact Us
                </button>
              </li>
              {supportEmail && (
                <li className="pt-1">
                  <a
                    href={`mailto:${supportEmail}`}
                    className="inline-flex items-center gap-2 text-sm text-white/85 hover:text-accent transition-colors break-all"
                  >
                    <Icon icon={Mail} size="sm" className="text-accent shrink-0" />
                    <span>{supportEmail}</span>
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="pt-6 flex items-center justify-between gap-4 text-xs text-white/65">
          <span>&copy; {currentYear} Shia Updates. All rights reserved.</span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={onNavigateAbout}
              className="hover:text-accent transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={onNavigateAbout}
              className="hover:text-accent transition-colors cursor-pointer"
            >
              Terms of Use
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
