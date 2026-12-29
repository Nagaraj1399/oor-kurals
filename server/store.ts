import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  arePlaceNamesSimilar,
  computeFollowupVerdict,
  computeStreetCounts,
  computeUnsafePlaceStats,
  isValidLanguageCode,
  STATE_BY_CODE,
  STATES,
  UNSAFE_PLACE_MIN_PEOPLE,
  type DuplicateStreetMatch,
  type LanguageCode,
  type ProblemType,
  type PublicUnsafePlaceView,
  type StateCode,
  type StreetRecord,
  type StreetSummary,
  type UnsafePlaceRecord,
  type UnsafePlaceSummary,
} from '../shared/constants.ts';
import { SAMPLE_STREET_ID, SAMPLE_STREET_RECORD } from '../shared/sampleStreet.ts';

let dataDir = path.resolve(process.cwd(), 'data');
let dataFile = path.resolve(dataDir, 'streets.json');
let unsafeDataFile = path.resolve(dataDir, 'unsafe-places.json');
let photosDir = path.resolve(dataDir, 'photos');
let i18nDir = path.resolve(dataDir, 'i18n');

const streetsMap = new Map<string, StreetRecord>();
const unsafePlacesMap = new Map<string, UnsafePlaceRecord>();
let writeChain: Promise<void> = Promise.resolve();
let unsafeWriteChain: Promise<void> = Promise.resolve();
let initialized = false;

export function configureStoreDirForTest(dirPath: string): void {
  dataDir = path.resolve(dirPath);
  dataFile = path.resolve(dataDir, 'streets.json');
  unsafeDataFile = path.resolve(dataDir, 'unsafe-places.json');
  photosDir = path.resolve(dataDir, 'photos');
  i18nDir = path.resolve(dataDir, 'i18n');
  streetsMap.clear();
  unsafePlacesMap.clear();
  writeChain = Promise.resolve();
  unsafeWriteChain = Promise.resolve();
  initialized = false;
}

export async function reloadStreetStoreFromDisk(): Promise<void> {
  await writeChain;
  await unsafeWriteChain;
  streetsMap.clear();
  unsafePlacesMap.clear();
  initialized = false;
  await initStreetStore();
}

export function hashOwnerSecret(secret: string): string {
  return crypto.createHash('sha256').update(secret).digest('hex');
}

export function generateOwnerSecret(): { secret: string; hash: string } {
  const secret = crypto.randomBytes(24).toString('hex');
  return { secret, hash: hashOwnerSecret(secret) };
}

export function verifyOwnerSecret(providedSecret: string, storedHash?: string): boolean {
  if (!providedSecret || !storedHash) return false;
  const providedHash = hashOwnerSecret(providedSecret);
  const a = Buffer.from(providedHash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function generateStreetId(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = crypto.randomBytes(8);
  let id = '';
  for (let i = 0; i < bytes.length; i += 1) {
    id += chars[bytes[i] % chars.length];
  }
  return id;
}

export function generateEntryId(): string {
  return crypto.randomBytes(8).toString('hex');
}

export function generatePhotoId(): string {
  return crypto.randomBytes(12).toString('hex');
}

function resolveSafePhotoPath(photoId: string): string | null {
  if (!/^[a-f0-9]{16,32}$/.test(photoId)) {
    return null;
  }
  const resolved = path.resolve(photosDir, `${photoId}.jpg`);
  if (!resolved.startsWith(photosDir + path.sep)) {
    return null;
  }
  return resolved;
}

function resolveSafeI18nPath(lang: string): string | null {
  if (!isValidLanguageCode(lang) || !/^[a-z]{2,3}-IN$/.test(lang)) {
    return null;
  }
  const resolved = path.resolve(i18nDir, `${lang}.json`);
  if (!resolved.startsWith(i18nDir + path.sep)) {
    return null;
  }
  return resolved;
}

export async function readCachedUiStrings(
  lang: LanguageCode
): Promise<Record<string, string> | null> {
  const targetPath = resolveSafeI18nPath(lang);
  if (!targetPath) return null;
  try {
    const raw = await fs.readFile(targetPath, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'string') {
        out[k] = v;
      }
    }
    return out;
  } catch {
    return null;
  }
}

export async function writeCachedUiStrings(
  lang: LanguageCode,
  strings: Record<string, string>
): Promise<void> {
  const targetPath = resolveSafeI18nPath(lang);
  if (!targetPath) return;
  await fs.mkdir(i18nDir, { recursive: true });
  const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(strings, null, 2), 'utf8');
  await fs.rename(tmpPath, targetPath);
}

export async function savePhotoBinary(photoId: string, jpegBuffer: Buffer): Promise<void> {
  const targetPath = resolveSafePhotoPath(photoId);
  if (!targetPath) {
    throw new Error('Invalid photo ID');
  }
  await fs.mkdir(photosDir, { recursive: true });
  const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmpPath, jpegBuffer);
  await fs.rename(tmpPath, targetPath);
}

export async function readPhotoBinary(photoId: string): Promise<Buffer | null> {
  const targetPath = resolveSafePhotoPath(photoId);
  if (!targetPath) return null;
  try {
    return await fs.readFile(targetPath);
  } catch {
    return null;
  }
}

export async function deletePhotoBinary(photoId: string): Promise<void> {
  const targetPath = resolveSafePhotoPath(photoId);
  if (!targetPath) return;
  try {
    await fs.unlink(targetPath);
  } catch {
    // Ignore if already removed
  }
}

export async function initStreetStore(): Promise<void> {
  if (initialized) return;
  initialized = true;

  try {
    await fs.mkdir(dataDir, { recursive: true });
    await fs.mkdir(photosDir, { recursive: true });
    await fs.mkdir(i18nDir, { recursive: true });
    const raw = await fs.readFile(dataFile, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (item && typeof item === 'object' && typeof (item as StreetRecord).id === 'string') {
          const rec = item as StreetRecord;
          if (rec.id !== SAMPLE_STREET_ID) {
            const fallbackLang =
              rec.petitionLanguageCode ??
              rec.petition?.languageCode ??
              STATE_BY_CODE[rec.stateCode]?.suggestedPetitionLang ??
              'en-IN';
            streetsMap.set(rec.id, {
              ...rec,
              isSample: false,
              petitionLanguageCode: fallbackLang,
              streetNameEn: rec.streetNameEn ?? rec.streetName,
              townNameEn: rec.townNameEn ?? rec.townName,
              voices: Array.isArray(rec.voices)
                ? rec.voices.map((v) => ({
                    ...v,
                    days: typeof v.days === 'number' && Number.isFinite(v.days) ? v.days : 0,
                    countsInPetition: Boolean(v.countsInPetition),
                  }))
                : [],
              followups: Array.isArray(rec.followups) ? rec.followups : [],
              photos: Array.isArray(rec.photos) ? rec.photos : [],
              handedIn: rec.handedIn ?? null,
              reminderLetter: rec.reminderLetter ?? null,
              petition: rec.petition
                ? {
                    ...rec.petition,
                    languageCode: rec.petition.languageCode ?? fallbackLang,
                    approvedVoiceIds: Array.isArray(rec.petition.approvedVoiceIds)
                      ? rec.petition.approvedVoiceIds
                      : [],
                    correctionNotes: Array.isArray(rec.petition.correctionNotes)
                      ? rec.petition.correctionNotes
                      : [],
                  }
                : {
                    languageCode: fallbackLang,
                    bodyLocal: '',
                    bodyEn: '',
                    usedFallbackTemplate: true,
                    approvedVoiceIds: [],
                    correctionNotes: [],
                    updatedAt: rec.createdAt ?? new Date().toISOString(),
                  },
            });
          }
        }
      }
    }
  } catch (err: unknown) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code !== 'ENOENT') {
      console.error('Could not read streets.json, starting with empty store.');
    }
  }

  try {
    const rawUnsafe = await fs.readFile(unsafeDataFile, 'utf8');
    const parsedUnsafe = JSON.parse(rawUnsafe) as unknown;
    if (Array.isArray(parsedUnsafe)) {
      for (const item of parsedUnsafe) {
        if (item && typeof item === 'object' && typeof (item as UnsafePlaceRecord).id === 'string') {
          const rec = item as UnsafePlaceRecord;
          const fallbackLang =
            rec.petitionLanguageCode ??
            STATE_BY_CODE[rec.stateCode]?.suggestedPetitionLang ??
            'en-IN';
          unsafePlacesMap.set(rec.id, {
            ...rec,
            petitionLanguageCode: fallbackLang,
            voices: Array.isArray(rec.voices) ? rec.voices : [],
            petition: rec.petition ?? null,
          });
        }
      }
    }
  } catch (err: unknown) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code !== 'ENOENT') {
      console.error('Could not read unsafe-places.json, starting with empty store.');
    }
  }
}

function persistToDisk(): Promise<void> {
  const snapshot = Array.from(streetsMap.values());
  writeChain = writeChain
    .then(async () => {
      await fs.mkdir(dataDir, { recursive: true });
      const tmpPath = `${dataFile}.${process.pid}.${Date.now()}.tmp`;
      await fs.writeFile(tmpPath, JSON.stringify(snapshot, null, 2), 'utf8');
      await fs.rename(tmpPath, dataFile);
    })
    .catch((err) => {
      console.error('Failed to persist streets.json:', err instanceof Error ? err.message : 'unknown');
    });
  return writeChain;
}

export function getStreetById(id: string): StreetRecord | undefined {
  if (id === SAMPLE_STREET_ID) {
    return SAMPLE_STREET_RECORD;
  }
  return streetsMap.get(id);
}

export async function saveStreet(record: StreetRecord): Promise<void> {
  if (record.id === SAMPLE_STREET_ID || record.isSample) {
    throw new Error('Sample street cannot be modified');
  }
  streetsMap.set(record.id, record);
  await persistToDisk();
}

export function findMatchingOpenStreets(
  stateCode: StateCode,
  problemType: ProblemType,
  streetName: string,
  townName: string,
  streetNameEn?: string,
  townNameEn?: string
): DuplicateStreetMatch[] {
  const matches: DuplicateStreetMatch[] = [];

  for (const record of streetsMap.values()) {
    if (record.isSample) continue;
    if (record.stateCode !== stateCode) continue;
    if (record.problemType !== problemType) continue;

    // Only open streets (not already fixed)
    const verdict = computeFollowupVerdict(record.followups).verdict;
    if (verdict === 'fixed') continue;

    const similar = arePlaceNamesSimilar(
      streetName,
      townName,
      streetNameEn,
      townNameEn,
      record.streetName,
      record.townName,
      record.streetNameEn,
      record.townNameEn
    );

    if (similar) {
      const counts = computeStreetCounts(record.voices);
      matches.push({
        id: record.id,
        streetName: record.streetName,
        townName: record.townName,
        peopleCount: counts.peopleCount,
        languageCount: counts.languageCount,
        languages: counts.languages,
      });
    }
  }

  matches.sort((a, b) => b.peopleCount - a.peopleCount);
  return matches;
}

export function getRealStateCountsAndStreets(): {
  stateCounts: Record<StateCode, number>;
  streets: StreetSummary[];
} {
  const stateCounts: Record<StateCode, number> = Object.fromEntries(
    STATES.map((s) => [s.code, 0])
  ) as Record<StateCode, number>;

  const streets: StreetSummary[] = [];

  for (const record of streetsMap.values()) {
    if (record.isSample) continue;
    if (record.stateCode in stateCounts) {
      stateCounts[record.stateCode] += 1;
    }
    streets.push({
      id: record.id,
      stateCode: record.stateCode,
      streetName: record.streetName,
      townName: record.townName,
      problemType: record.problemType,
      createdAt: record.createdAt,
      counts: computeStreetCounts(record.voices),
    });
  }

  streets.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return { stateCounts, streets };
}

// ============================================================================
// PATH 2: UNSAFE PLACE STORE (STRICT PRIVACY SERIALIZATION)
// ============================================================================

function persistUnsafeToDisk(): Promise<void> {
  const snapshot = Array.from(unsafePlacesMap.values());
  unsafeWriteChain = unsafeWriteChain
    .then(async () => {
      await fs.mkdir(dataDir, { recursive: true });
      const tmpPath = `${unsafeDataFile}.${process.pid}.${Date.now()}.tmp`;
      await fs.writeFile(tmpPath, JSON.stringify(snapshot, null, 2), 'utf8');
      await fs.rename(tmpPath, unsafeDataFile);
    })
    .catch((err) => {
      console.error(
        'Failed to persist unsafe-places.json:',
        err instanceof Error ? err.message : 'unknown'
      );
    });
  return unsafeWriteChain;
}

export function getUnsafePlaceById(id: string): UnsafePlaceRecord | undefined {
  return unsafePlacesMap.get(id);
}

export async function saveUnsafePlace(record: UnsafePlaceRecord): Promise<void> {
  unsafePlacesMap.set(record.id, record);
  await persistUnsafeToDisk();
}

/**
 * STRICT PRIVACY SERIALIZER:
 * Never returns individual voices, transcripts, translations, voice timestamps, or per-person languages.
 * Returns the joint petition ONLY when peopleCount >= 3.
 */
export function toPublicUnsafePlaceView(record: UnsafePlaceRecord): PublicUnsafePlaceView {
  const stats = computeUnsafePlaceStats(record.voices);
  const letterReady = stats.peopleCount >= UNSAFE_PLACE_MIN_PEOPLE;
  return {
    id: record.id,
    stateCode: record.stateCode,
    petitionLanguageCode: record.petitionLanguageCode,
    placeName: record.placeName,
    townName: record.townName,
    peopleCount: stats.peopleCount,
    languageCount: stats.languageCount,
    letterReady,
    minPeopleForLetter: UNSAFE_PLACE_MIN_PEOPLE,
    requestedMeasures: stats.requestedMeasures,
    petition: letterReady ? record.petition : null,
    createdAt: record.createdAt,
  };
}

export function listPublicUnsafePlaces(stateCode?: StateCode): UnsafePlaceSummary[] {
  const out: UnsafePlaceSummary[] = [];
  for (const record of unsafePlacesMap.values()) {
    if (stateCode && record.stateCode !== stateCode) continue;
    const stats = computeUnsafePlaceStats(record.voices);
    out.push({
      id: record.id,
      stateCode: record.stateCode,
      placeName: record.placeName,
      townName: record.townName,
      peopleCount: stats.peopleCount,
      languageCount: stats.languageCount,
      letterReady: stats.peopleCount >= UNSAFE_PLACE_MIN_PEOPLE,
      createdAt: record.createdAt,
    });
  }
  out.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return out;
}

export function findMatchingUnsafePlaces(
  stateCode: StateCode,
  placeName: string,
  townName: string,
  placeNameEn?: string,
  townNameEn?: string
): UnsafePlaceSummary[] {
  const matches: UnsafePlaceSummary[] = [];
  for (const record of unsafePlacesMap.values()) {
    if (record.stateCode !== stateCode) continue;
    const similar = arePlaceNamesSimilar(
      placeName,
      townName,
      placeNameEn,
      townNameEn,
      record.placeName,
      record.townName,
      record.placeNameEn,
      record.townNameEn
    );
    if (similar) {
      const stats = computeUnsafePlaceStats(record.voices);
      matches.push({
        id: record.id,
        stateCode: record.stateCode,
        placeName: record.placeName,
        townName: record.townName,
        peopleCount: stats.peopleCount,
        languageCount: stats.languageCount,
        letterReady: stats.peopleCount >= UNSAFE_PLACE_MIN_PEOPLE,
        createdAt: record.createdAt,
      });
    }
  }
  matches.sort((a, b) => b.peopleCount - a.peopleCount);
  return matches;
}

