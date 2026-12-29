import { useEffect, useState } from 'react';
import { ArrowRight, Phone } from 'lucide-react';
import {
  isRtlLanguage,
  LANGUAGE_BY_CODE,
  type ComplaintPath,
  type LanguageCode,
  type StateCode,
  type StreetSummary,
} from '../../shared/constants.ts';
import { SAMPLE_STREET_RECORD } from '../../shared/sampleStreet.ts';
import type { UIStrings } from '../../shared/uiStrings.ts';
import {
  blobToBase64,
  getErrorText,
  triageVoice,
  type TriageUnderstandResult,
} from '../lib/api.ts';
import { DangerAlertPanel } from './DangerAlertPanel.tsx';
import {
  FraudAlertIllustration,
  getLanguageEdgeColor,
  IndianStreetDuskSvg,
  MergedVoicesIllustration,
  UnsafePlaceIllustration,
} from './Illustrations.tsx';
import { ListenButton } from './SpeechControls.tsx';
import { StateTileMap } from './StateTileMap.tsx';
import { VoiceRecorder } from './VoiceRecorder.tsx';

export interface CarriedHomeVoice {
  audioBase64?: string;
  languageCode: LanguageCode;
  transcript: string;
  englishText: string;
  days?: number;
  sensitiveMasked: boolean;
}

interface HomePageProps {
  uiLang: LanguageCode;
  strings: UIStrings;
  liveVoiceReady: boolean;
  stateCounts: Record<StateCode, number>;
  streets: StreetSummary[];
  selectedState: StateCode | null;
  onSelectState: (code: StateCode | null) => void;
  onStartStreet: (stateCode?: StateCode, carriedVoice?: CarriedHomeVoice) => void;
  onStartUnsafe: (carriedVoice?: CarriedHomeVoice) => void;
  onStartFraud: (carriedVoice?: CarriedHomeVoice) => void;
  onOpenSample: () => void;
  onOpenStreet: (id: string) => void;
}

export function HomePage({
  uiLang,
  strings,
  liveVoiceReady,
  stateCounts,
  streets,
  selectedState,
  onSelectState,
  onStartStreet,
  onStartUnsafe,
  onStartFraud,
  onOpenSample,
  onOpenStreet,
}: HomePageProps) {
  const sampleCountedVoices = SAMPLE_STREET_RECORD.voices.filter((v) => v.countsInPetition);

  const [speakingLang, setSpeakingLang] = useState<LanguageCode | 'unknown'>('unknown');
  const [triageBusy, setTriageBusy] = useState(false);
  const [triageError, setTriageError] = useState<string | null>(null);
  const [triageResult, setTriageResult] = useState<{
    audioBase64: string;
    data: TriageUnderstandResult;
  } | null>(null);
  const [dangerDismissed, setDangerDismissed] = useState(false);
  const [activeSampleIdx, setActiveSampleIdx] = useState(0);

  // Cycle the 4 sample speech lines gently near the golden windows (paused if reduced-motion)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) return;
    const id = window.setInterval(() => {
      setActiveSampleIdx((prev) => (prev + 1) % sampleCountedVoices.length);
    }, 4200);
    return () => window.clearInterval(id);
  }, [sampleCountedVoices.length]);

  const handleHomeRecorded = async (wavBlob: Blob, langCode: LanguageCode | 'unknown') => {
    setTriageBusy(true);
    setTriageError(null);
    setDangerDismissed(false);
    setTriageResult(null);
    try {
      const audioBase64 = await blobToBase64(wavBlob);
      const data = await triageVoice(audioBase64, langCode);
      setTriageResult({ audioBase64, data });
    } catch (err) {
      setTriageError(getErrorText(err, uiLang, strings));
    } finally {
      setTriageBusy(false);
    }
  };

  const handleConfirmPath = (path: Exclude<ComplaintPath, 'unclear'>) => {
    const carried: CarriedHomeVoice | undefined = triageResult
      ? {
          audioBase64: triageResult.audioBase64,
          languageCode: triageResult.data.languageCode,
          transcript: triageResult.data.transcript,
          englishText: triageResult.data.englishText,
          sensitiveMasked: triageResult.data.sensitiveMasked,
        }
      : undefined;

    if (path === 'street') onStartStreet(undefined, carried);
    else if (path === 'unsafe_place') onStartUnsafe(carried);
    else onStartFraud(carried);
  };

  const pathLabel = (p: Exclude<ComplaintPath, 'unclear'>) => {
    if (p === 'street') return strings.pathStreetTitle;
    if (p === 'unsafe_place') return strings.pathUnsafeTitle;
    return strings.pathFraudTitle;
  };

  const showDangerFirst = Boolean(triageResult?.data.dangerToLife) && !dangerDismissed;
  const currentHeroSample = sampleCountedVoices[activeSampleIdx] ?? sampleCountedVoices[0];
  const currentHeroSampleLang = currentHeroSample
    ? LANGUAGE_BY_CODE[currentHeroSample.languageCode]
    : null;

  return (
    <div className="space-y-10 sm:space-y-14 min-w-0">
      {/* FULL-WIDTH CINEMATIC FOREST GRADIENT HERO (#102B27 -> #1D3A36, 28px rounded base) */}
      <section className="w-full">
        <div className="hero-forest-gradient rounded-b-[28px] text-[#FFFEFA] overflow-hidden">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-7 sm:pt-12 pb-3 text-center space-y-3 sm:space-y-4">
            <h1 className="font-bold tracking-tight leading-[1.06] text-[34px] sm:text-[52px] lg:text-[62px] break-words">
              <span className="text-[#FFFEFA]">{strings.heroHeadlinePart1}</span>{' '}
              <span className="text-[#F2B632]">{strings.heroHeadlinePart2}</span>
            </h1>

            <p className="text-lg sm:text-xl text-[#FFFEFA]/95 max-w-2xl mx-auto leading-snug">
              {strings.heroSubline}
            </p>

            {/* Cycling sample speech line from the sample street near the dusk windows */}
            {currentHeroSample && currentHeroSampleLang && (
              <div
                key={currentHeroSample.id}
                className="sample-speech-fade max-w-xl mx-auto pt-1"
                aria-live="off"
              >
                <div className="inline-flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5 bg-[#102B27]/85 border border-[#F2B632]/45 rounded-2xl px-3.5 py-2 text-start max-w-full">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D3A36] bg-[#F2B632] px-2 py-0.5 rounded shrink-0 self-start sm:self-center">
                    {strings.sampleBadge} · {currentHeroSampleLang.native}
                  </span>
                  <span
                    dir="ltr"
                    className={`text-sm sm:text-base text-[#FFFEFA] font-medium truncate sm:whitespace-normal ${currentHeroSampleLang.scriptClass}`}
                  >
                    “{currentHeroSample.transcript}”
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Bespoke layered SVG Indian street at dusk with voice trails converging into mic */}
          <div className="max-w-6xl mx-auto pt-1 pb-6 sm:pb-8">
            <IndianStreetDuskSvg />
          </div>
        </div>

        {/* Overlapped working marigold mic (112px mobile / 132px desktop, white rim) + triage result */}
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          {showDangerFirst && triageResult ? (
            <div className="pt-6">
              <DangerAlertPanel
                uiLang={uiLang}
                strings={strings}
                languageCode={triageResult.data.languageCode}
                onContinue={() => setDangerDismissed(true)}
              />
            </div>
          ) : triageResult ? (
            <div className="mt-6 bg-[#FFFEFA] border-2 border-[#1D3A36] rounded-[18px] p-5 sm:p-6 space-y-5 shadow-sm">
              {triageResult.data.sensitiveMasked && (
                <div className="p-4 rounded-xl bg-[#B83232] text-[#FFFEFA] space-y-2">
                  <p className="text-lg font-bold">{strings.fraudSensitiveWarningTitle}</p>
                  <p className="text-base">{strings.fraudSensitiveWarningBody}</p>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[#49635B]">
                    {strings.heardOriginal} ({LANGUAGE_BY_CODE[triageResult.data.languageCode].native})
                  </p>
                  <ListenButton
                    sourceId="home-triage-original"
                    text={triageResult.data.transcript}
                    languageCode={triageResult.data.languageCode}
                    strings={strings}
                    ephemeral
                    variant="subtle"
                  />
                </div>
                <p
                  dir={
                    isRtlLanguage(triageResult.data.languageCode, triageResult.data.transcript)
                      ? 'rtl'
                      : 'ltr'
                  }
                  className={`text-2xl font-bold text-[#1D3A36] leading-relaxed break-words ${
                    LANGUAGE_BY_CODE[triageResult.data.languageCode].scriptClass
                  }`}
                >
                  {triageResult.data.transcript
                    .trim()
                    .split(/\s+/)
                    .map((word, idx) => (
                      <span
                        key={idx}
                        className="word-reveal me-1.5"
                        style={{ ['--word-idx' as string]: Math.min(idx, 35) }}
                      >
                        {word}
                      </span>
                    ))}
                </p>
                {triageResult.data.languageCode !== 'en-IN' && triageResult.data.englishText && (
                  <div className="flex flex-wrap items-start justify-between gap-2 pt-1">
                    <p className="text-[17px] text-[#49635B] font-script-en flex-1 min-w-[200px]">
                      {triageResult.data.englishText}
                    </p>
                    <ListenButton
                      sourceId="home-triage-english"
                      text={triageResult.data.englishText}
                      languageCode="en-IN"
                      strings={strings}
                      ephemeral
                      variant="subtle"
                    />
                  </div>
                )}
              </div>

              {triageResult.data.suggestedPath !== 'unclear' ? (
                <div className="space-y-3 pt-4 border-t border-[#D5DED6]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-base font-semibold text-[#49635B]">
                      {strings.triageSuggestedHeading}{' '}
                      <strong className="text-[#1D3A36] text-lg">
                        {pathLabel(triageResult.data.suggestedPath)}
                      </strong>
                    </p>
                    <ListenButton
                      sourceId="home-triage-suggestion"
                      text={`${strings.triageSuggestedHeading} ${pathLabel(
                        triageResult.data.suggestedPath
                      )}. ${strings.triageConfirmNote}`}
                      languageCode={uiLang}
                      strings={strings}
                      variant="subtle"
                    />
                  </div>
                  <p className="text-sm sm:text-base text-[#49635B]">{strings.triageConfirmNote}</p>

                  <button
                    type="button"
                    onClick={() =>
                      handleConfirmPath(
                        triageResult.data.suggestedPath as Exclude<ComplaintPath, 'unclear'>
                      )
                    }
                    className="w-full min-h-[56px] px-6 py-3.5 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-lg flex items-center justify-center gap-2 hover:bg-[#e5a824] transition-colors cursor-pointer"
                  >
                    <span>
                      {strings.confirmThisPath}: {pathLabel(triageResult.data.suggestedPath)}
                    </span>
                    <ArrowRight className="w-5 h-5 shrink-0" />
                  </button>

                  <div className="pt-2 space-y-2">
                    <p className="text-sm font-semibold text-[#49635B]">
                      {strings.chooseDifferentPath}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {(['street', 'unsafe_place', 'cyber_fraud'] as const)
                        .filter((p) => p !== triageResult.data.suggestedPath)
                        .map((alt) => (
                          <button
                            key={alt}
                            type="button"
                            onClick={() => handleConfirmPath(alt)}
                            className="min-h-[52px] px-4 py-3 rounded-xl border border-[#1D3A36] bg-[#EEF1EC] text-[#1D3A36] font-semibold text-base hover:bg-[#e2e7df] cursor-pointer text-start"
                          >
                            {pathLabel(alt)}
                          </button>
                        ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 pt-4 border-t border-[#D5DED6]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-lg font-bold text-[#1D3A36]">
                      {strings.triageUnclearHeading}
                    </p>
                    <ListenButton
                      sourceId="home-triage-unclear"
                      text={`${strings.triageUnclearHeading}. ${strings.triageConfirmNote}`}
                      languageCode={uiLang}
                      strings={strings}
                      variant="subtle"
                    />
                  </div>
                  <p className="text-sm sm:text-base text-[#49635B]">{strings.triageConfirmNote}</p>
                  <div className="grid grid-cols-1 gap-2.5">
                    {(['street', 'unsafe_place', 'cyber_fraud'] as const).map((choice) => (
                      <button
                        key={choice}
                        type="button"
                        onClick={() => handleConfirmPath(choice)}
                        className="min-h-[56px] px-5 py-3 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-lg hover:bg-[#e5a824] cursor-pointer text-start flex items-center justify-between gap-2"
                      >
                        <span>{pathLabel(choice)}</span>
                        <ArrowRight className="w-5 h-5 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-[#D5DED6] flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href="tel:112"
                    className="min-h-[48px] px-3.5 py-2 rounded-xl bg-[#B83232] text-[#FFFEFA] font-bold text-sm inline-flex items-center gap-1.5 hover:bg-[#992626] focus-on-dark"
                  >
                    <Phone className="w-4 h-4 shrink-0" />
                    <span>{strings.call112Now}</span>
                  </a>
                  <a
                    href="tel:181"
                    className="min-h-[48px] px-3.5 py-2 rounded-xl border-2 border-[#B83232] bg-[#FFFEFA] text-[#B83232] font-bold text-sm inline-flex items-center gap-1.5 hover:bg-[#fdf2f2]"
                  >
                    <Phone className="w-4 h-4 shrink-0" />
                    <span>{strings.call181Now}</span>
                  </a>
                  {triageResult.data.suggestedPath === 'cyber_fraud' && (
                    <a
                      href="tel:1930"
                      className="min-h-[48px] px-3.5 py-2 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-sm inline-flex items-center gap-1.5 hover:bg-[#e5a824]"
                    >
                      <Phone className="w-4 h-4 shrink-0" />
                      <span>{strings.call1930Now}</span>
                    </a>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setTriageResult(null);
                    setTriageError(null);
                    setDangerDismissed(false);
                  }}
                  className="min-h-[48px] px-4 py-2 rounded-lg text-base font-semibold text-[#49635B] hover:text-[#1D3A36] underline cursor-pointer"
                >
                  {strings.speakAgain}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <VoiceRecorder
                uiLang={uiLang}
                strings={strings}
                liveVoiceReady={liveVoiceReady}
                selectedLanguage={speakingLang}
                onSelectLanguage={setSpeakingLang}
                onRecorded={(blob, lang) => void handleHomeRecorded(blob, lang)}
                busy={triageBusy}
                primaryButtonLabel={strings.speakYourProblem}
                compactLanguages
                heroOverlapMode
                offlineMode="indexeddb"
                offlineScope="home_triage"
                onOpenSample={onOpenSample}
              />
              {triageError && (
                <div
                  role="alert"
                  className="max-w-2xl mx-auto rounded-xl bg-[#FFFEFA] border-2 border-[#B83232] text-[#B83232] px-4 py-3 text-base font-semibold flex flex-wrap items-center justify-between gap-2"
                >
                  <span>{triageError}</span>
                  <ListenButton
                    sourceId="home-triage-error"
                    text={triageError}
                    languageCode={uiLang}
                    strings={strings}
                    variant="subtle"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* MAIN CONTENT BELOW HERO (16px mobile gutters) */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-12 sm:space-y-16 min-w-0">
        {/* THREE DISTINCT ILLUSTRATED PATH CARDS (Zero nested interactive controls!) */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#49635B]">
              {strings.orPickPath}
            </h2>
            <ListenButton
              sourceId="home-paths-overview"
              text={`${strings.orPickPath}. ${strings.pathStreetTitle}: ${strings.pathStreetShort} ${strings.pathUnsafeTitle}: ${strings.pathUnsafeShort} ${strings.pathFraudTitle}: ${strings.pathFraudShort}`}
              languageCode={uiLang}
              strings={strings}
              variant="subtle"
            />
          </div>

          {/* Featured Large Top Card: My Street */}
          <div className="paper-card rounded-[20px] p-5 sm:p-7 border-2 border-[#1D3A36]/20 hover:border-[#1D3A36] transition-colors">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="flex items-start gap-4 min-w-0 flex-1">
                <MergedVoicesIllustration className="w-20 h-16 sm:w-24 sm:h-[72px] shrink-0" />
                <div className="min-w-0 space-y-1.5">
                  <h3 className="text-2xl sm:text-3xl font-bold text-[#1D3A36] leading-tight">
                    {strings.pathStreetTitle}
                  </h3>
                  <p className="text-base sm:text-lg text-[#49635B] leading-snug max-w-xl">
                    {strings.pathStreetShort}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap sm:flex-col items-stretch sm:items-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onStartStreet()}
                  className="flex-1 sm:flex-none min-h-[52px] px-6 py-3 rounded-xl bg-[#1D3A36] text-[#FFFEFA] font-bold text-lg inline-flex items-center justify-center gap-2 hover:bg-[#152c29] transition-colors cursor-pointer focus-on-dark"
                >
                  <span>{strings.pathStreetTitle}</span>
                  <ArrowRight className="w-5 h-5 shrink-0" />
                </button>
                <ListenButton
                  sourceId="home-path-street"
                  text={`${strings.pathStreetTitle}. ${strings.pathStreetShort}`}
                  languageCode={uiLang}
                  strings={strings}
                  label={strings.pathStreetTitle}
                  variant="subtle"
                />
              </div>
            </div>
          </div>

          {/* Side-by-Side Secondary Path Cards (stacked below 480px) */}
          <div className="grid grid-cols-1 min-[480px]:grid-cols-2 gap-4">
            {/* Path 2: An unsafe place */}
            <div className="paper-card rounded-[18px] p-5 flex flex-col justify-between gap-4 hover:border-[#1D3A36] transition-colors">
              <div className="flex items-start gap-3.5">
                <UnsafePlaceIllustration className="w-14 h-14 shrink-0" />
                <div className="min-w-0 space-y-1">
                  <h3 className="text-xl font-bold text-[#1D3A36] leading-snug">
                    {strings.pathUnsafeTitle}
                  </h3>
                  <p className="text-base text-[#49635B] leading-snug">
                    {strings.pathUnsafeShort}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#D5DED6]">
                <ListenButton
                  sourceId="home-path-unsafe"
                  text={`${strings.pathUnsafeTitle}. ${strings.pathUnsafeShort}`}
                  languageCode={uiLang}
                  strings={strings}
                  label={strings.pathUnsafeTitle}
                  variant="subtle"
                />
                <button
                  type="button"
                  onClick={() => onStartUnsafe()}
                  className="min-h-[48px] px-4 py-2 rounded-xl bg-[#1D3A36] text-[#FFFEFA] font-bold text-base inline-flex items-center gap-1.5 hover:bg-[#152c29] cursor-pointer focus-on-dark"
                >
                  <span>{strings.nextStep}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </div>

            {/* Path 3: I lost money to fraud */}
            <div className="paper-card rounded-[18px] p-5 flex flex-col justify-between gap-4 hover:border-[#1D3A36] transition-colors">
              <div className="flex items-start gap-3.5">
                <FraudAlertIllustration className="w-14 h-14 shrink-0" />
                <div className="min-w-0 space-y-1">
                  <h3 className="text-xl font-bold text-[#1D3A36] leading-snug">
                    {strings.pathFraudTitle}
                  </h3>
                  <p className="text-base text-[#49635B] leading-snug">
                    {strings.pathFraudShort}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#D5DED6]">
                <ListenButton
                  sourceId="home-path-fraud"
                  text={`${strings.pathFraudTitle}. ${strings.pathFraudShort}`}
                  languageCode={uiLang}
                  strings={strings}
                  label={strings.pathFraudTitle}
                  variant="subtle"
                />
                <button
                  type="button"
                  onClick={() => onStartFraud()}
                  className="min-h-[48px] px-4 py-2 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-base inline-flex items-center gap-1.5 hover:bg-[#e5a824] cursor-pointer"
                >
                  <span>{strings.nextStep}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </div>
          </div>

          {/* Slim immediate emergency helplines row: 112, 181, 1930 */}
          <div className="paper-card rounded-[18px] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-bold uppercase tracking-wide text-[#49635B]">
              {strings.helplinesRowLabel}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href="tel:112"
                className="min-h-[48px] px-4 py-2 rounded-xl bg-[#B83232] text-[#FFFEFA] font-bold text-base inline-flex items-center gap-1.5 hover:bg-[#992626] focus-on-dark"
              >
                <Phone className="w-4 h-4 shrink-0" />
                <span>112</span>
              </a>
              <a
                href="tel:181"
                className="min-h-[48px] px-4 py-2 rounded-xl bg-[#B83232] text-[#FFFEFA] font-bold text-base inline-flex items-center gap-1.5 hover:bg-[#992626] focus-on-dark"
              >
                <Phone className="w-4 h-4 shrink-0" />
                <span>181</span>
              </a>
              <a
                href="tel:1930"
                className="min-h-[48px] px-4 py-2 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-base inline-flex items-center gap-1.5 hover:bg-[#e5a824]"
              >
                <Phone className="w-4 h-4 shrink-0" />
                <span>1930</span>
              </a>
            </div>
          </div>

          {/* Disclosure / caveat preserved cleanly with Listen control */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-base text-[#49635B]">
            <p className="flex-1 min-w-[220px]">{strings.notSentNote}</p>
            <ListenButton
              sourceId="home-disclosure"
              text={strings.notSentNote}
              languageCode={uiLang}
              strings={strings}
              variant="subtle"
            />
          </div>
        </section>

        {/* SAMPLE STREET PREVIEW CARD */}
        <section className="paper-card rounded-[20px] p-5 sm:p-7 space-y-5 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="inline-block text-xs font-bold uppercase tracking-wider bg-[#F2B632] text-[#1D3A36] px-2.5 py-1 rounded-md">
                {strings.sampleLabel}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#1D3A36] break-words pt-1">
                {strings.samplePreviewTitle}
              </h2>
              <p className="text-base text-[#49635B] tabular-nums">
                4 {strings.peopleLabel} · 4 {strings.languagesLabel} · 8–9 {strings.daysLabel}
              </p>
            </div>
            <ListenButton
              sourceId="home-sample-card"
              text={`${strings.sampleLabel}. ${strings.samplePreviewTitle}. ${strings.samplePreviewDesc}`}
              languageCode={uiLang}
              strings={strings}
              label={strings.samplePreviewTitle}
              variant="subtle"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {sampleCountedVoices.map((v) => {
              const lang = LANGUAGE_BY_CODE[v.languageCode];
              const edge = getLanguageEdgeColor(v.languageCode);
              return (
                <div
                  key={v.id}
                  dir="ltr"
                  className="bg-[#EEF1EC] rounded-[14px] p-3.5 space-y-2"
                  style={{ borderInlineStart: `4px solid ${edge}` }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-sm font-bold text-[#1D3A36] ${lang.scriptClass}`}>
                      {lang.native}
                    </span>
                    <ListenButton
                      sourceId={`home-sample-v-${v.id}`}
                      text={v.transcript}
                      languageCode={v.languageCode}
                      strings={strings}
                      label={lang.native}
                      variant="paper"
                    />
                  </div>
                  <p className={`text-lg font-semibold text-[#1D3A36] leading-snug ${lang.scriptClass}`}>
                    {v.transcript}
                  </p>
                  <p className="text-sm text-[#49635B] font-script-en">{v.en}</p>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onOpenSample}
            className="w-full sm:w-auto min-h-[56px] px-7 py-3 rounded-xl bg-[#1D3A36] text-[#FFFEFA] font-bold text-lg inline-flex items-center justify-center gap-2 hover:bg-[#152c29] transition-colors cursor-pointer focus-on-dark"
          >
            <span>{strings.openSample}</span>
            <ArrowRight className="w-5 h-5 shrink-0" />
          </button>
        </section>

        {/* All-India 36-tile positional grid (28 states + 8 union territories) */}
        <StateTileMap
          uiLang={uiLang}
          strings={strings}
          stateCounts={stateCounts}
          streets={streets}
          selectedState={selectedState}
          onSelectState={onSelectState}
          onOpenStreet={onOpenStreet}
          onStartInState={(code) => onStartStreet(code)}
        />
      </div>
    </div>
  );
}
