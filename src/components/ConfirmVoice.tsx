import React from 'react';
import {
  isRtlLanguage,
  LANGUAGE_BY_CODE,
  type FollowupChoice,
  type LanguageCode,
  type ProblemType,
  type UILang,
} from '../../shared/constants.ts';
import type { UIStrings } from '../../shared/uiStrings.ts';
import { getLanguageEdgeColor } from './Illustrations.tsx';
import { HighlightedSentences, ListenButton } from './SpeechControls.tsx';

interface ConfirmVoiceProps {
  uiLang: UILang;
  strings: UIStrings;
  transcript: string;
  en: string;
  languageCode: LanguageCode;
  days?: number;
  problemType?: ProblemType;
  matchStatus?: 'same' | 'different' | 'ask';
  followupChoice?: FollowupChoice;
  ephemeral?: boolean;
  saving: boolean;
  onConfirm: (countsInPetition: boolean) => void;
  onSpeakAgain: () => void;
  onStartSeparatePetition?: () => void;
}

export const ConfirmVoice: React.FC<ConfirmVoiceProps> = ({
  uiLang,
  strings,
  transcript,
  en,
  languageCode,
  days = 0,
  problemType,
  matchStatus,
  followupChoice,
  ephemeral = false,
  saving,
  onConfirm,
  onSpeakAgain,
  onStartSeparatePetition,
}) => {
  const langInfo = LANGUAGE_BY_CODE[languageCode];
  const problemLabel = problemType ? strings[`problem_${problemType}`] : '';
  const edgeColor = getLanguageEdgeColor(languageCode);
  const words = transcript.trim().split(/\s+/).filter(Boolean);
  const isRtl = isRtlLanguage(languageCode, transcript);

  const followupLabel =
    followupChoice === 'fixed'
      ? strings.fixedLabel
      : followupChoice === 'partly'
      ? strings.partlyLabel
      : followupChoice === 'not_fixed'
      ? strings.notFixedLabel
      : followupChoice === 'unclear'
      ? strings.unclearLabel
      : '';

  return (
    <div className="paper-card rounded-[18px] p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h3 className="text-xl sm:text-2xl font-bold text-[#1D3A36]">{strings.confirmTitle}</h3>
          <span
            className={`text-sm font-bold px-2.5 py-0.5 rounded-md bg-[#EEF1EC] text-[#1D3A36] ${
              langInfo?.scriptClass || ''
            }`}
            style={{ borderInlineStart: `4px solid ${edgeColor}` }}
          >
            {langInfo ? langInfo.native : languageCode}
          </span>
        </div>
        <ListenButton
          sourceId="confirm-question"
          text={strings.confirmTitle}
          languageCode={uiLang}
          strings={strings}
          variant="subtle"
        />
      </div>

      {/* Heard words appearing one after another in speaker's own script, large (>= 22px) */}
      <div
        className="rounded-[18px] bg-[#EEF1EC] p-4 sm:p-5 space-y-3"
        style={{ borderInlineStart: `4px solid ${edgeColor}` }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-wider text-[#49635B]">
            {strings.heardOriginal}
          </p>
          <ListenButton
            sourceId="confirm-original"
            text={transcript}
            languageCode={languageCode}
            strings={strings}
            label={strings.heardOriginal}
            ephemeral={ephemeral}
            variant="paper"
          />
        </div>
        <p
          dir={isRtl ? 'rtl' : 'ltr'}
          lang={languageCode}
          className={`text-2xl sm:text-[26px] font-semibold text-[#1D3A36] break-words ${
            langInfo?.scriptClass || ''
          } ${isRtl ? 'leading-[2.15]' : 'leading-relaxed'}`}
        >
          {words.map((word, idx) => (
            <React.Fragment key={`w-${idx}`}>
              <span
                className="word-reveal"
                style={{ ['--word-idx' as string]: Math.min(idx, 40) }}
              >
                {word}
              </span>
              {idx < words.length - 1 ? ' ' : ''}
            </React.Fragment>
          ))}
        </p>

        <div className="border-t border-[#D5DED6] pt-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#49635B]">
              {strings.heardEnglish}
            </p>
            <ListenButton
              sourceId="confirm-english"
              text={en}
              languageCode="en-IN"
              strings={strings}
              label={strings.heardEnglish}
              ephemeral={ephemeral}
              variant="paper"
            />
          </div>
          <p className="text-[17px] text-[#1D3A36] leading-relaxed break-words font-script-en">
            <HighlightedSentences sourceId="confirm-english" text={en} />
          </p>
        </div>

        {(problemType || days > 0 || followupLabel) && (
          <div className="flex flex-wrap gap-2.5 pt-1 text-sm text-[#1D3A36]">
            {problemType && (
              <span className="bg-[#FFFEFA] border border-[#D5DED6] px-3 py-1.5 rounded-lg font-semibold">
                {strings.detectedProblem}: {problemLabel}
              </span>
            )}
            {days > 0 && (
              <span className="bg-[#FFFEFA] border border-[#D5DED6] px-3 py-1.5 rounded-lg font-semibold tabular-nums">
                {strings.detectedDays}: {days} {strings.daysUnit}
              </span>
            )}
            {followupLabel && (
              <span className="bg-[#FFFEFA] border border-[#D5DED6] px-3 py-1.5 rounded-lg font-semibold">
                {followupLabel}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Same / Different / Ask problem notice */}
      {matchStatus === 'different' && (
        <div className="rounded-xl bg-[#FFFEFA] border-2 border-[#F2B632] p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="text-base font-semibold text-[#1D3A36] flex-1 min-w-[200px]">
              {strings.differentProblemNotice}
            </p>
            <ListenButton
              sourceId="confirm-diff-notice"
              text={strings.differentProblemNotice}
              languageCode={uiLang}
              strings={strings}
              variant="subtle"
            />
          </div>
          {onStartSeparatePetition && (
            <button
              type="button"
              onClick={onStartSeparatePetition}
              className="min-h-[48px] px-4 rounded-xl bg-[#1D3A36] text-[#FFFEFA] font-bold text-sm hover:bg-[#152c29] cursor-pointer focus-on-dark"
            >
              {strings.startSeparatePetition}
            </button>
          )}
        </div>
      )}

      {matchStatus === 'ask' ? (
        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-bold text-[#1D3A36] text-base">{strings.sameProblemQuestion}</p>
            <ListenButton
              sourceId="confirm-same-q"
              text={strings.sameProblemQuestion}
              languageCode={uiLang}
              strings={strings}
              variant="subtle"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => onConfirm(true)}
              className="min-h-[52px] px-5 rounded-xl bg-[#1D3A36] text-[#FFFEFA] font-bold text-base hover:bg-[#152c29] disabled:opacity-60 cursor-pointer focus-on-dark"
            >
              {saving ? strings.savingVoice : strings.yesSameProblem}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => onConfirm(false)}
              className="min-h-[52px] px-5 rounded-xl bg-[#FFFEFA] text-[#1D3A36] border-2 border-[#1D3A36] font-bold text-base hover:bg-[#EEF1EC] disabled:opacity-60 cursor-pointer"
            >
              {strings.noDifferentProblem}
            </button>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onSpeakAgain}
            className="w-full min-h-[48px] rounded-xl text-[#49635B] font-bold text-sm underline underline-offset-4 cursor-pointer"
          >
            {strings.speakAgain}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            disabled={saving}
            onClick={() => onConfirm(matchStatus !== 'different')}
            className="min-h-[52px] px-5 rounded-xl bg-[#1D3A36] text-[#FFFEFA] font-bold text-lg hover:bg-[#152c29] disabled:opacity-60 cursor-pointer focus-on-dark"
          >
            {saving ? strings.savingVoice : strings.yesRight}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onSpeakAgain}
            className="min-h-[52px] px-5 rounded-xl bg-[#FFFEFA] text-[#1D3A36] border-2 border-[#1D3A36] font-bold text-lg hover:bg-[#EEF1EC] disabled:opacity-60 cursor-pointer"
          >
            {strings.speakAgain}
          </button>
        </div>
      )}
    </div>
  );
};
