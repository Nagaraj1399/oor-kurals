import React from 'react';
import type { LanguageCode, UILang } from '../../shared/constants.ts';
import type { UIStrings } from '../../shared/uiStrings.ts';
import { useSpeech } from '../lib/speechContext.tsx';
import { ListenButton } from './SpeechControls.tsx';

interface DangerAlertPanelProps {
  uiLang: UILang;
  strings: UIStrings;
  languageCode: LanguageCode;
  onContinue: () => void;
}

/**
 * Danger-to-life emergency panel (#B83232).
 * Strictly zero autoplay — user taps the labelled Listen button if they want to hear it.
 */
export const DangerAlertPanel: React.FC<DangerAlertPanelProps> = ({
  uiLang,
  strings,
  languageCode,
  onContinue,
}) => {
  const speech = useSpeech();
  const warningText = `${strings.dangerHeadline} ${strings.dangerNotCalledNote}`;

  return (
    <div
      className="rounded-[20px] bg-[#FFFEFA] border-[3px] border-[#B83232] p-5 sm:p-6 space-y-5 shadow-md"
      role="alertdialog"
      aria-live="assertive"
      aria-label={strings.dangerHeadline}
    >
      <div className="flex items-start gap-3">
        <div
          className="w-11 h-11 rounded-full bg-[#B83232] text-[#FFFEFA] flex items-center justify-center shrink-0 mt-0.5"
          aria-hidden="true"
        >
          <svg
            className="w-6 h-6"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        </div>
        <div className="space-y-1.5 flex-1">
          <h3 className="text-2xl font-bold text-[#B83232] leading-tight">
            {strings.dangerHeadline}
          </h3>
          <p className="text-base font-medium text-[#1D3A36]">{strings.dangerNotCalledNote}</p>
        </div>
      </div>

      {/* Primary action: large 112 tel: button */}
      <a
        href="tel:112"
        className="w-full min-h-[64px] px-6 rounded-2xl bg-[#B83232] text-[#FFFEFA] text-2xl font-bold flex items-center justify-center gap-3 hover:bg-[#992626] transition-colors shadow-sm focus-on-dark"
      >
        <svg
          className="w-7 h-7 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
        </svg>
        <span>{strings.call112Now}</span>
      </a>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
        <ListenButton
          sourceId="danger-alert-panel"
          text={warningText}
          languageCode={languageCode}
          sourceLanguageCode={uiLang}
          strings={strings}
          label={strings.dangerHeadline}
          buttonText={strings.listenButton}
          variant="paper"
        />

        <button
          type="button"
          onClick={() => {
            speech.stop();
            onContinue();
          }}
          className="min-h-[48px] px-5 rounded-xl bg-[#1D3A36] text-[#FFFEFA] font-bold text-base hover:bg-[#152c29] cursor-pointer focus-on-dark"
        >
          {strings.continueWithPetition}
        </button>
      </div>
    </div>
  );
};
