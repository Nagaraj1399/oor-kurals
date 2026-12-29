import React, { useEffect, useState } from 'react';
import {
  formatTemplate,
  isTtsSupported,
  LANGUAGE_BY_CODE,
  LANGUAGES,
  type LanguageCode,
} from '../../shared/constants.ts';
import type { UIStrings } from '../../shared/uiStrings.ts';
import { ensureFontForLanguage } from '../lib/fonts.ts';
import { splitIntoSentences, useSpeech } from '../lib/speechContext.tsx';

export const SpeakerIcon: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5 shrink-0',
}) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
  </svg>
);

interface ListenButtonProps {
  sourceId: string;
  text: string;
  languageCode: LanguageCode;
  sourceLanguageCode?: LanguageCode;
  strings: UIStrings;
  label?: string;
  buttonText?: string;
  variant?: 'paper' | 'marigold' | 'dark' | 'subtle';
  ephemeral?: boolean;
  className?: string;
  ariaLabel?: string;
}

/**
 * Reusable accessible speaker + label Listen button (min 48px height).
 * Never nested inside another interactive control.
 * Distinguishes 23 STT languages vs 11 Bulbul spoken voices with explicit Hindi/English choice.
 */
export const ListenButton: React.FC<ListenButtonProps> = ({
  sourceId,
  text,
  languageCode,
  sourceLanguageCode,
  strings,
  label,
  buttonText,
  variant = 'paper',
  ephemeral = false,
  className = '',
  ariaLabel,
}) => {
  const speech = useSpeech();
  const isActive = speech.isSourceActive(sourceId);
  const isUnsupportedHere =
    speech.status === 'unsupported' && speech.unsupportedSourceId === sourceId;
  const isErrorHere = speech.status === 'error' && speech.activeSourceId === sourceId;

  const handleClick = () => {
    if (isActive) {
      speech.stop();
      return;
    }
    void speech.playText({
      sourceId,
      label: label || buttonText || strings.listenButton,
      text,
      languageCode,
      sourceLanguageCode,
      ephemeral,
    });
  };

  const baseStyles =
    variant === 'marigold'
      ? 'bg-[#F2B632] text-[#1D3A36] border-2 border-[#1D3A36] hover:bg-[#e5a824]'
      : variant === 'dark'
      ? 'bg-[#284B46] text-[#FFFEFA] border border-[#FFFEFA]/40 hover:bg-[#315C56] focus-on-dark'
      : variant === 'subtle'
      ? 'bg-[#EEF1EC] text-[#1D3A36] border border-[#D5DED6] hover:border-[#1D3A36]'
      : 'bg-[#FFFEFA] text-[#1D3A36] border border-[#1D3A36]/35 hover:bg-[#EEF1EC]';

  const activeStyles =
    variant === 'dark'
      ? 'bg-[#F2B632] text-[#1D3A36] border-2 border-[#F2B632] focus-on-dark'
      : 'bg-[#1D3A36] text-[#FFFEFA] border-2 border-[#1D3A36] focus-on-dark';

  const langInfo = LANGUAGE_BY_CODE[languageCode];

  return (
    <div className={`inline-flex flex-col items-start gap-2 no-print ${className}`}>
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={isActive}
        aria-label={isActive ? strings.stopAudio : (ariaLabel || [buttonText || strings.listenButton, label].filter((text, i, all) => text && all.indexOf(text) === i).join(': '))}
        className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2 rounded-xl font-bold text-base transition-colors cursor-pointer whitespace-nowrap ${
          isActive ? activeStyles : baseStyles
        }`}
      >
        {isActive ? (
          <svg
            className="w-4 h-4 shrink-0"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <rect x="5" y="5" width="14" height="14" rx="2" />
          </svg>
        ) : (
          <SpeakerIcon className="w-5 h-5 shrink-0" />
        )}
        <span>{isActive ? strings.stopAudio : buttonText || strings.listenButton}</span>
      </button>

      {isUnsupportedHere && (
        <div
          className="rounded-xl bg-[#FFFEFA] border border-[#1D3A36]/30 p-3.5 text-sm text-[#1D3A36] space-y-2.5 max-w-md"
          role="region"
          aria-live="polite"
        >
          <p className="font-semibold">
            {strings.noVoiceForLanguageNote} ({langInfo ? `${langInfo.native} · ${langInfo.en}` : languageCode})
          </p>
          <p className="text-xs text-[#49635B]">{strings.ttsVoicesSummary}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void speech.playFallback('hi-IN')}
              className="min-h-[48px] px-4 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-sm hover:bg-[#e5a824] cursor-pointer"
            >
              {strings.hearInHindi}
            </button>
            <button
              type="button"
              onClick={() => void speech.playFallback('en-IN')}
              className="min-h-[48px] px-4 rounded-xl bg-[#1D3A36] text-[#FFFEFA] font-bold text-sm hover:bg-[#152c29] cursor-pointer focus-on-dark"
            >
              {strings.hearInEnglish}
            </button>
          </div>
        </div>
      )}

      {isErrorHere && speech.errorMessage && (
        <div
          className="text-sm font-medium text-[#B83232] bg-[#FFFEFA] border border-[#B83232]/40 rounded-xl px-3.5 py-2 space-y-2"
          role="alert"
        >
          <p>{speech.errorMessage}</p>
          <button
            type="button"
            onClick={() => void speech.replay()}
            className="min-h-[48px] px-3.5 rounded-lg bg-[#1D3A36] text-[#FFFEFA] font-bold text-xs cursor-pointer focus-on-dark"
          >
            {strings.retrySpeech}
          </button>
        </div>
      )}
    </div>
  );
};

interface LetterListenBarProps {
  sourceId: string;
  text: string;
  sourceLanguageCode: LanguageCode;
  defaultLanguageCode: LanguageCode;
  strings: UIStrings;
  label?: string;
  ephemeral?: boolean;
  onTranslatedReady?: (lang: LanguageCode, translatedText: string) => void;
}

/**
 * Full-width bar placed ABOVE every original & translated draft letter:
 * "Hear this letter in my language" + 23-language selector distinguishing 11 Bulbul voices vs text-only.
 */
export const LetterListenBar: React.FC<LetterListenBarProps> = ({
  sourceId,
  text,
  sourceLanguageCode,
  defaultLanguageCode,
  strings,
  label,
  ephemeral = false,
  onTranslatedReady,
}) => {
  const speech = useSpeech();
  const [selectedLang, setSelectedLang] = useState<LanguageCode>(defaultLanguageCode);

  useEffect(() => {
    setSelectedLang(defaultLanguageCode);
  }, [defaultLanguageCode]);

  const isActive = speech.isSourceActive(sourceId);
  const isUnsupportedHere =
    speech.status === 'unsupported' && speech.unsupportedSourceId === sourceId;
  const isErrorHere = speech.status === 'error' && speech.activeSourceId === sourceId;

  const handleListen = () => {
    if (isActive) {
      speech.stop();
      return;
    }
    ensureFontForLanguage(selectedLang);
    void speech.playText({
      sourceId,
      label: label || strings.hearLetterInMyLanguage,
      text,
      languageCode: selectedLang,
      sourceLanguageCode,
      ephemeral,
      onTranslatedText: (translated) => {
        if (onTranslatedReady) {
          onTranslatedReady(selectedLang, translated);
        }
      },
    });
  };

  const selectedLangInfo = LANGUAGE_BY_CODE[selectedLang];

  return (
    <div className="w-full rounded-[18px] bg-[#1D3A36] text-[#FFFEFA] p-3.5 sm:p-4 space-y-3 no-print">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <button
          type="button"
          onClick={handleListen}
          aria-pressed={isActive}
          className={`flex-1 inline-flex items-center justify-center gap-2.5 min-h-[52px] px-4 py-2.5 rounded-xl font-bold text-base sm:text-lg transition-colors cursor-pointer focus-on-dark ${
            isActive
              ? 'bg-[#B83232] text-[#FFFEFA] hover:bg-[#992626]'
              : 'bg-[#F2B632] text-[#1D3A36] hover:bg-[#e5a824]'
          }`}
        >
          {isActive ? (
            <svg
              className="w-5 h-5 shrink-0"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <rect x="5" y="5" width="14" height="14" rx="2" />
            </svg>
          ) : (
            <SpeakerIcon className="w-5 h-5 shrink-0" />
          )}
          <span>{isActive ? strings.stopAudio : strings.hearLetterInMyLanguage}</span>
        </button>

        <label className="sr-only" htmlFor={`letter-lang-${sourceId}`}>
          {strings.chooseListenLang}
        </label>
        <select
          id={`letter-lang-${sourceId}`}
          value={selectedLang}
          onChange={(e) => {
            const next = e.target.value as LanguageCode;
            ensureFontForLanguage(next);
            setSelectedLang(next);
            if (isActive) {
              speech.stop();
            }
          }}
          className="min-h-[52px] sm:w-64 px-3.5 py-2 rounded-xl bg-[#FFFEFA] text-[#1D3A36] font-semibold text-base border-2 border-[#FFFEFA] focus-on-dark cursor-pointer"
        >
          {LANGUAGES.map((lang) => (
            <option key={lang.code} value={lang.code}>
              {lang.native} ({lang.en}){!isTtsSupported(lang.code) ? ' · text only' : ''}
            </option>
          ))}
        </select>
      </div>

      {!isTtsSupported(selectedLang) && !isUnsupportedHere && (
        <p className="text-xs sm:text-sm text-[#FFFEFA]/90">
          {strings.noVoiceForLanguageNote} {strings.ttsVoicesSummary}.
        </p>
      )}

      {isUnsupportedHere && (
        <div
          className="rounded-xl bg-[#FFFEFA] text-[#1D3A36] p-3.5 space-y-2.5"
          role="region"
          aria-live="polite"
        >
          <p className="text-sm font-semibold">
            {strings.noVoiceForLanguageNote} ({selectedLangInfo?.native} · {selectedLangInfo?.en})
          </p>
          <p className="text-xs text-[#49635B]">{strings.ttsVoicesSummary}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void speech.playFallback('hi-IN')}
              className="min-h-[48px] px-4 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-sm hover:bg-[#e5a824] cursor-pointer"
            >
              {strings.hearInHindi}
            </button>
            <button
              type="button"
              onClick={() => void speech.playFallback('en-IN')}
              className="min-h-[48px] px-4 rounded-xl bg-[#1D3A36] text-[#FFFEFA] font-bold text-sm hover:bg-[#152c29] cursor-pointer focus-on-dark"
            >
              {strings.hearInEnglish}
            </button>
          </div>
        </div>
      )}

      {isErrorHere && speech.errorMessage && (
        <div
          className="text-sm font-medium bg-[#FFFEFA] text-[#B83232] border border-[#B83232] rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
          role="alert"
        >
          <span>{speech.errorMessage}</span>
          <button
            type="button"
            onClick={() => void speech.replay()}
            className="min-h-[48px] px-3.5 rounded-lg bg-[#1D3A36] text-[#FFFEFA] font-bold text-xs cursor-pointer focus-on-dark"
          >
            {strings.retrySpeech}
          </button>
        </div>
      )}
    </div>
  );
};

interface HighlightedSentencesProps {
  sourceId: string;
  text: string;
  className?: string;
  asParagraphs?: boolean;
  /** Offset into the global sentences array (for letters that also speak To/From/Subject first). */
  sentenceOffset?: number;
}

/**
 * Renders text split into paragraphs/sentences and highlights BOTH the active paragraph
 * and active sentence when the shared player is reading this sourceId.
 */
export const HighlightedSentences: React.FC<HighlightedSentencesProps> = ({
  sourceId,
  text,
  className = '',
  asParagraphs = false,
  sentenceOffset = 0,
}) => {
  const speech = useSpeech();
  const isReadingThis =
    speech.activeSourceId === sourceId &&
    (speech.status === 'loading' || speech.status === 'playing' || speech.status === 'paused') &&
    speech.activeSentenceIndex >= 0;

  if (!asParagraphs) {
    const sentences = splitIntoSentences(text);
    if (sentences.length === 0) return null;
    return (
      <span className={className}>
        {sentences.map((sentence, idx) => {
          const highlighted =
            isReadingThis && speech.activeSentenceIndex === sentenceOffset + idx;
          return (
            <React.Fragment key={`${sourceId}-s-${idx}`}>
              <span
                className={
                  highlighted
                    ? 'bg-[#F2B632]/45 text-[#1D3A36] rounded px-1 -mx-0.5 transition-colors'
                    : undefined
                }
              >
                {sentence}
              </span>
              {idx < sentences.length - 1 ? ' ' : ''}
            </React.Fragment>
          );
        })}
      </span>
    );
  }

  const paragraphs = text
    .replace(/\r\n/g, '\n')
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  let runningIndex = sentenceOffset;

  return (
    <div className={`space-y-3 ${className}`}>
      {paragraphs.map((para, pIdx) => {
        const paraSentences = splitIntoSentences(para);
        const startIdx = runningIndex;
        const endIdx = startIdx + paraSentences.length - 1;
        runningIndex += paraSentences.length;

        const paraActive =
          isReadingThis &&
          speech.activeSentenceIndex >= startIdx &&
          speech.activeSentenceIndex <= endIdx;

        return (
          <p
            key={`${sourceId}-p-${pIdx}`}
            className={`break-words transition-colors rounded-lg ${
              paraActive
                ? 'bg-[#F2B632]/15 border-s-4 border-[#F2B632] ps-3 py-1 -ms-3'
                : ''
            }`}
          >
            {paraSentences.map((sentence, sIdx) => {
              const flatIndex = startIdx + sIdx;
              const highlighted = isReadingThis && speech.activeSentenceIndex === flatIndex;
              return (
                <React.Fragment key={`${sourceId}-p-${pIdx}-s-${sIdx}`}>
                  <span
                    className={
                      highlighted
                        ? 'bg-[#F2B632]/45 text-[#1D3A36] rounded px-1 -mx-0.5 transition-colors'
                        : undefined
                    }
                  >
                    {sentence}
                  </span>
                  {sIdx < paraSentences.length - 1 ? ' ' : ''}
                </React.Fragment>
              );
            })}
          </p>
        );
      })}
    </div>
  );
};

interface GlobalAudioPlayerBarProps {
  strings: UIStrings;
}

/**
 * Shared one-at-a-time sticky player bar:
 * Pause / Resume, Replay / Retry, Slower (0.8x), Stop, and explicit Hindi/English choice.
 */
export const GlobalAudioPlayerBar: React.FC<GlobalAudioPlayerBarProps> = ({ strings }) => {
  const speech = useSpeech();

  if (speech.status === 'idle') {
    return null;
  }

  const currentSentence =
    speech.activeSentenceIndex >= 0 && speech.activeSentenceIndex < speech.sentences.length
      ? speech.sentences[speech.activeSentenceIndex]
      : '';
  const spokenLangInfo = speech.spokenLanguageCode
    ? LANGUAGE_BY_CODE[speech.spokenLanguageCode]
    : null;
  const isRtl =
    speech.activeLanguageCode === 'ur-IN' ||
    speech.activeLanguageCode === 'ks-IN' ||
    speech.spokenLanguageCode === 'ur-IN';

  return (
    <div
      className="fixed bottom-0 inset-x-0 z-50 bg-[#1D3A36] text-[#FFFEFA] border-t-2 border-[#F2B632] shadow-lg no-print"
      role="region"
      aria-label={strings.playerSpeaking}
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3 space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold uppercase tracking-wide text-[#F2B632]">
              <SpeakerIcon className="w-4 h-4 shrink-0" />
              <span>
                {speech.status === 'loading'
                  ? strings.loadingAudio
                  : speech.status === 'paused'
                  ? strings.playerPause
                  : speech.status === 'error'
                  ? strings.playerFailed
                  : speech.activeLabel || strings.playerSpeaking}
              </span>
              {spokenLangInfo && (
                <span className="text-[#FFFEFA]/90 normal-case font-semibold">
                  ({spokenLangInfo.native})
                </span>
              )}
              {speech.sentences.length > 1 && speech.activeSentenceIndex >= 0 && (
                <span className="text-[#FFFEFA]/90 normal-case font-semibold tabular-nums">
                  {formatTemplate(strings.playerSentenceOf, {
                    current: speech.activeSentenceIndex + 1,
                    total: speech.sentences.length,
                  })}
                </span>
              )}
            </div>

            {speech.status === 'error' && speech.errorMessage ? (
              <p className="text-sm text-[#FFFEFA] font-medium" role="alert">
                {speech.errorMessage}
              </p>
            ) : speech.status === 'unsupported' ? (
              <p className="text-sm text-[#FFFEFA] font-medium">
                {strings.noVoiceForLanguageNote} ({strings.ttsVoicesSummary})
              </p>
            ) : currentSentence ? (
              <p
                dir={isRtl ? 'rtl' : 'ltr'}
                className={`text-sm sm:text-base text-[#FFFEFA] font-medium break-words ${
                  isRtl ? 'leading-[2.1]' : 'leading-snug'
                }`}
              >
                {currentSentence}
              </p>
            ) : null}
          </div>

          <button
            type="button"
            onClick={speech.stop}
            aria-label={strings.stopAudio}
            className="min-h-[48px] px-3.5 rounded-xl bg-[#B83232] text-[#FFFEFA] font-bold text-sm hover:bg-[#992626] shrink-0 cursor-pointer focus-on-dark"
          >
            {strings.stopSpeaking}
          </button>
        </div>

        {speech.status === 'unsupported' ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void speech.playFallback('hi-IN')}
              className="min-h-[48px] px-4 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-sm hover:bg-[#e5a824] cursor-pointer focus-on-dark"
            >
              {strings.hearInHindi}
            </button>
            <button
              type="button"
              onClick={() => void speech.playFallback('en-IN')}
              className="min-h-[48px] px-4 rounded-xl bg-[#FFFEFA] text-[#1D3A36] font-bold text-sm hover:bg-[#EEF1EC] cursor-pointer focus-on-dark"
            >
              {strings.hearInEnglish}
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {speech.status === 'playing' && (
              <button
                type="button"
                onClick={speech.pause}
                className="min-h-[48px] px-4 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-sm hover:bg-[#e5a824] cursor-pointer focus-on-dark"
              >
                {strings.playerPause}
              </button>
            )}
            {speech.status === 'paused' && (
              <button
                type="button"
                onClick={speech.resume}
                className="min-h-[48px] px-4 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-sm hover:bg-[#e5a824] cursor-pointer focus-on-dark"
              >
                {strings.playerResume}
              </button>
            )}
            <button
              type="button"
              onClick={() => void speech.replay()}
              className="min-h-[48px] px-4 rounded-xl bg-[#284B46] text-[#FFFEFA] border border-[#FFFEFA]/35 font-bold text-sm hover:bg-[#315C56] cursor-pointer focus-on-dark"
            >
              {speech.status === 'error' ? strings.retrySpeech : strings.playerReplay}
            </button>
            <button
              type="button"
              onClick={speech.toggleSlower}
              aria-pressed={speech.slower}
              className={`min-h-[48px] px-4 rounded-xl font-bold text-sm cursor-pointer focus-on-dark ${
                speech.slower
                  ? 'bg-[#FFFEFA] text-[#1D3A36]'
                  : 'bg-[#284B46] text-[#FFFEFA] border border-[#FFFEFA]/35 hover:bg-[#315C56]'
              }`}
            >
              {speech.slower ? `${strings.playerSlower} (0.8x)` : strings.playerSlower}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
