import { useState } from 'react';
import { Check, Copy, FileText, Info, Mail, ShieldCheck } from 'lucide-react';
import type { AdminCmsPageRecord } from '../../types';
import { copyShareText } from '../../utils/shareListing';
import { Card, Heading, Icon, Text } from '../ui';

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
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Privacy Policy */}
      <Card as="section" className="space-y-2">
        <div className="flex items-center gap-2 text-primary">
          <Icon icon={ShieldCheck} size="md" />
          <Heading level={2}>Privacy Policy</Heading>
        </div>
        <Text variant="body" tone="muted" className="whitespace-pre-line">
          {privacyContent}
        </Text>
      </Card>

      {/* Terms & Conditions */}
      <Card as="section" className="space-y-2">
        <div className="flex items-center gap-2 text-primary">
          <Icon icon={FileText} size="md" />
          <Heading level={2}>Terms &amp; Conditions</Heading>
        </div>
        <Text variant="body" tone="muted" className="whitespace-pre-line">
          {termsContent}
        </Text>
      </Card>

      {/* Contact */}
      <div id="contact-section" className="scroll-mt-24">
      <Card as="section" className="space-y-3">
        <div className="flex items-center gap-2 text-primary">
          <Icon icon={Mail} size="md" />
          <Heading level={2}>Contact</Heading>
        </div>
        <Text variant="body" tone="muted" className="whitespace-pre-line">
          {contactContent}
        </Text>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <a
            href={`mailto:${supportEmail}`}
            className="min-h-12 px-4 rounded-xl bg-primary text-bg text-base font-semibold hover:bg-primary-hover inline-flex items-center gap-2 transition-colors"
          >
            <Icon icon={Mail} size="md" />
            <span>{supportEmail}</span>
          </a>
          <button
            type="button"
            onClick={() => void handleCopyEmail()}
            className="min-h-12 px-4 rounded-xl border border-border bg-bg text-base font-semibold text-primary hover:bg-surface-subtle inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            {copiedEmail ? (
              <>
                <Icon icon={Check} size="md" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Icon icon={Copy} size="md" />
                <span>Copy Email</span>
              </>
            )}
          </button>
        </div>
      </Card>
      </div>

      {/* App Version */}
      <Card as="section" className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-primary">
          <Icon icon={Info} size="md" />
          <Heading level={3}>App Version</Heading>
        </div>
        <Text variant="body" tone="muted" className="tabular-nums font-semibold">
          Shia Updates v{APP_VERSION_LABEL}
        </Text>
      </Card>
    </div>
  );
}
