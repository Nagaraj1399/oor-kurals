import { isTtsSupported, type LanguageCode } from '../shared/constants.ts';

const SARVAM_BASE = 'https://api.sarvam.ai';
const REQUEST_TIMEOUT_MS = 45_000;
const RETRY_DELAYS_MS = [800, 1800];
const TTS_CACHE_MAX = 200;

const ttsMemoryCache = new Map<string, string[]>();

export function isSarvamConfigured(): boolean {
  return Boolean(process.env.SARVAM_API_KEY && process.env.SARVAM_API_KEY.trim().length > 0);
}

function getApiKey(): string {
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) {
    throw new SarvamNotConfiguredError();
  }
  return key;
}

export class SarvamNotConfiguredError extends Error {
  constructor() {
    super('Live voice is not connected yet');
    this.name = 'SarvamNotConfiguredError';
  }
}

export class SarvamUnsupportedTtsError extends Error {
  languageCode: LanguageCode;
  constructor(languageCode: LanguageCode) {
    super(`Sarvam has no voice for ${languageCode} yet`);
    this.name = 'SarvamUnsupportedTtsError';
    this.languageCode = languageCode;
  }
}

export class SarvamApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'SarvamApiError';
    this.status = status;
  }
}

export class SarvamNetworkError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.name = 'SarvamNetworkError';
    this.code = code;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(
  path: string,
  buildInit: () => RequestInit
): Promise<Response> {
  const key = getApiKey();
  const url = `${SARVAM_BASE}${path}`;
  let lastError: unknown;

  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
    try {
      const init = buildInit();
      const headers = new Headers(init.headers);
      headers.set('api-subscription-key', key);

      const response = await fetch(url, {
        ...init,
        headers,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if ((response.status === 429 || response.status >= 500) && attempt < RETRY_DELAYS_MS.length) {
        await sleep(RETRY_DELAYS_MS[attempt]);
        continue;
      }

      return response;
    } catch (err) {
      lastError = err;
      if (attempt < RETRY_DELAYS_MS.length) {
        await sleep(RETRY_DELAYS_MS[attempt]);
        continue;
      }
      const e = err as { code?: string; name?: string; message?: string; cause?: { code?: string; message?: string } };
      const code = e?.cause?.code || e?.code || e?.name || 'NETWORK_ERROR';
      throw new SarvamNetworkError(e?.cause?.message || e?.message || 'Cannot reach Sarvam', code);
    }
  }

  const e = lastError as { code?: string; name?: string; message?: string; cause?: { code?: string } } | undefined;
  throw new SarvamNetworkError(
    e?.message || 'Cannot reach Sarvam',
    e?.cause?.code || e?.code || e?.name || 'NETWORK_ERROR'
  );
}

export interface SttResult {
  transcript: string;
  language_code: string;
}

export async function sarvamSpeechToText(
  wavBuffer: Buffer,
  languageCode: LanguageCode | 'unknown'
): Promise<SttResult> {
  const response = await fetchWithRetry('/speech-to-text', () => {
    const form = new FormData();
    const blob = new Blob([new Uint8Array(wavBuffer)], { type: 'audio/wav' });
    form.append('file', blob, 'voice.wav');
    form.append('model', 'saaras:v4');
    form.append('mode', 'transcribe');
    form.append('language_code', languageCode);
    return {
      method: 'POST',
      body: form,
    };
  });

  if (!response.ok) {
    throw new SarvamApiError(`STT failed with status ${response.status}`, response.status);
  }

  const data = (await response.json()) as { transcript?: string; language_code?: string };
  return {
    transcript: (data.transcript ?? '').trim(),
    language_code: data.language_code ?? languageCode,
  };
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export async function sarvamChatJson<T>(
  messages: ChatMessage[],
  schemaName: string,
  schema: Record<string, unknown>
): Promise<T> {
  const body = JSON.stringify({
    model: 'sarvam-105b-conversations',
    messages,
    temperature: 0.2,
    max_tokens: 1200,
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: schemaName,
        strict: true,
        schema,
      },
    },
  });

  const response = await fetchWithRetry('/v2/chat/completions', () => ({
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  }));

  if (!response.ok) {
    throw new SarvamApiError(`Chat failed with status ${response.status}`, response.status);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  let raw = data.choices?.[0]?.message?.content?.trim() ?? '';
  if (!raw) {
    throw new SarvamApiError('Empty chat response', 502);
  }

  // Strip accidental code fences if returned
  if (raw.startsWith('```')) {
    raw = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }

  return JSON.parse(raw) as T;
}

export type PrismQuestion =
  | {
      type: 'choice';
      instructions: string;
      criteria: Record<string, string>;
    }
  | {
      type: 'noul';
      instructions: string;
    };

export interface PrismChoiceAnswer {
  choice: string;
  probabilities: Record<string, number>;
}

export interface PrismNoulAnswer {
  noul: number;
}

export async function sarvamPrism(
  stateText: string,
  questions: Record<string, PrismQuestion>
): Promise<Record<string, PrismChoiceAnswer | PrismNoulAnswer>> {
  const body = JSON.stringify({
    model: 'sarvam-prism',
    state: stateText,
    questions,
  });

  const response = await fetchWithRetry('/v2/systemone', () => ({
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  }));

  if (!response.ok) {
    throw new SarvamApiError(`Prism failed with status ${response.status}`, response.status);
  }

  const data = (await response.json()) as {
    answers?: Record<string, PrismChoiceAnswer | PrismNoulAnswer>;
  };

  if (!data.answers) {
    throw new SarvamApiError('Missing Prism answers', 502);
  }

  return data.answers;
}

export function splitTextForTranslation(text: string, maxLen = 1800): string[] {
  const clean = text.trim();
  if (clean.length <= maxLen) return [clean];

  const sentences = clean.match(/[^.!?।\n]+[.!?।\n]*/g) ?? [clean];
  const chunks: string[] = [];
  let current = '';

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;

    if (current.length + sentence.length + 1 <= maxLen) {
      current = current ? `${current} ${sentence}` : sentence;
    } else {
      if (current) chunks.push(current);
      if (sentence.length <= maxLen) {
        current = sentence;
      } else {
        // Hard-split oversized single sentence at word boundaries
        let rem = sentence;
        while (rem.length > maxLen) {
          let cut = rem.lastIndexOf(' ', maxLen);
          if (cut < maxLen * 0.5) cut = maxLen;
          chunks.push(rem.slice(0, cut).trim());
          rem = rem.slice(cut).trim();
        }
        current = rem;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

// Telugu can omit the object of a verb. Do not infer who was followed
// from a translator's choice of pronoun or gender. Keep explicit evidence.
export function guardTeluguSafetyTranslation(source: string, english: string): string {
  if (!/(?:వెంట|వెంబడి|వెన్నంటి|వెనక|వెనుక|అనుసరి|తరుము|వేధి|ఫాలో|చేజ్|స్టాక్|follow|harass|chas|stalk)/iu.test(source)) return english;
  const female = /అమ్మాయి|అమ్మా[యె]ల|యువతి|యువతు|మహిళ|స్త్రీ|బాలిక|ఆమె|ఆవిడ|ఆడపిల్ల|చెల్లి|అక్క(?!డ)|కూతురు|పాప|\b(?:girls?|wom[ae]n|she|her|lad(?:y|ies))\b/iu.test(source);
  const maleObject = /అబ్బాయిని|అబ్బాయిలను|అబ్బాయిలని|అతన్ని|అతనిని|వాడిని|యువకుడిని|బాలుడిని|పురుషు|\b(?:him|a boy|a man)\b/iu.test(source);
  const object = /నన్ను|నన్నే|నా వెంట|నా వెన[కు]/u.test(source) ? 'me'
    : /మమ్మల్ని|మమ్ములను|మా వెంట|మా వెన[కు]/u.test(source) ? 'us' : 'someone';
  const verb = /\b(follow(?:ing|s|ed)?|chas(?:e|es|ed|ing)|stalk(?:ing|s|ed)?|harass(?:ing|es|ed)?|pursu(?:e|es|ed|ing)|run(?:s|ning)? after|go(?:es|ing)? after)\s+((?:(?:a|the|some)\s+)?(?:(?:little|young|teenage|school|college|minor)\s+)*(?:girls?|wom[ae]n|lad(?:y|ies)|females?|schoolgirls?|boys?|m[ae]n|her|him|me|us))\b/gi;
  let result = english.replace(verb, (all, action: string, target: string) => {
    const stated = /^(me|us)$/i.test(target) ? target.toLowerCase() === object
      : /(?:girls?|wom[ae]n|lad(?:y|ies)|females?|her)$/i.test(target) ? female : maleObject;
    if (stated) return all;
    const neutralVerb = /^(chas|pursu)/i.test(action) && /వెంట\s*పడ|వెంట\s*బడు/u.test(source)
      ? (/ing$/i.test(action) ? 'following' : /ed$/i.test(action) ? 'followed' : /s$/i.test(action) ? 'follows' : 'follow') : action;
    return neutralVerb + ' ' + object;
  });
  // Distinguish reports near a landmark from following someone to it.
  // Require both the same landmark and an explicit proximity marker.
  const places: [RegExp, RegExp][] = [
    [/(?:బస్|బస్సు|bus)\s*(?:స్టాప్|స్టాపు|స్టాండ్|స్టాండు|stop|stand)\s*(?:దగ్గర|వద్ద|సమీపంలో|పక్కన)/iu, /\bto(?:wards?)?\s+(?=(?:(?:the|a)\s+)?bus\s*(?:stop|stand|station)\b)/gi],
    [/(?:స్కూల్|స్కూలు|పాఠశాల|బడి)\s*(?:దగ్గర|వద్ద|సమీపంలో|పక్కన)/u, /\bto(?:wards?)?\s+(?=(?:(?:the|a)\s+)?school\b)/gi],
    [/(?:స్టేషన్|స్టేషను)\s*(?:దగ్గర|వద్ద|సమీపంలో|పక్కన)/u, /\bto(?:wards?)?\s+(?=(?:(?:the|a)\s+)?(?:(?:train|railway|metro)\s+)?station\b)/gi],
  ];
  if (!/(?:వరకు|వైపు|దాకా|వెళ్ల|వెళ్ళ|తీసుకెళ్)/u.test(source)) {
    for (const [nearby, destination] of places) {
      if (nearby.test(source)) result = result.replace(destination, 'near ');
    }
  }
  if (/అక్కడ/u.test(source)) result = result.replace(/\bhere(?= either\b|[,.!?]|$)/gi, 'there');
  if (!female) {
    result = result.replace(/\b(?:(?:a|the)\s+)?(?:(?:young|little|teenage|school)\s+)*(?:girl|woman|lady|she)\s+(?=(?:is|was|has been)\s+(?:being\s+)?(?:followed|chased|stalked|harassed)\b)/gi, 'Someone ');
  }
  return result;
}

export async function sarvamTranslate(
  input: string,
  sourceLanguageCode: LanguageCode,
  targetLanguageCode: LanguageCode
): Promise<string> {
  const trimmed = input.trim();
  if (!trimmed) return '';
  if (sourceLanguageCode === targetLanguageCode) return trimmed;

  const chunks = splitTextForTranslation(trimmed, 1800);
  const translatedChunks: string[] = [];

  for (const chunk of chunks) {
    const body = JSON.stringify({
      input: chunk,
      source_language_code: sourceLanguageCode,
      target_language_code: targetLanguageCode,
      model: 'sarvam-translate:v1',
    });

    const response = await fetchWithRetry('/translate', () => ({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    }));

    if (!response.ok) {
      throw new SarvamApiError(`Translate failed with status ${response.status}`, response.status);
    }

    const data = (await response.json()) as { translated_text?: string };
    const translated = (data.translated_text ?? '').trim();
    translatedChunks.push(sourceLanguageCode === 'te-IN' && targetLanguageCode === 'en-IN'
      ? guardTeluguSafetyTranslation(chunk, translated) : translated);
  }

  return translatedChunks.join(' ').trim();
}

/**
 * Translates spoken Indian-language utterances to English via dedicated sarvam-translate:v1,
 * translating each sentence individually when there are multiple short sentences so the model
 * never skips or conflates clauses (e.g., preserving location, harassment, missing lights, and fear).
 */
export async function sarvamTranslateFaithfulToEnglish(
  input: string,
  sourceLanguageCode: LanguageCode
): Promise<string> {
  const trimmed = input.trim();
  if (!trimmed) return '';
  if (sourceLanguageCode === 'en-IN') return trimmed;

  const rawSentences = (trimmed.match(/[^.!?।\n]+[.!?।]?/g) ?? [trimmed])
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  if (rawSentences.length <= 1 || rawSentences.length > 10) {
    return sarvamTranslate(trimmed, sourceLanguageCode, 'en-IN');
  }

  const translated = await Promise.all(
    rawSentences.map(async (sentence) => {
      const en = (await sarvamTranslate(sentence, sourceLanguageCode, 'en-IN')).trim();
      if (!en) return '';
      return /[.!?]$/.test(en) ? en : `${en}.`;
    })
  );

  return translated.filter(Boolean).join(' ').trim();
}

function selectSpeaker(languageCode: LanguageCode): string {
  if (languageCode === 'ta-IN') return 'nila_ta_customer';
  if (languageCode === 'en-IN') return 'simran_en_customer';
  return 'aparna_hi_customer';
}

async function synthesizeSingleChunk(text: string, languageCode: LanguageCode): Promise<string> {
  const speaker = selectSpeaker(languageCode);

  const primaryBody = JSON.stringify({
    text,
    language_code: languageCode,
    model: 'bulbul:v4-flash',
    speaker,
    pace: 0.92,
  });

  let response = await fetchWithRetry('/text-to-speech', () => ({
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: primaryBody,
  }));

  if (response.status === 400 || response.status === 422) {
    const fallbackBody = JSON.stringify({
      text,
      language_code: languageCode,
      model: 'bulbul:v3',
      speaker: 'priya',
      pace: 0.92,
    });

    response = await fetchWithRetry('/text-to-speech', () => ({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: fallbackBody,
    }));
  }

  if (!response.ok) {
    throw new SarvamApiError(`TTS failed with status ${response.status}`, response.status);
  }

  const data = (await response.json()) as { audios?: string[] };
  const audio = data.audios?.[0];
  if (!audio) {
    throw new SarvamApiError('TTS returned no audio', 502);
  }
  return audio;
}

export async function sarvamTextToSpeech(
  text: string,
  languageCode: LanguageCode
): Promise<string[]> {
  if (!isTtsSupported(languageCode)) {
    throw new SarvamUnsupportedTtsError(languageCode);
  }
  const clean = text.trim();
  if (!clean) return [];

  const cacheKey = `${languageCode}::${clean}`;
  const cached = ttsMemoryCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  // Keep chunks concise (~450 chars at sentence boundaries) so bulbul:v3 / v4-flash never rejects long letters
  const chunks = splitTextForTranslation(clean, 450);
  const audios: string[] = [];

  for (const chunk of chunks) {
    const wavBase64 = await synthesizeSingleChunk(chunk, languageCode);
    audios.push(wavBase64);
  }

  if (ttsMemoryCache.size >= TTS_CACHE_MAX) {
    const firstKey = ttsMemoryCache.keys().next().value;
    if (firstKey !== undefined) {
      ttsMemoryCache.delete(firstKey);
    }
  }
  ttsMemoryCache.set(cacheKey, audios);
  return audios;
}
