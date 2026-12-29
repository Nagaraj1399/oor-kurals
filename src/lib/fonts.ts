import { LANGUAGE_BY_CODE, type LanguageCode } from '../../shared/constants.ts';

export type OnDemandFontKey = 'ol-chiki' | 'arabic-urdu' | 'arabic-naskh' | 'meetei-mayek';

const FONT_URLS: Record<OnDemandFontKey, string> = {
  'ol-chiki':
    'https://fonts.googleapis.com/css2?family=Noto+Sans+Ol+Chiki:wght@400;600;700&display=swap',
  'arabic-urdu':
    'https://fonts.googleapis.com/css2?family=Noto+Nastaliq+Urdu:wght@400;600;700&family=Noto+Naskh+Arabic:wght@400;600;700&display=swap',
  'arabic-naskh':
    'https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;600;700&display=swap',
  'meetei-mayek':
    'https://fonts.googleapis.com/css2?family=Noto+Sans+Meetei+Mayek:wght@400;600;700&display=swap',
};

const loadedFonts = new Set<OnDemandFontKey>();

export function ensureOnDemandFont(fontKey: OnDemandFontKey): void {
  if (typeof document === 'undefined') return;
  if (loadedFonts.has(fontKey)) return;

  const id = `oor-kural-font-${fontKey}`;
  if (document.getElementById(id)) {
    loadedFonts.add(fontKey);
    return;
  }

  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = FONT_URLS[fontKey];
  document.head.appendChild(link);
  loadedFonts.add(fontKey);
}

export function ensureFontForLanguage(code: LanguageCode): void {
  const info = LANGUAGE_BY_CODE[code];
  if (info?.onDemandFont) {
    ensureOnDemandFont(info.onDemandFont);
  }
}

export function ensureAllRareScriptFonts(): void {
  ensureOnDemandFont('ol-chiki');
  ensureOnDemandFont('arabic-urdu');
  ensureOnDemandFont('arabic-naskh');
  ensureOnDemandFont('meetei-mayek');
}
