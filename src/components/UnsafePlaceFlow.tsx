import { stopAllAppSpeech } from '../lib/speechContext.tsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Languages,
  Lock,
  Phone,
  Printer,
  Share2,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  formatTemplate,
  isRtlLanguage,
  LANGUAGE_BY_CODE,
  LANGUAGES,
  STATE_BY_CODE,
  STATES,
  type LanguageCode,
  type PublicUnsafePlaceView,
  type StateCode,
  type UnsafePlaceSummary,
} from '../../shared/constants.ts';
import type { UIStrings } from '../../shared/uiStrings.ts';
import {
  addVoiceToUnsafePlace,
  blobToBase64,
  createUnsafePlace,
  fetchUnsafePlace,
  fetchUnsafePlaces,
  getErrorText,
  getUnsafeOwnerVoices,
  matchUnsafePlaces,
  removeStoredUnsafeOwnerVoice,
  removeVoiceFromUnsafePlace,
  saveUnsafeOwnerVoice,
  understandUnsafeVoice,
  type StoredUnsafeVoiceOwner,
  type UnsafeUnderstandResult,
} from '../lib/api.ts';
import { ensureAllRareScriptFonts, ensureFontForLanguage } from '../lib/fonts.ts';
import { getStateDisplayName } from '../lib/i18n.ts';
import { splitIntoSentences } from '../lib/speechContext.tsx';
import { ConfirmVoice } from './ConfirmVoice.tsx';
import { DangerAlertPanel } from './DangerAlertPanel.tsx';
import type { CarriedHomeVoice } from './HomePage.tsx';
import { HighlightedSentences, LetterListenBar, ListenButton } from './SpeechControls.tsx';
import { VoiceRecorder } from './VoiceRecorder.tsx';

interface UnsafePlaceFlowProps {
  uiLang: LanguageCode;
  strings: UIStrings;
  liveVoiceReady: boolean;
  placeId: string | null;
  carriedVoice?: CarriedHomeVoice | null;
  onBackHome: () => void;
  onOpenPlace: (id: string) => void;
  onOpenSample: () => void;
}

export function UnsafePlaceFlow({
  uiLang,
  strings,
  liveVoiceReady,
  placeId,
  carriedVoice = null,
  onBackHome,
  onOpenPlace,
  onOpenSample,
}: UnsafePlaceFlowProps) {
  // Existing place view state (when placeId is set)
  const [place, setPlace] = useState<PublicUnsafePlaceView | null>(null);
  const [loadingPlace, setLoadingPlace] = useState(Boolean(placeId));
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [ownerVoices, setOwnerVoices] = useState<StoredUnsafeVoiceOwner[]>([]);
  const [removingVoice, setRemovingVoice] = useState(false);

  // Add-voice state on an existing place page
  const [addingVoiceOpen, setAddingVoiceOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedLetter, setCopiedLetter] = useState(false);
  const [showEnglishLetter, setShowEnglishLetter] = useState(false);
  const [translatedPreview, setTranslatedPreview] = useState<{
    lang: LanguageCode;
    text: string;
  } | null>(null);

  // New unsafe place flow state (when placeId is null)
  const [recentPlaces, setRecentPlaces] = useState<UnsafePlaceSummary[]>([]);
  const [exampleCount, setExampleCount] = useState(1);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [stateCode, setStateCode] = useState<StateCode | null>(null);
  const [petitionLanguageCode, setPetitionLanguageCode] = useState<LanguageCode>('en-IN');
  const [stateFilter, setStateFilter] = useState('');
  const [placeName, setPlaceName] = useState('');
  const [townName, setTownName] = useState('');
  const [selectedLang, setSelectedLang] = useState<LanguageCode | 'unknown'>('unknown');

  // Shared voice understand / danger / duplicate / confirm state
  const [understandingBusy, setUnderstandingBusy] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [understood, setUnderstood] = useState<UnsafeUnderstandResult | null>(null);
  const [dangerDismissed, setDangerDismissed] = useState(false);
  const [duplicateMatches, setDuplicateMatches] = useState<UnsafePlaceSummary[]>([]);
  const [duplicateIgnored, setDuplicateIgnored] = useState(false);
  const [joiningMatch, setJoiningMatch] = useState<UnsafePlaceSummary | null>(null);
  const [saving, setSaving] = useState(false);

  const carriedConsumedRef = useRef(false);

  useEffect(() => {
    ensureAllRareScriptFonts();
  }, []);

  useEffect(() => {
    setTranslatedPreview(null);
  }, [placeId, showEnglishLetter]);

  // Load either the specific unsafe place OR the list of existing unsafe places
  useEffect(() => {
    let cancelled = false;
    if (placeId) {
      setLoadingPlace(true);
      setPlaceError(null);
      setOwnerVoices(getUnsafeOwnerVoices(placeId));
      void fetchUnsafePlace(placeId)
        .then((res) => {
          if (!cancelled) {
            setPlace(res.place);
            ensureFontForLanguage(res.place.petitionLanguageCode);
          }
        })
        .catch((err) => {
          if (!cancelled) setPlaceError(getErrorText(err, uiLang, strings));
        })
        .finally(() => {
          if (!cancelled) setLoadingPlace(false);
        });
    } else {
      setPlace(null);
      setLoadingPlace(false);
      void fetchUnsafePlaces()
        .then((res) => {
          if (!cancelled) setRecentPlaces(res.places);
        })
        .catch(() => {
          // Non-fatal offline
        });
    }
    return () => {
      cancelled = true;
    };
  }, [placeId, uiLang, strings]);

  // Auto-process carried voice from Home triage once the user reaches Step 3 (without re-speaking)
  useEffect(() => {
    if (
      !placeId &&
      step === 3 &&
      carriedVoice &&
      !carriedConsumedRef.current &&
      !understood &&
      !understandingBusy
    ) {
      carriedConsumedRef.current = true;
      void handleUnderstandPayload({
        languageCode: carriedVoice.languageCode,
        prefilledTranscript: carriedVoice.transcript,
        prefilledEnglish: carriedVoice.englishText,
      });
    }
  }, [placeId, step, carriedVoice, understood, understandingBusy]);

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

  const handleUnderstandPayload = async (payload: {
    audioBase64?: string;
    languageCode: LanguageCode | 'unknown';
    prefilledTranscript?: string;
    prefilledEnglish?: string;
  }) => {
    setUnderstandingBusy(true);
    setVoiceError(null);
    setDangerDismissed(false);
    setDuplicateMatches([]);
    setDuplicateIgnored(false);
    setJoiningMatch(null);
    try {
      const res = await understandUnsafeVoice(payload);
      setUnderstood(res);

      // If creating a new unsafe place, check for existing places in the same state (never reveals voices)
      if (!placeId && stateCode && placeName.trim() && townName.trim()) {
        try {
          const matchRes = await matchUnsafePlaces({
            stateCode,
            placeName: placeName.trim(),
            townName: townName.trim(),
            languageCode: res.languageCode,
          });
          setDuplicateMatches(matchRes.matches);
        } catch {
          // Non-fatal
        }
      }
    } catch (err) {
      setVoiceError(getErrorText(err, uiLang, strings));
    } finally {
      setUnderstandingBusy(false);
    }
  };

  const handleVoiceRecorded = async (wavBlob: Blob, langCode: LanguageCode | 'unknown') => {
    const audioBase64 = await blobToBase64(wavBlob);
    await handleUnderstandPayload({ audioBase64, languageCode: langCode });
  };

  const handleConfirmSave = async () => {
    if (!understood) return;
    setSaving(true);
    setVoiceError(null);
    try {
      const targetPlaceId = placeId || joiningMatch?.id || null;
      if (targetPlaceId) {
        const res = await addVoiceToUnsafePlace(targetPlaceId, {
          languageCode: understood.languageCode,
          transcript: understood.transcript,
          englishText: understood.englishText,
          requestedLighting: understood.requestedLighting,
          requestedPatrols: understood.requestedPatrols,
          requestedCameras: understood.requestedCameras,
        });
        saveUnsafeOwnerVoice(res.place.id, res.voiceId, res.ownerSecret);
        setPlace(res.place);
        setOwnerVoices(getUnsafeOwnerVoices(res.place.id));
        setUnderstood(null);
        setAddingVoiceOpen(false);
        setJoiningMatch(null);
        if (!placeId) {
          onOpenPlace(res.place.id);
        }
      } else if (stateCode) {
        const res = await createUnsafePlace({
          stateCode,
          petitionLanguageCode,
          placeName: placeName.trim(),
          townName: townName.trim(),
          languageCode: understood.languageCode,
          transcript: understood.transcript,
          englishText: understood.englishText,
          requestedLighting: understood.requestedLighting,
          requestedPatrols: understood.requestedPatrols,
          requestedCameras: understood.requestedCameras,
        });
        saveUnsafeOwnerVoice(res.place.id, res.voiceId, res.ownerSecret);
        setUnderstood(null);
        onOpenPlace(res.place.id);
      }
    } catch (err) {
      setVoiceError(getErrorText(err, uiLang, strings));
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveOwnVoice = async (entry: StoredUnsafeVoiceOwner) => {
    if (!place) return;
    setRemovingVoice(true);
    setVoiceError(null);
    try {
      const res = await removeVoiceFromUnsafePlace(place.id, entry.voiceId, entry.ownerSecret);
      removeStoredUnsafeOwnerVoice(place.id, entry.voiceId);
      setOwnerVoices(getUnsafeOwnerVoices(place.id));
      setPlace(res.place);
    } catch (err) {
      setVoiceError(getErrorText(err, uiLang, strings));
    } finally {
      setRemovingVoice(false);
    }
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCopyPetition = async () => {
    if (!place?.petition) return;
    const text = showEnglishLetter ? place.petition.bodyEn : place.petition.bodyLocal;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLetter(true);
      window.setTimeout(() => setCopiedLetter(false), 2000);
    } catch {
      // Ignore
    }
  };

  // Fixed top helpline banner (always visible before the microphone, always works offline via tel:)
  const topHelplineBar = (
    <div className="bg-[#B83232] text-[#FFFEFA] rounded-[18px] p-5 space-y-3 no-print">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-[220px]">
          <ShieldAlert className="w-6 h-6 shrink-0 mt-0.5" />
          <p className="text-lg sm:text-xl font-bold leading-snug">
            {strings.unsafeTopHelplineLine}
          </p>
        </div>
        <ListenButton
          sourceId="unsafe-top-helpline"
          text={`${strings.unsafeTopHelplineLine} ${strings.unsafeNotEmergencyNote}`}
          languageCode={uiLang}
          sourceLanguageCode={uiLang}
          strings={strings}
          variant="dark"
          ephemeral
        />
      </div>
      <div className="flex flex-wrap gap-3">
        <a
          href="tel:112"
          className="min-h-[56px] px-5 py-3 rounded-xl bg-[#FFFEFA] text-[#B83232] font-bold text-lg inline-flex items-center justify-center gap-2 hover:bg-[#f6eceb] focus-on-dark"
        >
          <Phone className="w-5 h-5 shrink-0" />
          <span>{strings.call112Now}</span>
        </a>
        <a
          href="tel:181"
          className="min-h-[56px] px-5 py-3 rounded-xl border-2 border-[#FFFEFA] text-[#FFFEFA] font-bold text-lg inline-flex items-center justify-center gap-2 hover:bg-[#992626] focus-on-dark"
        >
          <Phone className="w-5 h-5 shrink-0" />
          <span>{strings.call181Now}</span>
        </a>
      </div>
      <p className="text-sm text-[#FFFEFA]/95">{strings.unsafeNotEmergencyNote}</p>
    </div>
  );

  // =========================================================================
  // VIEW A: EXISTING UNSAFE PLACE PAGE (#/u/<id>)
  // =========================================================================
  if (placeId) {
    if (loadingPlace) {
      return <div className="py-16 text-center text-xl text-[#49635B]">{strings.loadingText}</div>;
    }

    if (placeError || !place) {
      return (
        <div className="max-w-xl mx-auto py-8 space-y-5">
          {topHelplineBar}
          <p className="text-xl font-bold text-[#1D3A36]">{placeError || strings.streetNotFound}</p>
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

    const showDanger = Boolean(understood?.dangerToLife) && !dangerDismissed;
    const petitionLangCode = place.petition?.languageCode ?? place.petitionLanguageCode;
    const petitionLangInfo = LANGUAGE_BY_CODE[petitionLangCode];
    const displayPetitionBody =
      place.petition && (showEnglishLetter ? place.petition.bodyEn : place.petition.bodyLocal);
    const displayLangCode: LanguageCode = showEnglishLetter ? 'en-IN' : petitionLangCode;
    const displayRtl =
      !showEnglishLetter &&
      Boolean(displayPetitionBody) &&
      isRtlLanguage(petitionLangCode, displayPetitionBody ?? undefined);

    const toLabel = showEnglishLetter
      ? strings.toEnglish
      : place.petition?.headersLocal.toLabel ?? 'To';
    const toVal = `${
      showEnglishLetter
        ? strings.unsafePoliceRecipient
        : place.petition?.headersLocal.collectorLine ?? strings.unsafePoliceRecipient
    }, ${place.townName}, ${getStateDisplayName(place.stateCode, uiLang)}`;

    const fromLabel = showEnglishLetter
      ? strings.fromEnglish
      : place.petition?.headersLocal.fromLabel ?? 'From';
    const fromVal = `${
      showEnglishLetter
        ? 'Residents and commuters using'
        : place.petition?.headersLocal.residentsLabel ?? 'Residents using'
    } ${place.placeName}, ${place.townName} (${place.peopleCount} ${strings.peopleLabel} · ${
      place.languageCount
    } ${strings.languagesLabel})`;

    const subjectLabel = showEnglishLetter
      ? strings.subjectEnglish
      : place.petition?.headersLocal.subjectLabel ?? 'Subject';
    const subjectVal = showEnglishLetter
      ? 'Joint safety petition regarding an unsafe public place'
      : place.petition?.headersLocal.problemLabel ?? 'Joint safety petition';

    const closingVal = showEnglishLetter
      ? 'Yours faithfully, Concerned residents (identities withheld for safety)'
      : place.petition?.headersLocal.closingLine ?? 'Yours faithfully,';

    const headerLines = [
      `${toLabel}: ${toVal}.`,
      `${fromLabel}: ${fromVal}.`,
      `${subjectLabel}: ${subjectVal}.`,
    ];
    const fullUnsafeLetterText = displayPetitionBody
      ? [...headerLines, displayPetitionBody, closingVal].join('\n')
      : '';
    const bodySentenceOffset = splitIntoSentences(headerLines.join('\n')).length;
    const unsafeLetterSourceId = `unsafe-petition-${place.id}-${showEnglishLetter ? 'en' : 'local'}`;

    const placeHeaderSpeech = `${strings.unsafeTitle}. ${place.placeName}, ${place.townName}, ${getStateDisplayName(
      place.stateCode,
      uiLang
    )}. ${place.peopleCount} ${strings.peopleLabel}. ${place.languageCount} ${
      strings.languagesLabel
    }. ${strings.unsafePrivacyNote}`;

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
        </div>

        {topHelplineBar}

        {/* Place summary header — ONLY counts and place, NEVER individual voices */}
        <section className="hero-forest-gradient text-[#FFFEFA] rounded-[22px] p-5 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="text-sm sm:text-base font-medium text-[#FFFEFA]/85">
                {strings.unsafeTitle} · {getStateDisplayName(place.stateCode, uiLang)}
              </p>
              <h1 className="text-2xl sm:text-4xl font-bold text-[#FFFEFA] break-words">
                {place.placeName}, {place.townName}
              </h1>
            </div>
            <ListenButton
              sourceId={`unsafe-place-header-${place.id}`}
              text={placeHeaderSpeech}
              languageCode={uiLang}
              sourceLanguageCode={uiLang}
              strings={strings}
              variant="dark"
              ephemeral
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 max-w-md">
            <div className="bg-[#FFFEFA]/10 border border-[#FFFEFA]/20 rounded-2xl p-4">
              <p className="text-3xl sm:text-4xl font-bold text-[#F2B632] tabular-nums leading-none">
                {place.peopleCount}
              </p>
              <p className="text-base text-[#FFFEFA]/90 mt-1.5">{strings.peopleLabel}</p>
            </div>
            <div className="bg-[#FFFEFA]/10 border border-[#FFFEFA]/20 rounded-2xl p-4">
              <p className="text-3xl sm:text-4xl font-bold text-[#F2B632] tabular-nums leading-none">
                {place.languageCount}
              </p>
              <p className="text-base text-[#FFFEFA]/90 mt-1.5">{strings.languagesLabel}</p>
            </div>
          </div>

          <p className="text-sm sm:text-base text-[#FFFEFA]/85">{strings.voicesCountNote}</p>

          <div className="p-4 rounded-xl bg-[#FFFEFA]/10 border border-[#FFFEFA]/25 flex items-start gap-3">
            <Lock className="w-5 h-5 shrink-0 text-[#F2B632] mt-0.5" />
            <p className="text-sm sm:text-base text-[#FFFEFA]/95">{strings.unsafePrivacyNote}</p>
          </div>

          <div className="flex flex-wrap gap-3 no-print">
            <button
              type="button"
              onClick={() => {
                setAddingVoiceOpen((prev) => !prev);
                setUnderstood(null);
                setVoiceError(null);
              }}
              className="min-h-[56px] px-6 py-3 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-lg hover:bg-[#e5a824] cursor-pointer focus-on-dark"
            >
              {strings.unsafeAddMyVoice}
            </button>

            <button
              type="button"
              onClick={() => void handleCopyShareLink()}
              className="min-h-[56px] px-5 py-3 rounded-xl border border-[#FFFEFA]/55 bg-[#284B46] text-[#FFFEFA] font-semibold text-base inline-flex items-center gap-2 hover:bg-[#315C56] cursor-pointer focus-on-dark"
            >
              {copiedLink ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
              <span>{copiedLink ? strings.linkCopied : strings.copyLink}</span>
            </button>
          </div>

          <p className="text-sm text-[#FFFEFA]/85 no-print">{strings.unsafeShareNote}</p>
        </section>

        {/* Add voice drawer */}
        {addingVoiceOpen && (
          <section className="space-y-4 no-print">
            {showDanger && understood ? (
              <DangerAlertPanel
                uiLang={uiLang}
                strings={strings}
                languageCode={understood.languageCode}
                onContinue={() => setDangerDismissed(true)}
              />
            ) : understood ? (
              <div className="space-y-3">
                <p className="text-sm font-semibold text-[#1D3A36]">
                  {strings.unsafeConfirmPrivacyNote}
                </p>
                <ConfirmVoice
                  uiLang={uiLang}
                  strings={strings}
                  transcript={understood.transcript}
                  en={understood.englishText}
                  languageCode={understood.languageCode}
                  days={0}
                  saving={saving}
                  ephemeral
                  onConfirm={() => void handleConfirmSave()}
                  onSpeakAgain={() => {
                    setUnderstood(null);
                    setVoiceError(null);
                  }}
                />
              </div>
            ) : (
              <VoiceRecorder
                uiLang={uiLang}
                strings={strings}
                liveVoiceReady={liveVoiceReady}
                selectedLanguage={selectedLang}
                onSelectLanguage={setSelectedLang}
                onRecorded={(blob, lang) => void handleVoiceRecorded(blob, lang)}
                busy={understandingBusy}
                offlineMode="indexeddb"
                offlineScope="unsafe_add"
                offlineTargetId={place.id}
                onOpenSample={onOpenSample}
              />
            )}

            {voiceError && (
              <p role="alert" className="text-base font-semibold text-[#B83232]">
                {voiceError}
              </p>
            )}
          </section>
        )}

        {/* Joint Petition: ONLY shown when peopleCount >= 3 */}
        {place.letterReady && place.petition && displayPetitionBody ? (
          <section className="space-y-5">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#1D3A36]">
              {strings.unsafeLetterReadyHeading}
            </h2>

            {/* Measures requested by speakers (only if speakers asked for them) */}
            {(place.requestedMeasures.lighting ||
              place.requestedMeasures.patrols ||
              place.requestedMeasures.cameras) && (
              <div className="bg-[#FFFEFA] border border-[#D5DED6] rounded-[18px] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 no-print">
                <div className="space-y-1.5">
                  <p className="text-sm font-bold text-[#1D3A36]">{strings.unsafeMeasuresHeading}</p>
                  <div className="flex flex-wrap gap-3 text-base text-[#1D3A36]">
                    {place.requestedMeasures.lighting && (
                      <span>· {strings.unsafeMeasureLighting}</span>
                    )}
                    {place.requestedMeasures.patrols && (
                      <span>· {strings.unsafeMeasurePatrols}</span>
                    )}
                    {place.requestedMeasures.cameras && (
                      <span>· {strings.unsafeMeasureCameras}</span>
                    )}
                  </div>
                </div>
                <ListenButton
                  sourceId={`unsafe-measures-${place.id}`}
                  text={`${strings.unsafeMeasuresHeading}: ${[
                    place.requestedMeasures.lighting ? strings.unsafeMeasureLighting : '',
                    place.requestedMeasures.patrols ? strings.unsafeMeasurePatrols : '',
                    place.requestedMeasures.cameras ? strings.unsafeMeasureCameras : '',
                  ]
                    .filter(Boolean)
                    .join(', ')}.`}
                  languageCode={uiLang}
                  sourceLanguageCode={uiLang}
                  strings={strings}
                  variant="subtle"
                  ephemeral
                />
              </div>
            )}

            {/* Full-width Listen bar ABOVE the draft police petition (ephemeral privacy mode) */}
            <LetterListenBar
              sourceId={unsafeLetterSourceId}
              text={fullUnsafeLetterText}
              sourceLanguageCode={displayLangCode}
              defaultLanguageCode={uiLang}
              strings={strings}
              label={strings.unsafeLetterReadyHeading}
              ephemeral
              onTranslatedReady={(lang, translatedText) => {
                if (lang !== displayLangCode) {
                  setTranslatedPreview({ lang, text: translatedText });
                } else {
                  setTranslatedPreview(null);
                }
              }}
            />

            {translatedPreview && (
              <div className="bg-[#FFFEFA] border border-[#1D3A36]/40 rounded-[18px] p-5 space-y-2.5 no-print">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[#1D3A36]">
                    {LANGUAGE_BY_CODE[translatedPreview.lang].native} (
                    {LANGUAGE_BY_CODE[translatedPreview.lang].en})
                  </p>
                  <button
                    type="button"
                    onClick={() => setTranslatedPreview(null)}
                    className="min-h-[48px] px-3 text-sm font-semibold text-[#49635B] cursor-pointer"
                  >
                    {strings.close}
                  </button>
                </div>
                <div
                  dir={
                    isRtlLanguage(translatedPreview.lang, translatedPreview.text) ? 'rtl' : 'ltr'
                  }
                  className={`text-lg leading-relaxed text-[#1D3A36] ${
                    LANGUAGE_BY_CODE[translatedPreview.lang].scriptClass
                  }`}
                >
                  <HighlightedSentences
                    sourceId={unsafeLetterSourceId}
                    text={translatedPreview.text}
                    asParagraphs
                  />
                </div>
              </div>
            )}

            {/* Formal draft letter on cream paper */}
            <article
              id="petition-paper"
              dir={displayRtl ? 'rtl' : 'ltr'}
              className={`bg-[#FFFEFA] border-2 border-[#1D3A36] rounded-[18px] p-6 sm:p-10 space-y-5 ${
                showEnglishLetter ? 'font-script-en' : petitionLangInfo.scriptClass
              }`}
            >
              <div className="pb-3 border-b border-[#D5DED6]">
                <p
                  dir="ltr"
                  className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#49635B]"
                >
                  {strings.draftLabel} · {strings.draftNotice}
                </p>
              </div>
              <div className="space-y-1.5 text-base sm:text-lg text-[#1D3A36] border-b border-[#D5DED6] pb-4">
                <p>
                  <strong>{toLabel}:</strong> {toVal}
                </p>
                <p>
                  <strong>{fromLabel}:</strong> {fromVal}
                </p>
                <p>
                  <strong>{subjectLabel}:</strong> {subjectVal}
                </p>
              </div>

              <div className="text-lg sm:text-xl leading-relaxed text-[#1D3A36]">
                <HighlightedSentences
                  sourceId={unsafeLetterSourceId}
                  text={displayPetitionBody}
                  asParagraphs
                  sentenceOffset={bodySentenceOffset}
                />
              </div>

              <div className="pt-4 border-t border-[#D5DED6] text-base font-semibold text-[#1D3A36]">
                {closingVal}
              </div>
            </article>

            {/* Letter actions: Print, Copy, English toggle */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[56px] px-5 py-3 rounded-xl bg-[#1D3A36] text-[#FFFEFA] font-bold text-lg flex items-center justify-center gap-2 hover:bg-[#152c29] cursor-pointer focus-on-dark"
              >
                <Printer className="w-5 h-5 shrink-0" />
                <span>{strings.printLetter}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyPetition()}
                className="min-h-[56px] px-5 py-3 rounded-xl border border-[#1D3A36] bg-[#FFFEFA] text-[#1D3A36] font-bold text-lg flex items-center justify-center gap-2 hover:bg-[#EEF1EC] cursor-pointer"
              >
                <Share2 className="w-5 h-5 shrink-0" />
                <span>{copiedLetter ? strings.sharedCopied : strings.shareLetter}</span>
              </button>

              {petitionLangCode !== 'en-IN' && (
                <button
                  type="button"
                  onClick={() => setShowEnglishLetter((prev) => !prev)}
                  className="sm:col-span-2 min-h-[56px] px-5 py-3 rounded-xl border border-[#1D3A36] bg-[#FFFEFA] text-[#1D3A36] font-bold text-lg flex items-center justify-center gap-2 hover:bg-[#EEF1EC] cursor-pointer"
                >
                  <Languages className="w-5 h-5 shrink-0" />
                  <span>
                    {showEnglishLetter ? strings.viewInPetitionLang : strings.viewInEnglish}
                  </span>
                </button>
              )}
            </div>

            <p className="text-sm text-[#49635B] no-print">{strings.unsafeNotEmergencyNote}</p>
          </section>
        ) : (
          <section className="bg-[#FFFEFA] border-2 border-[#D5DED6] rounded-[18px] p-6 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1.5 flex-1 min-w-[220px]">
                <h2 className="text-xl sm:text-2xl font-bold text-[#1D3A36]">
                  {formatTemplate(strings.unsafeWaitingThresholdTitle, {
                    min: place.minPeopleForLetter,
                  })}
                </h2>
                <p className="text-base text-[#49635B]">
                  {formatTemplate(strings.unsafeWaitingThresholdDesc, {
                    n: place.peopleCount,
                    min: place.minPeopleForLetter,
                  })}
                </p>
              </div>
              <ListenButton
                sourceId={`unsafe-waiting-${place.id}`}
                text={`${formatTemplate(strings.unsafeWaitingThresholdTitle, {
                  min: place.minPeopleForLetter,
                })} ${formatTemplate(strings.unsafeWaitingThresholdDesc, {
                  n: place.peopleCount,
                  min: place.minPeopleForLetter,
                })}`}
                languageCode={uiLang}
                sourceLanguageCode={uiLang}
                strings={strings}
                variant="subtle"
                ephemeral
              />
            </div>
          </section>
        )}

        {/* Speaker's own remove button (stored locally on their device, never returned in API) */}
        {ownerVoices.length > 0 && (
          <section className="bg-[#FFFEFA] border border-[#D5DED6] rounded-[18px] p-5 space-y-3 no-print">
            <p className="text-sm text-[#49635B]">{strings.unsafeRemoveVoiceNote}</p>
            <div className="flex flex-wrap gap-2">
              {ownerVoices.map((entry) => (
                <button
                  key={entry.voiceId}
                  type="button"
                  disabled={removingVoice}
                  onClick={() => void handleRemoveOwnVoice(entry)}
                  className="min-h-[48px] px-4 py-2 rounded-xl border border-[#B83232] text-[#B83232] font-bold text-base inline-flex items-center gap-2 hover:bg-[#fdf2f2] cursor-pointer disabled:opacity-60"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{strings.removeMyVoice}</span>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW B: START / JOIN AN UNSAFE PLACE (#/unsafe)
  // =========================================================================
  const showDanger = Boolean(understood?.dangerToLife) && !dangerDismissed;
  const showDuplicateChoice =
    Boolean(understood) &&
    !showDanger &&
    duplicateMatches.length > 0 &&
    !duplicateIgnored &&
    !joiningMatch;

  return (
    <div className="max-w-3xl mx-auto space-y-8 min-w-0">
      <button
        type="button"
        onClick={onBackHome}
        className="min-h-[48px] inline-flex items-center gap-2 text-base font-bold text-[#1D3A36] hover:underline cursor-pointer"
      >
        <ArrowLeft className="w-5 h-5" />
        <span>{strings.backHome}</span>
      </button>

      {topHelplineBar}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2 flex-1 min-w-[220px]">
          <h1 className="text-3xl sm:text-4xl font-bold text-[#1D3A36]">{strings.unsafeTitle}</h1>
          <p className="text-base text-[#49635B]">{strings.unsafePrivacyNote}</p>
        </div>
        <ListenButton
          sourceId="unsafe-intro-privacy"
          text={`${strings.unsafeTitle}. ${strings.unsafePrivacyNote}`}
          languageCode={uiLang}
          sourceLanguageCode={uiLang}
          strings={strings}
          variant="paper"
          ephemeral
        />
      </div>

      {step === 1 && !carriedVoice && (
        <details className="rounded-2xl border border-[#BDCDC1] bg-[#FFFEFA] no-print"
          onToggle={e => { if (!e.currentTarget.open) { stopAllAppSpeech(); setExampleCount(1); } }}>
          <summary className="cursor-pointer px-5 py-4 font-bold text-[#1D3A36] min-h-[52px]">
            {strings.tryExample} · {strings.exampleStop}
          </summary>
          <div className="px-5 pb-5 space-y-4">
            <p className="text-sm font-bold text-[#775016]">{strings.exampleNote}</p>
            <div className="flex gap-2" aria-hidden="true">
              {[1,2,3].map(i => <span key={i} className={'h-2 rounded-full flex-1 ' +
                (i <= exampleCount ? 'bg-[#1D3A36]' : 'bg-[#D5DED6]')} />)}
            </div>
            <div aria-live="polite" className="space-y-2">
              <h3 className="text-xl font-bold">{formatTemplate(strings.exampleCount,{n:exampleCount})}</h3>
              {exampleCount < 3 ? <p>{formatTemplate(strings.unsafeWaitingThresholdTitle,{min:3})}</p> :
                <div className="border-l-4 border-[#F2B632] pl-4">
                  <h4 className="font-bold">{strings.unsafeLetterReadyHeading}</h4>
                  <p>{strings.exampleJoint}</p>
                </div>}
            </div>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="px-4 py-3 min-h-[48px] bg-[#1D3A36] text-white font-bold rounded-xl"
                onClick={() => { stopAllAppSpeech(); setExampleCount(n => n === 3 ? 1 : n + 1); }}>
                {exampleCount === 3 ? strings.exampleRestart : strings.exampleNext}
              </button>
              <ListenButton sourceId={'unsafe-example-' + exampleCount} languageCode={uiLang}
                sourceLanguageCode={uiLang} strings={strings} variant="marigold" ephemeral
                text={[strings.exampleNote, strings.exampleStop, formatTemplate(strings.exampleCount,{n:exampleCount}),
                  exampleCount === 3 ? strings.exampleJoint : formatTemplate(strings.unsafeWaitingThresholdTitle,{min:3})].join(' ')} />
            </div>
          </div>
        </details>
      )}

      {/* Step indicator */}
      <div className="grid grid-cols-3 gap-2 text-sm font-semibold">
        {[strings.step1Label, strings.step2Label, strings.step3Label].map((label, idx) => {
          const stepNum = idx + 1;
          const active = step === stepNum;
          return (
            <div
              key={label}
              className={`p-3 rounded-xl border text-center ${
                active
                  ? 'bg-[#1D3A36] text-[#FFFEFA] border-[#1D3A36]'
                  : 'bg-[#FFFEFA] text-[#49635B] border-[#D5DED6]'
              }`}
            >
              {label}
            </div>
          );
        })}
      </div>

      {step === 1 && (
        <div className="bg-[#FFFEFA] border border-[#D5DED6] rounded-[18px] p-5 sm:p-6 space-y-5">
          <input
            type="search"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            placeholder={strings.searchStatePlaceholder}
            aria-label={strings.searchStatePlaceholder}
            className="w-full min-h-[56px] px-4 py-3 rounded-xl border border-[#D5DED6] bg-[#EEF1EC] text-[#1D3A36] text-lg placeholder:text-[#49635B]"
          />

          <div className="space-y-4">
            {onlyStates.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wide text-[#49635B]">
                  {strings.statesLabel}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {onlyStates.map((st) => (
                    <button
                      key={st.code}
                      type="button"
                      onClick={() => {
                        setStateCode(st.code);
                        setPetitionLanguageCode(st.suggestedPetitionLang);
                        setStep(2);
                      }}
                      className="min-h-[56px] px-3 py-2 rounded-xl border border-[#D5DED6] bg-[#EEF1EC] hover:border-[#1D3A36] text-start text-sm sm:text-base font-semibold text-[#1D3A36] cursor-pointer"
                    >
                      <span className="block text-xs text-[#49635B] font-bold">{st.code}</span>
                      <span>{getStateDisplayName(st.code, uiLang)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {onlyUts.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wide text-[#49635B]">
                  {strings.unionTerritoriesLabel}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {onlyUts.map((st) => (
                    <button
                      key={st.code}
                      type="button"
                      onClick={() => {
                        setStateCode(st.code);
                        setPetitionLanguageCode(st.suggestedPetitionLang);
                        setStep(2);
                      }}
                      className="min-h-[56px] px-3 py-2 rounded-xl border border-[#D5DED6] bg-[#EEF1EC] hover:border-[#1D3A36] text-start text-sm sm:text-base font-semibold text-[#1D3A36] cursor-pointer"
                    >
                      <span className="block text-xs text-[#49635B] font-bold">{st.code}</span>
                      <span>{getStateDisplayName(st.code, uiLang)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {step === 2 && stateCode && (
        <div className="bg-[#FFFEFA] border border-[#D5DED6] rounded-[18px] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-base font-bold text-[#49635B]">
              {getStateDisplayName(stateCode, uiLang)} ({stateCode})
            </p>
            <ListenButton
              sourceId="unsafe-step2-help"
              text={`${strings.unsafePlaceNameLabel}. ${strings.townNameLabel}. ${strings.petitionLanguageLabel}. ${strings.petitionLanguageHint}`}
              languageCode={uiLang}
              sourceLanguageCode={uiLang}
              strings={strings}
              variant="subtle"
              ephemeral
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="unsafe-place-name" className="block text-base font-bold text-[#1D3A36]">
              {strings.unsafePlaceNameLabel}
            </label>
            <input
              id="unsafe-place-name"
              type="text"
              value={placeName}
              onChange={(e) => setPlaceName(e.target.value)}
              placeholder={strings.unsafePlaceNamePlaceholder}
              className="w-full min-h-[56px] px-4 py-3 rounded-xl border border-[#D5DED6] bg-[#EEF1EC] text-[#1D3A36] text-lg placeholder:text-[#49635B]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="unsafe-town-name" className="block text-base font-bold text-[#1D3A36]">
              {strings.townNameLabel}
            </label>
            <input
              id="unsafe-town-name"
              type="text"
              value={townName}
              onChange={(e) => setTownName(e.target.value)}
              placeholder={strings.townNamePlaceholder}
              className="w-full min-h-[56px] px-4 py-3 rounded-xl border border-[#D5DED6] bg-[#EEF1EC] text-[#1D3A36] text-lg placeholder:text-[#49635B]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="unsafe-pet-lang" className="block text-base font-bold text-[#1D3A36]">
              {strings.petitionLanguageLabel}
            </label>
            <p className="text-sm text-[#49635B]">{strings.petitionLanguageHint}</p>
            <select
              id="unsafe-pet-lang"
              value={petitionLanguageCode}
              onChange={(e) => setPetitionLanguageCode(e.target.value as LanguageCode)}
              className="w-full min-h-[56px] px-4 py-3 rounded-xl border border-[#D5DED6] bg-[#EEF1EC] text-[#1D3A36] text-lg"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.native} — {lang.en}
                  {lang.code === STATE_BY_CODE[stateCode].suggestedPetitionLang
                    ? ` (${strings.suggestedLanguage})`
                    : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="min-h-[56px] px-5 py-3 rounded-xl border border-[#1D3A36] bg-[#FFFEFA] text-[#1D3A36] font-bold text-lg cursor-pointer"
            >
              {strings.prevStep}
            </button>
            <button
              type="button"
              disabled={!placeName.trim() || !townName.trim()}
              onClick={() => setStep(3)}
              className="flex-1 min-h-[56px] px-6 py-3 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-lg hover:bg-[#e5a824] cursor-pointer disabled:opacity-50"
            >
              {strings.nextStep}
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-5">
          {showDanger && understood ? (
            <DangerAlertPanel
              uiLang={uiLang}
              strings={strings}
              languageCode={understood.languageCode}
              onContinue={() => setDangerDismissed(true)}
            />
          ) : showDuplicateChoice ? (
            <div className="bg-[#FFFEFA] border-2 border-[#1D3A36] rounded-[18px] p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-xl font-bold text-[#1D3A36]">
                    {strings.unsafeDuplicateTitle}
                  </h2>
                  <p className="text-base text-[#49635B]">{strings.unsafeDuplicateSub}</p>
                </div>
                <ListenButton
                  sourceId="unsafe-duplicate-help"
                  text={`${strings.unsafeDuplicateTitle}. ${strings.unsafeDuplicateSub}`}
                  languageCode={uiLang}
                  sourceLanguageCode={uiLang}
                  strings={strings}
                  variant="subtle"
                  ephemeral
                />
              </div>
              <div className="space-y-3">
                {duplicateMatches.map((m) => (
                  <div
                    key={m.id}
                    className="p-4 rounded-xl bg-[#EEF1EC] border border-[#D5DED6] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-lg font-bold text-[#1D3A36]">
                        {m.placeName}, {m.townName}
                      </p>
                      <p className="text-sm text-[#49635B] tabular-nums">
                        {m.peopleCount} {strings.peopleLabel} · {m.languageCount}{' '}
                        {strings.languagesLabel}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setJoiningMatch(m)}
                      className="min-h-[52px] px-5 py-2.5 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-base cursor-pointer"
                    >
                      {strings.addVoiceThere}
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setDuplicateIgnored(true)}
                className="min-h-[48px] px-4 py-2 rounded-xl border border-[#1D3A36] bg-[#FFFEFA] text-[#1D3A36] font-semibold text-base cursor-pointer"
              >
                {strings.differentPlace}
              </button>
            </div>
          ) : understood ? (
            <div className="space-y-3">
              <p className="text-sm font-semibold text-[#1D3A36]">
                {strings.unsafeConfirmPrivacyNote}
              </p>
              <ConfirmVoice
                uiLang={uiLang}
                strings={strings}
                transcript={understood.transcript}
                en={understood.englishText}
                languageCode={understood.languageCode}
                days={0}
                saving={saving}
                ephemeral
                onConfirm={() => void handleConfirmSave()}
                onSpeakAgain={() => {
                  setUnderstood(null);
                  setVoiceError(null);
                }}
              />
            </div>
          ) : (
            <VoiceRecorder
              uiLang={uiLang}
              strings={strings}
              liveVoiceReady={liveVoiceReady}
              selectedLanguage={selectedLang}
              onSelectLanguage={setSelectedLang}
              onRecorded={(blob, lang) => void handleVoiceRecorded(blob, lang)}
              busy={understandingBusy}
              offlineMode="indexeddb"
              offlineScope="unsafe_new"
              onOpenSample={onOpenSample}
            />
          )}

          {voiceError && (
            <p role="alert" className="text-base font-semibold text-[#B83232]">
              {voiceError}
            </p>
          )}
        </div>
      )}

      {/* Existing reported unsafe places (ONLY counts and place names — ZERO individual voices) */}
      {recentPlaces.length > 0 && (
        <section className="space-y-3 pt-4 border-t border-[#D5DED6]">
          <h2 className="text-xl font-bold text-[#1D3A36]">{strings.unsafeOpenListTitle}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {recentPlaces.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onOpenPlace(p.id)}
                className="p-4 rounded-[18px] bg-[#FFFEFA] border border-[#D5DED6] hover:border-[#1D3A36] text-start space-y-1 cursor-pointer"
              >
                <p className="text-lg font-bold text-[#1D3A36] break-words">
                  {p.placeName}, {p.townName}
                </p>
                <p className="text-sm text-[#49635B] tabular-nums">
                  {getStateDisplayName(p.stateCode, uiLang)} · {p.peopleCount}{' '}
                  {strings.peopleLabel} · {p.languageCount} {strings.languagesLabel}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
