import {
  isValidLanguageCode,
  STATE_BY_CODE,
  type LanguageCode,
  type ProblemType,
  type StateCode,
} from '../../shared/constants.ts';
import { UI_STRINGS_EN, UI_STRINGS_TA, type UIStrings } from '../../shared/uiStrings.ts';

export { UI_STRINGS_EN, UI_STRINGS_TA, type UIStrings };

const UI_LANG_STORAGE_KEY = 'oor_kural_ui_lang_v2';

export function readSavedUiLang(): LanguageCode {
  try {
    const raw = localStorage.getItem(UI_LANG_STORAGE_KEY);
    if (raw && isValidLanguageCode(raw)) {
      return raw;
    }
  } catch {
    // Ignore storage access errors (private browsing / iframe restrictions)
  }
  return 'en-IN';
}

export function saveUiLang(lang: LanguageCode): void {
  try {
    localStorage.setItem(UI_LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage quota or restriction errors
  }
}

export function getProblemLabel(problemType: ProblemType, strings: UIStrings): string {
  switch (problemType) {
    case 'drinking_water':
      return strings.problem_drinking_water;
    case 'road':
      return strings.problem_road;
    case 'street_light_power':
      return strings.problem_street_light_power;
    case 'garbage_drainage':
      return strings.problem_garbage_drainage;
    case 'pension':
      return strings.problem_pension;
    case 'ration':
      return strings.problem_ration;
  }
}

export function getStateDisplayName(stateCode: StateCode, uiLang: LanguageCode): string {
  const info = STATE_BY_CODE[stateCode];
  if (!info) return stateCode;
  return uiLang === 'ta-IN' ? info.nameTa : info.nameEn;
}
