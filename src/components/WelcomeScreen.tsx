interface WelcomeScreenProps {
  onLogin: () => void;
  onSignUp: () => void;
  onBrowseAsGuest: () => void;
}

export function WelcomeScreen({
  onLogin,
  onSignUp,
  onBrowseAsGuest,
}: WelcomeScreenProps) {
  return (
    <main className="min-h-[100dvh] bg-[#FAF7F0] text-[#263238] flex flex-col items-center justify-center px-5 py-8 sm:py-12 welcome-fade-in">
      <div className="w-full max-w-[400px] mx-auto flex flex-col items-center text-center">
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
            className="w-[220px] sm:w-[270px] max-w-[78vw] h-auto object-contain mx-auto select-none"
          />
        </picture>

        {/* 2. Green Shia Updates Diamond Logo */}
        <picture className="block mt-4 sm:mt-5">
          <source srcSet="/assets/shia-updates-logo-green.webp" type="image/webp" />
          <img
            src="/assets/aistudio/512-512-green-text-icon_90ad226a.png"
            alt="Shia Updates"
            width={512}
            height={512}
            loading="eager"
            decoding="sync"
            fetchPriority="high"
            className="w-[120px] sm:w-[144px] max-w-[36vw] h-auto object-contain mx-auto select-none"
          />
        </picture>

        {/* 3. Quote */}
        <blockquote className="mt-4 sm:mt-5 space-y-0.5">
          <p className="text-sm sm:text-[0.9375rem] text-[#263238] leading-snug">
            &ldquo;I am the dot beneath the letter Ba.&rdquo;
          </p>
          <footer className="text-sm sm:text-[0.9375rem] font-bold text-[#263238]">
            Imam Ali ibn Abi Talib (a.s)
          </footer>
        </blockquote>

        {/* 4. Tagline */}
        <p className="mt-4 text-[0.9375rem] sm:text-base font-bold text-[#075B45] leading-snug tracking-tight">
          One Community | One Connection | Every Update.
        </p>

        {/* 5. Community Summary */}
        <p className="mt-2 text-xs sm:text-[0.8125rem] text-[#4E5B61] leading-relaxed max-w-[340px]">
          Stay connected with Majalis, Juloos, Aamal, Inteqal, Nazr, Jashan &amp; community events near you
        </p>

        {/* 6. Auth Action Buttons */}
        <div className="w-full space-y-2.5 mt-6">
          <button
            type="button"
            onClick={onLogin}
            className="w-full min-h-[48px] px-5 py-2.5 rounded-xl border-2 border-[#075B45] bg-[#FFFDF8] text-[#075B45] text-sm sm:text-base font-semibold hover:bg-[#075B45]/[0.06] active:scale-[0.99] transition-all cursor-pointer"
          >
            Log in
          </button>
          <button
            type="button"
            onClick={onSignUp}
            className="w-full min-h-[48px] px-5 py-2.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm sm:text-base font-semibold hover:bg-[#054635] active:scale-[0.99] transition-all cursor-pointer shadow-xs"
          >
            Sign up
          </button>
        </div>

        {/* 7. Guest Browse Link */}
        <button
          type="button"
          data-compact-icon="true"
          onClick={onBrowseAsGuest}
          className="mt-4 px-3 py-2 text-xs sm:text-sm font-semibold text-[#075B45] hover:text-[#054635] hover:underline underline-offset-4 cursor-pointer transition-colors"
        >
          Bina login ke events dekhein
        </button>
      </div>
    </main>
  );
}
