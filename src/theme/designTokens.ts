/**
 * Official Shia Updates Global Design Tokens & Reusable Style Presets
 * Grounded in the semantic tokens defined in src/index.css (@theme).
 */

export const THEME_COLORS = {
  emerald: '#075B45',
  emeraldHover: '#054635',
  emeraldDeep: '#043D2E',
  gold: '#BD984B',
  goldInk: '#755718', // Accessible bronze-gold for small text on bg/surface (>= 4.5:1)
  ivory: '#FAF7F0',
  surface: '#FFFDF8',
  surfaceCream: '#FCF9F1',
  surfaceSubtle: '#F4EFE2',
  charcoal: '#263238',
  charcoalMuted: '#4E5B61',
  // Mourning / Inteqal & Esal E Sawab slate tokens (also used by canvas share renderer)
  mourning: '#1F2937',
  mourningDeep: '#111827',
  mourningMuted: '#475569',
  mourningInk: '#334155',
  mourningSurface: '#FFFFFF',
  mourningTint: '#F1F5F9',
  mourningLine: '#E2E8F0',
  mourningBorder: '#CBD5E1',
  maroon: '#800020',
} as const;

export const SURFACE_STYLES = {
  pageCanvas: 'bg-bg text-text-primary',
  card: 'bg-surface border border-border rounded-2xl shadow-xs',
  cardInteractive:
    'bg-surface border border-border rounded-2xl shadow-xs hover:border-primary/45 hover:shadow-md transition-all',
  cardWarmCream:
    'bg-gradient-to-br from-surface via-surface-cream to-surface-subtle border border-border rounded-2xl shadow-xs',
  well: 'bg-surface-subtle/70 border border-border rounded-xl',
  modalPanel:
    'bg-surface border border-border rounded-2xl shadow-2xl text-text-primary',
  modalBackdrop: 'bg-text-primary/60 backdrop-blur-xs',
  headerSticky: 'bg-bg/95 backdrop-blur-md border-b border-border',
  bottomNavSticky: 'bg-bg/95 backdrop-blur-md border-t border-border',
  heroEmeraldBanner:
    'bg-gradient-to-br from-primary via-primary-hover to-primary-deep text-bg islamic-lattice-bg',
} as const;

export const BUTTON_STYLES = {
  primary:
    'inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 min-h-12 text-base font-semibold text-bg shadow-xs hover:bg-primary-hover active:scale-[0.99] transition-all disabled:opacity-50 disabled:pointer-events-none',
  secondaryGold:
    'inline-flex items-center justify-center gap-2 rounded-xl bg-bg border border-border-strong px-4 py-2.5 min-h-12 text-base font-semibold text-text-primary hover:border-primary/50 hover:bg-surface-subtle transition-all disabled:opacity-50',
  subtle:
    'inline-flex items-center justify-center gap-2 rounded-xl bg-surface-subtle border border-border px-4 py-2.5 min-h-12 text-base font-semibold text-text-primary hover:bg-accent-soft transition-colors disabled:opacity-50',
  destructive:
    'inline-flex items-center justify-center gap-2 rounded-xl bg-danger px-4 py-2.5 min-h-12 text-base font-semibold text-white hover:bg-danger/90 transition-colors disabled:opacity-50',
  destructiveSoft:
    'inline-flex items-center justify-center gap-2 rounded-xl bg-danger-soft border border-danger/25 px-3.5 py-2 min-h-12 text-sm font-semibold text-danger hover:bg-danger-soft/80 transition-colors',
  iconChip:
    'inline-flex items-center justify-center rounded-xl border border-border bg-surface text-text-primary hover:border-primary/45 hover:text-primary transition-colors min-h-12 min-w-12',
} as const;

export const INPUT_STYLES = {
  base:
    'w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 min-h-12 text-base text-text-primary placeholder:text-text-secondary/70 focus:border-primary focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 transition-colors',
  compact:
    'w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 min-h-12 text-base text-text-primary placeholder:text-text-secondary/70 focus:border-primary focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 transition-colors',
  label: 'block text-sm font-semibold text-text-primary mb-1.5',
  hint: 'text-xs text-text-secondary mt-1',
  error: 'text-sm text-danger mt-1',
  required: 'text-danger',
} as const;

export const SECTION_HEADING_STYLES = {
  eyebrowDiamond: 'text-xs text-accent leading-none',
  title: 'ds-h2 text-primary',
  subtitle: 'text-sm text-text-secondary',
} as const;

export const STATUS_BADGES = {
  approved: 'bg-primary/10 text-primary border border-primary/25',
  pending: 'bg-accent/15 text-accent-ink border border-accent/45',
  rejected: 'bg-danger-soft text-danger border border-danger/25',
  featured: 'bg-primary text-bg border border-accent/60',
  goldAccent: 'bg-bg text-accent-ink border border-accent/55',
} as const;
