import { Check, Globe, Type } from 'lucide-react';
import type { LanguageCode } from '../../types';
import type { AppTextSize } from '../../utils/textSize';
import { TRANSLATIONS } from '../../i18n/translations';
import { Card, Heading, Icon, Text } from '../ui';

interface LanguageDisplaySubPageProps {
  lang: LanguageCode;
  textSize: AppTextSize;
  onChangeLanguage: (next: LanguageCode) => void;
  onChangeTextSize: (next: AppTextSize) => void;
}

const LANGUAGE_OPTIONS: Array<{
  code: LanguageCode;
  title: string;
  subtitle: string;
}> = [
  { code: 'en', title: 'English', subtitle: 'Default LTR layout' },
  { code: 'hinglish', title: 'Hinglish', subtitle: 'Hindi in Roman script (LTR)' },
  { code: 'hi', title: 'हिन्दी (Hindi)', subtitle: 'देवनागरी लिपि (LTR)' },
  { code: 'ur', title: 'اردو (Urdu)', subtitle: 'دائیں سے بائیں (RTL) ترتیب' },
];

export function LanguageDisplaySubPage({
  lang,
  textSize,
  onChangeLanguage,
  onChangeTextSize,
}: LanguageDisplaySubPageProps) {
  const t = TRANSLATIONS[lang];

  const textSizeOptions: Array<{
    id: AppTextSize;
    label: string;
    sampleSizeClass: string;
  }> = [
    { id: 'small', label: t.profile.textSizeSmall, sampleSizeClass: 'text-sm' },
    { id: 'normal', label: t.profile.textSizeNormal, sampleSizeClass: 'text-lg' },
    { id: 'large', label: t.profile.textSizeLarge, sampleSizeClass: 'text-2xl' },
  ];

  const activeTextSizeMeta =
    textSizeOptions.find((o) => o.id === textSize) || textSizeOptions[0];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Language Section */}
      <Card as="section" aria-label={t.profile.language} className="space-y-4">
        <div className="flex items-center gap-3">
          <Icon icon={Globe} size="md" box boxTone="primary" />
          <div className="min-w-0">
            <Heading level={2}>{t.profile.language}</Heading>
            <Text variant="caption">{t.profileUi.urduRtlNote}</Text>
          </div>
        </div>

        <div className="space-y-2">
          {LANGUAGE_OPTIONS.map((opt) => {
            const active = lang === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() => onChangeLanguage(opt.code)}
                aria-pressed={active}
                className={`w-full min-h-14 px-4 py-3 rounded-xl border text-left flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                  active
                    ? 'bg-primary text-bg border-primary shadow-xs'
                    : 'bg-bg text-text-primary border-border hover:border-primary/50 hover:bg-surface-subtle'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-base font-semibold">{opt.title}</div>
                  <div className={`text-xs mt-0.5 ${active ? 'text-bg/85' : 'text-text-secondary'}`}>
                    {opt.subtitle}
                  </div>
                </div>
                {active && <Icon icon={Check} size="md" className="text-accent" />}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Text Size Section + Live Preview */}
      <Card as="section" aria-label={t.profile.textSize} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <Icon icon={Type} size="md" box boxTone="primary" />
            <Heading level={2}>{t.profile.textSize}</Heading>
          </div>
          <span className="text-sm font-semibold text-accent-ink">
            {activeTextSizeMeta.label}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5 sm:gap-3" role="group" aria-label={t.profile.textSize}>
          {textSizeOptions.map((opt) => {
            const active = textSize === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeTextSize(opt.id)}
                aria-pressed={active}
                className={`min-h-16 px-2 py-3 rounded-xl border flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer transition-all min-w-0 ${
                  active
                    ? 'bg-primary text-bg border-primary shadow-xs ring-2 ring-primary/20'
                    : 'bg-bg text-text-primary border-border hover:border-primary/50 hover:bg-surface-subtle'
                }`}
              >
                <span className={`font-bold leading-none ${opt.sampleSizeClass}`}>
                  A
                </span>
                <span className="text-xs font-semibold leading-tight break-words w-full">
                  {opt.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Live Preview */}
        <div
          aria-live="polite"
          className="rounded-xl bg-bg border border-border p-4 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-accent-ink">
              Live Preview
            </span>
            <span className="text-xs font-semibold text-primary">
              {activeTextSizeMeta.label}
            </span>
          </div>
          <Text variant="value" className="break-words">
            {t.profile.textSizePreviewBody}
          </Text>
          <p
            dir="rtl"
            lang="ur"
            className="font-urdu text-base font-semibold text-primary text-right break-words"
          >
            محرم الحرام ۱۴۴۸ ھ · مجلسِ عزا آج رات ۸:۳۰ بجے
          </p>
          <div className="pt-1 flex flex-wrap items-center justify-between gap-2.5">
            <Text variant="caption">
              {lang === 'ur' ? '۱ ۲ ۳ ۴ ۵' : 'Today · 1 Muharram'}
            </Text>
            <span className="px-4 py-2 rounded-xl bg-primary text-bg text-sm font-semibold">
              {t.profile.textSizePreviewButton}
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
}
