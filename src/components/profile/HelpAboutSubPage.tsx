import { useState } from 'react';
import { Check, Copy, FileText, Info, Mail, ShieldCheck } from 'lucide-react';
import type { AdminCmsPageRecord } from '../../types';
import { copyShareText } from '../../utils/shareListing';

export const APP_VERSION_LABEL = '1.0.0';

interface HelpAboutSubPageProps {
  supportEmail?: string;
  cmsPages?: AdminCmsPageRecord[];
}

export function HelpAboutSubPage({
  supportEmail = 'shiaupdatesapp@gmail.com',
  cmsPages = [],
}: HelpAboutSubPageProps) {
  const [copiedEmail, setCopiedEmail] = useState(false);

  const privacyPage = cmsPages.find((p) => p.id === 'privacy');
  const termsPage = cmsPages.find((p) => p.id === 'terms');
  const contactPage = cmsPages.find((p) => p.id === 'contact');

  const privacyContent =
    privacyPage?.content ||
    'Personal email addresses, mobile numbers, date of birth, and private attendance responses (Yes/No/Maybe) are strictly protected and never shown publicly on listings.';

  const termsContent =
    termsPage?.content ||
    'Organizers must publish accurate event timings, verified Imambargah or venue locations, and respectful community notices. Shia Updates reserves the right to moderate or remove inaccurate or duplicate listings.';

  const contactContent =
    contactPage?.content ||
    `Email: ${supportEmail}\nSupport Hours: Mon–Sun, 09:00 AM – 09:00 PM IST`;

  const handleCopyEmail = async () => {
    const ok = await copyShareText(supportEmail);
    if (ok) {
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      {/* Privacy Policy */}
      <section className="bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 p-5 shadow-xs space-y-2">
        <div className="flex items-center gap-2.5 text-[#075B45]">
          <ShieldCheck className="w-4 h-4 text-[#BD984B] shrink-0" />
          <h2 className="text-base font-bold">Privacy Policy</h2>
        </div>
        <p className="text-xs sm:text-sm text-[#4E5B61] leading-relaxed whitespace-pre-line">
          {privacyContent}
        </p>
      </section>

      {/* Terms & Conditions */}
      <section className="bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 p-5 shadow-xs space-y-2">
        <div className="flex items-center gap-2.5 text-[#075B45]">
          <FileText className="w-4 h-4 text-[#BD984B] shrink-0" />
          <h2 className="text-base font-bold">Terms &amp; Conditions</h2>
        </div>
        <p className="text-xs sm:text-sm text-[#4E5B61] leading-relaxed whitespace-pre-line">
          {termsContent}
        </p>
      </section>

      {/* Contact */}
      <section className="bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2.5 text-[#075B45]">
          <Mail className="w-4 h-4 text-[#BD984B] shrink-0" />
          <h2 className="text-base font-bold">Contact</h2>
        </div>
        <p className="text-xs sm:text-sm text-[#4E5B61] leading-relaxed whitespace-pre-line">
          {contactContent}
        </p>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <a
            href={`mailto:${supportEmail}`}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#075B45] text-[#FAF7F0] text-xs font-semibold hover:bg-[#054635] inline-flex items-center gap-1.5 transition-colors"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>{supportEmail}</span>
          </a>
          <button
            type="button"
            data-compact-icon="true"
            onClick={() => void handleCopyEmail()}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#BD984B]/40 bg-[#FAF7F0] text-xs font-semibold text-[#263238] hover:bg-[#F3EDE0] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            {copiedEmail ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#075B45]" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Email</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* App Version */}
      <section className="bg-[#FFFDF8] rounded-3xl border border-[#BD984B]/40 px-5 py-4 shadow-xs flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-[#075B45]">
          <Info className="w-4 h-4 text-[#BD984B] shrink-0" />
          <span className="text-sm font-semibold">App Version</span>
        </div>
        <span className="text-xs sm:text-sm font-semibold text-[#4E5B61] tabular-nums">
          Shia Updates v{APP_VERSION_LABEL}
        </span>
      </section>
    </div>
  );
}
