import { AlertTriangle, Check, Eye, EyeOff, Users } from 'lucide-react';
import type { AudienceType, ContactVisibility, LanguageCode } from '../types';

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
  const isWomenOrBoth = audienceType === 'women' || audienceType === 'both';

  const options: Array<{
    id: ContactVisibility;
    title: string;
    subtitle: string;
    icon: typeof EyeOff;
  }> = [
    {
      id: 'hidden',
      title: lang === 'hi' ? 'छुपा हुआ' : 'Chhupa hua',
      subtitle:
        'Number card aur detail page par nahi dikhega. Log "Sampark karein" se message bhej sakenge.',
      icon: EyeOff,
    },
    {
      id: 'yes_attendees',
      title:
        lang === 'hi'
          ? 'सिर्फ Yes दबाने वालों को'
          : 'Sirf Yes dabane walon ko',
      subtitle: isInteqal
        ? 'Sirf un users ko dikhega jinhone Yes/confirm kiya ho, baaki "Sampark karein" use karenge.'
        : 'Sirf wahi login users number dekh sakenge jinhone is event par "Yes" dabaya ho.',
      icon: Users,
    },
    {
      id: 'public',
      title: lang === 'hi' ? 'सबको दिखे' : 'Sabko dikhe',
      subtitle: 'Login kiye hue sabhi users contact number dekh sakenge.',
      icon: Eye,
    },
  ];

  const activeBorder = sober
    ? 'border-[#1F2937] bg-slate-100/90 text-[#111827] ring-1 ring-[#1F2937]'
    : 'border-[#075B45] bg-[#075B45]/8 text-[#075B45] ring-1 ring-[#075B45]';

  const idleBorder = sober
    ? 'border-slate-300 bg-white text-[#263238] hover:border-slate-400'
    : 'border-[#BD984B]/35 bg-white text-[#263238] hover:border-[#075B45]/50';

  const radioActive = sober
    ? 'bg-[#1F2937] border-[#1F2937] text-white'
    : 'bg-[#075B45] border-[#075B45] text-white';

  return (
    <div className="space-y-2 pt-1">
      <label className="block text-sm font-medium text-[#263238]">
        Number kaun dekh sakta hai?
      </label>

      <div className="grid grid-cols-1 gap-2" role="radiogroup" aria-label="Number kaun dekh sakta hai?">
        {options.map((opt) => {
          const Icon = opt.icon;
          const selected = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(opt.id)}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3 min-h-[48px] ${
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
                <Check className="w-3 h-3" />
              </span>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 text-sm font-semibold leading-snug">
                  <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" />
                  <span>{opt.title}</span>
                  {opt.id === 'hidden' && (
                    <span
                      className={`ml-1 text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded ${
                        sober
                          ? 'bg-slate-200 text-slate-700'
                          : 'bg-[#FAF7F0] text-[#755718] border border-[#BD984B]/30'
                      }`}
                    >
                      Default
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#4E5B61] leading-relaxed mt-0.5">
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
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Ye number sabhi users ko dikhega.</span>
            {isWomenOrBoth && (
              <span className="block mt-0.5">
                Women aur Both events mein suraksha ke liye &ldquo;Chhupa hua&rdquo; ya &ldquo;Sirf Yes dabane walon ko&rdquo; chunna behtar hai.
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
