import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Copy, Mic, Share2, Trash2 } from 'lucide-react';
import {
  isRtlLanguage,
  LANGUAGE_BY_CODE,
  type LanguageCode,
  type PublicStreetView,
  type StateCode,
} from '../../shared/constants.ts';
import type { UIStrings } from '../../shared/uiStrings.ts';
import {
  addVoiceToStreet,
  fetchStreet,
  getErrorText,
  getVoiceOwnerSecret,
  removeStoredVoiceOwnerSecret,
  removeVoiceFromStreet,
  saveVoiceOwnerSecret,
  understandJoinVoice,
  type UnderstandJoinResult,
} from '../lib/api.ts';
import { ensureFontForLanguage } from '../lib/fonts.ts';
import { getProblemLabel, getStateDisplayName } from '../lib/i18n.ts';
import { ConfirmVoice } from './ConfirmVoice.tsx';
import { DangerAlertPanel } from './DangerAlertPanel.tsx';
import { FollowupSection } from './FollowupSection.tsx';
import { HandedInSection } from './HandedInSection.tsx';
import type { CarriedHomeVoice } from './HomePage.tsx';
import { getLanguageEdgeColor } from './Illustrations.tsx';
import { PetitionPaper } from './PetitionPaper.tsx';
import { HighlightedSentences, ListenButton } from './SpeechControls.tsx';
import { VoiceRecorder } from './VoiceRecorder.tsx';

interface StreetPageProps {
  uiLang: LanguageCode;
  strings: UIStrings;
  streetId: string;
  liveVoiceReady: boolean;
  autoPlaySignature?: boolean;
  onBackHome: () => void;
  onStartOwnStreet: () => void;
  onStartSeparatePetition: (
    stateCode: StateCode,
    streetName: string,
    townName: string,
    voice: CarriedHomeVoice
  ) => void;
}

export function StreetPage({
  uiLang,
  strings,
  streetId,
  liveVoiceReady,
  autoPlaySignature = false,
  onBackHome,
  onStartOwnStreet,
  onStartSeparatePetition,
}: StreetPageProps) {
  const [street, setStreet] = useState<PublicStreetView | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [copiedLink, setCopiedLink] = useState(false);

  // Add my voice flow
  const [addingVoice, setAddingVoice] = useState(false);
  const [followupActive, setFollowupActive] = useState(false);
  const [selectedLang, setSelectedLang] = useState<LanguageCode | 'unknown'>(uiLang);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [savingVoice, setSavingVoice] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [understood, setUnderstood] = useState<UnderstandJoinResult | null>(null);
  const [dangerDismissed, setDangerDismissed] = useState(false);

  // Inline remove-voice confirmation
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  // Signature reveal animation state
  const [reducedMotion, setReducedMotion] = useState(false);
  const [animationKey, setAnimationKey] = useState(0);
  const [animatingSignature, setAnimatingSignature] = useState(false);

  useEffect(() => {
    setSelectedLang(uiLang);
  }, [uiLang]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Load any rare-script fonts needed by voices on this street
  useEffect(() => {
    if (!street) return;
    ensureFontForLanguage(street.petitionLanguageCode);
    for (const v of street.voices) {
      ensureFontForLanguage(v.languageCode);
    }
    for (const f of street.followups) {
      ensureFontForLanguage(f.languageCode);
    }
  }, [street]);

  const triggerSignatureMoment = useCallback(() => {
    setAnimationKey((k) => k + 1);
    setAnimatingSignature(true);
  }, []);

  const loadStreet = useCallback(
    async (isInitial: boolean) => {
      if (isInitial) {
        setLoading(true);
        setLoadError(null);
      }
      try {
        const { street: fetched } = await fetchStreet(streetId);
        setStreet(fetched);
        if (isInitial) {
          setLoading(false);
          if (fetched.isSample || autoPlaySignature) {
            window.setTimeout(() => {
              triggerSignatureMoment();
            }, 180);
          }
        }
      } catch (err) {
        if (isInitial) {
          setLoadError(getErrorText(err, uiLang, strings));
          setLoading(false);
        }
      }
    },
    [streetId, uiLang, strings, autoPlaySignature, triggerSignatureMoment]
  );

  useEffect(() => {
    void loadStreet(true);
  }, [loadStreet]);

  // Poll every 5 seconds for real streets (paused while recording or confirming)
  useEffect(() => {
    if (!street || street.isSample || addingVoice || followupActive) return;
    const interval = window.setInterval(() => {
      void loadStreet(false);
    }, 5000);
    return () => window.clearInterval(interval);
  }, [street, addingVoice, followupActive, loadStreet]);

  const handleCopyLink = async () => {
    const url = `${window.location.origin}/#/s/${streetId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleJoinRecorded = async (wav: Blob, langCode: LanguageCode | 'unknown') => {
    setVoiceBusy(true);
    setVoiceError(null);
    setDangerDismissed(false);
    try {
      const res = await understandJoinVoice(wav, langCode, streetId);
      setUnderstood(res);
    } catch (err) {
      setVoiceError(getErrorText(err, uiLang, strings));
    } finally {
      setVoiceBusy(false);
    }
  };

  const handleJoinConfirm = async (countsInPetition: boolean) => {
    if (!understood) return;
    setSavingVoice(true);
    setVoiceError(null);
    try {
      const res = await addVoiceToStreet(streetId, {
        languageCode: understood.languageCode,
        transcript: understood.transcript,
        en: understood.en,
        days: understood.days,
        countsInPetition,
      });
      saveVoiceOwnerSecret(res.voiceId, res.ownerSecret);
      setStreet(res.street);
      setAddingVoice(false);
      setUnderstood(null);
      if (countsInPetition) {
        window.setTimeout(() => triggerSignatureMoment(), 180);
      }
    } catch (err) {
      setVoiceError(getErrorText(err, uiLang, strings));
    } finally {
      setSavingVoice(false);
    }
  };

  const handleRemoveVoice = async (voiceId: string) => {
    const secret = getVoiceOwnerSecret(voiceId);
    if (!secret) return;
    setRemovingId(voiceId);
    try {
      const res = await removeVoiceFromStreet(streetId, voiceId, secret);
      removeStoredVoiceOwnerSecret(voiceId);
      setStreet(res.street);
      setConfirmRemoveId(null);
    } catch (err) {
      setVoiceError(getErrorText(err, uiLang, strings));
    } finally {
      setRemovingId(null);
    }
  };

  if (loading) {
    return (
      <div className="py-16 text-center text-xl text-[#49635B]">{strings.loadingText}</div>
    );
  }

  if (loadError || !street) {
    return (
      <div className="max-w-xl mx-auto py-12 space-y-5">
        <p className="text-2xl font-bold text-[#1D3A36]">{loadError || strings.streetNotFound}</p>
        <button
          type="button"
          onClick={onBackHome}
          className="min-h-[56px] px-6 py-3 rounded-xl bg-[#1D3A36] text-[#FFFEFA] font-bold text-lg cursor-pointer focus-on-dark"
        >
          {strings.backHome}
        </button>
      </div>
    );
  }

  const stateName = getStateDisplayName(street.stateCode, uiLang);
  const problemLabel = getProblemLabel(street.problemType, strings);
  const countedVoices = street.voices.filter((v) => v.countsInPetition);
  const otherVoices = street.voices.filter((v) => !v.countsInPetition);

  const daysDisplay =
    street.counts.daysMin === null
      ? strings.notMentioned
      : street.counts.daysMin === street.counts.daysMax
      ? String(street.counts.daysMin)
      : `${street.counts.daysMin}–${street.counts.daysMax}`;

  const shareUrl = `${window.location.origin}/#/s/${street.id}`;
  const whatsappText = `${street.streetName}, ${street.townName} — ${problemLabel}. ${strings.addMyVoice}: ${shareUrl}`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;

  const headerListenSummary = [
    street.isSample ? strings.sampleLabel : '',
    `${street.streetName}, ${street.townName}. ${stateName}. ${problemLabel}.`,
    `${street.counts.peopleCount} ${strings.peopleLabel}. ${street.counts.languageCount} ${strings.languagesLabel}. ${daysDisplay} ${strings.daysLabel}.`,
    strings.voicesCountNote,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="space-y-8 sm:space-y-10 min-w-0">
      {/* Back navigation */}
      <div className="no-print">
        <button
          type="button"
          onClick={onBackHome}
          className="min-h-[48px] inline-flex items-center gap-2 text-base font-bold text-[#1D3A36] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>{strings.backHome}</span>
        </button>
      </div>

      {/* Dark Street Header with real gold metrics, disclosure, and grouped Listen */}
      <header className="hero-forest-gradient text-[#FFFEFA] rounded-[22px] p-5 sm:p-8 space-y-6 no-print">
        {street.isSample && (
          <div className="bg-[#F2B632] text-[#1D3A36] rounded-xl px-4 py-3 font-bold text-base sm:text-lg flex flex-wrap items-center justify-between gap-3">
            <span>{strings.sampleLabel}</span>
            <button
              type="button"
              onClick={onStartOwnStreet}
              className="min-h-[48px] px-4 py-2 rounded-xl bg-[#1D3A36] text-[#FFFEFA] text-base font-bold hover:bg-[#152c29] cursor-pointer focus-on-dark"
            >
              {strings.startCta}
            </button>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <p className="text-base text-[#FFFEFA]/85 font-medium">
              {stateName} · {problemLabel}
            </p>
            <h1 className="text-[clamp(1.7rem,5.4vw,2.9rem)] font-bold text-[#FFFEFA] leading-tight break-words">
              {street.streetName}, {street.townName}
            </h1>
          </div>

          <ListenButton
            sourceId={`street-header-${street.id}`}
            text={headerListenSummary}
            languageCode={uiLang}
            sourceLanguageCode={uiLang}
            strings={strings}
            variant="dark"
            label={`${street.streetName}, ${street.townName}`}
            className="shrink-0"
          />
        </div>

        {/* Real gold metrics — computed strictly in code */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4 max-w-2xl">
          <div className="bg-[#FFFEFA]/10 border border-[#FFFEFA]/20 rounded-2xl p-3.5 sm:p-5">
            <p className="text-3xl sm:text-4xl font-bold text-[#F2B632] tabular-nums leading-none">
              {street.counts.peopleCount}
            </p>
            <p className="text-sm sm:text-base text-[#FFFEFA]/90 mt-1.5 font-medium">
              {strings.peopleLabel}
            </p>
          </div>

          <div className="bg-[#FFFEFA]/10 border border-[#FFFEFA]/20 rounded-2xl p-3.5 sm:p-5">
            <p className="text-3xl sm:text-4xl font-bold text-[#F2B632] tabular-nums leading-none">
              {street.counts.languageCount}
            </p>
            <p className="text-sm sm:text-base text-[#FFFEFA]/90 mt-1.5 font-medium">
              {strings.languagesLabel}
            </p>
          </div>

          <div className="bg-[#FFFEFA]/10 border border-[#FFFEFA]/20 rounded-2xl p-3.5 sm:p-5">
            <p className="text-3xl sm:text-4xl font-bold text-[#F2B632] tabular-nums leading-none">
              {daysDisplay}
            </p>
            <p className="text-sm sm:text-base text-[#FFFEFA]/90 mt-1.5 font-medium">
              {strings.daysLabel}
            </p>
          </div>
        </div>

        <p className="text-sm sm:text-base text-[#FFFEFA]/85 max-w-2xl leading-relaxed">
          {strings.voicesCountNote}
        </p>

        {/* Primary Street Action Bar */}
        <div className="flex flex-col sm:flex-row flex-wrap gap-3 pt-1">
          {!street.isSample ? (
            <button
              type="button"
              onClick={() => {
                setAddingVoice((prev) => !prev);
                setUnderstood(null);
                setVoiceError(null);
              }}
              className="min-h-[56px] px-6 py-3 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-lg flex items-center justify-center gap-2 hover:bg-[#e5a824] transition-colors cursor-pointer focus-on-dark"
            >
              <Mic className="w-5 h-5 shrink-0" />
              <span>{addingVoice ? strings.close : strings.addMyVoice}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onStartOwnStreet}
              className="min-h-[56px] px-6 py-3 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-lg flex items-center justify-center gap-2 hover:bg-[#e5a824] transition-colors cursor-pointer focus-on-dark"
            >
              <Mic className="w-5 h-5 shrink-0" />
              <span>{strings.startCta}</span>
            </button>
          )}

          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[56px] px-6 py-3 rounded-xl bg-[#FFFEFA] text-[#1D3A36] font-bold text-lg flex items-center justify-center gap-2 hover:bg-[#EEF1EC] transition-colors focus-on-dark"
          >
            <Share2 className="w-5 h-5 shrink-0" />
            <span>{strings.shareWhatsApp}</span>
          </a>

          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="min-h-[56px] px-6 py-3 rounded-xl border border-[#FFFEFA]/55 bg-[#284B46] text-[#FFFEFA] font-semibold text-lg flex items-center justify-center gap-2 hover:bg-[#315C56] transition-colors cursor-pointer focus-on-dark"
          >
            {copiedLink ? (
              <>
                <Check className="w-5 h-5 shrink-0" />
                <span>{strings.linkCopied}</span>
              </>
            ) : (
              <>
                <Copy className="w-5 h-5 shrink-0" />
                <span>{strings.copyLink}</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Add My Voice Drawer (real streets) */}
      {addingVoice && !street.isSample && (
        <div className="bg-[#FFFEFA] border-2 border-[#1D3A36] rounded-[18px] p-5 sm:p-6 space-y-5 no-print">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-2xl font-bold text-[#1D3A36]">{strings.addMyVoice}</h2>
            <button
              type="button"
              onClick={() => {
                setAddingVoice(false);
                setUnderstood(null);
                setVoiceError(null);
              }}
              className="min-h-[48px] px-4 font-bold text-[#1D3A36] underline cursor-pointer"
            >
              {strings.close}
            </button>
          </div>

          {voiceError && (
            <p role="alert" className="text-base font-semibold text-[#B83232]">
              {voiceError}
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
              days={understood.days}
              matchStatus={understood.matchStatus}
              saving={savingVoice}
              onConfirm={(countsInPetition) => void handleJoinConfirm(countsInPetition)}
              onStartSeparatePetition={() =>
                onStartSeparatePetition(street.stateCode, street.streetName, street.townName, {
                  languageCode: understood.languageCode,
                  transcript: understood.transcript,
                  englishText: understood.en,
                  days: understood.days,
                  sensitiveMasked: false,
                })
              }
              onSpeakAgain={() => {
                setUnderstood(null);
                setDangerDismissed(false);
                setVoiceError(null);
              }}
            />
          ) : (
            <VoiceRecorder
              uiLang={uiLang}
              strings={strings}
              liveVoiceReady={liveVoiceReady}
              selectedLanguage={selectedLang}
              onSelectLanguage={setSelectedLang}
              onRecorded={(wav, lang) => void handleJoinRecorded(wav, lang)}
              busy={voiceBusy}
            />
          )}
        </div>
      )}

      {/* SECTION 1: THE LETTER FIRST */}
      <PetitionPaper
        uiLang={uiLang}
        strings={strings}
        street={street}
        liveVoiceReady={liveVoiceReady}
        animationKey={animationKey}
        animating={animatingSignature}
        reducedMotion={reducedMotion}
        onReplay={triggerSignatureMoment}
        onStreetUpdated={setStreet}
      />

      {/* SECTION 2: VOICES THAT JOINED THIS PETITION (18px radius, 4px language edge, 80ms stagger, Listen on original & English) */}
      <section className="space-y-5 no-print min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#1D3A36] break-words">
            {strings.voicesHeading} ({countedVoices.length})
          </h2>
          <ListenButton
            sourceId={`street-voices-heading-${street.id}`}
            text={`${strings.voicesHeading}: ${countedVoices.length} ${strings.peopleLabel}. ${strings.voicesCountNote}`}
            languageCode={uiLang}
            sourceLanguageCode={uiLang}
            strings={strings}
            variant="subtle"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {countedVoices.map((voice, idx) => {
            const lang = LANGUAGE_BY_CODE[voice.languageCode];
            const rtl = isRtlLanguage(voice.languageCode, voice.transcript);
            const canRemove = !street.isSample && Boolean(getVoiceOwnerSecret(voice.id));
            const edgeColor = getLanguageEdgeColor(voice.languageCode);
            const origSourceId = `voice-orig-${voice.id}`;
            const enSourceId = `voice-en-${voice.id}`;
            return (
              <article
                key={voice.id}
                data-voice-card-id={voice.id}
                className="voice-card-enter bg-[#FFFEFA] border border-[#D5DED6] rounded-[18px] p-5 space-y-3.5"
                style={{
                  borderInlineStartWidth: '4px',
                  borderInlineStartColor: edgeColor,
                  ['--card-idx' as string]: idx,
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-base text-[#49635B] tabular-nums">
                    <span className={`font-bold text-[#1D3A36] ${lang.scriptClass}`}>
                      {lang.native}
                    </span>{' '}
                    <span className="text-sm">({lang.en})</span>
                    {voice.days > 0 ? ` · ${voice.days} ${strings.daysUnit}` : ''}
                  </p>
                </div>

                <div className="space-y-2">
                  <p
                    dir={rtl ? 'rtl' : 'ltr'}
                    className={`text-[20px] font-semibold text-[#1D3A36] leading-relaxed break-words ${lang.scriptClass}`}
                  >
                    <HighlightedSentences sourceId={origSourceId} text={voice.transcript} />
                  </p>
                  <ListenButton
                    sourceId={origSourceId}
                    text={voice.transcript}
                    languageCode={voice.languageCode}
                    sourceLanguageCode={voice.languageCode}
                    strings={strings}
                    variant="subtle"
                    label={`${lang.native}`}
                    buttonText={`${strings.listenButton} (${lang.native})`}
                  />
                </div>

                <div className="pt-2.5 border-t border-[#E6ECE6] space-y-2">
                  <p
                    dir="ltr"
                    className="text-[17px] text-[#49635B] leading-relaxed font-script-en break-words"
                  >
                    <HighlightedSentences sourceId={enSourceId} text={voice.en} />
                  </p>
                  {voice.languageCode !== 'en-IN' && (
                    <ListenButton
                      sourceId={enSourceId}
                      text={voice.en}
                      languageCode="en-IN"
                      sourceLanguageCode="en-IN"
                      strings={strings}
                      variant="paper"
                      label="English"
                      buttonText={`${strings.listenButton} (English)`}
                    />
                  )}
                </div>

                {canRemove && (
                  <div className="pt-2.5 border-t border-[#E6ECE6]">
                    {confirmRemoveId === voice.id ? (
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="text-sm font-semibold text-[#1D3A36]">
                          {strings.confirmRemove}
                        </span>
                        <button
                          type="button"
                          disabled={removingId === voice.id}
                          onClick={() => void handleRemoveVoice(voice.id)}
                          className="min-h-[48px] px-4 py-2 rounded-xl bg-[#B83232] text-[#FFFEFA] text-sm font-bold cursor-pointer focus-on-dark"
                        >
                          {strings.yesRemove}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(null)}
                          className="min-h-[48px] px-4 py-2 rounded-xl border border-[#D5DED6] text-sm font-semibold text-[#1D3A36] cursor-pointer"
                        >
                          {strings.cancel}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveId(voice.id)}
                        className="min-h-[48px] inline-flex items-center gap-2 text-sm font-bold text-[#B83232] hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>{strings.removeMyVoice}</span>
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* SECTION 3: EXCLUDED / KEPT-OUT VOICES (distinct section, slightly shifted aside with dashed border) */}
      {otherVoices.length > 0 && (
        <section className="space-y-4 pt-6 border-t border-[#D5DED6] no-print">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-xl sm:text-2xl font-bold text-[#49635B]">
                {strings.otherVoicesHeading} ({otherVoices.length})
              </h2>
              <p className="text-base text-[#49635B]">{strings.differentProblemNotice}</p>
            </div>
            <ListenButton
              sourceId={`street-excluded-heading-${street.id}`}
              text={`${strings.otherVoicesHeading}. ${strings.differentProblemNotice}`}
              languageCode={uiLang}
              sourceLanguageCode={uiLang}
              strings={strings}
              variant="subtle"
            />
          </div>

          <div className="space-y-3.5 ms-3 sm:ms-6">
            {otherVoices.map((voice, idx) => {
              const lang = LANGUAGE_BY_CODE[voice.languageCode];
              const rtl = isRtlLanguage(voice.languageCode, voice.transcript);
              const canRemove = !street.isSample && Boolean(getVoiceOwnerSecret(voice.id));
              const edgeColor = getLanguageEdgeColor(voice.languageCode);
              const origSourceId = `excluded-orig-${voice.id}`;
              const enSourceId = `excluded-en-${voice.id}`;
              return (
                <article
                  key={voice.id}
                  className="voice-card-enter bg-[#EEF1EC] border-2 border-dashed border-[#B7C4B9] rounded-[18px] p-5 space-y-3"
                  style={{
                    borderInlineStartWidth: '4px',
                    borderInlineStartStyle: 'solid',
                    borderInlineStartColor: edgeColor,
                    ['--card-idx' as string]: idx,
                  }}
                >
                  <p className="text-base text-[#49635B]">
                    <span className={`font-bold text-[#1D3A36] ${lang.scriptClass}`}>
                      {lang.native}
                    </span>{' '}
                    <span className="text-sm">({lang.en})</span>
                  </p>

                  <div className="space-y-2">
                    <p
                      dir={rtl ? 'rtl' : 'ltr'}
                      className={`text-[20px] font-semibold text-[#1D3A36] leading-relaxed break-words ${lang.scriptClass}`}
                    >
                      <HighlightedSentences sourceId={origSourceId} text={voice.transcript} />
                    </p>
                    <ListenButton
                      sourceId={origSourceId}
                      text={voice.transcript}
                      languageCode={voice.languageCode}
                      sourceLanguageCode={voice.languageCode}
                      strings={strings}
                      variant="paper"
                      buttonText={`${strings.listenButton} (${lang.native})`}
                    />
                  </div>

                  <div className="pt-2 border-t border-[#D5DED6] space-y-2">
                    <p dir="ltr" className="text-[17px] text-[#49635B] font-script-en break-words">
                      <HighlightedSentences sourceId={enSourceId} text={voice.en} />
                    </p>
                    {voice.languageCode !== 'en-IN' && (
                      <ListenButton
                        sourceId={enSourceId}
                        text={`${voice.en}. ${strings.differentProblemNotice}`}
                        languageCode="en-IN"
                        sourceLanguageCode="en-IN"
                        strings={strings}
                        variant="paper"
                        buttonText={`${strings.listenButton} (English)`}
                      />
                    )}
                  </div>

                  <p className="text-sm font-bold text-[#49635B] pt-1">
                    {strings.differentProblemNotice}
                  </p>

                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        onStartSeparatePetition(
                          street.stateCode,
                          street.streetName,
                          street.townName,
                          {
                            languageCode: voice.languageCode,
                            transcript: voice.transcript,
                            englishText: voice.en,
                            days: voice.days,
                            sensitiveMasked: false,
                          }
                        )
                      }
                      className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-sm sm:text-base inline-flex items-center gap-2 hover:bg-[#e5a824] cursor-pointer"
                    >
                      <span>{strings.startSeparatePetition}</span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </button>

                    {canRemove && (
                      <button
                        type="button"
                        disabled={removingId === voice.id}
                        onClick={() => void handleRemoveVoice(voice.id)}
                        className="min-h-[48px] inline-flex items-center gap-2 text-sm font-bold text-[#B83232] hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>{strings.removeMyVoice}</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* SECTION 4: HANDED IN & REMINDER LETTER */}
      <HandedInSection
        uiLang={uiLang}
        strings={strings}
        street={street}
        onStreetUpdated={setStreet}
      />

      {/* SECTION 5: FOLLOW-UP REPAIR VERIFICATION */}
      <FollowupSection
        uiLang={uiLang}
        strings={strings}
        street={street}
        liveVoiceReady={liveVoiceReady}
        onStreetUpdated={setStreet}
        onRecordingStateChange={setFollowupActive}
      />
    </div>
  );
}
