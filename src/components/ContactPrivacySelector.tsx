import { AlertTriangle, Check, Eye, EyeOff, Users } from 'lucide-react';
import type { AudienceType, ContactVisibility, LanguageCode } from '../types';
import { getTranslations } from '../i18n/translations';
import { Icon } from './ui';

export function ContactPrivacySelector({
  value,
  onChange,
  audienceType,
  sober = false,
  lang = 'en',
  isInteqal = false,
}: {
  value: ContactVisibility;
  onChange: (next: ContactVisibility) => void;
  audienceType?: AudienceType;
  sober?: boolean;
  lang?: LanguageCode;
  isInteqal?: boolean;
}) {
  const t = getTranslations(lang);
  const isWomenOrBoth = audienceType === 'women' || audienceType === 'both';

  const options: Array<{
    id: ContactVisibility;
    title: string;
    subtitle: string;
    icon: typeof EyeOff;
  }> = [
    {
      id: 'hidden',
      title: t.contactPrivacy.hiddenLabel,
      subtitle: t.contactPrivacy.hiddenSubtitle,
      icon: EyeOff,
    },
    {
      id: 'yes_attendees',
      title: t.contactPrivacy.yesAttendeesLabel,
      subtitle: isInteqal
        ? t.contactPrivacy.yesAttendeesSubtitleInteqal
        : t.contactPrivacy.yesAttendeesSubtitleEvent,
      icon: Users,
    },
    {
      id: 'public',
      title: t.contactPrivacy.publicLabel,
      subtitle: t.contactPrivacy.publicSubtitle,
      icon: Eye,
    },
  ];

  const activeBorder = sober
    ? 'border-mourning bg-slate-100/90 text-mourning-deep ring-1 ring-mourning'
    : 'border-primary bg-primary/8 text-primary ring-1 ring-primary';

  const idleBorder = sober
    ? 'border-slate-300 bg-white text-text-primary hover:border-slate-400'
    : 'border-accent/35 bg-white text-text-primary hover:border-primary/50';

  const radioActive = sober
    ? 'bg-mourning border-mourning text-white'
    : 'bg-primary border-primary text-white';

  return (
    <div className="space-y-2 pt-1">
      <label className="block text-sm font-medium text-text-primary">
        {t.contactPrivacy.questionLabel}
      </label>

      <div className="grid grid-cols-1 gap-2" role="radiogroup" aria-label={t.contactPrivacy.questionLabel}>
        {options.map((opt) => {
          const OptIcon = opt.icon;
          const selected = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(opt.id)}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3 min-h-12 ${
                selected ? activeBorder : idleBorder
              }`}
            >
              <span
                className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                  selected
                    ? radioActive
                    : 'border-slate-300 bg-white text-transparent'
                }`}
              >
                <Icon icon={Check} size="sm" />
              </span>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 text-sm font-semibold leading-snug">
                  <Icon icon={OptIcon} size="sm" className="opacity-80" />
                  <span>{opt.title}</span>
                  {opt.id === 'hidden' && (
                    <span
                      className={`ml-1 text-xs font-bold uppercase tracking-wide px-1.5 py-0.5 rounded ${
                        sober
                          ? 'bg-slate-200 text-slate-700'
                          : 'bg-bg text-accent-ink border border-accent/30'
                      }`}
                    >
                      {t.contactPrivacy.defaultBadge}
                    </span>
                  )}
                </div>
                <p className="text-xs text-text-secondary leading-relaxed mt-0.5">
                  {opt.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {value === 'public' && (
        <div
          role="note"
          className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs leading-relaxed ${
            isWomenOrBoth
              ? 'bg-amber-50 border-amber-300 text-amber-950 font-medium'
              : 'bg-amber-50/75 border-amber-200 text-amber-900'
          }`}
        >
          <Icon icon={AlertTriangle} size="sm" className="text-amber-700 mt-0.5" />
          <div>
            <span className="font-semibold">{t.contactPrivacy.publicWarningTitle}</span>
            {isWomenOrBoth && (
              <span className="block mt-0.5">
                {t.contactPrivacy.publicWarningWomenBoth}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
