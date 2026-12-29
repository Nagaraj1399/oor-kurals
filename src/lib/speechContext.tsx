import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  isTtsSupported,
  LANGUAGE_BY_CODE,
  type LanguageCode,
  type UILang,
} from '../../shared/constants.ts';
import type { UIStrings } from '../../shared/uiStrings.ts';
import { getErrorText, speakTtsText } from './api.ts';

export type SpeechStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error' | 'unsupported';

export interface PlayTextRequest {
  sourceId: string;
  label?: string;
  text: string;
  languageCode: LanguageCode;
  sourceLanguageCode?: LanguageCode;
  speakLanguageCode?: 'hi-IN' | 'en-IN';
  /** When true (fraud / unsafe place / private transcripts), never caches audio or text. */
  ephemeral?: boolean;
  onTranslatedText?: (translated: string, sentences: string[]) => void;
}

export interface SpeechContextValue {
  status: SpeechStatus;
  activeSourceId: string | null;
  activeLabel: string;
  activeLanguageCode: LanguageCode | null;
  spokenLanguageCode: LanguageCode | null;
  sentences: string[];
  activeSentenceIndex: number;
  slower: boolean;
  errorMessage: string;
  unsupportedSourceId: string | null;
  unsupportedRequest: PlayTextRequest | null;
  playText: (req: PlayTextRequest) => Promise<void>;
  playFallback: (speakLanguageCode: 'hi-IN' | 'en-IN') => Promise<void>;
  pause: () => void;
  resume: () => void;
  replay: () => Promise<void>;
  toggleSlower: () => void;
  stop: () => void;
  isSourceActive: (sourceId: string) => boolean;
}

const MAX_SENTENCE_CHARS = 340;

/**
 * Splits text into clean, speakable chunks preserving all Unicode scripts (Latin,
 * Devanagari, Tamil, Telugu, Malayalam, Kannada, Bangla, Gujarati, Gurmukhi, Odia, Urdu).
 * Used identically by SpeechProvider and <HighlightedSentences> so indices match 1:1.
 */
export function splitIntoSentences(rawText: string): string[] {
  const cleaned = rawText.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  const paragraphs = cleaned
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const result: string[] = [];

  for (const para of paragraphs) {
    const parts = para
      .split(/(?<=[.!?।॥؟۔])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    for (const part of parts) {
      if (part.length <= MAX_SENTENCE_CHARS) {
        result.push(part);
        continue;
      }
      const clauses = part
        .split(/(?<=[,;،؛:])\s+/)
        .map((c) => c.trim())
        .filter(Boolean);
      let current = '';
      for (const clause of clauses) {
        if (!current) {
          current = clause;
        } else if (current.length + 1 + clause.length <= MAX_SENTENCE_CHARS) {
          current = `${current} ${clause}`;
        } else {
          result.push(current);
          current = clause;
        }
      }
      if (current) {
        if (current.length <= MAX_SENTENCE_CHARS) {
          result.push(current);
        } else {
          const words = current.split(/\s+/);
          let chunk = '';
          for (const w of words) {
            if (!chunk) {
              chunk = w;
            } else if (chunk.length + 1 + w.length <= MAX_SENTENCE_CHARS) {
              chunk = `${chunk} ${w}`;
            } else {
              result.push(chunk);
              chunk = w;
            }
          }
          if (chunk) result.push(chunk);
        }
      }
    }
  }

  return result;
}

const activeStopCallbacks = new Set<() => void>();

export function stopAllAppSpeech(): void {
  for (const fn of activeStopCallbacks) {
    try {
      fn();
    } catch {
      // Ignore cleanup errors
    }
  }
}

const SpeechContext = createContext<SpeechContextValue | null>(null);

interface SpeechProviderProps {
  uiLang: UILang;
  strings: UIStrings;
  children: React.ReactNode;
}

export const SpeechProvider: React.FC<SpeechProviderProps> = ({
  uiLang,
  strings,
  children,
}) => {
  const [status, setStatus] = useState<SpeechStatus>('idle');
  const [activeSourceId, setActiveSourceId] = useState<string | null>(null);
  const [activeLabel, setActiveLabel] = useState<string>('');
  const [activeLanguageCode, setActiveLanguageCode] = useState<LanguageCode | null>(null);
  const [spokenLanguageCode, setSpokenLanguageCode] = useState<LanguageCode | null>(null);
  const [sentences, setSentences] = useState<string[]>([]);
  const [activeSentenceIndex, setActiveSentenceIndex] = useState<number>(-1);
  const [slower, setSlower] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [unsupportedSourceId, setUnsupportedSourceId] = useState<string | null>(null);
  const [unsupportedRequest, setUnsupportedRequest] = useState<PlayTextRequest | null>(null);

  const sessionRef = useRef<number>(0);
  const abortRef = useRef<AbortController | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const slowerRef = useRef<boolean>(false);
  const lastRequestRef = useRef<PlayTextRequest | null>(null);

  // Client-side caches (strictly skipped for ephemeral/private flows)
  const audioCacheRef = useRef<Map<string, string[]>>(new Map());
  const translateCacheRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    slowerRef.current = slower;
    if (audioRef.current) {
      audioRef.current.playbackRate = slower ? 0.8 : 1.0;
    }
  }, [slower]);

  const cleanupAudioElement = useCallback(() => {
    if (audioRef.current) {
      try {
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
        audioRef.current.load();
      } catch {
        // Ignore media release errors
      }
      audioRef.current = null;
    }
    if (objectUrlRef.current) {
      try {
        URL.revokeObjectURL(objectUrlRef.current);
      } catch {
        // Ignore
      }
      objectUrlRef.current = null;
    }
  }, []);

  const cancelInFlight = useCallback(() => {
    if (abortRef.current) {
      try {
        abortRef.current.abort();
      } catch {
        // Ignore
      }
      abortRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    sessionRef.current += 1;
    cancelInFlight();
    cleanupAudioElement();
    setStatus('idle');
    setActiveSourceId(null);
    setActiveLabel('');
    setActiveLanguageCode(null);
    setSpokenLanguageCode(null);
    setSentences([]);
    setActiveSentenceIndex(-1);
    setErrorMessage('');
    setUnsupportedSourceId(null);
    setUnsupportedRequest(null);
  }, [cancelInFlight, cleanupAudioElement]);

  // Cancel playback cleanly whenever the user switches interface language
  const prevLangRef = useRef<UILang>(uiLang);
  useEffect(() => {
    if (prevLangRef.current !== uiLang) {
      prevLangRef.current = uiLang;
      stop();
    }
  }, [uiLang, stop]);

  useEffect(() => {
    activeStopCallbacks.add(stop);
    return () => {
      activeStopCallbacks.delete(stop);
      cancelInFlight();
      cleanupAudioElement();
    };
  }, [stop, cancelInFlight, cleanupAudioElement]);

  const fetchSentenceAudio = useCallback(
    async (
      sentence: string,
      languageCode: LanguageCode,
      speakLanguageCode: 'hi-IN' | 'en-IN' | undefined,
      ephemeral: boolean,
      signal: AbortSignal
    ): Promise<{ audios: string[]; spokenLang: LanguageCode }> => {
      const effectiveLang: LanguageCode =
        speakLanguageCode === 'hi-IN' || speakLanguageCode === 'en-IN'
          ? speakLanguageCode
          : languageCode;
      const cacheKey = `${effectiveLang}::${languageCode}::${sentence}`;
      if (!ephemeral) {
        const cached = audioCacheRef.current.get(cacheKey);
        if (cached && cached.length > 0) {
          return { audios: cached, spokenLang: effectiveLang };
        }
      }

      const res = await speakTtsText(
        {
          text: sentence,
          languageCode,
          speakLanguageCode,
          ephemeral,
        },
        signal
      );

      if (!res.ttsSupported || !res.audios || res.audios.length === 0) {
        throw new Error('TTS_UNAVAILABLE');
      }

      const spokenLang = res.spokenLanguageCode || effectiveLang;
      if (!ephemeral) {
        audioCacheRef.current.set(cacheKey, res.audios);
      }
      return { audios: res.audios, spokenLang };
    },
    []
  );

  const playBase64AudioClip = useCallback(
    (base64: string, sessionId: number): Promise<void> => {
      return new Promise((resolve, reject) => {
        if (sessionRef.current !== sessionId) {
          resolve();
          return;
        }
        cleanupAudioElement();
        try {
          const raw = base64.replace(/^data:audio\/wav;base64,/, '');
          const binary = atob(raw);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i += 1) {
            bytes[i] = binary.charCodeAt(i);
          }
          const blob = new Blob([bytes], { type: 'audio/wav' });
          const url = URL.createObjectURL(blob);
          objectUrlRef.current = url;

          const audio = new Audio(url);
          audio.playbackRate = slowerRef.current ? 0.8 : 1.0;
          audioRef.current = audio;

          audio.onended = () => {
            cleanupAudioElement();
            resolve();
          };
          audio.onerror = () => {
            cleanupAudioElement();
            reject(new Error('AUDIO_PLAYBACK_FAILED'));
          };

          audio.play().catch((err) => {
            cleanupAudioElement();
            reject(err);
          });
        } catch (err) {
          cleanupAudioElement();
          reject(err);
        }
      });
    },
    [cleanupAudioElement]
  );

  const playText = useCallback(
    async (req: PlayTextRequest) => {
      const trimmed = req.text.trim();
      if (!trimmed) return;

      // Strictly one sound at a time — cancel any active or in-flight request first
      sessionRef.current += 1;
      const mySession = sessionRef.current;
      cancelInFlight();
      cleanupAudioElement();

      const controller = new AbortController();
      abortRef.current = controller;
      const ephemeral = Boolean(req.ephemeral);

      // Avoid storing sensitive text longer than the active session
      lastRequestRef.current = req;
      setErrorMessage('');
      setUnsupportedSourceId(null);
      setUnsupportedRequest(null);
      setActiveSourceId(req.sourceId);
      setActiveLabel(req.label || LANGUAGE_BY_CODE[req.languageCode]?.native || '');
      setActiveLanguageCode(req.languageCode);

      const needsFallbackChoice =
        !isTtsSupported(req.languageCode) &&
        req.speakLanguageCode !== 'hi-IN' &&
        req.speakLanguageCode !== 'en-IN';

      let workingText = trimmed;
      const srcLang = req.sourceLanguageCode || req.languageCode;
      if (srcLang !== req.languageCode) {
        setStatus('loading');
        setSentences([]);
        setActiveSentenceIndex(-1);
        try {
          const tKey = `${srcLang}::${req.languageCode}::${trimmed}`;
          const cachedT = !ephemeral ? translateCacheRef.current.get(tKey) : undefined;
          if (cachedT) {
            workingText = cachedT;
          } else {
            const tr = await speakTtsText(
              {
                text: trimmed,
                languageCode: req.languageCode,
                sourceLanguageCode: srcLang,
                translateOnly: true,
                // Use the public street record to keep official names out of translation.
                ...(!ephemeral && req.languageCode === 'hi-IN' ? {
                  petitionStreetId: req.sourceId.match(/^street-petition-primary-(.+)-(?:local|en)$/)?.[1]
                    ?? req.sourceId.match(/^street-petition-sample-en-(.+)$/)?.[1],
                } : {}),
                ephemeral,
              },
              controller.signal
            );
            if (sessionRef.current !== mySession) return;
            workingText = tr.text || trimmed;
            if (!ephemeral) {
              translateCacheRef.current.set(tKey, workingText);
            }
          }
        } catch (err) {
          if (sessionRef.current !== mySession || controller.signal.aborted) return;
          setStatus('error');
          setErrorMessage(getErrorText(err, uiLang, strings) || strings.playerFailed);
          return;
        }
      }

      const list = splitIntoSentences(workingText);
      if (req.onTranslatedText) {
        req.onTranslatedText(workingText, list);
      }

      if (needsFallbackChoice) {
        setSentences(list);
        setActiveSentenceIndex(-1);
        setSpokenLanguageCode(null);
        setUnsupportedSourceId(req.sourceId);
        setUnsupportedRequest(req);
        setStatus('unsupported');
        return;
      }

      if (list.length === 0) {
        setStatus('idle');
        return;
      }

      setSentences(list);
      setActiveSentenceIndex(0);
      setStatus('loading');

      const effectiveSpoken: LanguageCode =
        req.speakLanguageCode === 'hi-IN' || req.speakLanguageCode === 'en-IN'
          ? req.speakLanguageCode
          : req.languageCode;
      setSpokenLanguageCode(effectiveSpoken);

      const inFlight = new Map<number, Promise<{ audios: string[]; spokenLang: LanguageCode }>>();

      const getSentencePromise = (idx: number) => {
        const existing = inFlight.get(idx);
        if (existing) return existing;
        const p = fetchSentenceAudio(
          list[idx],
          req.languageCode,
          req.speakLanguageCode,
          ephemeral,
          controller.signal
        );
        inFlight.set(idx, p);
        return p;
      };

      try {
        for (let i = 0; i < list.length; i += 1) {
          if (sessionRef.current !== mySession) return;

          setActiveSentenceIndex(i);
          if (i === 0) {
            setStatus('loading');
          }

          const currentPromise = getSentencePromise(i);
          if (i + 1 < list.length) {
            getSentencePromise(i + 1).catch(() => {});
          }

          const { audios, spokenLang } = await currentPromise;
          if (sessionRef.current !== mySession) return;

          setSpokenLanguageCode(spokenLang);
          setStatus('playing');

          for (const clip of audios) {
            if (sessionRef.current !== mySession) return;
            await playBase64AudioClip(clip, mySession);
          }
        }

        if (sessionRef.current === mySession) {
          setStatus('idle');
          setActiveSentenceIndex(-1);
          if (ephemeral) {
            lastRequestRef.current = null;
          }
        }
      } catch (err) {
        if (sessionRef.current !== mySession || controller.signal.aborted) return;
        cleanupAudioElement();
        setStatus('error');
        const msg =
          err instanceof Error && err.message === 'AUDIO_PLAYBACK_FAILED'
            ? strings.playerFailed
            : getErrorText(err, uiLang, strings) || strings.playerFailed;
        setErrorMessage(msg);
      }
    },
    [cancelInFlight, cleanupAudioElement, fetchSentenceAudio, playBase64AudioClip, strings, uiLang]
  );

  const playFallback = useCallback(
    async (speakLanguageCode: 'hi-IN' | 'en-IN') => {
      const req = unsupportedRequest || lastRequestRef.current;
      if (!req) return;
      await playText({
        ...req,
        speakLanguageCode,
      });
    },
    [playText, unsupportedRequest]
  );

  const pause = useCallback(() => {
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setStatus('paused');
    }
  }, []);

  const resume = useCallback(() => {
    if (audioRef.current && audioRef.current.paused) {
      audioRef.current.playbackRate = slowerRef.current ? 0.8 : 1.0;
      audioRef.current
        .play()
        .then(() => {
          setStatus('playing');
        })
        .catch(() => {
          setStatus('error');
          setErrorMessage(strings.playerFailed);
        });
    }
  }, [strings.playerFailed]);

  const replay = useCallback(async () => {
    const req = lastRequestRef.current;
    if (!req) return;
    await playText(req);
  }, [playText]);

  const toggleSlower = useCallback(() => {
    setSlower((prev) => !prev);
  }, []);

  const isSourceActive = useCallback(
    (sourceId: string) =>
      activeSourceId === sourceId &&
      (status === 'loading' || status === 'playing' || status === 'paused'),
    [activeSourceId, status]
  );

  const value = useMemo<SpeechContextValue>(
    () => ({
      status,
      activeSourceId,
      activeLabel,
      activeLanguageCode,
      spokenLanguageCode,
      sentences,
      activeSentenceIndex,
      slower,
      errorMessage,
      unsupportedSourceId,
      unsupportedRequest,
      playText,
      playFallback,
      pause,
      resume,
      replay,
      toggleSlower,
      stop,
      isSourceActive,
    }),
    [
      status,
      activeSourceId,
      activeLabel,
      activeLanguageCode,
      spokenLanguageCode,
      sentences,
      activeSentenceIndex,
      slower,
      errorMessage,
      unsupportedSourceId,
      unsupportedRequest,
      playText,
      playFallback,
      pause,
      resume,
      replay,
      toggleSlower,
      stop,
      isSourceActive,
    ]
  );

  return <SpeechContext.Provider value={value}>{children}</SpeechContext.Provider>;
};

export function useSpeech(): SpeechContextValue {
  const ctx = useContext(SpeechContext);
  if (!ctx) {
    throw new Error('useSpeech must be used inside SpeechProvider');
  }
  return ctx;
}
