import type { LanguageCode } from '../types';
import { getTranslations } from '../i18n/translations';
import { Button, Text } from './ui';

interface WelcomeScreenProps {
  onLogin: () => void;
  onSignUp: () => void;
  onBrowseAsGuest: () => void;
  lang?: LanguageCode;
}

export function WelcomeScreen({
  onLogin,
  onSignUp,
  onBrowseAsGuest,
  lang = 'en',
}: WelcomeScreenProps) {
  const t = getTranslations(lang);
  return (
    <main className="min-h-[100dvh] bg-bg text-text-primary flex flex-col items-center justify-center p-4 welcome-fade-in">
      <div className="w-full max-w-[25rem] mx-auto flex flex-col items-center text-center gap-6">
        <div className="flex flex-col items-center gap-4">
          {/* 1. Top: Bismillah & Dot Beneath the Letter Ba Calligraphy */}
          <picture className="block">
            <source srcSet="/assets/welcome-bismillah.webp" type="image/webp" />
            <img
              src="/assets/aistudio/arabic_welcome_d78a4808.png"
              alt="Bismillah ir-Rahman ir-Rahim"
              width={1170}
              height={650}
              loading="eager"
              decoding="sync"
              fetchPriority="high"
              className="w-[13.75rem] sm:w-[16.875rem] max-w-[78vw] h-auto object-contain mx-auto select-none"
            />
          </picture>

          {/* 2. Green Shia Updates Diamond Logo */}
          <picture className="block">
            <source srcSet="/assets/shia-updates-logo-green.webp" type="image/webp" />
            <img
              src="/assets/aistudio/512-512-green-text-icon_90ad226a.png"
              alt="Shia Updates"
              width={512}
              height={512}
              loading="eager"
              decoding="sync"
              fetchPriority="high"
              className="w-[7.5rem] sm:w-[9rem] max-w-[36vw] h-auto object-contain mx-auto select-none"
            />
          </picture>

          {/* 3. Quote */}
          <blockquote className="space-y-1">
            <Text variant="body" className="text-text-primary">
              &ldquo;I am the dot beneath the letter Ba.&rdquo;
            </Text>
            <Text variant="body" as="footer" className="font-semibold text-text-primary">
              Imam Ali ibn Abi Talib (a.s)
            </Text>
          </blockquote>

          {/* 4. Tagline */}
          <Text variant="value" tone="primary">
            One Community | One Connection | Every Update.
          </Text>

          {/* 5. Community Summary */}
          <Text variant="label" tone="muted" className="max-w-[21.25rem]">
            Stay connected with Majalis, Juloos, Aamal, Inteqal, Nazr, Jashan &amp; community events near you
          </Text>
        </div>

        {/* 6. Auth Action Buttons */}
        <div className="w-full space-y-3">
          <Button variant="secondary" fullWidth onClick={onLogin}>
            Log in
          </Button>
          <Button variant="primary" fullWidth onClick={onSignUp}>
            Sign up
          </Button>
          <Button
            variant="ghost"
            fullWidth
            onClick={onBrowseAsGuest}
            className="text-primary hover:bg-primary/5"
          >
            {t.profileUi.browseWithoutLogin}
          </Button>
        </div>
      </div>
    </main>
  );
}
