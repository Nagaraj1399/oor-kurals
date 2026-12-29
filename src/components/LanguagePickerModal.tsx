import { useEffect } from 'react';
import { Check, X } from 'lucide-react';
import { LANGUAGES, type LanguageCode } from '../../shared/constants.ts';
import type { UIStrings } from '../../shared/uiStrings.ts';
import { ensureAllRareScriptFonts } from '../lib/fonts.ts';

interface LanguagePickerModalProps {
  open: boolean;
  currentLang: LanguageCode;
  strings: UIStrings;
  onSelect: (lang: LanguageCode) => void;
  onClose: () => void;
}

export function LanguagePickerModal({
  open,
  currentLang,
  strings,
  onSelect,
  onClose,
}: LanguagePickerModalProps) {
  // Load Noto Sans Ol Chiki, Noto Nastaliq Urdu, Noto Naskh Arabic, and Noto Sans Meetei Mayek only when the picker opens
  useEffect(() => {
    if (!open) return;
    ensureAllRareScriptFonts();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lang-picker-title"
      className="fixed inset-0 z-50 bg-[#EEF1EC] text-[#1D3A36] flex flex-col overflow-y-auto no-print"
    >
      <div className="sticky top-0 z-10 bg-[#EEF1EC] border-b border-[#CFD7CE]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="lang-picker-title"
              className="text-xl sm:text-2xl font-bold text-[#1D3A36] truncate"
            >
              {strings.chooseInterfaceLanguage}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={strings.close}
            className="min-h-[48px] min-w-[48px] px-4 rounded-xl border border-[#CFD7CE] bg-[#FFFEFA] text-[#1D3A36] font-semibold inline-flex items-center justify-center gap-2 hover:border-[#1D3A36] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
            <span>{strings.close}</span>
          </button>
        </div>
      </div>

      <div className="max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
        <p className="text-base text-[#425B57]">{strings.languagePickerSub}</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {LANGUAGES.map((lang) => {
            const active = lang.code === currentLang;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => {
                  onSelect(lang.code);
                  onClose();
                }}
                dir={lang.rtlDefault ? 'rtl' : 'ltr'}
                className={`min-h-[64px] px-4 py-3 rounded-xl border-2 text-start flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1D3A36] text-[#FFFEFA] border-[#1D3A36]'
                    : 'bg-[#FFFEFA] text-[#1D3A36] border-[#CFD7CE] hover:border-[#1D3A36]'
                }`}
              >
                <span className="min-w-0 flex flex-col">
                  <span className={`text-xl font-bold leading-snug ${lang.scriptClass}`}>
                    {lang.native}
                  </span>
                  <span
                    dir="ltr"
                    className={`text-xs font-medium ${
                      active ? 'text-[#EEF1EC]' : 'text-[#425B57]'
                    }`}
                  >
                    {lang.en}
                  </span>
                </span>
                {active && <Check className="w-5 h-5 shrink-0 text-[#F2B632]" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
