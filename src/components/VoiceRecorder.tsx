import React, { useEffect, useRef, useState } from 'react';
import {
  LANGUAGE_BY_CODE,
  LANGUAGES,
  type LanguageCode,
  type UILang,
} from '../../shared/constants.ts';
import type { UIStrings } from '../../shared/uiStrings.ts';
import { base64ToWavBlob, blobToBase64 } from '../lib/api.ts';
import { startWavRecording, type WavRecorderSession } from '../lib/audio.ts';
import { ensureAllRareScriptFonts, ensureFontForLanguage } from '../lib/fonts.ts';
import {
  deleteOfflineRecording,
  listOfflineRecordings,
  saveOfflineRecording,
  type OfflineQueueScope,
  type OfflineRecordingItem,
} from '../lib/offlineQueue.ts';
import { useOnlineStatus } from '../lib/pwa.ts';
import { stopAllAppSpeech } from '../lib/speechContext.tsx';
import { ListenButton } from './SpeechControls.tsx';

const PRIMARY_CODES: readonly LanguageCode[] = [
  'en-IN',
  'hi-IN',
  'ta-IN',
  'te-IN',
  'kn-IN',
  'ml-IN',
  'bn-IN',
  'mr-IN',
];

const MAX_SECONDS = 25;
const EQ_BAR_COUNT = 7;

interface VoiceRecorderProps {
  uiLang: UILang;
  strings: UIStrings;
  liveVoiceReady: boolean;
  selectedLanguage: LanguageCode | 'unknown';
  onSelectLanguage: (lang: LanguageCode | 'unknown') => void;
  onRecorded: (wavBlob: Blob, selectedLanguage: LanguageCode | 'unknown') => void;
  busy: boolean;
  busyLabel?: string;
  primaryButtonLabel?: string;
  compactLanguages?: boolean;
  offlineMode?: 'indexeddb' | 'memory' | 'none';
  offlineScope?: OfflineQueueScope;
  offlineTargetId?: string;
  onOpenSample?: () => void;
  /** When true (Home hero overlap), renders the 112px mobile / 132px desktop marigold mic overlapping the forest hero */
  heroOverlapMode?: boolean;
}

export const VoiceRecorder: React.FC<VoiceRecorderProps> = ({
  uiLang,
  strings,
  liveVoiceReady,
  selectedLanguage,
  onSelectLanguage,
  onRecorded,
  busy,
  busyLabel,
  primaryButtonLabel,
  compactLanguages = false,
  offlineMode = 'none',
  offlineScope,
  offlineTargetId,
  onOpenSample,
  heroOverlapMode = false,
}) => {
  const isOnline = useOnlineStatus();
  const [showAllLangs, setShowAllLangs] = useState(false);
  const [showHeroLangPicker, setShowHeroLangPicker] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(MAX_SECONDS);
  const [micLevel, setMicLevel] = useState(0);
  const [localError, setLocalError] = useState('');

  // Offline recordings (IndexedDB for street/unsafe/home, memory-only for fraud)
  const [queuedItems, setQueuedItems] = useState<OfflineRecordingItem[]>([]);
  const [memoryOfflineBlob, setMemoryOfflineBlob] = useState<{
    blob: Blob;
    lang: LanguageCode | 'unknown';
  } | null>(null);

  const sessionRef = useRef<WavRecorderSession | null>(null);
  const startedAtRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);
  const autoStopRef = useRef<number | null>(null);

  useEffect(() => {
    if (showAllLangs) {
      ensureAllRareScriptFonts();
    }
  }, [showAllLangs]);

  useEffect(() => {
    if (offlineMode !== 'indexeddb' || !offlineScope) return;
    let cancelled = false;
    void listOfflineRecordings(offlineScope, offlineTargetId).then((items) => {
      if (!cancelled) setQueuedItems(items);
    });
    return () => {
      cancelled = true;
    };
  }, [offlineMode, offlineScope, offlineTargetId, isOnline]);

  const clearTimers = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (autoStopRef.current !== null) {
      window.clearTimeout(autoStopRef.current);
      autoStopRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearTimers();
      sessionRef.current?.cancel();
      sessionRef.current = null;
    };
  }, []);

  const stopRecording = async () => {
    clearTimers();
    const session = sessionRef.current;
    sessionRef.current = null;
    setIsRecording(false);
    setMicLevel(0);
    if (!session) return;

    const elapsedSec = (Date.now() - startedAtRef.current) / 1000;
    try {
      const wavBlob = await session.stop();
      if (elapsedSec < 0.45 || wavBlob.size < 2000) {
        setLocalError(strings.recordingTooShort);
        return;
      }

      if (!isOnline) {
        if (offlineMode === 'indexeddb' && offlineScope) {
          const audioBase64 = await blobToBase64(wavBlob);
          const saved = await saveOfflineRecording({
            scope: offlineScope,
            targetId: offlineTargetId,
            languageCode: selectedLanguage,
            audioBase64,
          });
          setQueuedItems((prev) => [...prev, saved]);
          return;
        }
        if (offlineMode === 'memory') {
          setMemoryOfflineBlob({ blob: wavBlob, lang: selectedLanguage });
          return;
        }
      }

      onRecorded(wavBlob, selectedLanguage);
    } catch {
      setLocalError(strings.micUnsupported);
    }
  };

  const handleStart = async () => {
    const canRecordOffline = !isOnline && (offlineMode === 'indexeddb' || offlineMode === 'memory');
    if (!liveVoiceReady && !canRecordOffline) return;
    if (busy) return;
    setLocalError('');

    // Mandatory: cancel/stop any active speech playback before mic starts
    stopAllAppSpeech();

    try {
      const session = await startWavRecording((level) => {
        setMicLevel(level);
      });
      sessionRef.current = session;
      startedAtRef.current = Date.now();
      setIsRecording(true);
      setSecondsLeft(MAX_SECONDS);

      timerRef.current = window.setInterval(() => {
        setSecondsLeft((prev) => (prev > 1 ? prev - 1 : 0));
      }, 1000);

      autoStopRef.current = window.setTimeout(() => {
        void stopRecording();
      }, MAX_SECONDS * 1000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'MIC_UNSUPPORTED') {
        setLocalError(strings.micUnsupported);
      } else {
        setLocalError(strings.micDenied);
      }
    }
  };

  const handleSendQueued = async (item: OfflineRecordingItem) => {
    if (!isOnline || busy) return;
    const blob = base64ToWavBlob(item.audioBase64);
    await deleteOfflineRecording(item.id);
    setQueuedItems((prev) => prev.filter((x) => x.id !== item.id));
    onRecorded(blob, item.languageCode);
  };

  const handleDeleteQueued = async (id: string) => {
    await deleteOfflineRecording(id);
    setQueuedItems((prev) => prev.filter((x) => x.id !== id));
  };

  const primarySet = new Set<LanguageCode>(PRIMARY_CODES);
  const visibleLanguages = showAllLangs
    ? LANGUAGES
    : LANGUAGES.filter(
        (l) =>
          primarySet.has(l.code) ||
          l.code === uiLang ||
          (selectedLanguage !== 'unknown' && l.code === selectedLanguage)
      );

  const activeLangLabel =
    selectedLanguage === 'unknown'
      ? strings.detectLanguageActive
      : `${LANGUAGE_BY_CODE[selectedLanguage].native} (${LANGUAGE_BY_CODE[selectedLanguage].en})`;

  const canRecordNow = liveVoiceReady || (!isOnline && offlineMode !== 'none');

  // ACTIVE RECORDING PANEL: deep green #1D3A36, actual countdown, #B83232 stop square,
  // 2 expanding translucent rings (1600ms) and 7 CSS bars ONLY while recording.
  if (isRecording) {
    return (
      <div
        className={`w-full rounded-[22px] bg-[#1D3A36] text-[#FFFEFA] p-5 sm:p-7 space-y-6 shadow-md ${
          heroOverlapMode ? 'mt-4' : ''
        }`}
        role="region"
        aria-live="polite"
        aria-label={strings.listeningNow}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <p className="text-sm font-bold uppercase tracking-wider text-[#F2B632]">
              {strings.listeningNow}
            </p>
            <p className="text-sm text-[#FFFEFA]/90 truncate">{activeLangLabel}</p>
          </div>
          <div
            className="text-4xl sm:text-5xl font-bold text-[#F2B632] tabular-nums shrink-0"
            aria-label={`${secondsLeft}s`}
          >
            {secondsLeft}s
          </div>
        </div>

        {/* Center recording beacon with 2 rings (1600ms) + 7 CSS bars */}
        <div className="flex flex-col items-center justify-center py-3">
          <div className="relative flex items-center justify-center w-32 h-32">
            <span
              className="rec-ring-1 absolute inset-0 rounded-full border-2 border-[#F2B632]/60 bg-[#F2B632]/15 pointer-events-none"
              aria-hidden="true"
            />
            <span
              className="rec-ring-2 absolute inset-0 rounded-full border-2 border-[#FFFEFA]/45 bg-[#FFFEFA]/10 pointer-events-none"
              aria-hidden="true"
            />
            <button
              type="button"
              onClick={() => void stopRecording()}
              aria-label={strings.stopSpeaking}
              className="relative z-10 w-24 h-24 rounded-full bg-[#B83232] border-4 border-[#FFFEFA] text-[#FFFEFA] flex items-center justify-center shadow-md hover:bg-[#992626] cursor-pointer focus-on-dark"
            >
              <span className="w-8 h-8 rounded-md bg-[#FFFEFA] block" aria-hidden="true" />
            </button>
          </div>

          {/* 7 CSS waveform bars (modulated gently by real mic level) */}
          <div
            className="mt-6 flex items-end justify-center gap-2 h-12 w-44"
            aria-hidden="true"
          >
            {Array.from({ length: EQ_BAR_COUNT }).map((_, idx) => {
              const boost = 0.45 + Math.min(0.55, micLevel * 0.75);
              const barH = Math.round(
                (idx === 3 ? 100 : idx === 2 || idx === 4 ? 82 : idx === 1 || idx === 5 ? 64 : 48) *
                  boost
              );
              return (
                <span
                  key={idx}
                  className="rec-eq-bar w-2.5 rounded-full bg-[#F2B632]"
                  style={{
                    height: `${Math.max(22, barH)}%`,
                    ['--bar-idx' as string]: idx,
                  }}
                />
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => void stopRecording()}
          className="w-full min-h-[56px] px-6 rounded-2xl bg-[#B83232] text-[#FFFEFA] text-lg sm:text-xl font-bold flex items-center justify-center gap-3 hover:bg-[#992626] transition-colors cursor-pointer focus-on-dark"
        >
          <span className="w-4 h-4 rounded-sm bg-[#FFFEFA] shrink-0" aria-hidden="true" />
          <span>{strings.stopSpeaking}</span>
        </button>
      </div>
    );
  }

  const languagePickerBlock = (
    <div className="space-y-3 bg-[#FFFEFA] border border-[#D5DED6] rounded-[18px] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-base font-bold text-[#1D3A36]">{strings.pickLanguage}</p>
        <ListenButton
          sourceId={`recorder-lang-help-${offlineScope || 'gen'}`}
          text={`${strings.pickLanguage}. ${strings.pressToSpeak}. ${strings.maxSecondsNote}`}
          languageCode={uiLang}
          strings={strings}
          variant="subtle"
        />
      </div>

      <button
        type="button"
        onClick={() => onSelectLanguage('unknown')}
        disabled={busy}
        className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl font-semibold text-base text-start border transition-colors cursor-pointer ${
          selectedLanguage === 'unknown'
            ? 'bg-[#1D3A36] text-[#FFFEFA] border-[#1D3A36] focus-on-dark'
            : 'bg-[#EEF1EC] text-[#1D3A36] border-[#D5DED6] hover:border-[#1D3A36]'
        }`}
      >
        {strings.detectLanguageButton}
      </button>

      <div
        className={`grid ${
          compactLanguages ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3'
        } gap-2`}
      >
        {visibleLanguages.map((lang) => {
          const active = selectedLanguage === lang.code;
          return (
            <button
              key={lang.code}
              type="button"
              disabled={busy}
              dir={lang.rtlDefault ? 'rtl' : 'ltr'}
              onClick={() => {
                ensureFontForLanguage(lang.code);
                onSelectLanguage(lang.code);
              }}
              className={`min-h-[48px] px-3 py-2 rounded-xl font-semibold text-base transition-colors border text-start cursor-pointer ${
                active
                  ? 'bg-[#1D3A36] text-[#FFFEFA] border-[#1D3A36] focus-on-dark'
                  : 'bg-[#EEF1EC] text-[#1D3A36] border-[#D5DED6] hover:border-[#1D3A36]'
              }`}
            >
              <span className={`block leading-snug ${lang.scriptClass}`}>{lang.native}</span>
              <span
                dir="ltr"
                className={`block text-xs mt-0.5 ${
                  active ? 'text-[#FFFEFA]/85' : 'text-[#49635B]'
                }`}
              >
                {lang.en}
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => setShowAllLangs((v) => !v)}
        className="min-h-[48px] px-2 text-sm font-bold text-[#1D3A36] underline underline-offset-4 cursor-pointer"
      >
        {showAllLangs ? strings.showFewerLanguages : strings.showMoreLanguages}
      </button>
    </div>
  );

  // HERO OVERLAP MODE (HomePage): 112px mobile / 132px desktop marigold mic with white rim
  // overlapping the lower edge of the forest hero, with language & time limit visible above the fold.
  if (heroOverlapMode) {
    return (
      <div className="space-y-4">
        <div className="flex flex-col items-center -mt-14 sm:-mt-16 relative z-20">
          <button
            type="button"
            disabled={!canRecordNow || busy}
            onClick={() => void handleStart()}
            aria-label={primaryButtonLabel || strings.speakYourProblem}
            className={`w-[112px] h-[112px] sm:w-[132px] sm:h-[132px] rounded-full border-4 border-[#FFFEFA] flex items-center justify-center shadow-lg transition-transform active:scale-95 ${
              !canRecordNow
                ? 'bg-[#D5DED6] text-[#49635B] cursor-not-allowed'
                : busy
                ? 'bg-[#1D3A36] text-[#F2B632] cursor-wait focus-on-dark'
                : 'bg-[#F2B632] text-[#1D3A36] hover:bg-[#e5a824] cursor-pointer'
            }`}
          >
            {busy ? (
              <svg
                className="w-10 h-10 sm:w-12 sm:h-12 animate-spin"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="12"
                  cy="12"
                  r="9"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeOpacity="0.28"
                />
                <path
                  d="M21 12a9 9 0 0 0-9-9"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </svg>
            ) : (
              <svg
                className="w-11 h-11 sm:w-13 sm:h-13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="9" y="2" width="6" height="12" rx="3" />
                <path d="M5 10v2a7 7 0 0 0 14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="22" />
                <line x1="8" y1="22" x2="16" y2="22" />
              </svg>
            )}
          </button>

          <p className="mt-3 text-xl sm:text-2xl font-bold text-[#1D3A36] text-center">
            {busy ? busyLabel || strings.processingVoice : primaryButtonLabel || strings.speakYourProblem}
          </p>

          <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm sm:text-base text-[#49635B]">
            <span className="font-semibold text-[#1D3A36]">{activeLangLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{strings.maxSecondsNote}</span>
            <button
              type="button"
              onClick={() => setShowHeroLangPicker((v) => !v)}
              className="min-h-[48px] px-2.5 text-sm font-bold text-[#1D3A36] underline underline-offset-4 cursor-pointer"
            >
              {showHeroLangPicker ? strings.close : strings.languageButton}
            </button>
          </div>
        </div>

        {showHeroLangPicker && <div className="max-w-2xl mx-auto">{languagePickerBlock}</div>}

        {!liveVoiceReady && isOnline && (
          <div
            className="max-w-2xl mx-auto rounded-[18px] border border-[#D5DED6] bg-[#FFFEFA] p-4 space-y-2.5"
            role="status"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="font-bold text-[#1D3A36] text-base">{strings.liveVoiceNotConnected}</p>
                <p className="text-sm text-[#49635B] mt-0.5">{strings.liveVoiceNotConnectedDetail}</p>
              </div>
              {onOpenSample && (
                <button
                  type="button"
                  onClick={onOpenSample}
                  className="min-h-[48px] px-4 rounded-xl bg-[#1D3A36] text-[#FFFEFA] font-bold text-sm cursor-pointer focus-on-dark"
                >
                  {strings.openSample}
                </button>
              )}
            </div>
          </div>
        )}

        {localError && (
          <div
            className="max-w-2xl mx-auto rounded-xl bg-[#FFFEFA] border-2 border-[#B83232] text-[#B83232] px-4 py-3 text-base font-semibold space-y-2"
            role="alert"
          >
            <p>{localError}</p>
            <ListenButton
              sourceId="hero-recorder-error"
              text={localError}
              languageCode={uiLang}
              strings={strings}
              variant="subtle"
            />
          </div>
        )}

        {queuedItems.length > 0 && (
          <div className="max-w-2xl mx-auto rounded-[18px] bg-[#FFFEFA] border border-[#1D3A36] p-4 space-y-3">
            <p className="text-base font-bold text-[#1D3A36]">
              {isOnline ? strings.offlineSendNowPrompt : strings.offlineQueuedTitle} ({queuedItems.length})
            </p>
            <div className="space-y-2">
              {queuedItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#EEF1EC]"
                >
                  <span className="text-sm font-semibold text-[#1D3A36]">
                    {item.languageCode === 'unknown'
                      ? strings.detectLanguageActive
                      : LANGUAGE_BY_CODE[item.languageCode].native}{' '}
                    · {strings.offlineSavedBadge}
                  </span>
                  <div className="flex items-center gap-2">
                    {isOnline && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSendQueued(item)}
                        className="min-h-[48px] px-4 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-sm cursor-pointer"
                      >
                        {strings.offlineSendNowButton}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDeleteQueued(item.id)}
                      className="min-h-[48px] px-3 rounded-xl border border-[#B83232] text-[#B83232] font-bold text-sm cursor-pointer"
                    >
                      {strings.offlineDeleteButton}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // STANDARD RECORDER MODE (Street, Unsafe Place, Fraud, Approval, Follow-up)
  return (
    <div className="space-y-5">
      {!liveVoiceReady && isOnline && (
        <div
          className="rounded-[18px] border border-[#D5DED6] bg-[#FFFEFA] p-4 space-y-2.5"
          role="status"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex-1 min-w-[200px]">
              <p className="font-bold text-[#1D3A36] text-base">{strings.liveVoiceNotConnected}</p>
              <p className="text-sm text-[#49635B] mt-1">{strings.liveVoiceNotConnectedDetail}</p>
            </div>
            <ListenButton
              sourceId="recorder-nokey"
              text={`${strings.liveVoiceNotConnected}. ${strings.liveVoiceNotConnectedDetail}`}
              languageCode={uiLang}
              strings={strings}
              variant="subtle"
            />
          </div>
          {onOpenSample && (
            <button
              type="button"
              onClick={onOpenSample}
              className="min-h-[48px] px-4 rounded-xl bg-[#1D3A36] text-[#FFFEFA] font-bold text-sm cursor-pointer focus-on-dark"
            >
              {strings.openSample}
            </button>
          )}
        </div>
      )}

      {!isOnline && offlineMode !== 'none' && (
        <div
          className="rounded-[18px] border-2 border-[#B83232]/40 bg-[#FFFEFA] p-4 space-y-1"
          role="status"
        >
          <p className="font-bold text-[#B83232] text-base">{strings.offlineBannerTitle}</p>
          <p className="text-sm text-[#1D3A36]">
            {offlineMode === 'memory' ? strings.offlineFraudMemoryNote : strings.offlineSavedBadge}
          </p>
        </div>
      )}

      {languagePickerBlock}

      <div className="flex flex-col items-center py-2">
        <button
          type="button"
          disabled={!canRecordNow || busy}
          onClick={() => void handleStart()}
          aria-label={primaryButtonLabel || strings.pressToSpeak}
          className={`w-32 h-32 sm:w-[132px] sm:h-[132px] rounded-full border-4 border-[#FFFEFA] flex flex-col items-center justify-center gap-1.5 font-bold text-center shadow-md transition-transform active:scale-95 ${
            !canRecordNow
              ? 'bg-[#D5DED6] text-[#49635B] cursor-not-allowed'
              : busy
              ? 'bg-[#1D3A36] text-[#F2B632] cursor-wait focus-on-dark'
              : 'bg-[#F2B632] text-[#1D3A36] hover:bg-[#e5a824] cursor-pointer'
          }`}
        >
          {busy ? (
            <svg className="w-9 h-9 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle
                cx="12"
                cy="12"
                r="9"
                stroke="currentColor"
                strokeWidth="3"
                strokeOpacity="0.25"
              />
              <path
                d="M21 12a9 9 0 0 0-9-9"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <svg
              className="w-10 h-10"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="9" y="2" width="6" height="12" rx="3" />
              <path d="M5 10v2a7 7 0 0 0 14 0v-2" />
              <line x1="12" y1="19" x2="12" y2="22" />
              <line x1="8" y1="22" x2="16" y2="22" />
            </svg>
          )}
          <span className="text-xs sm:text-sm leading-tight px-2">
            {busy
              ? busyLabel || strings.processingVoice
              : primaryButtonLabel || strings.pressToSpeak}
          </span>
        </button>

        <p className="mt-3 text-sm font-semibold text-[#49635B]">{strings.maxSecondsNote}</p>
      </div>

      {memoryOfflineBlob && (
        <div className="rounded-[18px] bg-[#FFFEFA] border border-[#1D3A36] p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold text-[#1D3A36]">
            {isOnline ? strings.offlineSendNowPrompt : strings.offlineFraudMemoryNote}
          </p>
          <div className="flex items-center gap-2">
            {isOnline && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  const saved = memoryOfflineBlob;
                  setMemoryOfflineBlob(null);
                  onRecorded(saved.blob, saved.lang);
                }}
                className="min-h-[48px] px-4 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-sm cursor-pointer"
              >
                {strings.offlineSendNowButton}
              </button>
            )}
            <button
              type="button"
              onClick={() => setMemoryOfflineBlob(null)}
              className="min-h-[48px] px-3 rounded-xl border border-[#B83232] text-[#B83232] font-bold text-sm cursor-pointer"
            >
              {strings.offlineDeleteButton}
            </button>
          </div>
        </div>
      )}

      {queuedItems.length > 0 && (
        <div className="rounded-[18px] bg-[#FFFEFA] border border-[#1D3A36] p-4 space-y-3">
          <p className="text-base font-bold text-[#1D3A36]">
            {isOnline ? strings.offlineSendNowPrompt : strings.offlineQueuedTitle} ({queuedItems.length})
          </p>
          <div className="space-y-2">
            {queuedItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#EEF1EC]"
              >
                <span className="text-sm font-semibold text-[#1D3A36]">
                  {item.languageCode === 'unknown'
                    ? strings.detectLanguageActive
                    : LANGUAGE_BY_CODE[item.languageCode].native}{' '}
                  · {strings.offlineSavedBadge}
                </span>
                <div className="flex items-center gap-2">
                  {isOnline && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSendQueued(item)}
                      className="min-h-[48px] px-4 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-sm cursor-pointer"
                    >
                      {strings.offlineSendNowButton}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleDeleteQueued(item.id)}
                    className="min-h-[48px] px-3 rounded-xl border border-[#B83232] text-[#B83232] font-bold text-sm cursor-pointer"
                  >
                    {strings.offlineDeleteButton}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {localError && (
        <div
          className="rounded-xl bg-[#FFFEFA] border-2 border-[#B83232] text-[#B83232] px-4 py-3 text-base font-semibold space-y-2"
          role="alert"
        >
          <p>{localError}</p>
          <ListenButton
            sourceId="recorder-error"
            text={localError}
            languageCode={uiLang}
            strings={strings}
            variant="subtle"
          />
        </div>
      )}
    </div>
  );
};
