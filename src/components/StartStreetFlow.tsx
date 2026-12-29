import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Mic, Square } from 'lucide-react';
import {
  LANGUAGE_BY_CODE,
  LANGUAGES,
  STATE_BY_CODE,
  STATES,
  type DuplicateStreetMatch,
  type LanguageCode,
  type StateCode,
} from '../../shared/constants.ts';
import type { UIStrings } from '../../shared/uiStrings.ts';
import {
  addVoiceToStreet,
  base64ToWavBlob,
  checkVoiceForExistingStreet,
  createStreet,
  getErrorText,
  saveVoiceOwnerSecret,
  transcribePlaceVoice,
  understandCarriedTextAsFirstVoice,
  understandFirstVoice,
  type UnderstandFirstResult,
} from '../lib/api.ts';
import { startWavRecording, type WavRecorderSession } from '../lib/audio.ts';
import { ensureAllRareScriptFonts } from '../lib/fonts.ts';
import { getStateDisplayName } from '../lib/i18n.ts';
import { stopAllAppSpeech } from '../lib/speechContext.tsx';
import { ConfirmVoice } from './ConfirmVoice.tsx';
import { DangerAlertPanel } from './DangerAlertPanel.tsx';
import type { CarriedHomeVoice } from './HomePage.tsx';
import { ListenButton } from './SpeechControls.tsx';
import { VoiceRecorder } from './VoiceRecorder.tsx';

interface StartStreetFlowProps {
  uiLang: LanguageCode;
  strings: UIStrings;
  liveVoiceReady: boolean;
  initialState?: StateCode | null;
  initialStreetName?: string;
  initialTownName?: string;
  carriedVoice?: CarriedHomeVoice | null;
  onCancel: () => void;
  onCreated: (streetId: string) => void;
  onOpenSample: () => void;
}

export function StartStreetFlow({
  uiLang,
  strings,
  liveVoiceReady,
  initialState = null,
  initialStreetName = '',
  initialTownName = '',
  carriedVoice = null,
  onCancel,
  onCreated,
  onOpenSample,
}: StartStreetFlowProps) {
  const [step, setStep] = useState<1 | 2 | 3>(() => {
    if (initialState && initialStreetName.trim() && initialTownName.trim() && carriedVoice) {
      return 3;
    }
    return initialState ? 2 : 1;
  });
  const [stateCode, setStateCode] = useState<StateCode | null>(initialState);
  const [petitionLanguageCode, setPetitionLanguageCode] = useState<LanguageCode>(() =>
    initialState ? STATE_BY_CODE[initialState].suggestedPetitionLang : 'en-IN'
  );
  const [stateFilter, setStateFilter] = useState('');
  const [streetName, setStreetName] = useState(initialStreetName);
  const [townName, setTownName] = useState(initialTownName);
  const [selectedLang, setSelectedLang] = useState<LanguageCode | 'unknown'>('unknown');

  // Place-field voice dictation state
  const [dictatingField, setDictatingField] = useState<'street' | 'town' | null>(null);
  const [dictatingBusy, setDictatingBusy] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const placeSessionRef = useRef<WavRecorderSession | null>(null);
  const placeTimerRef = useRef<number | null>(null);

  // Problem voice understanding + danger gate + duplicate street check + confirmation
  const [understandingBusy, setUnderstandingBusy] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [understood, setUnderstood] = useState<UnderstandFirstResult | null>(null);
  const [dangerDismissed, setDangerDismissed] = useState(false);
  const [duplicateIgnored, setDuplicateIgnored] = useState(false);
  const [checkingExisting, setCheckingExisting] = useState(false);
  const [joiningExisting, setJoiningExisting] = useState<{
    match: DuplicateStreetMatch;
    matchStatus: 'same' | 'different' | 'ask';
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const carriedConsumedRef = useRef(false);

  useEffect(() => {
    if (step === 2 || step === 3) {
      ensureAllRareScriptFonts();
    }
  }, [step]);

  // If the user already spoke on Home OR carried a kept-out voice from another street, run Step 3 automatically without re-speaking
  useEffect(() => {
    if (
      step === 3 &&
      carriedVoice &&
      !carriedConsumedRef.current &&
      !understood &&
      !understandingBusy
    ) {
      carriedConsumedRef.current = true;
      if (carriedVoice.audioBase64) {
        const wavBlob = base64ToWavBlob(carriedVoice.audioBase64);
        void handleProblemRecorded(wavBlob, carriedVoice.languageCode);
      } else {
        setUnderstandingBusy(true);
        setVoiceError(null);
        void understandCarriedTextAsFirstVoice({
          languageCode: carriedVoice.languageCode,
          transcript: carriedVoice.transcript,
          en: carriedVoice.englishText,
          days: carriedVoice.days,
          stateCode: stateCode ?? undefined,
          streetName: streetName.trim() || undefined,
          townName: townName.trim() || undefined,
        })
          .then((res) => {
            setUnderstood(res);
          })
          .catch((err) => {
            setVoiceError(getErrorText(err, uiLang, strings));
          })
          .finally(() => {
            setUnderstandingBusy(false);
          });
      }
    }
  }, [step, carriedVoice, understood, understandingBusy, stateCode, streetName, townName, uiLang, strings]);

  useEffect(() => {
    return () => {
      if (placeTimerRef.current !== null) window.clearTimeout(placeTimerRef.current);
      placeSessionRef.current?.cancel();
    };
  }, []);

  const filteredStates = useMemo(() => {
    const q = stateFilter.trim().toLowerCase();
    if (!q) return STATES;
    return STATES.filter(
      (st) =>
        st.nameEn.toLowerCase().includes(q) ||
        st.nameTa.toLowerCase().includes(q) ||
        st.code.toLowerCase().includes(q)
    );
  }, [stateFilter]);

  const onlyStates = filteredStates.filter((s) => s.kind === 'state');
  const onlyUts = filteredStates.filter((s) => s.kind === 'ut');

  const resetUnderstoodState = () => {
    setUnderstood(null);
    setDangerDismissed(false);
    setDuplicateIgnored(false);
    setJoiningExisting(null);
    setVoiceError(null);
  };

  const stopPlaceDictation = async (target: 'street' | 'town') => {
    if (placeTimerRef.current !== null) {
      window.clearTimeout(placeTimerRef.current);
      placeTimerRef.current = null;
    }
    const session = placeSessionRef.current;
    placeSessionRef.current = null;
    setDictatingField(null);
    if (!session) return;

    setDictatingBusy(true);
    setFieldError(null);
    try {
      const wav = await session.stop();
      const langHint: LanguageCode | 'unknown' = petitionLanguageCode || 'unknown';
      const result = await transcribePlaceVoice(wav, langHint);
      if (target === 'street') setStreetName(result.transcript);
      else setTownName(result.transcript);
    } catch (err) {
      setFieldError(getErrorText(err, uiLang, strings));
    } finally {
      setDictatingBusy(false);
    }
  };

  const togglePlaceDictation = async (target: 'street' | 'town') => {
    if (dictatingField === target) {
      await stopPlaceDictation(target);
      return;
    }
    if (dictatingField || dictatingBusy) return;

    if (!liveVoiceReady) {
      setFieldError(strings.liveVoiceNotConnected);
      return;
    }

    stopAllAppSpeech();
    setFieldError(null);
    try {
      const session = await startWavRecording(() => {});
      placeSessionRef.current = session;
      setDictatingField(target);
      placeTimerRef.current = window.setTimeout(() => {
        void stopPlaceDictation(target);
      }, 10_000);
    } catch {
      setFieldError(strings.micDenied);
    }
  };

  const handleProblemRecorded = async (wavBlob: Blob, langCode: LanguageCode | 'unknown') => {
    setUnderstandingBusy(true);
    setVoiceError(null);
    setDangerDismissed(false);
    setDuplicateIgnored(false);
    setJoiningExisting(null);
    try {
      const res = await understandFirstVoice(
        wavBlob,
        langCode,
        stateCode
          ? {
              stateCode,
              streetName: streetName.trim(),
              townName: townName.trim(),
            }
          : undefined
      );
      setUnderstood(res);
      if (res.needsRetry && !res.dangerToLife) {
        setVoiceError(
          res.reason
            ? uiLang === 'ta-IN'
              ? res.reason.ta
              : res.reason.en
            : strings.recordingTooShort
        );
        setUnderstood(null);
      }
    } catch (err) {
      setVoiceError(getErrorText(err, uiLang, strings));
    } finally {
      setUnderstandingBusy(false);
    }
  };

  const handleSelectExistingStreet = async (match: DuplicateStreetMatch) => {
    if (!understood) return;
    setCheckingExisting(true);
    setVoiceError(null);
    try {
      const { matchStatus } = await checkVoiceForExistingStreet(match.id, understood.en);
      setJoiningExisting({ match, matchStatus });
    } catch (err) {
      setVoiceError(getErrorText(err, uiLang, strings));
    } finally {
      setCheckingExisting(false);
    }
  };

  const handleConfirmAndSave = async (countsInPetition: boolean) => {
    if (!understood) return;
    setSaving(true);
    setVoiceError(null);

    try {
      if (joiningExisting) {
        const res = await addVoiceToStreet(joiningExisting.match.id, {
          languageCode: understood.languageCode,
          transcript: understood.transcript,
          en: understood.en,
          days: understood.days,
          countsInPetition,
        });
        saveVoiceOwnerSecret(res.voiceId, res.ownerSecret);
        onCreated(res.street.id);
        return;
      }

      if (!stateCode || !understood.problemType) return;
      const res = await createStreet({
        stateCode,
        petitionLanguageCode,
        streetName: streetName.trim(),
        townName: townName.trim(),
        streetNameEn: understood.streetNameEn,
        townNameEn: understood.townNameEn,
        problemType: understood.problemType,
        voice: {
          languageCode: understood.languageCode,
          transcript: understood.transcript,
          en: understood.en,
          days: understood.days,
        },
      });
      saveVoiceOwnerSecret(res.voiceId, res.ownerSecret);
      onCreated(res.street.id);
    } catch (err) {
      setVoiceError(getErrorText(err, uiLang, strings));
      setSaving(false);
    }
  };

  const showDangerPanel = Boolean(understood?.dangerToLife && !dangerDismissed);
  const matchingStreets = understood?.matchingStreets ?? [];
  const showDuplicateChoice =
    Boolean(understood && !understood.needsRetry && !showDangerPanel) &&
    matchingStreets.length > 0 &&
    !duplicateIgnored &&
    !joiningExisting;

  const chosenStateInfo = stateCode ? STATE_BY_CODE[stateCode] : null;
  const chosenPetitionLangInfo = LANGUAGE_BY_CODE[petitionLanguageCode];

  const stepHelpSpeech =
    step === 1
      ? `${strings.startTitle}. ${strings.step1Label}. ${strings.searchStatePlaceholder}.`
      : step === 2
      ? `${strings.step2Label}. ${strings.streetNameLabel}. ${strings.townNameLabel}. ${strings.petitionLanguageLabel}. ${strings.petitionLanguageHint}`
      : `${strings.step3Label}. ${strings.pickLanguage}. ${strings.pressToSpeak}.`;

  return (
    <div className="max-w-3xl mx-auto space-y-8 min-w-0">
      <div className="space-y-3">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[48px] inline-flex items-center gap-2 text-base font-bold text-[#1D3A36] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>{strings.backHome}</span>
        </button>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <h1 className="text-[clamp(1.6rem,5vw,2.5rem)] font-bold text-[#1D3A36] break-words">
              {strings.startTitle}
            </h1>

            <p className="text-base text-[#49635B] tabular-nums">
              <span className={step === 1 ? 'font-bold text-[#1D3A36]' : ''}>
                {strings.step1Label}
              </span>
              {' · '}
              <span className={step === 2 ? 'font-bold text-[#1D3A36]' : ''}>
                {strings.step2Label}
              </span>
              {' · '}
              <span className={step === 3 ? 'font-bold text-[#1D3A36]' : ''}>
                {strings.step3Label}
              </span>
            </p>
          </div>

          <ListenButton
            sourceId={`start-street-step-${step}`}
            text={stepHelpSpeech}
            languageCode={uiLang}
            sourceLanguageCode={uiLang}
            strings={strings}
            variant="paper"
          />
        </div>
      </div>

      {/* STEP 1: Choose from all 28 states and 8 union territories */}
      {step === 1 && (
        <div className="space-y-5">
          <input
            type="search"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            placeholder={strings.searchStatePlaceholder}
            aria-label={strings.searchStatePlaceholder}
            className="w-full min-h-[56px] px-4 py-3 rounded-xl border border-[#D5DED6] bg-[#FFFEFA] text-[#1D3A36] text-lg placeholder:text-[#49635B]"
          />

          {onlyStates.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-sm font-bold uppercase tracking-wide text-[#49635B]">
                {strings.statesLabel} ({onlyStates.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {onlyStates.map((st) => {
                  const pLang = LANGUAGE_BY_CODE[st.suggestedPetitionLang];
                  const selected = stateCode === st.code;
                  return (
                    <button
                      key={st.code}
                      type="button"
                      onClick={() => {
                        setStateCode(st.code);
                        setPetitionLanguageCode(st.suggestedPetitionLang);
                        setStep(2);
                      }}
                      className={`min-h-[72px] p-4 rounded-xl border text-start transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#1D3A36] text-[#FFFEFA] border-[#1D3A36] focus-on-dark'
                          : 'bg-[#FFFEFA] text-[#1D3A36] border-[#D5DED6] hover:border-[#1D3A36]'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-lg font-bold break-words">
                          {getStateDisplayName(st.code, uiLang)}
                        </p>
                        <span
                          className={`text-xs font-bold shrink-0 font-script-en ${
                            selected ? 'text-[#F2B632]' : 'text-[#49635B]'
                          }`}
                        >
                          {st.code}
                        </span>
                      </div>
                      <p className={`text-sm mt-1 ${selected ? 'text-[#D6E1DC]' : 'text-[#49635B]'}`}>
                        {strings.petitionIn}:{' '}
                        <span className={pLang.scriptClass}>{pLang.native}</span>
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {onlyUts.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-sm font-bold uppercase tracking-wide text-[#49635B]">
                {strings.unionTerritoriesLabel} ({onlyUts.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {onlyUts.map((st) => {
                  const pLang = LANGUAGE_BY_CODE[st.suggestedPetitionLang];
                  const selected = stateCode === st.code;
                  return (
                    <button
                      key={st.code}
                      type="button"
                      onClick={() => {
                        setStateCode(st.code);
                        setPetitionLanguageCode(st.suggestedPetitionLang);
                        setStep(2);
                      }}
                      className={`min-h-[72px] p-4 rounded-xl border text-start transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#1D3A36] text-[#FFFEFA] border-[#1D3A36] focus-on-dark'
                          : 'bg-[#FFFEFA] text-[#1D3A36] border-[#D5DED6] hover:border-[#1D3A36]'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-lg font-bold break-words">
                          {getStateDisplayName(st.code, uiLang)}
                        </p>
                        <span
                          className={`text-xs font-bold shrink-0 font-script-en ${
                            selected ? 'text-[#F2B632]' : 'text-[#49635B]'
                          }`}
                        >
                          {st.code}
                        </span>
                      </div>
                      <p className={`text-sm mt-1 ${selected ? 'text-[#D6E1DC]' : 'text-[#49635B]'}`}>
                        {strings.petitionIn}:{' '}
                        <span className={pLang.scriptClass}>{pLang.native}</span>
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* STEP 2: Street, Town, and editable Petition Language (any of the 23) */}
      {step === 2 && (
        <div className="bg-[#FFFEFA] border border-[#D5DED6] rounded-[18px] p-5 sm:p-6 space-y-6">
          {chosenStateInfo && (
            <p className="text-base font-semibold text-[#49635B]">
              {getStateDisplayName(chosenStateInfo.code, uiLang)} ({chosenStateInfo.code})
            </p>
          )}

          <div className="space-y-2">
            <label htmlFor="street-name-input" className="block text-lg font-bold text-[#1D3A36]">
              {strings.streetNameLabel}
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="street-name-input"
                type="text"
                value={streetName}
                onChange={(e) => setStreetName(e.target.value)}
                placeholder={strings.streetNamePlaceholder}
                maxLength={100}
                className="flex-1 min-h-[56px] px-4 py-3 rounded-xl border border-[#D5DED6] bg-[#EEF1EC] text-[#1D3A36] text-lg placeholder:text-[#49635B]"
              />
              <button
                type="button"
                disabled={dictatingBusy}
                onClick={() => void togglePlaceDictation('street')}
                className={`min-h-[56px] px-5 py-3 rounded-xl font-bold text-base flex items-center justify-center gap-2 shrink-0 cursor-pointer transition-colors focus-on-dark ${
                  dictatingField === 'street'
                    ? 'bg-[#B83232] text-[#FFFEFA]'
                    : 'bg-[#1D3A36] text-[#FFFEFA] hover:bg-[#152c29]'
                }`}
              >
                {dictatingField === 'street' ? (
                  <>
                    <Square className="w-4 h-4 fill-current" />
                    <span>{strings.stopSpeaking}</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-5 h-5" />
                    <span>{strings.speakToFill}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="town-name-input" className="block text-lg font-bold text-[#1D3A36]">
              {strings.townNameLabel}
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="town-name-input"
                type="text"
                value={townName}
                onChange={(e) => setTownName(e.target.value)}
                placeholder={strings.townNamePlaceholder}
                maxLength={100}
                className="flex-1 min-h-[56px] px-4 py-3 rounded-xl border border-[#D5DED6] bg-[#EEF1EC] text-[#1D3A36] text-lg placeholder:text-[#49635B]"
              />
              <button
                type="button"
                disabled={dictatingBusy}
                onClick={() => void togglePlaceDictation('town')}
                className={`min-h-[56px] px-5 py-3 rounded-xl font-bold text-base flex items-center justify-center gap-2 shrink-0 cursor-pointer transition-colors focus-on-dark ${
                  dictatingField === 'town'
                    ? 'bg-[#B83232] text-[#FFFEFA]'
                    : 'bg-[#1D3A36] text-[#FFFEFA] hover:bg-[#152c29]'
                }`}
              >
                {dictatingField === 'town' ? (
                  <>
                    <Square className="w-4 h-4 fill-current" />
                    <span>{strings.stopSpeaking}</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-5 h-5" />
                    <span>{strings.speakToFill}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Editable Petition Language field (any of the 23 languages) */}
          <div className="space-y-2 pt-2 border-t border-[#E3E8E2]">
            <label htmlFor="petition-lang-select" className="block text-lg font-bold text-[#1D3A36]">
              {strings.petitionLanguageLabel}
            </label>
            <p className="text-base text-[#49635B]">{strings.petitionLanguageHint}</p>
            <select
              id="petition-lang-select"
              value={petitionLanguageCode}
              onChange={(e) => setPetitionLanguageCode(e.target.value as LanguageCode)}
              className="w-full min-h-[56px] px-4 py-3 rounded-xl border border-[#D5DED6] bg-[#EEF1EC] text-[#1D3A36] text-lg font-semibold cursor-pointer"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.native} — {lang.en}
                </option>
              ))}
            </select>
          </div>

          {fieldError && (
            <p role="alert" className="text-base font-semibold text-[#B83232]">
              {fieldError}
            </p>
          )}

          <div className="flex flex-wrap justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="min-h-[56px] px-6 py-3 rounded-xl border border-[#1D3A36] bg-[#FFFEFA] text-[#1D3A36] font-bold text-lg hover:bg-[#EEF1EC] cursor-pointer"
            >
              {strings.prevStep}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!streetName.trim() || !townName.trim()) {
                  setFieldError(strings.fillStreetAndTown);
                  return;
                }
                setFieldError(null);
                setStep(3);
              }}
              className="min-h-[56px] px-7 py-3 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-lg hover:bg-[#e5a824] cursor-pointer"
            >
              {strings.nextStep}
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Speak the problem */}
      {step === 3 && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#D5DED6]">
            <div className="min-w-0">
              <p className="text-lg font-bold text-[#1D3A36] break-words">
                {joiningExisting
                  ? `${joiningExisting.match.streetName}, ${joiningExisting.match.townName}`
                  : `${streetName}, ${townName}`}
              </p>
              {!joiningExisting && (
                <p className="text-sm text-[#49635B]">
                  {strings.petitionLanguageLabel}:{' '}
                  <span
                    className={`font-semibold text-[#1D3A36] ${chosenPetitionLangInfo.scriptClass}`}
                  >
                    {chosenPetitionLangInfo.native}
                  </span>
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                resetUnderstoodState();
                setStep(2);
              }}
              className="min-h-[48px] px-4 py-2 text-base font-bold text-[#1D3A36] underline cursor-pointer shrink-0"
            >
              {strings.prevStep}
            </button>
          </div>

          {/* PRIORITY 1: Full-width Danger to Life panel BEFORE anything else */}
          {showDangerPanel && understood && (
            <DangerAlertPanel
              uiLang={uiLang}
              strings={strings}
              languageCode={understood.languageCode}
              onContinue={() => {
                setDangerDismissed(true);
                if (understood.needsRetry) {
                  setVoiceError(
                    understood.reason
                      ? uiLang === 'ta-IN'
                        ? understood.reason.ta
                        : understood.reason.en
                      : strings.recordingTooShort
                  );
                  setUnderstood(null);
                }
              }}
            />
          )}

          {voiceError && !showDangerPanel && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-[#FFFEFA] border border-[#B83232] text-base font-semibold text-[#B83232]"
            >
              {voiceError}
            </div>
          )}

          {/* PRIORITY 2: One Street, One Petition — existing open street found (NEVER lists voices' words) */}
          {showDuplicateChoice && (
            <div className="bg-[#FFFEFA] border-2 border-[#1D3A36] rounded-[18px] p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <h2 className="text-2xl font-bold text-[#1D3A36] break-words">
                    {strings.duplicateFoundTitle}
                  </h2>
                  <p className="text-base text-[#49635B]">{strings.duplicateFoundSub}</p>
                </div>
                <ListenButton
                  sourceId="start-street-duplicate-notice"
                  text={`${strings.duplicateFoundTitle}. ${strings.duplicateFoundSub}`}
                  languageCode={uiLang}
                  sourceLanguageCode={uiLang}
                  strings={strings}
                  variant="subtle"
                />
              </div>

              <div className="space-y-3">
                {matchingStreets.map((match) => {
                  const langNames = match.languages
                    .map((c) => LANGUAGE_BY_CODE[c]?.native ?? c)
                    .join(' · ');
                  return (
                    <div
                      key={match.id}
                      className="p-5 rounded-xl bg-[#EEF1EC] border border-[#D5DED6] space-y-4"
                    >
                      <div className="space-y-1">
                        <p className="text-xl font-bold text-[#1D3A36] break-words">
                          {match.streetName}, {match.townName}
                        </p>
                        <p className="text-base text-[#49635B] tabular-nums">
                          <strong className="text-[#1D3A36]">{match.peopleCount}</strong>{' '}
                          {strings.peopleLabel} ·{' '}
                          <strong className="text-[#1D3A36]">{match.languageCount}</strong>{' '}
                          {strings.languagesLabel}
                          {langNames ? ` (${langNames})` : ''}
                        </p>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-3">
                        <button
                          type="button"
                          disabled={checkingExisting}
                          onClick={() => void handleSelectExistingStreet(match)}
                          className="min-h-[56px] px-6 py-3 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-lg hover:bg-[#e5a824] transition-colors cursor-pointer disabled:opacity-60"
                        >
                          {checkingExisting ? strings.checkingExistingStreet : strings.addVoiceThere}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-[#E3E8E2]">
                <button
                  type="button"
                  disabled={checkingExisting}
                  onClick={() => setDuplicateIgnored(true)}
                  className="min-h-[56px] px-5 py-3 rounded-xl border border-[#1D3A36] bg-[#FFFEFA] text-[#1D3A36] font-bold text-lg hover:bg-[#EEF1EC] transition-colors cursor-pointer"
                >
                  {strings.differentPlace}
                </button>
              </div>
            </div>
          )}

          {/* PRIORITY 3: Confirm voice */}
          {understood && !understood.needsRetry && !showDangerPanel && !showDuplicateChoice && (
            <ConfirmVoice
              uiLang={uiLang}
              strings={strings}
              languageCode={understood.languageCode}
              transcript={understood.transcript}
              en={understood.en}
              days={understood.days}
              problemType={joiningExisting ? undefined : understood.problemType}
              matchStatus={joiningExisting?.matchStatus}
              saving={saving}
              onConfirm={(countsInPetition) => void handleConfirmAndSave(countsInPetition)}
              onSpeakAgain={resetUnderstoodState}
            />
          )}

          {/* DEFAULT: Voice Recorder */}
          {!understood && (
            <VoiceRecorder
              uiLang={uiLang}
              strings={strings}
              liveVoiceReady={liveVoiceReady}
              selectedLanguage={selectedLang}
              onSelectLanguage={setSelectedLang}
              onRecorded={(blob, lang) => void handleProblemRecorded(blob, lang)}
              busy={understandingBusy}
              onOpenSample={onOpenSample}
            />
          )}
        </div>
      )}
    </div>
  );
}
