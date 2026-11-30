/**
 * Official Shia Updates Global Design Tokens & Reusable Style Presets
 * Grounded in the approved Inteqal & Fateha Emerald, Champagne Gold, Warm Ivory, and Charcoal visual language.
 */

export const THEME_COLORS = {
  emerald: '#075B45',
  emeraldHover: '#054635',
  emeraldDeep: '#043D2E',
  gold: '#BD984B',
  goldInk: '#755718', // Accessible bronze-gold for small text on #FAF7F0 / #FFFDF8 (>= 4.5:1)
  ivory: '#FAF7F0',
  surface: '#FFFDF8',
  surfaceCream: '#FCF9F1',
  surfaceSubtle: '#F4EFE2',
  charcoal: '#263238',
  charcoalMuted: '#4E5B61',
} as const;

export const SURFACE_STYLES = {
  pageCanvas: 'bg-[#FAF7F0] text-[#263238]',
  card: 'bg-[#FFFDF8] border border-[#BD984B]/40 rounded-2xl shadow-xs',
  cardInteractive:
    'bg-[#FFFDF8] border border-[#BD984B]/40 rounded-2xl shadow-xs hover:border-[#075B45]/45 hover:shadow-md transition-all',
  cardWarmCream:
    'bg-gradient-to-br from-[#FFFDF8] via-[#FCF9F1] to-[#F4EFE2] border border-[#BD984B]/45 rounded-[20px] shadow-xs',
  well: 'bg-[#F4EFE2]/70 border border-[#BD984B]/30 rounded-xl',
  modalPanel:
    'bg-[#FFFDF8] border border-[#BD984B]/45 rounded-2xl shadow-2xl text-[#263238]',
  modalBackdrop: 'bg-[#263238]/60 backdrop-blur-xs',
  headerSticky: 'bg-[#FAF7F0]/95 backdrop-blur-md border-b border-[#BD984B]/35',
  bottomNavSticky: 'bg-[#FAF7F0]/95 backdrop-blur-md border-t border-[#BD984B]/35',
  heroEmeraldBanner:
    'bg-gradient-to-br from-[#075B45] via-[#064E3B] to-[#043D2E] text-[#FAF7F0] islamic-lattice-bg',
} as const;

export const BUTTON_STYLES = {
  primary:
    'inline-flex items-center justify-center gap-2 rounded-xl bg-[#075B45] px-4 py-2.5 min-h-[44px] text-sm font-semibold text-[#FAF7F0] shadow-xs hover:bg-[#054635] active:scale-[0.99] transition-all disabled:opacity-50 disabled:pointer-events-none',
  secondaryGold:
    'inline-flex items-center justify-center gap-2 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/60 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-[#263238] hover:border-[#075B45]/50 hover:bg-[#F4EFE2] transition-all disabled:opacity-50',
  subtle:
    'inline-flex items-center justify-center gap-2 rounded-xl bg-[#F4EFE2] border border-[#BD984B]/35 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-[#263238] hover:bg-[#EDE5D3] transition-colors disabled:opacity-50',
  destructive:
    'inline-flex items-center justify-center gap-2 rounded-xl bg-red-700 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white hover:bg-red-800 transition-colors disabled:opacity-50',
  destructiveSoft:
    'inline-flex items-center justify-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2 min-h-[44px] text-xs font-semibold text-red-800 hover:bg-red-100 transition-colors',
  iconChip:
    'inline-flex items-center justify-center rounded-xl border border-[#BD984B]/40 bg-[#FFFDF8] text-[#263238] hover:border-[#075B45]/45 hover:text-[#075B45] transition-colors min-h-[44px] min-w-[44px]',
} as const;

export const INPUT_STYLES = {
  base:
    'w-full rounded-xl border border-[#BD984B]/40 bg-[#FFFDF8] px-3.5 py-2.5 min-h-[44px] text-sm text-[#263238] placeholder:text-[#4E5B61]/70 focus:border-[#075B45] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#075B45]/20 transition-colors',
  compact:
    'w-full rounded-xl border border-[#BD984B]/40 bg-[#FFFDF8] px-3 py-2 text-sm text-[#263238] placeholder:text-[#4E5B61]/70 focus:border-[#075B45] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#075B45]/20 transition-colors',
  label: 'block text-xs font-semibold text-[#263238] mb-1.5',
  hint: 'text-xs text-[#4E5B61] mt-1',
} as const;

export const SECTION_HEADING_STYLES = {
  eyebrowDiamond: 'text-xs text-[#BD984B] leading-none',
  title: 'text-lg sm:text-xl font-bold tracking-tight text-[#075B45]',
  subtitle: 'text-xs sm:text-sm text-[#4E5B61]',
} as const;

export const STATUS_BADGES = {
  approved: 'bg-[#075B45]/10 text-[#075B45] border border-[#075B45]/25',
  pending: 'bg-[#BD984B]/15 text-[#755718] border border-[#BD984B]/45',
  rejected: 'bg-red-50 text-red-800 border border-red-200',
  featured: 'bg-[#075B45] text-[#FAF7F0] border border-[#BD984B]/60',
  goldAccent: 'bg-[#FAF7F0] text-[#755718] border border-[#BD984B]/55',
} as const;
