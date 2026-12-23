import type { TextSizePreference } from '../types';

/**
 * Local/UI text size choices (root font size):
 * - 'small'  -> 14px (default for first launch, guests, and unset accounts)
 * - 'normal' -> 16px
 * - 'large'  -> 18px
 */
export type AppTextSize = 'small' | 'normal' | 'large';

/**
 * New localStorage key so legacy saved preferences are ignored
 * and every user/guest starts cleanly on Small (14px).
 */
export const STORAGE_TEXT_SIZE_KEY = 'textSize_v2';

/**
 * Mapping between UI text sizes and existing Firestore `users/{uid}.textSizePreference`
 * values so firestore.rules does NOT need to change:
 * - UI 'small'  (14px) <-> Firestore 'normal'
 * - UI 'normal' (16px) <-> Firestore 'large'
 * - UI 'large'  (18px) <-> Firestore 'xlarge'
 * Never write 'small' to Firestore.
 */
export function appToFirestoreTextSize(size: AppTextSize): TextSizePreference {
  switch (size) {
    case 'normal':
      return 'large';
    case 'large':
      return 'xlarge';
    case 'small':
    default:
      return 'normal';
  }
}

/**
 * Convert a Firestore `users/{uid}.textSizePreference` value to the UI size.
 * A missing or unrecognized value maps to 'small' (14px).
 * Existing users migrate naturally: old normal -> Small, old large -> Normal, old xlarge -> Large.
 */
export function firestoreToAppTextSize(value?: string | null): AppTextSize {
  if (value === 'large') return 'normal';
  if (value === 'xlarge') return 'large';
  return 'small';
}

export function parseStoredAppTextSize(raw?: string | null): AppTextSize {
  if (raw === 'normal' || raw === 'large') return raw;
  return 'small';
}
