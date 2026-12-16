/**
 * Minimal two-language helper. The plugin follows Obsidian's UI language:
 * Chinese UI gets Chinese strings, everything else gets English.
 */
function detectLocale(): string {
  try {
    const stored = window.localStorage.getItem('language');
    if (stored) return stored;
  } catch {
    // localStorage can be unavailable in restricted contexts.
  }
  const momentLocale = (window as unknown as { moment?: { locale?: () => string } }).moment?.locale?.();
  if (momentLocale) return momentLocale;
  return window.navigator.language || 'en';
}

export function isChinese(): boolean {
  return /^zh/i.test(detectLocale());
}

export function t(en: string, zh: string): string {
  return isChinese() ? zh : en;
}
