import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Image as ImageIcon,
  Languages,
  Mic,
  Printer,
  RotateCcw,
  Share2,
  Trash2,
} from 'lucide-react';
import {
  formatTemplate,
  isRtlLanguage,
  LANGUAGE_BY_CODE,
  NEUTRAL_COLLECTOR_EN,
  PROBLEM_BY_ID,
  STATE_BY_CODE,
  type LanguageCode,
  type PublicStreetView,
} from '../../shared/constants.ts';
import type { UIStrings } from '../../shared/uiStrings.ts';
import {
  approveStreetPetition,
  blobToBase64,
  fetchPetitionSpeech,
  getErrorText,
  getPhotoOwnerSecret,
  getVoiceOwnerSecret,
  judgePetitionApprovalVoice,
  objectToStreetPetition,
  removeStoredPhotoOwnerSecret,
  removeStreetPhoto,
  savePhotoOwnerSecret,
  uploadStreetPhoto,
} from '../lib/api.ts';
import { ensureAllRareScriptFonts, ensureFontForLanguage } from '../lib/fonts.ts';
import { preparePhotoJpeg } from '../lib/image.ts';
import { splitIntoSentences, useSpeech } from '../lib/speechContext.tsx';
import { DangerAlertPanel } from './DangerAlertPanel.tsx';
import { ApprovalRingSvg, PetitionMergeGraphic } from './Illustrations.tsx';
import { HighlightedSentences, LetterListenBar, ListenButton } from './SpeechControls.tsx';
import { VoiceRecorder } from './VoiceRecorder.tsx';

interface PetitionPaperProps {
  uiLang: LanguageCode;
  strings: UIStrings;
  street: PublicStreetView;
  liveVoiceReady: boolean;
  animationKey: number;
  animating: boolean;
  reducedMotion: boolean;
  onReplay: () => void;
  onStreetUpdated: (street: PublicStreetView) => void;
}

export function PetitionPaper({
  uiLang,
  strings,
  street,
  liveVoiceReady,
  animationKey,
  animating,
  reducedMotion,
  onReplay,
  onStreetUpdated,
}: PetitionPaperProps) {
  const speech = useSpeech();
  const stateInfo = STATE_BY_CODE[street.stateCode];
  const problemInfo = PROBLEM_BY_ID[street.problemType];
  const petitionLangCode: LanguageCode =
    street.petition.languageCode ?? street.petitionLanguageCode ?? stateInfo.suggestedPetitionLang;
  const petitionLangInfo = LANGUAGE_BY_CODE[petitionLangCode];

  const [showEnglish, setShowEnglish] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  // Translated text preview when user listens to the draft in another language
  const [translatedPreview, setTranslatedPreview] = useState<{
    lang: LanguageCode;
    text: string;
  } | null>(null);

  // Photo Proof state
  const [showPhotoUpload, setShowPhotoUpload] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [confirmRemovePhotoId, setConfirmRemovePhotoId] = useState<string | null>(null);
  const [removingPhotoId, setRemovingPhotoId] = useState<string | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  // Speaker approval & objection state
  const [approvalBusy, setApprovalBusy] = useState(false);
  const [approvalError, setApprovalError] = useState<string | null>(null);
  const [approvalVoiceOpen, setApprovalVoiceOpen] = useState(false);
  const [approvalVoiceLang, setApprovalVoiceLang] = useState<LanguageCode | 'unknown'>(uiLang);
  const [approvalUnclear, setApprovalUnclear] = useState(false);
  const [approvalDangerLang, setApprovalDangerLang] = useState<LanguageCode | null>(null);
  const [objectingMode, setObjectingMode] = useState(false);
  const [correctionText, setCorrectionText] = useState('');
  const [correctionLang, setCorrectionLang] = useState<LanguageCode | 'unknown'>(uiLang);
  const [loadingOwnLang, setLoadingOwnLang] = useState(false);
  const [ownLangPreview, setOwnLangPreview] = useState<{
    languageCode: LanguageCode;
    text: string;
  } | null>(null);

  useEffect(() => {
    setApprovalVoiceLang(uiLang);
    setCorrectionLang(uiLang);
  }, [uiLang]);

  useEffect(() => {
    ensureFontForLanguage(petitionLangCode);
    ensureAllRareScriptFonts();
  }, [petitionLangCode]);

  useEffect(() => {
    setTranslatedPreview(null);
    setOwnLangPreview(null);
  }, [street.id]);

  const activeBody = showEnglish ? street.petition.bodyEn : street.petition.bodyLocal;
  const displayedLangCode: LanguageCode = showEnglish ? 'en-IN' : petitionLangCode;

  const speakerLangNames = useMemo(() => {
    return street.counts.languages
      .map((code) => LANGUAGE_BY_CODE[code]?.native ?? code)
      .join(' · ');
  }, [street.counts.languages]);

  const headersLocal = street.petition.headersLocal ?? {
    toLabel: 'To',
    collectorLine: NEUTRAL_COLLECTOR_EN,
    fromLabel: 'From',
    residentsLabel: 'Residents of',
    subjectLabel: 'Subject',
    problemLabel: problemInfo.en,
    closingLine: 'Yours faithfully,',
    speakersLabel: 'Residents who spoke',
  };

  const toHeading = showEnglish ? 'To' : headersLocal.toLabel;
  const toValue = showEnglish
    ? `${NEUTRAL_COLLECTOR_EN}, ${street.townName}, ${stateInfo.nameEn}`
    : `${headersLocal.collectorLine}, ${street.townName}, ${
        petitionLangCode === 'ta-IN' ? stateInfo.nameTa : stateInfo.nameEn
      }`;

  const fromHeading = showEnglish ? 'From' : headersLocal.fromLabel;
  const fromValue = showEnglish
    ? `Residents of ${street.streetName}, ${street.townName}`
    : petitionLangCode === 'en-IN'
    ? `Residents of ${street.streetName}, ${street.townName}`
    : `${street.streetName}, ${street.townName} — ${headersLocal.residentsLabel}`;

  const subjectHeading = showEnglish ? 'Subject' : headersLocal.subjectLabel;
  const subjectValue = showEnglish
    ? `${problemInfo.en} — ${street.streetName}, ${street.townName}`
    : `${headersLocal.problemLabel} — ${street.streetName}, ${street.townName}`;

  const speakersHeading = showEnglish ? 'Languages of the speakers' : headersLocal.speakersLabel;
  const closingLine = showEnglish
    ? 'Yours faithfully, Residents of the street'
    : headersLocal.closingLine;

  const paperRtl = !showEnglish && isRtlLanguage(petitionLangCode, street.petition.bodyLocal);

  // Sample street rule: in any non-Tamil interface, show the English letter directly under the Tamil letter
  const showSampleEnglishBelow =
    street.isSample && uiLang !== 'ta-IN' && !showEnglish && Boolean(street.petition.bodyEn);

  // Full speakable letter (To, From, Subject, Body, Closing/Signature, Speaker languages)
  const primaryLetterSourceId = `street-petition-primary-${street.id}-${showEnglish ? 'en' : 'local'}`;
  const primaryHeaderLines = useMemo(
    () => [
      `${toHeading}: ${toValue}.`,
      `${fromHeading}: ${fromValue}.`,
      `${subjectHeading}: ${subjectValue}.`,
    ],
    [toHeading, toValue, fromHeading, fromValue, subjectHeading, subjectValue]
  );
  const primaryClosingLines = useMemo(
    () => [
      closingLine,
      ...(speakerLangNames ? [`${speakersHeading}: ${speakerLangNames}.`] : []),
    ],
    [closingLine, speakerLangNames, speakersHeading]
  );
  const fullPrimaryLetterText = useMemo(
    () => [...primaryHeaderLines, activeBody, ...primaryClosingLines].join('\n'),
    [primaryHeaderLines, activeBody, primaryClosingLines]
  );
  const primaryBodySentenceOffset = useMemo(
    () => splitIntoSentences(primaryHeaderLines.join('\n')).length,
    [primaryHeaderLines]
  );

  // Sample English draft below (full speakable text incl. headers & closing)
  const sampleEnSourceId = `street-petition-sample-en-${street.id}`;
  const sampleEnHeaderLines = useMemo(
    () => [
      `To: ${NEUTRAL_COLLECTOR_EN}, ${street.townName}, ${stateInfo.nameEn}.`,
      `From: Residents of ${street.streetName}, ${street.townName}.`,
      `Subject: ${problemInfo.en} — ${street.streetName}, ${street.townName}.`,
    ],
    [street.townName, street.streetName, stateInfo.nameEn, problemInfo.en]
  );
  const fullSampleEnLetterText = useMemo(
    () =>
      [
        ...sampleEnHeaderLines,
        street.petition.bodyEn,
        'Yours faithfully, Residents of the street.',
      ].join('\n'),
    [sampleEnHeaderLines, street.petition.bodyEn]
  );
  const sampleEnBodyOffset = useMemo(
    () => splitIntoSentences(sampleEnHeaderLines.join('\n')).length,
    [sampleEnHeaderLines]
  );

  const handlePrint = () => {
    window.print();
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/#/s/${street.id}`;
    const fullText = `${subjectValue}\n\n${activeBody}\n\n${shareUrl}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: `${street.streetName}, ${street.townName}`,
          text: fullText,
          url: shareUrl,
        });
        return;
      } catch {
        // Fall through to copy
      }
    }

    try {
      await navigator.clipboard.writeText(fullText);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2500);
    } catch {
      setCopiedShare(false);
    }
  };

  const handlePhotoSelected = async (file: File | undefined) => {
    if (!file) return;
    setUploadingPhoto(true);
    setPhotoError(null);
    try {
      const jpegBlob = await preparePhotoJpeg(file);
      const res = await uploadStreetPhoto(street.id, jpegBlob);
      savePhotoOwnerSecret(res.photoId, res.ownerSecret);
      onStreetUpdated(res.street);
      setShowPhotoUpload(false);
    } catch (err) {
      if (err instanceof Error && err.message === 'PHOTO_TOO_LARGE') {
        setPhotoError(strings.photoTooLarge);
      } else if (
        err instanceof Error &&
        (err.message === 'IMAGE_DECODE_FAILED' || err.message === 'IMAGE_ENCODE_FAILED')
      ) {
        setPhotoError(strings.photoDecodeError);
      } else {
        setPhotoError(getErrorText(err, uiLang, strings));
      }
    } finally {
      setUploadingPhoto(false);
      if (cameraInputRef.current) cameraInputRef.current.value = '';
      if (galleryInputRef.current) galleryInputRef.current.value = '';
    }
  };

  const handleRemovePhoto = async (photoId: string) => {
    const secret = getPhotoOwnerSecret(photoId);
    if (!secret) return;
    setRemovingPhotoId(photoId);
    setPhotoError(null);
    try {
      const res = await removeStreetPhoto(street.id, photoId, secret);
      removeStoredPhotoOwnerSecret(photoId);
      onStreetUpdated(res.street);
      setConfirmRemovePhotoId(null);
    } catch (err) {
      setPhotoError(getErrorText(err, uiLang, strings));
    } finally {
      setRemovingPhotoId(null);
    }
  };

  // Owned counted voices on this device (speakers who can approve or object to this draft)
  const ownedCountedVoices = useMemo(() => {
    if (street.isSample) return [];
    return street.voices.filter((v) => v.countsInPetition && Boolean(getVoiceOwnerSecret(v.id)));
  }, [street.isSample, street.voices]);

  const approvedSet = useMemo(
    () => new Set(street.petition.approvedVoiceIds ?? []),
    [street.petition.approvedVoiceIds]
  );

  // Pick the first unapproved owned speaker voice, or fallback to the first owned voice
  const activeSpeakerVoice = useMemo(() => {
    if (ownedCountedVoices.length === 0) return null;
    return ownedCountedVoices.find((v) => !approvedSet.has(v.id)) ?? ownedCountedVoices[0];
  }, [ownedCountedVoices, approvedSet]);

  const activeSpeakerApproved = activeSpeakerVoice ? approvedSet.has(activeSpeakerVoice.id) : false;

  const handleOpenDraftInSpeakerLang = async (langCode: LanguageCode) => {
    ensureFontForLanguage(langCode);
    setApprovalError(null);
    if (!liveVoiceReady) {
      setApprovalError(strings.liveVoiceNotConnected);
      return;
    }
    setLoadingOwnLang(true);
    try {
      const res = await fetchPetitionSpeech(street.id, langCode);
      setOwnLangPreview({
        languageCode: langCode,
        text: res.translatedText,
      });
      void speech.playText({
        sourceId: `own-lang-approval-${street.id}-${langCode}`,
        label: strings.openDraftInMyLanguage,
        text: res.translatedText,
        languageCode: langCode,
        sourceLanguageCode: langCode,
      });
    } catch (err) {
      setApprovalError(getErrorText(err, uiLang, strings));
    } finally {
      setLoadingOwnLang(false);
    }
  };

  const handleApproveDraft = async () => {
    if (!activeSpeakerVoice) return;
    const ownerSecret = getVoiceOwnerSecret(activeSpeakerVoice.id);
    if (!ownerSecret) return;
    setApprovalBusy(true);
    setApprovalError(null);
    setApprovalUnclear(false);
    try {
      const res = await approveStreetPetition(street.id, activeSpeakerVoice.id, ownerSecret);
      onStreetUpdated(res.street);
      setApprovalVoiceOpen(false);
      setObjectingMode(false);
    } catch (err) {
      setApprovalError(getErrorText(err, uiLang, strings));
    } finally {
      setApprovalBusy(false);
    }
  };

  const handleApprovalVoiceRecorded = async (wav: Blob, lang: LanguageCode | 'unknown') => {
    if (!activeSpeakerVoice) return;
    const ownerSecret = getVoiceOwnerSecret(activeSpeakerVoice.id);
    if (!ownerSecret) return;
    setApprovalBusy(true);
    setApprovalError(null);
    setApprovalUnclear(false);
    try {
      const judged = await judgePetitionApprovalVoice(street.id, wav, lang);
      if (judged.dangerToLife) {
        setApprovalDangerLang(judged.languageCode);
      }
      if (judged.decision === 'approve') {
        const res = await approveStreetPetition(street.id, activeSpeakerVoice.id, ownerSecret);
        onStreetUpdated(res.street);
        setApprovalVoiceOpen(false);
        setObjectingMode(false);
      } else if (judged.decision === 'object') {
        setApprovalVoiceOpen(false);
        setObjectingMode(true);
        setCorrectionText(judged.transcript || judged.en || '');
      } else {
        setApprovalUnclear(true);
      }
    } catch (err) {
      setApprovalError(getErrorText(err, uiLang, strings));
    } finally {
      setApprovalBusy(false);
    }
  };

  const handleSubmitSpokenCorrection = async (wav: Blob, lang: LanguageCode | 'unknown') => {
    if (!activeSpeakerVoice) return;
    const ownerSecret = getVoiceOwnerSecret(activeSpeakerVoice.id);
    if (!ownerSecret) return;
    setApprovalBusy(true);
    setApprovalError(null);
    try {
      const audioBase64 = await blobToBase64(wav);
      const res = await objectToStreetPetition(street.id, {
        voiceId: activeSpeakerVoice.id,
        ownerSecret,
        audioBase64,
        languageCode: lang,
      });
      onStreetUpdated(res.street);
      setObjectingMode(false);
      setCorrectionText('');
      setOwnLangPreview(null);
    } catch (err) {
      setApprovalError(getErrorText(err, uiLang, strings));
    } finally {
      setApprovalBusy(false);
    }
  };

  const handleSubmitTypedCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSpeakerVoice || !correctionText.trim()) return;
    const ownerSecret = getVoiceOwnerSecret(activeSpeakerVoice.id);
    if (!ownerSecret) return;
    setApprovalBusy(true);
    setApprovalError(null);
    try {
      const res = await objectToStreetPetition(street.id, {
        voiceId: activeSpeakerVoice.id,
        ownerSecret,
        correctionTranscript: correctionText.trim(),
        correctionEn: correctionText.trim(),
        languageCode: activeSpeakerVoice.languageCode,
      });
      onStreetUpdated(res.street);
      setObjectingMode(false);
      setCorrectionText('');
      setOwnLangPreview(null);
    } catch (err) {
      setApprovalError(getErrorText(err, uiLang, strings));
    } finally {
      setApprovalBusy(false);
    }
  };

  const shouldAnimateReveal = animating && !reducedMotion && !showEnglish;
  const photos = street.photos ?? [];
  const approvalSummary = street.approvalSummary ?? {
    approvedCount: 0,
    totalSpeakers: street.counts.peopleCount,
    allApproved: false,
  };
  const showRealApprovalRing = !street.isSample && approvalSummary.totalSpeakers > 0;

  return (
    <section className="space-y-5 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="min-w-0">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#1D3A36] break-words">
            {strings.petitionHeading}
          </h2>
          <p className="text-base text-[#49635B]">
            {strings.petitionIn}:{' '}
            <span className={`font-semibold text-[#1D3A36] ${petitionLangInfo.scriptClass}`}>
              {petitionLangInfo.native}
            </span>{' '}
            ({petitionLangInfo.en})
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowEnglish(false);
            onReplay();
          }}
          className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#1D3A36] bg-[#FFFEFA] text-[#1D3A36] font-bold text-base flex items-center gap-2 hover:bg-[#EEF1EC] transition-colors cursor-pointer shrink-0"
        >
          <RotateCcw className="w-4 h-4 shrink-0" />
          <span>{strings.replayAnimation}</span>
        </button>
      </div>

      {/* Real 64px SVG Approval Ring — NEVER rendered on sample street or when denominator is unavailable */}
      {showRealApprovalRing && (
        <div className="bg-[#FFFEFA] border border-[#D5DED6] rounded-[18px] px-5 py-4 flex flex-wrap items-center justify-between gap-4 no-print">
          <ApprovalRingSvg
            approved={approvalSummary.approvedCount}
            total={approvalSummary.totalSpeakers}
            label={formatTemplate(strings.speakersApprovedCount, {
              approved: approvalSummary.approvedCount,
              total: approvalSummary.totalSpeakers,
            })}
          />
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm sm:text-base text-[#49635B]">{strings.draftNotice}</p>
            <ListenButton
              sourceId={`petition-approval-status-${street.id}`}
              text={`${formatTemplate(strings.speakersApprovedCount, {
                approved: approvalSummary.approvedCount,
                total: approvalSummary.totalSpeakers,
              })}. ${strings.draftNotice}`}
              languageCode={uiLang}
              sourceLanguageCode={uiLang}
              strings={strings}
              variant="subtle"
            />
          </div>
        </div>
      )}

      {/* Animated SVG lines from ONLY included voices' languages converging into the sheet of paper (600ms) */}
      <PetitionMergeGraphic languages={street.counts.languages} replayKey={animationKey} />

      {/* Full-width "Hear this letter in my language" bar ABOVE the primary draft letter */}
      <LetterListenBar
        sourceId={primaryLetterSourceId}
        text={fullPrimaryLetterText}
        sourceLanguageCode={displayedLangCode}
        defaultLanguageCode={uiLang}
        strings={strings}
        label={strings.petitionHeading}
        onTranslatedReady={(lang, translatedText) => {
          if (lang !== displayedLangCode) {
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
              className="min-h-[48px] px-3 text-sm font-semibold text-[#49635B] hover:text-[#1D3A36] cursor-pointer"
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
              sourceId={primaryLetterSourceId}
              text={translatedPreview.text}
              asParagraphs
            />
          </div>
        </div>
      )}

      {/* Print Root: Page 1 = #petition-paper, Page 2 = #petition-enclosures */}
      <div id="petition-print-root" className="space-y-5">
        <article
          key={`paper-${animationKey}-${showEnglish ? 'en' : 'local'}`}
          id="petition-paper"
          dir={paperRtl ? 'rtl' : 'ltr'}
          className={`bg-[#FFFEFA] border border-[#C6CFC4] rounded-[18px] p-5 sm:p-8 md:p-10 space-y-6 text-[#1D3A36] ${
            showEnglish ? 'font-script-en' : petitionLangInfo.scriptClass
          } ${shouldAnimateReveal ? 'petition-sheet-rise' : ''}`}
        >
          <div className="pb-3 border-b border-[#D5DED6]">
            <p
              dir="ltr"
              className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#49635B]"
            >
              {strings.draftLabel} · {strings.draftNotice}
            </p>
          </div>

          <div className="space-y-4 pb-5 border-b border-[#D5DED6]">
            <div>
              <p className="text-sm font-semibold text-[#49635B]">{toHeading}</p>
              <p className="text-lg sm:text-xl font-bold leading-snug mt-0.5 break-words">
                {toValue}
              </p>
            </div>

            <div>
              <p className="text-sm font-semibold text-[#49635B]">{fromHeading}</p>
              <p className="text-lg font-semibold leading-snug mt-0.5 break-words">
                {fromValue}
              </p>
            </div>

            <div>
              <p className="text-sm font-semibold text-[#49635B]">{subjectHeading}</p>
              <p className="text-lg sm:text-xl font-bold leading-snug mt-0.5 break-words">
                {subjectValue}
              </p>
            </div>
          </div>

          <div
            className={`text-lg sm:text-xl leading-[1.8] ${
              shouldAnimateReveal ? 'petition-line-write' : ''
            }`}
            style={shouldAnimateReveal ? { ['--line-idx' as string]: 1 } : undefined}
          >
            <HighlightedSentences
              sourceId={primaryLetterSourceId}
              text={activeBody}
              asParagraphs
              sentenceOffset={primaryBodySentenceOffset}
            />
          </div>

          <div className="pt-5 border-t border-[#D5DED6] space-y-2">
            <p className="text-base sm:text-lg font-semibold text-[#1D3A36]">{closingLine}</p>
            {speakerLangNames && (
              <p className="text-sm sm:text-base text-[#49635B]">
                {speakersHeading}:{' '}
                <span className="text-[#1D3A36] font-semibold">{speakerLangNames}</span>
              </p>
            )}
            {showRealApprovalRing && (
              <p dir="ltr" className="text-sm font-semibold text-[#49635B] tabular-nums pt-1">
                {formatTemplate(
                  approvalSummary.allApproved
                    ? strings.printedAllApprovedNote
                    : strings.printedApprovalNote,
                  {
                    approved: approvalSummary.approvedCount,
                    total: approvalSummary.totalSpeakers,
                  }
                )}
              </p>
            )}
          </div>
        </article>

        {/* Sample street in any non-Tamil interface: English draft right under Tamil letter, WITH its own LetterListenBar */}
        {showSampleEnglishBelow && (
          <div className="space-y-3 no-print">
            <LetterListenBar
              sourceId={sampleEnSourceId}
              text={fullSampleEnLetterText}
              sourceLanguageCode="en-IN"
              defaultLanguageCode="en-IN"
              strings={strings}
              label={strings.englishVersionHeading}
            />
            <article
              dir="ltr"
              className="bg-[#FFFEFA] border border-[#D5DED6] rounded-[18px] p-5 sm:p-7 space-y-4 text-[#1D3A36] font-script-en"
            >
              <p className="text-sm font-bold uppercase tracking-wide text-[#49635B]">
                {strings.draftLabel} · {strings.englishVersionHeading}
              </p>
              <div className="space-y-1.5 text-base text-[#49635B] pb-3 border-b border-[#E3E8E2]">
                <p>
                  <strong className="text-[#1D3A36]">To:</strong> {NEUTRAL_COLLECTOR_EN},{' '}
                  {street.townName}, {stateInfo.nameEn}
                </p>
                <p>
                  <strong className="text-[#1D3A36]">From:</strong> Residents of {street.streetName}
                  , {street.townName}
                </p>
                <p>
                  <strong className="text-[#1D3A36]">Subject:</strong> {problemInfo.en} —{' '}
                  {street.streetName}, {street.townName}
                </p>
              </div>
              <div className="text-lg leading-relaxed text-[#1D3A36]">
                <HighlightedSentences
                  sourceId={sampleEnSourceId}
                  text={street.petition.bodyEn}
                  asParagraphs
                  sentenceOffset={sampleEnBodyOffset}
                />
              </div>
              <p className="text-base font-semibold text-[#1D3A36] pt-3 border-t border-[#E3E8E2]">
                Yours faithfully, Residents of the street
              </p>
            </article>
          </div>
        )}

        {/* Photo Enclosures — appears under the letter and prints on page 2 */}
        {photos.length > 0 && (
          <section
            id="petition-enclosures"
            className="bg-[#FFFEFA] border border-[#C6CFC4] rounded-[18px] p-6 space-y-4"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[#D5DED6]">
              <h3 className="text-xl font-bold text-[#1D3A36]">
                {strings.enclosuresHeading} ({photos.length}/3)
              </h3>
              <p className="text-sm text-[#49635B]">
                {street.streetName}, {street.townName}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {photos.map((photo, idx) => {
                const canRemove = !street.isSample && Boolean(getPhotoOwnerSecret(photo.id));
                const src = `/api/streets/${encodeURIComponent(
                  street.id
                )}/photos/${encodeURIComponent(photo.id)}`;
                return (
                  <figure key={photo.id} className="space-y-2">
                    <div className="border border-[#D5DED6] rounded-xl overflow-hidden bg-[#EEF1EC]">
                      <img
                        src={src}
                        alt={`${strings.enclosurePhotoAlt} ${idx + 1}`}
                        className="w-full h-48 object-cover block"
                      />
                    </div>
                    <figcaption className="text-sm text-[#49635B] tabular-nums">
                      {strings.enclosuresHeading} {idx + 1}
                    </figcaption>

                    {canRemove && (
                      <div className="no-print">
                        {confirmRemovePhotoId === photo.id ? (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <span className="text-sm font-semibold text-[#1D3A36]">
                              {strings.confirmRemovePhoto}
                            </span>
                            <button
                              type="button"
                              disabled={removingPhotoId === photo.id}
                              onClick={() => void handleRemovePhoto(photo.id)}
                              className="min-h-[48px] px-3.5 py-2 rounded-xl bg-[#B83232] text-[#FFFEFA] text-sm font-bold cursor-pointer focus-on-dark"
                            >
                              {strings.yesRemove}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRemovePhotoId(null)}
                              className="min-h-[48px] px-3.5 py-2 rounded-xl border border-[#D5DED6] text-sm font-semibold text-[#1D3A36] cursor-pointer"
                            >
                              {strings.cancel}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmRemovePhotoId(photo.id)}
                            className="min-h-[48px] inline-flex items-center gap-1.5 text-sm font-bold text-[#B83232] hover:underline cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                            <span>{strings.removePhoto}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </figure>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Speaker approval & correction workflow ("Does this say what you said?") */}
      {!street.isSample && activeSpeakerVoice && (
        <section className="bg-[#FFFEFA] border-2 border-[#1D3A36] rounded-[18px] p-5 sm:p-6 space-y-4 no-print">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-xl sm:text-2xl font-bold text-[#1D3A36]">
                {strings.doesThisSayWhatYouSaid}
              </h3>
              <p className="text-base text-[#49635B]">{strings.approveByVoiceOrButtons}</p>
            </div>
            <ListenButton
              sourceId={`approval-prompt-${street.id}`}
              text={`${strings.doesThisSayWhatYouSaid} ${strings.approveByVoiceOrButtons}`}
              languageCode={uiLang}
              sourceLanguageCode={uiLang}
              strings={strings}
              variant="subtle"
            />
          </div>

          {/* Open draft in speaker's own language via shared Sarvam speech engine */}
          <div className="space-y-3">
            <button
              type="button"
              disabled={loadingOwnLang}
              onClick={() => void handleOpenDraftInSpeakerLang(activeSpeakerVoice.languageCode)}
              className="min-h-[56px] px-5 py-3 rounded-xl border border-[#1D3A36] bg-[#EEF1EC] text-[#1D3A36] font-bold text-base inline-flex items-center gap-2 hover:bg-[#e2e7df] cursor-pointer disabled:opacity-60"
            >
              <span>
                {loadingOwnLang
                  ? strings.loadingAudio
                  : `${strings.openDraftInMyLanguage} (${
                      LANGUAGE_BY_CODE[activeSpeakerVoice.languageCode].native
                    })`}
              </span>
            </button>

            {ownLangPreview && (
              <div className="p-4 rounded-xl bg-[#EEF1EC] border border-[#D5DED6] space-y-2.5">
                <div
                  dir={
                    isRtlLanguage(ownLangPreview.languageCode, ownLangPreview.text) ? 'rtl' : 'ltr'
                  }
                  className={`text-lg leading-relaxed text-[#1D3A36] font-semibold ${
                    LANGUAGE_BY_CODE[ownLangPreview.languageCode].scriptClass
                  }`}
                >
                  <HighlightedSentences
                    sourceId={`own-lang-approval-${street.id}-${ownLangPreview.languageCode}`}
                    text={ownLangPreview.text}
                    asParagraphs
                  />
                </div>
                <ListenButton
                  sourceId={`own-lang-approval-${street.id}-${ownLangPreview.languageCode}`}
                  text={ownLangPreview.text}
                  languageCode={ownLangPreview.languageCode}
                  sourceLanguageCode={ownLangPreview.languageCode}
                  strings={strings}
                  variant="paper"
                />
              </div>
            )}
          </div>

          {approvalDangerLang && (
            <DangerAlertPanel
              uiLang={uiLang}
              strings={strings}
              languageCode={approvalDangerLang}
              onContinue={() => setApprovalDangerLang(null)}
            />
          )}

          {activeSpeakerApproved && !objectingMode && (
            <p className="text-base font-bold text-[#1D3A36] inline-flex items-center gap-2">
              <Check className="w-5 h-5 shrink-0" />
              <span>{strings.alreadyApprovedThisDraft}</span>
            </p>
          )}

          {/* Two big buttons: Yes / No, change it + Answer by voice */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {!activeSpeakerApproved && (
              <button
                type="button"
                disabled={approvalBusy}
                onClick={() => void handleApproveDraft()}
                className="min-h-[56px] px-5 py-3 rounded-xl bg-[#1D3A36] text-[#FFFEFA] font-bold text-lg inline-flex items-center justify-center gap-2 hover:bg-[#152c29] cursor-pointer disabled:opacity-60 focus-on-dark"
              >
                <Check className="w-5 h-5 shrink-0" />
                <span>{strings.approveLetterYes}</span>
              </button>
            )}

            <button
              type="button"
              disabled={approvalBusy}
              onClick={() => {
                setObjectingMode((prev) => !prev);
                setApprovalVoiceOpen(false);
                setApprovalUnclear(false);
                setApprovalError(null);
              }}
              className={`${
                activeSpeakerApproved ? 'sm:col-span-2' : ''
              } min-h-[56px] px-5 py-3 rounded-xl border-2 border-[#1D3A36] bg-[#FFFEFA] text-[#1D3A36] font-bold text-lg hover:bg-[#EEF1EC] cursor-pointer disabled:opacity-60`}
            >
              {strings.approveLetterNoChange}
            </button>
          </div>

          {!activeSpeakerApproved && !objectingMode && (
            <div className="space-y-3 pt-1">
              <button
                type="button"
                disabled={approvalBusy}
                onClick={() => {
                  setApprovalVoiceOpen((prev) => !prev);
                  setApprovalUnclear(false);
                  setApprovalError(null);
                }}
                className="min-h-[52px] px-5 py-2.5 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-base inline-flex items-center gap-2 hover:bg-[#e5a824] cursor-pointer disabled:opacity-60"
              >
                <Mic className="w-5 h-5 shrink-0" />
                <span>{approvalVoiceOpen ? strings.close : strings.approveAnswerByVoice}</span>
              </button>

              {approvalVoiceOpen && (
                <VoiceRecorder
                  uiLang={uiLang}
                  strings={strings}
                  liveVoiceReady={liveVoiceReady}
                  selectedLanguage={approvalVoiceLang}
                  onSelectLanguage={setApprovalVoiceLang}
                  onRecorded={(wav, lang) => void handleApprovalVoiceRecorded(wav, lang)}
                  busy={approvalBusy}
                  compactLanguages
                />
              )}

              {approvalUnclear && (
                <p role="alert" className="text-base font-semibold text-[#B83232]">
                  {strings.approveVoiceUnclear}
                </p>
              )}
            </div>
          )}

          {/* Objection correction flow */}
          {objectingMode && (
            <div className="pt-4 border-t border-[#D5DED6] space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <h4 className="text-lg font-bold text-[#1D3A36]">
                    {strings.speakCorrectionTitle}
                  </h4>
                  <p className="text-sm text-[#49635B]">{strings.speakCorrectionSub}</p>
                </div>
                <ListenButton
                  sourceId={`correction-help-${street.id}`}
                  text={`${strings.speakCorrectionTitle}. ${strings.speakCorrectionSub}`}
                  languageCode={uiLang}
                  sourceLanguageCode={uiLang}
                  strings={strings}
                  variant="subtle"
                />
              </div>

              <VoiceRecorder
                uiLang={uiLang}
                strings={strings}
                liveVoiceReady={liveVoiceReady}
                selectedLanguage={correctionLang}
                onSelectLanguage={setCorrectionLang}
                onRecorded={(wav, lang) => void handleSubmitSpokenCorrection(wav, lang)}
                busy={approvalBusy}
                compactLanguages
              />

              <form onSubmit={(e) => void handleSubmitTypedCorrection(e)} className="space-y-3">
                <label
                  htmlFor="petition-correction-input"
                  className="block text-sm font-bold text-[#1D3A36]"
                >
                  {strings.orTypeCorrection}
                </label>
                <textarea
                  id="petition-correction-input"
                  rows={2}
                  value={correctionText}
                  onChange={(e) => setCorrectionText(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-[#D5DED6] bg-[#EEF1EC] text-[#1D3A36] text-base"
                />
                <div className="flex flex-wrap gap-3">
                  <button
                    type="submit"
                    disabled={approvalBusy || !correctionText.trim()}
                    className="min-h-[52px] px-5 py-2.5 rounded-xl bg-[#1D3A36] text-[#FFFEFA] font-bold text-base cursor-pointer disabled:opacity-50 focus-on-dark"
                  >
                    {approvalBusy ? strings.rewritingDraft : strings.submitCorrection}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setObjectingMode(false);
                      setCorrectionText('');
                    }}
                    className="min-h-[52px] px-4 py-2.5 rounded-xl border border-[#D5DED6] bg-[#FFFEFA] text-[#1D3A36] font-semibold text-base cursor-pointer"
                  >
                    {strings.cancel}
                  </button>
                </div>
              </form>
            </div>
          )}

          {approvalError && (
            <p role="alert" className="text-base font-semibold text-[#B83232]">
              {approvalError}
            </p>
          )}
        </section>
      )}

      {/* Petition Action Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 no-print">
        <button
          type="button"
          onClick={handlePrint}
          className="min-h-[56px] px-5 py-3 rounded-xl bg-[#1D3A36] text-[#FFFEFA] font-bold text-lg flex items-center justify-center gap-2 hover:bg-[#152c29] transition-colors cursor-pointer focus-on-dark"
        >
          <Printer className="w-5 h-5 shrink-0" />
          <span>{strings.printLetter}</span>
        </button>

        <button
          type="button"
          onClick={() => void handleShare()}
          className="min-h-[56px] px-5 py-3 rounded-xl border border-[#1D3A36] bg-[#FFFEFA] text-[#1D3A36] font-bold text-lg flex items-center justify-center gap-2 hover:bg-[#EEF1EC] transition-colors cursor-pointer"
        >
          <Share2 className="w-5 h-5 shrink-0" />
          <span>{copiedShare ? strings.sharedCopied : strings.shareLetter}</span>
        </button>

        {petitionLangCode !== 'en-IN' && (
          <button
            type="button"
            onClick={() => setShowEnglish((prev) => !prev)}
            className="sm:col-span-2 min-h-[56px] px-5 py-3 rounded-xl border border-[#1D3A36] bg-[#FFFEFA] text-[#1D3A36] font-bold text-lg flex items-center justify-center gap-2 hover:bg-[#EEF1EC] transition-colors cursor-pointer"
          >
            <Languages className="w-5 h-5 shrink-0" />
            <span>{showEnglish ? strings.viewInPetitionLang : strings.viewInEnglish}</span>
          </button>
        )}

        {/* Add a photo button (real streets, up to 3 photos) */}
        {!street.isSample && (
          <button
            type="button"
            disabled={photos.length >= 3}
            onClick={() => {
              setPhotoError(null);
              setShowPhotoUpload((prev) => !prev);
            }}
            className="sm:col-span-2 min-h-[56px] px-5 py-3 rounded-xl border border-[#1D3A36] bg-[#FFFEFA] text-[#1D3A36] font-bold text-lg flex items-center justify-center gap-2 hover:bg-[#EEF1EC] transition-colors cursor-pointer disabled:opacity-50"
          >
            <Camera className="w-5 h-5 shrink-0" />
            <span>
              {photos.length >= 3
                ? strings.photoMaxReached
                : `${strings.addPhoto} (${photos.length}/3)`}
            </span>
          </button>
        )}
      </div>

      {/* Add Photo panel with privacy warning before upload */}
      {showPhotoUpload && !street.isSample && photos.length < 3 && (
        <div className="bg-[#FFFEFA] border border-[#1D3A36] rounded-[18px] p-5 space-y-4 no-print">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <p className="text-lg font-bold text-[#1D3A36]">{strings.photoPrivacyWarning}</p>
              <p className="text-sm text-[#49635B]">{strings.photoNoAiNote}</p>
            </div>
            <ListenButton
              sourceId={`photo-privacy-${street.id}`}
              text={`${strings.photoPrivacyWarning} ${strings.photoNoAiNote}`}
              languageCode={uiLang}
              sourceLanguageCode={uiLang}
              strings={strings}
              variant="subtle"
            />
          </div>

          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => void handlePhotoSelected(e.target.files?.[0])}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => void handlePhotoSelected(e.target.files?.[0])}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => cameraInputRef.current?.click()}
              className="min-h-[56px] px-5 py-3 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-lg flex items-center justify-center gap-2 hover:bg-[#e5a824] cursor-pointer disabled:opacity-60"
            >
              <Camera className="w-5 h-5 shrink-0" />
              <span>{uploadingPhoto ? strings.photoUploading : strings.takePhoto}</span>
            </button>

            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => galleryInputRef.current?.click()}
              className="min-h-[56px] px-5 py-3 rounded-xl border border-[#1D3A36] bg-[#EEF1EC] text-[#1D3A36] font-semibold text-lg flex items-center justify-center gap-2 hover:bg-[#e2e7df] cursor-pointer disabled:opacity-60"
            >
              <ImageIcon className="w-5 h-5 shrink-0" />
              <span>{strings.chooseGallery}</span>
            </button>
          </div>

          {photoError && (
            <p role="alert" className="text-base font-semibold text-[#B83232]">
              {photoError}
            </p>
          )}
        </div>
      )}

      {/* Required government note with grouped Listen */}
      <div className="bg-[#FFFEFA] border border-[#D5DED6] rounded-[18px] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 no-print">
        <p className="text-base text-[#49635B] leading-relaxed flex-1 min-w-[220px]">
          {strings.govNote}
        </p>
        <ListenButton
          sourceId={`petition-gov-note-${street.id}`}
          text={strings.govNote}
          languageCode={uiLang}
          sourceLanguageCode={uiLang}
          strings={strings}
          variant="subtle"
        />
      </div>
    </section>
  );
}
