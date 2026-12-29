import { useEffect, useState } from 'react';
import { Check, Copy, FileText, Mic } from 'lucide-react';
import {
  isRtlLanguage,
  LANGUAGE_BY_CODE,
  type FollowupChoice,
  type LanguageCode,
  type PublicStreetView,
} from '../../shared/constants.ts';
import type { UIStrings } from '../../shared/uiStrings.ts';
import {
  addFollowupToStreet,
  generateReminderLetter,
  getErrorText,
  understandFollowupVoice,
  type UnderstandFollowupResult,
} from '../lib/api.ts';
import { ConfirmVoice } from './ConfirmVoice.tsx';
import { DangerAlertPanel } from './DangerAlertPanel.tsx';
import { getLanguageEdgeColor } from './Illustrations.tsx';
import { HighlightedSentences, LetterListenBar, ListenButton } from './SpeechControls.tsx';
import { VoiceRecorder } from './VoiceRecorder.tsx';

interface FollowupSectionProps {
  uiLang: LanguageCode;
  strings: UIStrings;
  street: PublicStreetView;
  liveVoiceReady: boolean;
  onStreetUpdated: (street: PublicStreetView) => void;
  onRecordingStateChange?: (active: boolean) => void;
}

export function FollowupSection({
  uiLang,
  strings,
  street,
  liveVoiceReady,
  onStreetUpdated,
  onRecordingStateChange,
}: FollowupSectionProps) {
  const { followupSummary } = street;

  const [openRecorder, setOpenRecorder] = useState(false);
  const [selectedLang, setSelectedLang] = useState<LanguageCode | 'unknown'>(uiLang);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [understood, setUnderstood] = useState<UnderstandFollowupResult | null>(null);
  const [dangerDismissed, setDangerDismissed] = useState(false);
  const [writingReminder, setWritingReminder] = useState(false);
  const [copiedReminder, setCopiedReminder] = useState(false);
  const [showReminderEnglish, setShowReminderEnglish] = useState(false);

  useEffect(() => {
    setSelectedLang(uiLang);
  }, [uiLang]);

  const setFlowOpen = (open: boolean) => {
    setOpenRecorder(open);
    onRecordingStateChange?.(open);
    if (!open) {
      setUnderstood(null);
      setDangerDismissed(false);
      setError(null);
    }
  };

  const verdictTitle =
    followupSummary.verdict === 'fixed'
      ? strings.verdictFixed
      : followupSummary.verdict === 'still_open'
      ? strings.verdictStillOpen
      : strings.verdictWaiting;

  const verdictSub =
    followupSummary.verdict === 'fixed'
      ? strings.verdictFixedSub
      : followupSummary.verdict === 'still_open'
      ? strings.verdictStillOpenSub
      : strings.verdictWaitingSub;

  const choiceLabel = (choice: FollowupChoice) => {
    if (choice === 'fixed') return strings.fixedLabel;
    if (choice === 'partly') return strings.partlyLabel;
    if (choice === 'not_fixed') return strings.notFixedLabel;
    return strings.unclearLabel;
  };

  const handleRecorded = async (wav: Blob, langCode: LanguageCode | 'unknown') => {
    setBusy(true);
    setError(null);
    setDangerDismissed(false);
    try {
      const res = await understandFollowupVoice(wav, langCode, street.id);
      setUnderstood(res);
    } catch (err) {
      setError(getErrorText(err, uiLang, strings));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async () => {
    if (!understood) return;
    setSaving(true);
    setError(null);
    try {
      const res = await addFollowupToStreet(street.id, {
        languageCode: understood.languageCode,
        transcript: understood.transcript,
        en: understood.en,
        choice: understood.choice,
      });
      onStreetUpdated(res.street);
      setFlowOpen(false);
    } catch (err) {
      setError(getErrorText(err, uiLang, strings));
    } finally {
      setSaving(false);
    }
  };

  const handleWriteDisputedReminder = async () => {
    setWritingReminder(true);
    setError(null);
    try {
      const res = await generateReminderLetter(street.id);
      onStreetUpdated(res.street);
      setShowReminderEnglish(false);
    } catch (err) {
      setError(getErrorText(err, uiLang, strings));
    } finally {
      setWritingReminder(false);
    }
  };

  const handleCopyReminder = async () => {
    if (!street.reminderLetter) return;
    const text = showReminderEnglish
      ? street.reminderLetter.bodyEn
      : street.reminderLetter.bodyLocal;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedReminder(true);
      window.setTimeout(() => setCopiedReminder(false), 2500);
    } catch {
      setCopiedReminder(false);
    }
  };

  const disputedReminderText = street.reminderLetter
    ? showReminderEnglish
      ? street.reminderLetter.bodyEn
      : street.reminderLetter.bodyLocal
    : '';
  const disputedReminderLang: LanguageCode = street.reminderLetter
    ? showReminderEnglish || street.reminderLetter.usedEnglishFallback
      ? 'en-IN'
      : street.reminderLetter.languageCode
    : uiLang;
  const disputedReminderSourceId = `followup-reminder-${street.id}-${
    showReminderEnglish ? 'en' : 'local'
  }`;

  const verdictSpeechSummary = `${verdictTitle}. ${verdictSub} ${followupSummary.clearCount} ${strings.clearAnswersCount}. ${strings.fixedLabel}: ${followupSummary.fixedCount}. ${strings.partlyLabel}: ${followupSummary.partlyCount}. ${strings.notFixedLabel}: ${followupSummary.notFixedCount}.`;

  return (
    <section className="bg-[#FFFEFA] border border-[#D5DED6] rounded-[18px] p-5 sm:p-8 space-y-6 no-print">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <h2 className="text-2xl font-bold text-[#1D3A36] break-words">
            {strings.followupHeading}
          </h2>
          <p className="text-base text-[#49635B] max-w-2xl">{strings.followupSub}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <ListenButton
            sourceId={`followup-header-${street.id}`}
            text={`${strings.followupHeading}. ${strings.followupSub}`}
            languageCode={uiLang}
            sourceLanguageCode={uiLang}
            strings={strings}
            variant="subtle"
          />

          {!street.isSample && (
            <button
              type="button"
              onClick={() => setFlowOpen(!openRecorder)}
              className="min-h-[56px] px-5 py-3 rounded-xl bg-[#1D3A36] text-[#FFFEFA] font-bold text-base flex items-center justify-center gap-2 shrink-0 hover:bg-[#152c29] transition-colors cursor-pointer focus-on-dark"
            >
              <Mic className="w-5 h-5 shrink-0" />
              <span>{openRecorder ? strings.close : strings.answerByVoice}</span>
            </button>
          )}
        </div>
      </div>

      {/* Verdict & repair vote counts calculated strictly in code */}
      <div className="p-5 rounded-2xl bg-[#EEF1EC] border border-[#D5DED6] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xl font-bold text-[#1D3A36]">{verdictTitle}</p>
            <p className="text-base text-[#49635B]">{verdictSub}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <p className="text-base text-[#1D3A36] tabular-nums">
              <strong>{followupSummary.clearCount}</strong> {strings.clearAnswersCount}
            </p>
            <ListenButton
              sourceId={`followup-verdict-${street.id}`}
              text={verdictSpeechSummary}
              languageCode={uiLang}
              sourceLanguageCode={uiLang}
              strings={strings}
              variant="paper"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="bg-[#FFFEFA] border border-[#D5DED6] rounded-xl p-3.5 text-center">
            <p className="text-2xl sm:text-3xl font-bold text-[#1D3A36] tabular-nums">
              {followupSummary.fixedCount}
            </p>
            <p className="text-sm sm:text-base text-[#49635B] font-medium mt-0.5">
              {strings.fixedLabel}
            </p>
          </div>
          <div className="bg-[#FFFEFA] border border-[#D5DED6] rounded-xl p-3.5 text-center">
            <p className="text-2xl sm:text-3xl font-bold text-[#1D3A36] tabular-nums">
              {followupSummary.partlyCount}
            </p>
            <p className="text-sm sm:text-base text-[#49635B] font-medium mt-0.5">
              {strings.partlyLabel}
            </p>
          </div>
          <div className="bg-[#FFFEFA] border border-[#D5DED6] rounded-xl p-3.5 text-center">
            <p className="text-2xl sm:text-3xl font-bold text-[#1D3A36] tabular-nums">
              {followupSummary.notFixedCount}
            </p>
            <p className="text-sm sm:text-base text-[#49635B] font-medium mt-0.5">
              {strings.notFixedLabel}
            </p>
          </div>
        </div>
      </div>

      {/* Disputed repair alert + reminder letter trigger */}
      {followupSummary.disputed && (
        <div className="p-5 rounded-2xl bg-[#FFFEFA] border-2 border-[#B83232] space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-xl font-bold text-[#B83232]">{strings.disputedRepairHeading}</h3>
              <p className="text-base text-[#49635B]">{strings.disputedRepairSub}</p>
            </div>
            <ListenButton
              sourceId={`followup-disputed-${street.id}`}
              text={`${strings.disputedRepairHeading}. ${strings.disputedRepairSub}`}
              languageCode={uiLang}
              sourceLanguageCode={uiLang}
              strings={strings}
              variant="paper"
            />
          </div>

          {!street.isSample && (
            <button
              type="button"
              disabled={writingReminder}
              onClick={() => void handleWriteDisputedReminder()}
              className="w-full sm:w-auto min-h-[56px] px-6 py-3 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-lg inline-flex items-center justify-center gap-2 hover:bg-[#e5a824] cursor-pointer disabled:opacity-60"
            >
              <FileText className="w-5 h-5 shrink-0" />
              <span>{writingReminder ? strings.writingReminder : strings.writeReminderLetter}</span>
            </button>
          )}

          {street.reminderLetter && (
            <div className="pt-3 border-t border-[#D5DED6] space-y-3">
              <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#49635B]">
                {strings.draftLabel} · {strings.reminderLetterHeading}
              </p>

              <LetterListenBar
                sourceId={disputedReminderSourceId}
                text={disputedReminderText}
                sourceLanguageCode={disputedReminderLang}
                defaultLanguageCode={uiLang}
                strings={strings}
                label={strings.reminderLetterHeading}
              />

              <div
                dir={
                  !showReminderEnglish &&
                  !street.reminderLetter.usedEnglishFallback &&
                  isRtlLanguage(
                    street.reminderLetter.languageCode,
                    street.reminderLetter.bodyLocal
                  )
                    ? 'rtl'
                    : 'ltr'
                }
                className={`p-4 rounded-xl bg-[#EEF1EC] border border-[#D5DED6] text-base sm:text-lg leading-relaxed text-[#1D3A36] ${
                  showReminderEnglish || street.reminderLetter.usedEnglishFallback
                    ? 'font-script-en'
                    : LANGUAGE_BY_CODE[street.reminderLetter.languageCode].scriptClass
                }`}
              >
                <HighlightedSentences
                  sourceId={disputedReminderSourceId}
                  text={disputedReminderText}
                  asParagraphs
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => void handleCopyReminder()}
                  className="min-h-[48px] px-4 py-2 rounded-xl bg-[#1D3A36] text-[#FFFEFA] font-bold text-base inline-flex items-center gap-2 cursor-pointer focus-on-dark"
                >
                  {copiedReminder ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedReminder ? strings.reminderCopied : strings.copyReminder}</span>
                </button>
                {!street.reminderLetter.usedEnglishFallback &&
                  street.reminderLetter.languageCode !== 'en-IN' && (
                    <button
                      type="button"
                      onClick={() => setShowReminderEnglish((prev) => !prev)}
                      className="min-h-[48px] px-4 py-2 rounded-xl border border-[#1D3A36] bg-[#FFFEFA] text-[#1D3A36] font-semibold text-base cursor-pointer"
                    >
                      {showReminderEnglish ? strings.viewInPetitionLang : strings.viewInEnglish}
                    </button>
                  )}
              </div>
            </div>
          )}
        </div>
      )}

      {error && !openRecorder && (
        <p role="alert" className="text-base font-semibold text-[#B83232]">
          {error}
        </p>
      )}

      {street.isSample && (
        <p className="text-base text-[#49635B]">{strings.sampleReadOnlyNote}</p>
      )}

      {openRecorder && !street.isSample && (
        <div className="pt-2 space-y-4">
          {error && (
            <p role="alert" className="text-base font-semibold text-[#B83232]">
              {error}
            </p>
          )}

          {understood && understood.dangerToLife && !dangerDismissed ? (
            <DangerAlertPanel
              uiLang={uiLang}
              strings={strings}
              languageCode={understood.languageCode}
              onContinue={() => setDangerDismissed(true)}
            />
          ) : understood ? (
            <ConfirmVoice
              uiLang={uiLang}
              strings={strings}
              languageCode={understood.languageCode}
              transcript={understood.transcript}
              en={understood.en}
              followupChoice={understood.choice}
              saving={saving}
              onConfirm={() => void handleConfirm()}
              onSpeakAgain={() => {
                setUnderstood(null);
                setDangerDismissed(false);
                setError(null);
              }}
            />
          ) : (
            <VoiceRecorder
              uiLang={uiLang}
              strings={strings}
              liveVoiceReady={liveVoiceReady}
              selectedLanguage={selectedLang}
              onSelectLanguage={setSelectedLang}
              onRecorded={(wav, lang) => void handleRecorded(wav, lang)}
              busy={busy}
            />
          )}
        </div>
      )}

      {street.followups.length > 0 && (
        <div className="space-y-3.5 pt-2">
          {street.followups.map((item) => {
            const lang = LANGUAGE_BY_CODE[item.languageCode];
            const rtl = isRtlLanguage(item.languageCode, item.transcript);
            const edgeColor = getLanguageEdgeColor(item.languageCode);
            const origSourceId = `followup-voice-orig-${item.id}`;
            const enSourceId = `followup-voice-en-${item.id}`;
            return (
              <article
                key={item.id}
                className="bg-[#EEF1EC] border border-[#D5DED6] rounded-[18px] p-4 sm:p-5 space-y-2.5"
                style={{ borderInlineStartWidth: '4px', borderInlineStartColor: edgeColor }}
              >
                <p className="text-sm sm:text-base text-[#49635B]">
                  <span className={`font-bold text-[#1D3A36] ${lang.scriptClass}`}>
                    {lang.native}
                  </span>{' '}
                  · <strong className="text-[#1D3A36]">{choiceLabel(item.choice)}</strong>
                </p>

                <div className="space-y-2">
                  <p
                    dir={rtl ? 'rtl' : 'ltr'}
                    className={`text-[20px] font-semibold text-[#1D3A36] break-words leading-relaxed ${lang.scriptClass}`}
                  >
                    <HighlightedSentences sourceId={origSourceId} text={item.transcript} />
                  </p>
                  <ListenButton
                    sourceId={origSourceId}
                    text={item.transcript}
                    languageCode={item.languageCode}
                    sourceLanguageCode={item.languageCode}
                    strings={strings}
                    variant="paper"
                    buttonText={`${strings.listenButton} (${lang.native})`}
                  />
                </div>

                <div className="pt-2 border-t border-[#D5DED6] space-y-2">
                  <p dir="ltr" className="text-[17px] text-[#49635B] font-script-en break-words">
                    <HighlightedSentences sourceId={enSourceId} text={item.en} />
                  </p>
                  {item.languageCode !== 'en-IN' && (
                    <ListenButton
                      sourceId={enSourceId}
                      text={item.en}
                      languageCode="en-IN"
                      sourceLanguageCode="en-IN"
                      strings={strings}
                      variant="paper"
                      buttonText={`${strings.listenButton} (English)`}
                    />
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
