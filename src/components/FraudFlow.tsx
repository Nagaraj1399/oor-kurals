import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Languages,
  Lock,
  Phone,
  Printer,
  RotateCcw,
  SkipForward,
} from 'lucide-react';
import {
  EMPTY_FRAUD_FACTS,
  formatTemplate,
  FRAUD_FACT_KEYS,
  isRtlLanguage,
  LANGUAGE_BY_CODE,
  LANGUAGES,
  maskSensitiveFinancialSecrets,
  STATE_BY_CODE,
  STATES,
  type FraudComplaintResult,
  type FraudFactKey,
  type FraudFacts,
  type LanguageCode,
  type StateCode,
} from '../../shared/constants.ts';
import { UI_STRINGS_TA, type UIStrings } from '../../shared/uiStrings.ts';
import {
  blobToBase64,
  extractFraudFacts,
  generateFraudComplaint,
  getErrorText,
} from '../lib/api.ts';
import { ensureAllRareScriptFonts, ensureFontForLanguage } from '../lib/fonts.ts';
import { getStateDisplayName } from '../lib/i18n.ts';
import { stopAllAppSpeech } from '../lib/speechContext.tsx';
import { DangerAlertPanel } from './DangerAlertPanel.tsx';
import type { CarriedHomeVoice } from './HomePage.tsx';
import { HighlightedSentences, LetterListenBar, ListenButton } from './SpeechControls.tsx';
import { VoiceRecorder } from './VoiceRecorder.tsx';

const MAX_FOLLOWUP_QUESTIONS = 4;

interface FraudFlowProps {
  uiLang: LanguageCode;
  strings: UIStrings;
  liveVoiceReady: boolean;
  carriedVoice?: CarriedHomeVoice | null;
  onBackHome: () => void;
  onOpenSample: () => void;
}

export function FraudFlow({
  uiLang,
  strings,
  liveVoiceReady,
  carriedVoice = null,
  onBackHome,
  onOpenSample,
}: FraudFlowProps) {
  // 100% in-memory state ONLY — nothing is ever saved to localStorage, IndexedDB, or the server
  const [selectedLang, setSelectedLang] = useState<LanguageCode | 'unknown'>('unknown');
  const [activeSpokenLang, setActiveSpokenLang] = useState<LanguageCode>(
    () => carriedVoice?.languageCode ?? uiLang
  );
  const [facts, setFacts] = useState<FraudFacts>({ ...EMPTY_FRAUD_FACTS });
  const [confirmed, setConfirmed] = useState(false);
  const [correcting, setCorrecting] = useState<'amount' | 'time' | null>(null);
  const revision = useRef(0);
  const invalidateDraft = () => {
    ++revision.current;
    setConfirmed(false);
    stopAllAppSpeech();
    setComplaintResult(null);
    setGeneratingComplaint(false);
    setExtractBusy(false);
    setCopiedComplaint(false);
    setCopiedScript(false);
  };
  const [spokenHistory, setSpokenHistory] = useState<string[]>([]);
  const [spokenNotes, setSpokenNotes] = useState<
    Array<{ languageCode: LanguageCode; transcript: string; english: string }>
  >([]);
  const [hasSpokenOnce, setHasSpokenOnce] = useState(false);

  const [extractBusy, setExtractBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sensitiveMasked, setSensitiveMasked] = useState(Boolean(carriedVoice?.sensitiveMasked));
  const [droppedNumberFields, setDroppedNumberFields] = useState<FraudFactKey[]>([]);
  const [dangerToLife, setDangerToLife] = useState(false);
  const [dangerDismissed, setDangerDismissed] = useState(false);

  // One-at-a-time missing detail follow-up state (at most 4 questions, skippable)
  const [questionsAskedCount, setQuestionsAskedCount] = useState(0);
  const [skippedFields, setSkippedFields] = useState<Set<FraudFactKey>>(() => new Set());

  // State/UT (never auto-chosen — user must explicitly select) + editable petition language
  const [stateCode, setStateCode] = useState<StateCode | ''>('');
  const [petitionLanguageCode, setPetitionLanguageCode] = useState<LanguageCode>(
    () => carriedVoice?.languageCode ?? uiLang
  );
  const [petitionLangExplicit, setPetitionLangExplicit] = useState(false);
  const [generatingComplaint, setGeneratingComplaint] = useState(false);
  const [complaintResult, setComplaintResult] = useState<FraudComplaintResult | null>(null);
  const [showEnglishComplaint, setShowEnglishComplaint] = useState(false);
  const [copiedComplaint, setCopiedComplaint] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  const carriedConsumedRef = useRef(false);

  useEffect(() => {
    ensureAllRareScriptFonts();
  }, []);

  // If the user already spoke on Home and confirmed Path 3, extract their facts automatically without re-speaking
  useEffect(() => {
    if (carriedVoice && !carriedConsumedRef.current && !hasSpokenOnce && !extractBusy) {
      carriedConsumedRef.current = true;
      void runExtraction({
        textInput: carriedVoice.transcript,
        prefilledEnglish: carriedVoice.englishText,
        languageCode: carriedVoice.languageCode,
      });
    }
  }, [carriedVoice, hasSpokenOnce, extractBusy]);

  const missingFields = useMemo(
    () =>
      FRAUD_FACT_KEYS.filter(
        (k) => (!facts[k] || !facts[k]!.trim()) && !skippedFields.has(k)
      ),
    [facts, skippedFields]
  );

  const activeFollowupField: FraudFactKey | null = correcting ?? (
    hasSpokenOnce && questionsAskedCount < MAX_FOLLOWUP_QUESTIONS && missingFields.length > 0
      ? missingFields[0]
      : null);

  const fieldLabel = (key: FraudFactKey): string => {
    return strings[`fraudField_${key}` as keyof UIStrings];
  };

  const fieldQuestion = (key: FraudFactKey): string => {
    return strings[`fraudQ_${key}` as keyof UIStrings];
  };

  const runExtraction = async (params: {
    audioBase64?: string;
    textInput?: string;
    prefilledEnglish?: string;
    languageCode: LanguageCode | 'unknown';
    targetField?: FraudFactKey;
  }) => {
    invalidateDraft();
    const ticket = revision.current;
    setExtractBusy(true);
    setErrorMsg(null);
    try {
      const res = await extractFraudFacts({
        audioBase64: params.audioBase64,
        textInput: params.textInput,
        prefilledEnglish: params.prefilledEnglish,
        languageCode: params.languageCode,
        existingFacts: facts,
        spokenHistory,
        targetField: params.targetField,
      });
      if (ticket !== revision.current) return;
      setConfirmed(false);
      setCorrecting(null);
      setFacts(res.facts);
      setSelectedLang(res.languageCode);
      setActiveSpokenLang(res.languageCode);
      if (!petitionLangExplicit && !stateCode) {
        setPetitionLanguageCode(res.languageCode);
      }
      setHasSpokenOnce(true);
      setSpokenHistory((prev) => [...prev, res.transcriptMasked].filter(Boolean));
      if (res.transcriptMasked) {
        setSpokenNotes((prev) => [
          ...prev,
          {
            languageCode: res.languageCode,
            transcript: res.transcriptMasked,
            english: res.englishMasked,
          },
        ]);
      }
      if (res.sensitiveMasked) setSensitiveMasked(true);
      setDroppedNumberFields(res.droppedNumberFields);
      if (res.dangerToLife) {
        setDangerToLife(true);
        setDangerDismissed(false);
      }
      if (params.targetField && !correcting) {
        setQuestionsAskedCount((c) => c + 1);
      }
    } catch (err) {
      if (ticket === revision.current) setErrorMsg(getErrorText(err, uiLang, strings));
    } finally {
      if (ticket === revision.current) setExtractBusy(false);
    }
  };

  const handleVoiceRecorded = async (
    wavBlob: Blob,
    langCode: LanguageCode | 'unknown',
    targetField?: FraudFactKey
  ) => {
    const ticket = revision.current;
    const audioBase64 = await blobToBase64(wavBlob);
    if (ticket !== revision.current) return;
    await runExtraction({ audioBase64, languageCode: langCode, targetField });
  };

  const handleEditFact = (key: FraudFactKey, rawValue: string) => {
    invalidateDraft();
    setCorrecting(null);
    setDroppedNumberFields(prev => prev.filter(k => k !== key));
    const { masked, didMask } = maskSensitiveFinancialSecrets(rawValue);
    if (didMask) setSensitiveMasked(true);
    setFacts((prev) => ({
      ...prev,
      [key]: masked || null,
    }));
  };

  const handleSkipFollowup = () => {
    if (correcting) { setCorrecting(null); return; }
    if (!activeFollowupField) return;
    setSkippedFields((prev) => new Set(prev).add(activeFollowupField));
    setQuestionsAskedCount((c) => c + 1);
  };

  const handleGenerateComplaint = async () => {
    if (!stateCode || extractBusy || generatingComplaint || (needsReview && !confirmed)) return;
    const ticket = ++revision.current;
    setGeneratingComplaint(true);
    setErrorMsg(null);
    try {
      const res = await generateFraudComplaint({
        facts,
        stateCode,
        petitionLanguageCode,
      });
      if (ticket !== revision.current) return;
      setComplaintResult(res.complaint);
      setFacts(res.facts);
      if (res.sensitiveMasked) setSensitiveMasked(true);
      ensureFontForLanguage(res.complaint.languageCode);
    } catch (err) {
      if (ticket === revision.current) setErrorMsg(getErrorText(err, uiLang, strings));
    } finally {
      if (ticket === revision.current) setGeneratingComplaint(false);
    }
  };

  const handleClearTab = () => {
    invalidateDraft();
    setConfirmed(false);
    setCorrecting(null);
    setSelectedLang('unknown');
    setActiveSpokenLang(uiLang);
    setFacts({ ...EMPTY_FRAUD_FACTS });
    setSpokenHistory([]);
    setSpokenNotes([]);
    setHasSpokenOnce(false);
    setSensitiveMasked(false);
    setDroppedNumberFields([]);
    setDangerToLife(false);
    setDangerDismissed(false);
    setQuestionsAskedCount(0);
    setSkippedFields(new Set());
    setStateCode('');
    setPetitionLanguageCode(uiLang);
    setPetitionLangExplicit(false);
    setComplaintResult(null);
    setErrorMsg(null);
  };

  const hasAnyFact = FRAUD_FACT_KEYS.some((k) => Boolean(facts[k] && facts[k]!.trim()));
  const needsReview = hasAnyFact;
  const reviewFields = FRAUD_FACT_KEYS.filter(k => k === 'amount' || k === 'time' || Boolean(facts[k]?.trim()));
  const reviewLanguage = activeSpokenLang === 'ta-IN' ? activeSpokenLang : uiLang;
  const readLabels = reviewLanguage === 'ta-IN' ? UI_STRINGS_TA : strings;
  const reviewValue = (k: FraudFactKey, lang = uiLang) => {
    let value = facts[k]?.trim() || (lang === 'ta-IN' ? UI_STRINGS_TA : strings).fraudNotSaidYet;
    if (lang === 'ta-IN') {
      value = value.replace(/^(\d+) minutes? ago$/i, '$1 நிமிடங்களுக்கு முன்பு')
        .replace(/^(\d+) hours? ago$/i, '$1 மணி நேரத்திற்கு முன்பு');
    }
    return value;
  };
  const reviewText = reviewFields.map(k => readLabels[`fraudField_${k}`] + '. ' + reviewValue(k, reviewLanguage)).join('. ');

  const activeScriptText = complaintResult
    ? showEnglishComplaint
      ? complaintResult.script1930En
      : complaintResult.script1930Local
    : '';
  const activeScriptLang: LanguageCode = complaintResult
    ? showEnglishComplaint
      ? 'en-IN'
      : complaintResult.languageCode
    : uiLang;

  const activeComplaintText = complaintResult
    ? showEnglishComplaint
      ? complaintResult.complaintEn
      : complaintResult.complaintLocal
    : '';
  const activeComplaintLang: LanguageCode = complaintResult
    ? showEnglishComplaint || complaintResult.usedEnglishFallback
      ? 'en-IN'
      : complaintResult.languageCode
    : uiLang;

  return (
    <div className="max-w-4xl mx-auto space-y-8 min-w-0">
      <div className="flex items-center justify-between gap-3 no-print">
        <button
          type="button"
          onClick={onBackHome}
          className="min-h-[48px] inline-flex items-center gap-2 text-base font-bold text-[#1D3A36] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>{strings.backHome}</span>
        </button>

        <button
          type="button"
          onClick={handleClearTab}
          className="min-h-[48px] px-4 py-2 rounded-xl border border-[#D5DED6] bg-[#FFFEFA] text-sm font-bold text-[#1D3A36] hover:bg-[#EEF1EC] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>{strings.fraudStartOver}</span>
        </button>
      </div>

      {/* FIRST SCREEN, BEFORE ANYTHING ELSE: Call 1930 now + Also call your bank + cybercrime.gov.in */}
      <section className="bg-[#B83232] text-[#FFFEFA] rounded-[22px] p-6 sm:p-8 space-y-4 no-print">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-2xl sm:text-4xl font-bold leading-tight flex-1 min-w-[220px]">
            {strings.fraudUrgentTitle}
          </h1>
          <ListenButton
            sourceId="fraud-urgent-banner"
            text={`${strings.fraudUrgentTitle}. ${strings.alsoCallBank}. ${strings.fraudNoSaveNotice} ${strings.fraudNoRecoveryPromise}`}
            languageCode={uiLang}
            sourceLanguageCode={uiLang}
            strings={strings}
            variant="dark"
            ephemeral
          />
        </div>

        <div className="flex flex-wrap gap-3">
          <a
            href="tel:1930"
            className="min-h-[60px] px-6 py-3.5 rounded-xl bg-[#FFFEFA] text-[#B83232] font-bold text-xl inline-flex items-center justify-center gap-2.5 hover:bg-[#f6eceb] focus-on-dark"
          >
            <Phone className="w-6 h-6 shrink-0" />
            <span>{strings.call1930Now}</span>
          </a>

          <a
            href="https://cybercrime.gov.in"
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[60px] px-5 py-3.5 rounded-xl border-2 border-[#FFFEFA] text-[#FFFEFA] font-bold text-lg inline-flex items-center justify-center gap-2 hover:bg-[#992626] focus-on-dark"
          >
            <span>{strings.openCybercrimePortal}</span>
            <ExternalLink className="w-5 h-5 shrink-0" />
          </a>
        </div>

        <p className="text-lg font-bold">{strings.alsoCallBank}</p>
        <div className="pt-2 border-t border-[#FFFEFA]/30 space-y-1 text-sm text-[#FFFEFA]/95">
          <p className="flex items-start gap-2">
            <Lock className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{strings.fraudNoSaveNotice}</span>
          </p>
          <p>{strings.fraudNoRecoveryPromise}</p>
        </div>
      </section>

      {!carriedVoice && !hasAnyFact && !extractBusy && !hasSpokenOnce && !dangerToLife && (
        <details className="rounded-2xl border border-[#BDCDC1] bg-[#FFFEFA] no-print"
          onToggle={e => { if (!e.currentTarget.open) stopAllAppSpeech(); }}>
          <summary className="cursor-pointer px-5 py-4 font-bold text-[#1D3A36] min-h-[52px]">
            {strings.tryExample} · {strings.fraudScript1930Heading}
          </summary>
          <div className="px-5 pb-5 space-y-4">
            <p className="text-sm font-bold text-[#775016]">{strings.exampleNote}</p>
            <p className="text-lg">{strings.exampleCall}</p>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[[strings.fraudField_amount,'₹15,000'],[strings.fraudField_time,strings.exampleTime],
                [strings.fraudField_transaction_id,strings.fraudNotSaidYet]].map(([label,value]) =>
                <div key={label} className="p-3 bg-[#EEF1EC] rounded-xl">
                  <dt className="text-sm">{label}</dt><dd className="text-lg font-bold">{value}</dd>
                </div>)}
            </dl>
            <div className="border-l-4 border-[#F2B632] pl-4">
              <h3 className="font-bold">{strings.fraudScript1930Heading}</h3>
              <p>{strings.exampleScript}</p>
            </div>
            <ListenButton sourceId="fraud-example" text={[strings.exampleNote, strings.fraudScript1930Heading,
              strings.exampleScript].join(' ')} languageCode={uiLang} sourceLanguageCode={uiLang}
              strings={strings} variant="marigold" ephemeral />
          </div>
        </details>
      )}

      {/* OTP / PIN / CVV / password / card masking warning */}
      {sensitiveMasked && (
        <div
          role="alert"
          className="bg-[#B83232] text-[#FFFEFA] rounded-[18px] p-5 flex flex-wrap items-start justify-between gap-3 no-print"
        >
          <div className="flex items-start gap-3 flex-1 min-w-[220px]">
            <AlertTriangle className="w-6 h-6 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-xl font-bold">{strings.fraudSensitiveWarningTitle}</p>
              <p className="text-base">{strings.fraudSensitiveWarningBody}</p>
            </div>
          </div>
          <ListenButton
            sourceId="fraud-sensitive-warning"
            text={`${strings.fraudSensitiveWarningTitle}. ${strings.fraudSensitiveWarningBody}`}
            languageCode={uiLang}
            sourceLanguageCode={uiLang}
            strings={strings}
            variant="dark"
            ephemeral
          />
        </div>
      )}

      {/* Danger to life panel if triggered */}
      {dangerToLife && !dangerDismissed && (
        <DangerAlertPanel
          uiLang={uiLang}
          strings={strings}
          languageCode={activeSpokenLang}
          onContinue={() => setDangerDismissed(true)}
        />
      )}

      {/* "While you wait, speak. I will put your facts in order." */}
      <section className="space-y-4 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-bold text-[#1D3A36]">{strings.fraudWhileYouWait}</h2>
          <ListenButton
            sourceId="fraud-speak-heading"
            text={strings.fraudWhileYouWait}
            languageCode={uiLang}
            sourceLanguageCode={uiLang}
            strings={strings}
            variant="subtle"
            ephemeral
          />
        </div>

        {!hasSpokenOnce ? (
          <VoiceRecorder
            uiLang={uiLang}
            strings={strings}
            liveVoiceReady={liveVoiceReady}
            selectedLanguage={selectedLang}
            onSelectLanguage={setSelectedLang}
            onRecorded={(blob, lang) => void handleVoiceRecorded(blob, lang)}
            busy={extractBusy}
            compactLanguages
            offlineMode="memory"
            onOpenSample={onOpenSample}
          />
        ) : (
          activeFollowupField && (
            <div id="fraud-followup" className="bg-[#FFFEFA] border-2 border-[#1D3A36] rounded-[18px] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold uppercase tracking-wide text-[#49635B]">
                  {correcting ? fieldLabel(correcting) : formatTemplate(strings.fraudFollowupHeading, {
                    current: questionsAskedCount + 1,
                    max: MAX_FOLLOWUP_QUESTIONS,
                  })}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <ListenButton
                    sourceId={`fraud-followup-q-${activeFollowupField}`}
                    text={fieldQuestion(activeFollowupField)}
                    languageCode={uiLang}
                    sourceLanguageCode={uiLang}
                    strings={strings}
                    variant="subtle"
                    ephemeral
                  />
                  <button
                    type="button"
                    onClick={handleSkipFollowup}
                    className="min-h-[48px] px-4 py-2 rounded-xl border border-[#D5DED6] bg-[#FFFEFA] text-[#49635B] hover:text-[#1D3A36] text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <SkipForward className="w-4 h-4" />
                    <span>{strings.fraudSkipQuestion}</span>
                  </button>
                </div>
              </div>

              <p className="text-xl sm:text-2xl font-bold text-[#1D3A36]">
                {fieldQuestion(activeFollowupField)}
              </p>

              <VoiceRecorder
                uiLang={uiLang}
                strings={strings}
                liveVoiceReady={liveVoiceReady}
                selectedLanguage={selectedLang}
                onSelectLanguage={setSelectedLang}
                onRecorded={(blob, lang) =>
                  void handleVoiceRecorded(blob, lang, activeFollowupField)
                }
                busy={extractBusy}
                compactLanguages
                offlineMode="memory"
                onOpenSample={onOpenSample}
              />
            </div>
          )
        )}

        {errorMsg && (
          <p role="alert" className="text-base font-semibold text-[#B83232]">
            {errorMsg}
          </p>
        )}
      </section>

      {/* Facts checklist (always editable by typing; masks OTP/PIN/CVV/card immediately) */}
      <section className="bg-[#FFFEFA] border border-[#D5DED6] rounded-[18px] p-5 sm:p-6 space-y-5 no-print">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold text-[#1D3A36]">{strings.fraudChecklistHeading}</h2>
            <p className="text-base text-[#49635B]">{strings.fraudChecklistSub}</p>
          </div>
          <ListenButton
            sourceId="fraud-checklist-help"
            text={`${strings.fraudChecklistHeading}. ${strings.fraudChecklistSub}`}
            languageCode={uiLang}
            sourceLanguageCode={uiLang}
            strings={strings}
            variant="subtle"
            ephemeral
          />
        </div>

        {spokenNotes.length > 0 && (
          <div className="p-3.5 rounded-xl bg-[#EEF1EC] border border-[#D5DED6] space-y-2">
            <p className="text-xs font-bold uppercase tracking-wide text-[#49635B]">
              {strings.heardOriginal} · {LANGUAGE_BY_CODE[activeSpokenLang].native} (
              {LANGUAGE_BY_CODE[activeSpokenLang].en})
            </p>
            <div className="space-y-2">
              {spokenNotes.map((entry, idx) => {
                const langInfo = LANGUAGE_BY_CODE[entry.languageCode];
                return (
                  <div key={idx} className="space-y-0.5">
                    <p
                      dir={isRtlLanguage(entry.languageCode, entry.transcript) ? 'rtl' : 'ltr'}
                      className={`text-base font-semibold text-[#1D3A36] leading-relaxed break-words ${langInfo.scriptClass}`}
                    >
                      {entry.transcript}
                    </p>
                    {entry.languageCode !== 'en-IN' && entry.english && entry.english !== entry.transcript && (
                      <p className="text-sm text-[#49635B] font-script-en">{entry.english}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {droppedNumberFields.length > 0 && (
          <p className="p-3.5 rounded-xl bg-[#EEF1EC] border border-[#D5DED6] text-sm font-semibold text-[#1D3A36]">
            {strings.fraudNumberDroppedNote}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {FRAUD_FACT_KEYS.map((key) => {
            const val = facts[key] ?? '';
            const isFilled = val.trim().length > 0;
            return (
              <div
                key={key}
                className={key === 'what_happened' ? 'sm:col-span-2 space-y-1' : 'space-y-1'}
              >
                <label
                  htmlFor={`fraud-field-${key}`}
                  className="flex items-center justify-between gap-2 text-sm font-bold text-[#1D3A36]"
                >
                  <span>{fieldLabel(key)}</span>
                  <span className="text-xs font-semibold text-[#49635B]">
                    {isFilled ? '✓' : strings.fraudNotSaidYet}
                  </span>
                </label>
                {key === 'what_happened' ? (
                  <textarea
                    id={`fraud-field-${key}`}
                    rows={3}
                    disabled={extractBusy}
                    value={val}
                    onChange={(e) => handleEditFact(key, e.target.value)}
                    placeholder={strings.fraudNotSaidYet}
                    className="w-full px-4 py-3 rounded-xl border border-[#D5DED6] bg-[#EEF1EC] text-[#1D3A36] text-base placeholder:text-[#49635B]"
                  />
                ) : (
                  <input
                    id={`fraud-field-${key}`}
                    type="text"
                    disabled={extractBusy}
                    value={val}
                    onChange={(e) => handleEditFact(key, e.target.value)}
                    placeholder={strings.fraudNotSaidYet}
                    className="w-full min-h-[52px] px-4 py-2.5 rounded-xl border border-[#D5DED6] bg-[#EEF1EC] text-[#1D3A36] text-base placeholder:text-[#49635B]"
                  />
                )}
              </div>
            );
          })}
        </div>

        {needsReview && (
          <div className="rounded-2xl border-2 border-[#1D3A36] bg-[#FFFEFA] p-4 space-y-3">
            <p className="text-base font-semibold text-[#1D3A36]">{strings.reviewAgain}</p>
            <ListenButton sourceId="fraud-review" text={reviewText} languageCode={reviewLanguage}
              sourceLanguageCode={reviewLanguage} strings={strings} variant="marigold" ephemeral />
            {reviewFields.map(k => (
              <div key={k} className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 break-words">
                  <p className="text-sm text-[#49635B]">{fieldLabel(k)}</p>
                  <strong className="text-lg" dir="auto">{reviewValue(k)}</strong>
                </div>
                {hasSpokenOnce && (k === 'amount' || k === 'time') && (
                  <button type="button" disabled={extractBusy || generatingComplaint}
                    aria-label={strings.speakAgain + ' — ' + fieldLabel(k)}
                    className="min-h-[48px] px-3 rounded-xl border border-[#49635B] font-semibold"
                    onClick={() => {
                      invalidateDraft();
                      setConfirmed(false);
                      setCorrecting(k);
                      requestAnimationFrame(() => document.getElementById('fraud-followup')?.scrollIntoView({ block: 'center' }));
                    }}>{strings.speakAgain}</button>
                )}
              </div>
            ))}
            <label className="flex items-center gap-3 min-h-[52px] bg-[#EEF1EC] rounded-xl px-3 py-2 cursor-pointer font-bold">
              <input type="checkbox" className="w-6 h-6 shrink-0 accent-[#1D3A36]"
                disabled={extractBusy || !!correcting} checked={confirmed}
                onChange={e => { invalidateDraft(); setConfirmed(e.target.checked); }} />
              {strings.yesRight}
            </label>
          </div>
        )}

        {/* State/UT (never auto-selected) and editable 23-language selector for complaint generation */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#E3E8E2]">
          <div className="space-y-1">
            <label htmlFor="fraud-state" className="block text-sm font-bold text-[#1D3A36]">
              {strings.step1Label}
            </label>
            <select
              id="fraud-state"
              value={stateCode}
              onChange={(e) => {
                const val = e.target.value as StateCode | '';
                invalidateDraft();
                setStateCode(val);
                if (val && !petitionLangExplicit) {
                  setPetitionLanguageCode(STATE_BY_CODE[val].suggestedPetitionLang);
                }
              }}
              className="w-full min-h-[52px] px-4 py-2.5 rounded-xl border border-[#D5DED6] bg-[#EEF1EC] text-[#1D3A36] text-base"
            >
              <option value="">— {strings.step1Label} —</option>
              {STATES.map((st) => (
                <option key={st.code} value={st.code}>
                  {getStateDisplayName(st.code, uiLang)} ({st.code})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="fraud-lang" className="block text-sm font-bold text-[#1D3A36]">
              {strings.petitionIn}
            </label>
            <select
              id="fraud-lang"
              value={petitionLanguageCode}
              onChange={(e) => {
                invalidateDraft();
                setPetitionLanguageCode(e.target.value as LanguageCode);
                setPetitionLangExplicit(true);
              }}
              className="w-full min-h-[52px] px-4 py-2.5 rounded-xl border border-[#D5DED6] bg-[#EEF1EC] text-[#1D3A36] text-base"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.native} — {lang.en}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="button"
          disabled={!hasAnyFact || !confirmed || !stateCode || extractBusy || generatingComplaint || !!correcting}
          onClick={() => void handleGenerateComplaint()}
          className="w-full min-h-[60px] px-6 py-3.5 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-lg hover:bg-[#e5a824] transition-colors cursor-pointer disabled:opacity-50"
        >
          {generatingComplaint ? strings.fraudGeneratingComplaint : strings.fraudGenerateComplaint}
        </button>
      </section>

      {/* Generated "What to say to 1930" script + Formal complaint text (state language + English) */}
      {complaintResult && (
        <section className="space-y-6">
          {/* Short 1930 draft script with full-width LetterListenBar ABOVE it (ephemeral) */}
          <div className="space-y-3">
            <LetterListenBar
              sourceId={`fraud-script-1930-${showEnglishComplaint ? 'en' : 'local'}`}
              text={activeScriptText}
              sourceLanguageCode={activeScriptLang}
              defaultLanguageCode={uiLang}
              strings={strings}
              label={strings.fraudScript1930Heading}
              ephemeral
            />

            <div className="bg-[#FFFEFA] border-2 border-[#1D3A36] rounded-[18px] p-6 space-y-4">
              <div className="space-y-1">
                <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#49635B]">
                  {strings.draftLabel} · {strings.draftNotice}
                </p>
                <h2 className="text-2xl font-bold text-[#1D3A36]">
                  {strings.fraudScript1930Heading}
                </h2>
              </div>

              <div
                dir={
                  !showEnglishComplaint &&
                  isRtlLanguage(complaintResult.languageCode, complaintResult.script1930Local)
                    ? 'rtl'
                    : 'ltr'
                }
                className={`text-lg sm:text-xl leading-relaxed text-[#1D3A36] ${
                  showEnglishComplaint
                    ? 'font-script-en'
                    : LANGUAGE_BY_CODE[complaintResult.languageCode].scriptClass
                }`}
              >
                <HighlightedSentences
                  sourceId={`fraud-script-1930-${showEnglishComplaint ? 'en' : 'local'}`}
                  text={activeScriptText}
                  asParagraphs
                />
              </div>

              <div className="flex flex-wrap gap-3 no-print">
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(activeScriptText).catch(() => {});
                    setCopiedScript(true);
                    window.setTimeout(() => setCopiedScript(false), 2000);
                  }}
                  className="min-h-[52px] px-5 py-2.5 rounded-xl border border-[#1D3A36] bg-[#EEF1EC] text-[#1D3A36] font-bold text-base inline-flex items-center gap-2 cursor-pointer"
                >
                  {copiedScript ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                  <span>{copiedScript ? strings.fraudScriptCopied : strings.fraudCopyScript}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Full draft complaint paper with full-width LetterListenBar ABOVE it (ephemeral) */}
          <div className="space-y-3">
            <LetterListenBar
              sourceId={`fraud-complaint-main-${showEnglishComplaint ? 'en' : 'local'}`}
              text={activeComplaintText}
              sourceLanguageCode={activeComplaintLang}
              defaultLanguageCode={uiLang}
              strings={strings}
              label={strings.fraudComplaintHeading}
              ephemeral
            />

            <article
              id="petition-paper"
              className="bg-[#FFFEFA] border-2 border-[#1D3A36] rounded-[18px] p-6 sm:p-8 space-y-5"
            >
              <div className="space-y-1 pb-3 border-b border-[#D5DED6]">
                <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#49635B]">
                  {strings.draftLabel} · {strings.draftNotice}
                </p>
                <h2 className="text-2xl font-bold text-[#1D3A36]">
                  {strings.fraudComplaintHeading}
                </h2>
              </div>

              {complaintResult.usedEnglishFallback && (
                <p className="text-sm text-[#49635B]">{strings.reminderEnglishFallbackNote}</p>
              )}

              <div
                dir={
                  !showEnglishComplaint &&
                  isRtlLanguage(complaintResult.languageCode, complaintResult.complaintLocal)
                    ? 'rtl'
                    : 'ltr'
                }
                className={`text-lg leading-relaxed text-[#1D3A36] ${
                  showEnglishComplaint
                    ? 'font-script-en'
                    : LANGUAGE_BY_CODE[complaintResult.languageCode].scriptClass
                }`}
              >
                <HighlightedSentences
                  sourceId={`fraud-complaint-main-${showEnglishComplaint ? 'en' : 'local'}`}
                  text={activeComplaintText}
                  asParagraphs
                />
              </div>
            </article>

            {/* Separate English version when primary complaint is in a regional language — WITH its own LetterListenBar */}
            {complaintResult.languageCode !== 'en-IN' && !showEnglishComplaint && (
              <div className="space-y-3 no-print">
                <LetterListenBar
                  sourceId="fraud-complaint-en-below"
                  text={complaintResult.complaintEn}
                  sourceLanguageCode="en-IN"
                  defaultLanguageCode="en-IN"
                  strings={strings}
                  label={strings.englishVersionHeading}
                  ephemeral
                />
                <div className="bg-[#FFFEFA] border border-[#D5DED6] rounded-[18px] p-5 sm:p-7 space-y-2.5">
                  <p className="text-sm font-bold uppercase tracking-wide text-[#49635B]">
                    {strings.draftLabel} · {strings.englishVersionHeading}
                  </p>
                  <div className="text-base sm:text-lg leading-relaxed text-[#1D3A36] font-script-en">
                    <HighlightedSentences
                      sourceId="fraud-complaint-en-below"
                      text={complaintResult.complaintEn}
                      asParagraphs
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Actions: Print, Copy, English toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[56px] px-5 py-3 rounded-xl bg-[#1D3A36] text-[#FFFEFA] font-bold text-lg inline-flex items-center justify-center gap-2 cursor-pointer focus-on-dark"
            >
              <Printer className="w-5 h-5" />
              <span>{strings.printLetter}</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(activeComplaintText).catch(() => {});
                setCopiedComplaint(true);
                window.setTimeout(() => setCopiedComplaint(false), 2000);
              }}
              className="min-h-[56px] px-5 py-3 rounded-xl border border-[#1D3A36] bg-[#FFFEFA] text-[#1D3A36] font-bold text-lg inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {copiedComplaint ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
              <span>
                {copiedComplaint ? strings.fraudComplaintCopied : strings.fraudCopyComplaint}
              </span>
            </button>

            {complaintResult.languageCode !== 'en-IN' && (
              <button
                type="button"
                onClick={() => setShowEnglishComplaint((prev) => !prev)}
                className="sm:col-span-2 min-h-[56px] px-5 py-3 rounded-xl border border-[#1D3A36] bg-[#FFFEFA] text-[#1D3A36] font-bold text-lg inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Languages className="w-5 h-5" />
                <span>
                  {showEnglishComplaint ? strings.viewInPetitionLang : strings.viewInEnglish}
                </span>
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
