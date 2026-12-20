import { Check, Globe, Type } from 'lucide-react';
import type { LanguageCode, TextSizePreference } from '../../types';
import { TRANSLATIONS } from '../../i18n/translations';

interface LanguageDisplaySubPageProps {
  lang: LanguageCode;
  textSize: TextSizePreference;
  onChangeLanguage: (next: LanguageCode) => void;
  onChangeTextSize: (next: TextSizePreference) => void;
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
    id: TextSizePreference;
    badge: string;
    label: string;
  }> = [
    { id: 'normal', badge: 'A', label: t.profile.textSizeNormal },
    { id: 'large', badge: 'A+', label: t.profile.textSizeLarge },
    { id: 'xlarge', badge: 'A++', label: t.profile.textSizeXLarge },
  ];

  const activeTextSizeMeta =
    textSizeOptions.find((o) => o.id === textSize) || textSizeOptions[0];

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Language Section */}
      <section
        aria-label={t.profile.language}
        className="bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 p-5 shadow-xs space-y-3.5"
      >
        <div className="flex items-center gap-3">
          <span className="w-9 h-9 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/30 text-[#075B45] flex items-center justify-center shrink-0">
            <Globe className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#075B45]">{t.profile.language}</h2>
            <p className="text-xs text-[#4E5B61]">
              Urdu chunne par app poora RTL layout mein badal jata hai.
            </p>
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
                className={`w-full min-h-[54px] px-4 py-3 rounded-2xl border text-left flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#075B45] text-[#FAF7F0] border-[#BD984B]/70 shadow-xs'
                    : 'bg-[#FAF7F0] text-[#263238] border-[#BD984B]/35 hover:border-[#075B45]/50 hover:bg-[#F3EDE0]'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold">{opt.title}</div>
                  <div
                    className={`text-xs mt-0.5 ${
                      active ? 'text-[#FAF7F0]/80' : 'text-[#4E5B61]'
                    }`}
                  >
                    {opt.subtitle}
                  </div>
                </div>
                {active && <Check className="w-4 h-4 text-[#BD984B] shrink-0" />}
              </button>
            );
          })}
        </div>
      </section>

      {/* Text Size Section + Live Preview */}
      <section
        aria-label={t.profile.textSize}
        className="bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 p-5 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/30 text-[#075B45] flex items-center justify-center shrink-0">
              <Type className="w-4 h-4" />
            </span>
            <h2 className="text-base font-bold text-[#075B45]">{t.profile.textSize}</h2>
          </div>
          <span className="text-xs font-semibold text-[#755718]">
            {activeTextSizeMeta.label} ({activeTextSizeMeta.badge})
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {textSizeOptions.map((opt) => {
            const active = textSize === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeTextSize(opt.id)}
                aria-pressed={active}
                className={`min-h-[3.75rem] px-2.5 py-2.5 rounded-2xl border flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer transition-all min-w-0 ${
                  active
                    ? 'bg-[#075B45] text-[#FAF7F0] border-[#075B45] shadow-xs ring-2 ring-[#075B45]/20'
                    : 'bg-[#FAF7F0] text-[#263238] border-[#BD984B]/40 hover:border-[#075B45]/50 hover:bg-[#F5EFE2]'
                }`}
              >
                <span
                  className={`font-bold leading-none ${
                    opt.id === 'normal'
                      ? 'text-[0.95rem]'
                      : opt.id === 'large'
                      ? 'text-[1.125rem]'
                      : 'text-[1.275rem]'
                  }`}
                >
                  {opt.badge}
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
          className="rounded-2xl bg-[#FAF7F0] border border-[#BD984B]/35 p-4 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[0.7rem] font-bold uppercase tracking-wider text-[#755718]">
              Live Preview
            </span>
            <span className="text-xs font-semibold text-[#075B45]">
              {activeTextSizeMeta.label}
            </span>
          </div>
          <p className="text-sm font-semibold text-[#263238] leading-snug break-words">
            {t.profile.textSizePreviewBody}
          </p>
          <p
            dir="rtl"
            lang="ur"
            className="font-urdu text-sm font-semibold text-[#075B45] text-right leading-relaxed break-words"
          >
            محرم الحرام ۱۴۴۸ ھ · مجلسِ عزا آج رات ۸:۳۰ بجے
          </p>
          <div className="pt-1 flex flex-wrap items-center justify-between gap-2.5">
            <span className="text-xs text-[#4E5B61]">
              {lang === 'ur' ? '۱ ۲ ۳ ۴ ۵' : 'Today · 1 Muharram'}
            </span>
            <span className="px-3.5 py-1.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-xs font-semibold">
              {t.profile.textSizePreviewButton}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
