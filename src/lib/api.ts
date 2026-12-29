import type {
  ComplaintPath,
  DuplicateStreetMatch,
  FollowupChoice,
  FraudComplaintResult,
  FraudFactKey,
  FraudFacts,
  LanguageCode,
  ProblemType,
  PublicStreetView,
  PublicUnsafePlaceView,
  ReminderLetterData,
  StateCode,
  StreetSummary,
  UILang,
  UnsafePlaceSummary,
} from '../../shared/constants.ts';
import type { UIStrings } from '../../shared/uiStrings.ts';

function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export interface BilingualMessage {
  ta: string;
  en: string;
  code?: string;
}

export class ApiClientError extends Error {
  bilingual: BilingualMessage;
  status: number;
  code?: string;

  constructor(status: number, bilingual: BilingualMessage) {
    super(bilingual.en);
    this.status = status;
    this.bilingual = bilingual;
    this.code = bilingual.code;
  }
}

async function parseResponse<T>(res: Response): Promise<T> {
  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  if (!res.ok) {
    const errObj = (payload as { error?: BilingualMessage })?.error;
    throw new ApiClientError(
      res.status,
      errObj && errObj.ta && errObj.en
        ? errObj
        : {
            code: 'cannot_reach_sarvam',
            ta: 'சேவையைத் தொடர்புகொள்ள முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',
            en: 'Could not reach the server. Please try again.',
          }
    );
  }
  return payload as T;
}

export function getErrorText(err: unknown, uiLang: UILang, strings?: UIStrings): string {
  if (err instanceof ApiClientError) {
    if (strings && err.code) {
      if (err.code === 'no_key') return strings.errNoKey;
      if (err.code === 'key_rejected') return strings.errKeyRejected;
      if (err.code === 'sarvam_busy') return strings.errSarvamBusy;
      if (err.code === 'cannot_reach_sarvam') return strings.errCannotReachSarvam;
    }
    return uiLang === 'ta-IN' ? err.bilingual.ta : err.bilingual.en;
  }
  if (err instanceof TypeError) {
    if (strings) return strings.errCannotReachSarvam;
    return uiLang === 'ta-IN'
      ? 'இப்போது Sarvam சேவையைத் தொடர்புகொள்ள முடியவில்லை. இணைய இணைப்பைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்.'
      : 'Cannot reach Sarvam right now. Check the internet connection and try again.';
  }
  return uiLang === 'ta-IN'
    ? 'ஏதோ தவறு நடந்துவிட்டது. மீண்டும் முயற்சிக்கவும்.'
    : 'Something went wrong. Please try again.';
}

export async function fetchStatus(): Promise<{ liveVoiceReady: boolean }> {
  const res = await fetch('/api/status');
  return parseResponse(res);
}

export interface UiStringsResponse {
  languageCode: LanguageCode;
  strings: UIStrings;
  source: 'handwritten' | 'sarvam' | 'english_fallback';
  fallbackToEnglish: boolean;
}

export async function fetchUiStrings(lang: LanguageCode): Promise<UiStringsResponse> {
  const res = await fetch(`/api/i18n/${encodeURIComponent(lang)}`);
  return parseResponse(res);
}

export async function fetchStats(): Promise<{
  stateCounts: Record<StateCode, number>;
  streets: StreetSummary[];
}> {
  const res = await fetch('/api/stats');
  return parseResponse(res);
}

export async function fetchStreet(id: string): Promise<{ street: PublicStreetView }> {
  const res = await fetch(`/api/streets/${encodeURIComponent(id)}`);
  return parseResponse(res);
}

export async function transcribePlaceVoice(
  wavBlob: Blob,
  languageCode: LanguageCode | 'unknown'
): Promise<{ transcript: string; languageCode: string }> {
  const res = await fetch('/api/voice/transcribe-place', {
    method: 'POST',
    headers: {
      'Content-Type': 'audio/wav',
      'x-language-code': languageCode,
    },
    body: wavBlob,
  });
  return parseResponse(res);
}

export interface UnderstandFirstResult {
  needsRetry: boolean;
  transcript: string;
  en: string;
  languageCode: LanguageCode;
  days: number;
  problemType?: ProblemType;
  dangerToLife?: boolean;
  matchingStreets?: DuplicateStreetMatch[];
  streetNameEn?: string;
  townNameEn?: string;
  reason?: BilingualMessage;
}

export interface UnderstandJoinResult {
  needsRetry: false;
  transcript: string;
  en: string;
  languageCode: LanguageCode;
  days: number;
  matchStatus: 'same' | 'different' | 'ask';
  dangerToLife?: boolean;
}

export interface UnderstandFollowupResult {
  needsRetry: false;
  transcript: string;
  en: string;
  languageCode: LanguageCode;
  choice: FollowupChoice;
  dangerToLife?: boolean;
}

export async function understandFirstVoice(
  wavBlob: Blob,
  languageCode: LanguageCode | 'unknown',
  placeContext?: { stateCode: StateCode; streetName: string; townName: string }
): Promise<UnderstandFirstResult> {
  const headers: Record<string, string> = {
    'Content-Type': 'audio/wav',
    'x-voice-mode': 'first',
    'x-language-code': languageCode,
  };
  if (placeContext) {
    headers['x-state-code'] = placeContext.stateCode;
    headers['x-street-name-b64'] = encodeUtf8Base64(placeContext.streetName);
    headers['x-town-name-b64'] = encodeUtf8Base64(placeContext.townName);
  }
  const res = await fetch('/api/voice/understand', {
    method: 'POST',
    headers,
    body: wavBlob,
  });
  return parseResponse(res);
}

export async function understandJoinVoice(
  wavBlob: Blob,
  languageCode: LanguageCode | 'unknown',
  streetId: string
): Promise<UnderstandJoinResult> {
  const res = await fetch('/api/voice/understand', {
    method: 'POST',
    headers: {
      'Content-Type': 'audio/wav',
      'x-voice-mode': 'join',
      'x-language-code': languageCode,
      'x-street-id': streetId,
    },
    body: wavBlob,
  });
  return parseResponse(res);
}

export async function understandFollowupVoice(
  wavBlob: Blob,
  languageCode: LanguageCode | 'unknown',
  streetId: string
): Promise<UnderstandFollowupResult> {
  const res = await fetch('/api/voice/understand', {
    method: 'POST',
    headers: {
      'Content-Type': 'audio/wav',
      'x-voice-mode': 'followup',
      'x-language-code': languageCode,
      'x-street-id': streetId,
    },
    body: wavBlob,
  });
  return parseResponse(res);
}

export async function checkVoiceForExistingStreet(
  streetId: string,
  en: string
): Promise<{ matchStatus: 'same' | 'different' | 'ask' }> {
  const res = await fetch(`/api/streets/${encodeURIComponent(streetId)}/check-voice`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ en }),
  });
  return parseResponse(res);
}

export async function fetchConfirmTts(
  transcript: string,
  languageCode: LanguageCode,
  options?: { en?: string; speakLanguageCode?: 'hi-IN' | 'en-IN' }
): Promise<{ audios: string[]; spokenLanguageCode: LanguageCode }> {
  const res = await fetch('/api/tts/confirm', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      transcript,
      languageCode,
      en: options?.en,
      speakLanguageCode: options?.speakLanguageCode,
    }),
  });
  return parseResponse(res);
}

export async function fetchDangerTts(
  languageCode: LanguageCode,
  speakLanguageCode?: 'hi-IN' | 'en-IN'
): Promise<{ audios: string[]; spokenLanguageCode: LanguageCode }> {
  const res = await fetch('/api/tts/danger', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ languageCode, speakLanguageCode }),
  });
  return parseResponse(res);
}

export interface SpeakTtsResponse {
  ttsSupported: boolean;
  languageCode: LanguageCode;
  spokenLanguageCode: LanguageCode | null;
  text: string;
  spokenText?: string;
  audio: string | null;
  audios: string[];
  cached: boolean;
}

export async function speakTtsText(
  payload: {
    text: string;
    languageCode: LanguageCode;
    sourceLanguageCode?: LanguageCode;
    speakLanguageCode?: 'hi-IN' | 'en-IN';
    translateOnly?: boolean;
    ephemeral?: boolean;
  },
  signal?: AbortSignal
): Promise<SpeakTtsResponse> {
  const res = await fetch('/api/tts/speak', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  return parseResponse(res);
}

export async function createStreet(payload: {
  stateCode: StateCode;
  petitionLanguageCode?: LanguageCode;
  streetName: string;
  townName: string;
  streetNameEn?: string;
  townNameEn?: string;
  problemType: ProblemType;
  voice: {
    languageCode: LanguageCode;
    transcript: string;
    en: string;
    days: number;
  };
}): Promise<{ street: PublicStreetView; voiceId: string; ownerSecret: string }> {
  const res = await fetch('/api/streets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function addVoiceToStreet(
  streetId: string,
  voice: {
    languageCode: LanguageCode;
    transcript: string;
    en: string;
    days: number;
    countsInPetition: boolean;
  }
): Promise<{ street: PublicStreetView; voiceId: string; ownerSecret: string }> {
  const res = await fetch(`/api/streets/${encodeURIComponent(streetId)}/voices`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ voice }),
  });
  return parseResponse(res);
}

export async function removeVoiceFromStreet(
  streetId: string,
  voiceId: string,
  ownerSecret: string
): Promise<{ street: PublicStreetView }> {
  const res = await fetch(
    `/api/streets/${encodeURIComponent(streetId)}/voices/${encodeURIComponent(voiceId)}`,
    {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'x-owner-secret': ownerSecret,
      },
    }
  );
  return parseResponse(res);
}

export async function addFollowupToStreet(
  streetId: string,
  followup: {
    languageCode: LanguageCode;
    transcript: string;
    en: string;
    choice: FollowupChoice;
  }
): Promise<{ street: PublicStreetView; followupId: string; ownerSecret: string }> {
  const res = await fetch(`/api/streets/${encodeURIComponent(streetId)}/followups`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ followup }),
  });
  return parseResponse(res);
}

export async function fetchPetitionSpeech(
  streetId: string,
  languageCode: LanguageCode,
  speakLanguageCode?: 'hi-IN' | 'en-IN'
): Promise<{
  audios: string[];
  translatedText: string;
  ttsSupported: boolean;
  spokenLanguageCode: LanguageCode | null;
}> {
  const res = await fetch('/api/petition/speak', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ streetId, languageCode, speakLanguageCode }),
  });
  return parseResponse(res);
}

export async function uploadStreetPhoto(
  streetId: string,
  jpegBlob: Blob
): Promise<{ street: PublicStreetView; photoId: string; ownerSecret: string }> {
  const res = await fetch(`/api/streets/${encodeURIComponent(streetId)}/photos`, {
    method: 'POST',
    headers: { 'Content-Type': 'image/jpeg' },
    body: jpegBlob,
  });
  return parseResponse(res);
}

export async function removeStreetPhoto(
  streetId: string,
  photoId: string,
  ownerSecret: string
): Promise<{ street: PublicStreetView }> {
  const res = await fetch(
    `/api/streets/${encodeURIComponent(streetId)}/photos/${encodeURIComponent(photoId)}`,
    {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'x-owner-secret': ownerSecret,
      },
    }
  );
  return parseResponse(res);
}

export async function recordHandedIn(
  streetId: string,
  date: string,
  receiptNumber?: string
): Promise<{ street: PublicStreetView }> {
  const res = await fetch(`/api/streets/${encodeURIComponent(streetId)}/handed-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ date, receiptNumber }),
  });
  return parseResponse(res);
}

export async function generateReminderLetter(
  streetId: string
): Promise<{ street: PublicStreetView; reminderLetter: ReminderLetterData }> {
  const res = await fetch(`/api/streets/${encodeURIComponent(streetId)}/reminder-letter`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  return parseResponse(res);
}

// Local owner secrets for "Remove my voice"
const OWNER_SECRETS_KEY = 'oor_kural_voice_owner_secrets_v1';

export function saveVoiceOwnerSecret(voiceId: string, secret: string): void {
  try {
    const raw = localStorage.getItem(OWNER_SECRETS_KEY);
    const map: Record<string, string> = raw ? JSON.parse(raw) : {};
    map[voiceId] = secret;
    localStorage.setItem(OWNER_SECRETS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function getVoiceOwnerSecret(voiceId: string): string | null {
  try {
    const raw = localStorage.getItem(OWNER_SECRETS_KEY);
    if (!raw) return null;
    const map: Record<string, string> = JSON.parse(raw);
    return typeof map[voiceId] === 'string' ? map[voiceId] : null;
  } catch {
    return null;
  }
}

export function removeStoredVoiceOwnerSecret(voiceId: string): void {
  try {
    const raw = localStorage.getItem(OWNER_SECRETS_KEY);
    if (!raw) return;
    const map: Record<string, string> = JSON.parse(raw);
    delete map[voiceId];
    localStorage.setItem(OWNER_SECRETS_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

// Local owner secrets for "Remove photo"
const PHOTO_SECRETS_KEY = 'oor_kural_photo_owner_secrets_v1';

export function savePhotoOwnerSecret(photoId: string, secret: string): void {
  try {
    const raw = localStorage.getItem(PHOTO_SECRETS_KEY);
    const map: Record<string, string> = raw ? JSON.parse(raw) : {};
    map[photoId] = secret;
    localStorage.setItem(PHOTO_SECRETS_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

export function getPhotoOwnerSecret(photoId: string): string | null {
  try {
    const raw = localStorage.getItem(PHOTO_SECRETS_KEY);
    if (!raw) return null;
    const map: Record<string, string> = JSON.parse(raw);
    return typeof map[photoId] === 'string' ? map[photoId] : null;
  } catch {
    return null;
  }
}

export function removeStoredPhotoOwnerSecret(photoId: string): void {
  try {
    const raw = localStorage.getItem(PHOTO_SECRETS_KEY);
    if (!raw) return;
    const map: Record<string, string> = JSON.parse(raw);
    delete map[photoId];
    localStorage.setItem(PHOTO_SECRETS_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

// ============================================================================
// WAV BLOB <-> BASE64 CONVERSION (used by unified APIs & offline queue)
// ============================================================================

export async function blobToBase64(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function base64ToWavBlob(base64: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: 'audio/wav' });
}

// ============================================================================
// HOME VOICE TRIAGE API
// ============================================================================

export interface TriageUnderstandResult {
  languageCode: LanguageCode;
  transcript: string;
  englishText: string;
  suggestedPath: ComplaintPath;
  pathProbabilities: Record<string, number>;
  dangerToLife: boolean;
  dangerProbability: number;
  sensitiveMasked: boolean;
}

export async function triageVoice(
  audioBase64: string,
  languageCode: LanguageCode | 'unknown'
): Promise<TriageUnderstandResult> {
  const res = await fetch('/api/triage/understand', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ audioBase64, languageCode }),
  });
  return parseResponse(res);
}

// ============================================================================
// PATH 2: AN UNSAFE PLACE API (STRICT PRIVACY)
// ============================================================================

export interface UnsafeUnderstandResult {
  languageCode: LanguageCode;
  transcript: string;
  englishText: string;
  requestedLighting: boolean;
  requestedPatrols: boolean;
  requestedCameras: boolean;
  dangerToLife: boolean;
  dangerProbability: number;
}

export async function understandUnsafeVoice(payload: {
  audioBase64?: string;
  languageCode: LanguageCode | 'unknown';
  prefilledTranscript?: string;
  prefilledEnglish?: string;
}): Promise<UnsafeUnderstandResult> {
  const res = await fetch('/api/unsafe/understand', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function fetchUnsafePlaces(
  stateCode?: StateCode
): Promise<{ places: UnsafePlaceSummary[] }> {
  const qs = stateCode ? `?stateCode=${encodeURIComponent(stateCode)}` : '';
  const res = await fetch(`/api/unsafe${qs}`);
  return parseResponse(res);
}

export async function matchUnsafePlaces(payload: {
  stateCode: StateCode;
  placeName: string;
  townName: string;
  languageCode?: LanguageCode;
}): Promise<{ matches: UnsafePlaceSummary[] }> {
  const res = await fetch('/api/unsafe/match', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function fetchUnsafePlace(id: string): Promise<{ place: PublicUnsafePlaceView }> {
  const res = await fetch(`/api/unsafe/${encodeURIComponent(id)}`);
  return parseResponse(res);
}

export async function createUnsafePlace(payload: {
  stateCode: StateCode;
  petitionLanguageCode?: LanguageCode;
  placeName: string;
  townName: string;
  languageCode: LanguageCode;
  transcript: string;
  englishText: string;
  requestedLighting: boolean;
  requestedPatrols: boolean;
  requestedCameras: boolean;
}): Promise<{ place: PublicUnsafePlaceView; voiceId: string; ownerSecret: string }> {
  const res = await fetch('/api/unsafe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function addVoiceToUnsafePlace(
  placeId: string,
  payload: {
    languageCode: LanguageCode;
    transcript: string;
    englishText: string;
    requestedLighting: boolean;
    requestedPatrols: boolean;
    requestedCameras: boolean;
  }
): Promise<{ place: PublicUnsafePlaceView; voiceId: string; ownerSecret: string }> {
  const res = await fetch(`/api/unsafe/${encodeURIComponent(placeId)}/voices`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function removeVoiceFromUnsafePlace(
  placeId: string,
  voiceId: string,
  ownerSecret: string
): Promise<{ place: PublicUnsafePlaceView }> {
  const res = await fetch(
    `/api/unsafe/${encodeURIComponent(placeId)}/voices/${encodeURIComponent(voiceId)}`,
    {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'x-owner-secret': ownerSecret,
      },
    }
  );
  return parseResponse(res);
}

export async function speakUnsafePetition(
  placeId: string,
  languageCode: LanguageCode,
  speakLanguageCode?: 'hi-IN' | 'en-IN'
): Promise<{
  languageCode: LanguageCode;
  speakLanguageCode?: LanguageCode;
  ttsSupported: boolean;
  text: string;
  audios: string[];
}> {
  const res = await fetch(`/api/unsafe/${encodeURIComponent(placeId)}/speak`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ languageCode, speakLanguageCode }),
  });
  return parseResponse(res);
}

// Local device record of which unsafe-place voice belongs to THIS speaker (never returned by API)
const UNSAFE_OWNER_KEY = 'oor_kural_unsafe_owner_v1';

export interface StoredUnsafeVoiceOwner {
  voiceId: string;
  ownerSecret: string;
}

export function saveUnsafeOwnerVoice(
  placeId: string,
  voiceId: string,
  ownerSecret: string
): void {
  try {
    const raw = localStorage.getItem(UNSAFE_OWNER_KEY);
    const map: Record<string, StoredUnsafeVoiceOwner[]> = raw ? JSON.parse(raw) : {};
    const list = Array.isArray(map[placeId]) ? map[placeId] : [];
    list.push({ voiceId, ownerSecret });
    map[placeId] = list;
    localStorage.setItem(UNSAFE_OWNER_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function getUnsafeOwnerVoices(placeId: string): StoredUnsafeVoiceOwner[] {
  try {
    const raw = localStorage.getItem(UNSAFE_OWNER_KEY);
    if (!raw) return [];
    const map: Record<string, StoredUnsafeVoiceOwner[]> = JSON.parse(raw);
    return Array.isArray(map[placeId]) ? map[placeId] : [];
  } catch {
    return [];
  }
}

export function removeStoredUnsafeOwnerVoice(placeId: string, voiceId: string): void {
  try {
    const raw = localStorage.getItem(UNSAFE_OWNER_KEY);
    if (!raw) return;
    const map: Record<string, StoredUnsafeVoiceOwner[]> = JSON.parse(raw);
    const list = Array.isArray(map[placeId]) ? map[placeId] : [];
    map[placeId] = list.filter((x) => x.voiceId !== voiceId);
    localStorage.setItem(UNSAFE_OWNER_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

// ============================================================================
// PATH 3: I LOST MONEY TO FRAUD API (100% STATELESS, IN-MEMORY ONLY)
// ============================================================================

export interface FraudExtractResult {
  languageCode: LanguageCode;
  transcriptMasked: string;
  englishMasked: string;
  facts: FraudFacts;
  droppedNumberFields: FraudFactKey[];
  sensitiveMasked: boolean;
  dangerToLife: boolean;
  dangerProbability: number;
}

export async function extractFraudFacts(payload: {
  audioBase64?: string;
  textInput?: string;
  prefilledEnglish?: string;
  languageCode: LanguageCode | 'unknown';
  existingFacts?: Partial<FraudFacts>;
  spokenHistory?: string[];
  targetField?: FraudFactKey;
}): Promise<FraudExtractResult> {
  const res = await fetch('/api/fraud/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function generateFraudComplaint(payload: {
  facts: Partial<FraudFacts>;
  stateCode: StateCode;
  petitionLanguageCode?: LanguageCode;
}): Promise<{ complaint: FraudComplaintResult; facts: FraudFacts; sensitiveMasked: boolean }> {
  const res = await fetch('/api/fraud/complaint', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function speakFraudText(payload: {
  text: string;
  languageCode: LanguageCode;
  speakLanguageCode?: 'hi-IN' | 'en-IN';
}): Promise<{
  languageCode: LanguageCode;
  speakLanguageCode?: LanguageCode;
  ttsSupported: boolean;
  text: string;
  audios: string[];
}> {
  const res = await fetch('/api/fraud/speak', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

// ============================================================================
// CARRIED TEXT UNDERSTANDING & SPEAKER APPROVAL / OBJECTION API
// ============================================================================

export async function understandCarriedTextAsFirstVoice(payload: {
  languageCode: LanguageCode;
  transcript: string;
  en: string;
  days?: number;
  stateCode?: StateCode;
  streetName?: string;
  townName?: string;
}): Promise<UnderstandFirstResult> {
  const res = await fetch('/api/voice/understand-text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function approveStreetPetition(
  streetId: string,
  voiceId: string,
  ownerSecret: string
): Promise<{ street: PublicStreetView }> {
  const res = await fetch(`/api/streets/${encodeURIComponent(streetId)}/petition/approve`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-owner-secret': ownerSecret,
    },
    body: JSON.stringify({ voiceId, ownerSecret }),
  });
  return parseResponse(res);
}

export interface JudgeApprovalResult {
  decision: 'approve' | 'object' | 'unclear';
  languageCode: LanguageCode;
  transcript: string;
  en: string;
  dangerToLife: boolean;
}

export async function judgePetitionApprovalVoice(
  streetId: string,
  wavBlob: Blob,
  languageCode: LanguageCode | 'unknown'
): Promise<JudgeApprovalResult> {
  const audioBase64 = await blobToBase64(wavBlob);
  const res = await fetch(`/api/streets/${encodeURIComponent(streetId)}/petition/judge-approval`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ audioBase64, languageCode }),
  });
  return parseResponse(res);
}

export async function objectToStreetPetition(
  streetId: string,
  payload: {
    voiceId: string;
    ownerSecret: string;
    audioBase64?: string;
    correctionTranscript?: string;
    correctionEn?: string;
    languageCode?: LanguageCode | 'unknown';
  }
): Promise<{
  street: PublicStreetView;
  correctionTranscript: string;
  correctionEn: string;
  languageCode: LanguageCode;
}> {
  const res = await fetch(`/api/streets/${encodeURIComponent(streetId)}/petition/object`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-owner-secret': payload.ownerSecret,
    },
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}


