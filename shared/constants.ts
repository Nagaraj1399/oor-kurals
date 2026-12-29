export type LanguageCode =
  | 'en-IN'
  | 'hi-IN'
  | 'bn-IN'
  | 'ta-IN'
  | 'te-IN'
  | 'mr-IN'
  | 'gu-IN'
  | 'kn-IN'
  | 'ml-IN'
  | 'pa-IN'
  | 'od-IN'
  | 'as-IN'
  | 'ur-IN'
  | 'ne-IN'
  | 'kok-IN'
  | 'ks-IN'
  | 'sd-IN'
  | 'sa-IN'
  | 'sat-IN'
  | 'mni-IN'
  | 'brx-IN'
  | 'mai-IN'
  | 'doi-IN';

export type UILang = LanguageCode;

export type StateCode =
  | 'AP' | 'AR' | 'AS' | 'BR' | 'CG' | 'GA' | 'GJ' | 'HR'
  | 'HP' | 'JH' | 'KA' | 'KL' | 'MP' | 'MH' | 'MN' | 'ML'
  | 'MZ' | 'NL' | 'OD' | 'PB' | 'RJ' | 'SK' | 'TN' | 'TS'
  | 'TR' | 'UP' | 'UK' | 'WB'
  | 'AN' | 'CH' | 'DN' | 'DL' | 'JK' | 'LA' | 'LD' | 'PY';

export type ProblemType =
  | 'drinking_water'
  | 'road'
  | 'street_light_power'
  | 'garbage_drainage'
  | 'pension'
  | 'ration';

export type FollowupChoice = 'fixed' | 'partly' | 'not_fixed' | 'unclear';
export type FollowupVerdict = 'waiting' | 'fixed' | 'still_open';

export interface LanguageOption {
  code: LanguageCode;
  short: string;
  native: string;
  en: string;
  ta: string;
  scriptClass: string;
  ttsSupported: boolean;
  rtlDefault: boolean;
  onDemandFont?: 'ol-chiki' | 'arabic-urdu' | 'arabic-naskh' | 'meetei-mayek';
}

export const TTS_SUPPORTED_LANGUAGES: ReadonlySet<LanguageCode> = new Set<LanguageCode>([
  'bn-IN',
  'en-IN',
  'gu-IN',
  'hi-IN',
  'kn-IN',
  'ml-IN',
  'mr-IN',
  'od-IN',
  'pa-IN',
  'ta-IN',
  'te-IN',
]);

export function isTtsSupported(code: LanguageCode): boolean {
  return TTS_SUPPORTED_LANGUAGES.has(code);
}

export const LANGUAGES: readonly LanguageOption[] = [
  { code: 'en-IN', short: 'en', native: 'English', en: 'English', ta: 'ஆங்கிலம்', scriptClass: 'font-script-en', ttsSupported: true, rtlDefault: false },
  { code: 'hi-IN', short: 'hi', native: 'हिन्दी', en: 'Hindi', ta: 'இந்தி', scriptClass: 'font-script-hi', ttsSupported: true, rtlDefault: false },
  { code: 'bn-IN', short: 'bn', native: 'বাংলা', en: 'Bengali', ta: 'வங்காளம்', scriptClass: 'font-script-bn', ttsSupported: true, rtlDefault: false },
  { code: 'ta-IN', short: 'ta', native: 'தமிழ்', en: 'Tamil', ta: 'தமிழ்', scriptClass: 'font-script-ta', ttsSupported: true, rtlDefault: false },
  { code: 'te-IN', short: 'te', native: 'తెలుగు', en: 'Telugu', ta: 'தெலுங்கு', scriptClass: 'font-script-te', ttsSupported: true, rtlDefault: false },
  { code: 'mr-IN', short: 'mr', native: 'मराठी', en: 'Marathi', ta: 'மராத்தி', scriptClass: 'font-script-mr', ttsSupported: true, rtlDefault: false },
  { code: 'gu-IN', short: 'gu', native: 'ગુજરાતી', en: 'Gujarati', ta: 'குஜராத்தி', scriptClass: 'font-script-gu', ttsSupported: true, rtlDefault: false },
  { code: 'kn-IN', short: 'kn', native: 'ಕನ್ನಡ', en: 'Kannada', ta: 'கன்னடம்', scriptClass: 'font-script-kn', ttsSupported: true, rtlDefault: false },
  { code: 'ml-IN', short: 'ml', native: 'മലയാളം', en: 'Malayalam', ta: 'மலையாளம்', scriptClass: 'font-script-ml', ttsSupported: true, rtlDefault: false },
  { code: 'pa-IN', short: 'pa', native: 'ਪੰਜਾਬੀ', en: 'Punjabi', ta: 'பஞ்சாபி', scriptClass: 'font-script-pa', ttsSupported: true, rtlDefault: false },
  { code: 'od-IN', short: 'od', native: 'ଓଡ଼ିଆ', en: 'Odia', ta: 'ஒடியா', scriptClass: 'font-script-od', ttsSupported: true, rtlDefault: false },
  { code: 'as-IN', short: 'as', native: 'অসমীয়া', en: 'Assamese', ta: 'அசாமிய', scriptClass: 'font-script-bn', ttsSupported: false, rtlDefault: false },
  { code: 'ur-IN', short: 'ur', native: 'اردو', en: 'Urdu', ta: 'உருது', scriptClass: 'font-script-ur', ttsSupported: false, rtlDefault: true, onDemandFont: 'arabic-urdu' },
  { code: 'ne-IN', short: 'ne', native: 'नेपाली', en: 'Nepali', ta: 'நேபாளி', scriptClass: 'font-script-hi', ttsSupported: false, rtlDefault: false },
  { code: 'kok-IN', short: 'kok', native: 'कोंकणी', en: 'Konkani', ta: 'கொங்கணி', scriptClass: 'font-script-hi', ttsSupported: false, rtlDefault: false },
  { code: 'ks-IN', short: 'ks', native: 'کٲشُر', en: 'Kashmiri', ta: 'காஷ்மீரி', scriptClass: 'font-script-ar', ttsSupported: false, rtlDefault: true, onDemandFont: 'arabic-naskh' },
  { code: 'sd-IN', short: 'sd', native: 'سنڌي', en: 'Sindhi', ta: 'சிந்தி', scriptClass: 'font-script-ar', ttsSupported: false, rtlDefault: true, onDemandFont: 'arabic-naskh' },
  { code: 'sa-IN', short: 'sa', native: 'संस्कृतम्', en: 'Sanskrit', ta: 'சமஸ்கிருதம்', scriptClass: 'font-script-hi', ttsSupported: false, rtlDefault: false },
  { code: 'sat-IN', short: 'sat', native: 'ᱥᱟᱱᱛᱟᱲᱤ', en: 'Santali', ta: 'சந்தாலி', scriptClass: 'font-script-sat', ttsSupported: false, rtlDefault: false, onDemandFont: 'ol-chiki' },
  { code: 'mni-IN', short: 'mni', native: 'মৈতৈলোন্', en: 'Manipuri', ta: 'மணிப்புரி', scriptClass: 'font-script-mni', ttsSupported: false, rtlDefault: false, onDemandFont: 'meetei-mayek' },
  { code: 'brx-IN', short: 'brx', native: 'बड़ो', en: 'Bodo', ta: 'போடோ', scriptClass: 'font-script-hi', ttsSupported: false, rtlDefault: false },
  { code: 'mai-IN', short: 'mai', native: 'मैथिली', en: 'Maithili', ta: 'மைதிலி', scriptClass: 'font-script-hi', ttsSupported: false, rtlDefault: false },
  { code: 'doi-IN', short: 'doi', native: 'डोगरी', en: 'Dogri', ta: 'டோக்ரி', scriptClass: 'font-script-hi', ttsSupported: false, rtlDefault: false },
] as const;

export const LANGUAGE_BY_CODE: Record<LanguageCode, LanguageOption> = Object.fromEntries(
  LANGUAGES.map((l) => [l.code, l])
) as Record<LanguageCode, LanguageOption>;

const ARABIC_SCRIPT_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

export function hasArabicScript(text: string): boolean {
  return ARABIC_SCRIPT_RE.test(text);
}

/**
 * Right-to-left layout for ur-IN and ks-IN, and for sd-IN when the text is in Arabic script.
 */
export function isRtlLanguage(code: LanguageCode, sampleText?: string): boolean {
  if (code === 'ur-IN' || code === 'ks-IN') return true;
  if (code === 'sd-IN') {
    if (!sampleText || !sampleText.trim()) return true;
    return hasArabicScript(sampleText);
  }
  return false;
}

export const NEUTRAL_COLLECTOR_EN =
  'The District Collector (or District Magistrate / Deputy Commissioner)';

export const NEUTRAL_COLLECTOR_TA =
  'மாவட்ட ஆட்சியர் (அல்லது மாவட்ட நீதிபதி / துணை ஆணையர்)';

export interface StateInfo {
  code: StateCode;
  nameEn: string;
  nameTa: string;
  kind: 'state' | 'ut';
  suggestedPetitionLang: LanguageCode;
  // Rough positional grid coordinates (1-indexed col 1..8, row 1..8)
  gridCol: number;
  gridRow: number;
}

export const STATES: readonly StateInfo[] = [
  // 28 States
  { code: 'AP', nameEn: 'Andhra Pradesh', nameTa: 'ஆந்திரப் பிரதேசம்', kind: 'state', suggestedPetitionLang: 'te-IN', gridCol: 3, gridRow: 7 },
  { code: 'AR', nameEn: 'Arunachal Pradesh', nameTa: 'அருணாச்சலப் பிரதேசம்', kind: 'state', suggestedPetitionLang: 'en-IN', gridCol: 8, gridRow: 3 },
  { code: 'AS', nameEn: 'Assam', nameTa: 'அசாம்', kind: 'state', suggestedPetitionLang: 'as-IN', gridCol: 7, gridRow: 4 },
  { code: 'BR', nameEn: 'Bihar', nameTa: 'பீகார்', kind: 'state', suggestedPetitionLang: 'hi-IN', gridCol: 5, gridRow: 4 },
  { code: 'CG', nameEn: 'Chhattisgarh', nameTa: 'சத்தீஸ்கர்', kind: 'state', suggestedPetitionLang: 'hi-IN', gridCol: 4, gridRow: 5 },
  { code: 'GA', nameEn: 'Goa', nameTa: 'கோவா', kind: 'state', suggestedPetitionLang: 'kok-IN', gridCol: 2, gridRow: 6 },
  { code: 'GJ', nameEn: 'Gujarat', nameTa: 'குஜராத்', kind: 'state', suggestedPetitionLang: 'gu-IN', gridCol: 1, gridRow: 4 },
  { code: 'HR', nameEn: 'Haryana', nameTa: 'அரியானா', kind: 'state', suggestedPetitionLang: 'hi-IN', gridCol: 3, gridRow: 3 },
  { code: 'HP', nameEn: 'Himachal Pradesh', nameTa: 'இமாச்சலப் பிரதேசம்', kind: 'state', suggestedPetitionLang: 'hi-IN', gridCol: 4, gridRow: 2 },
  { code: 'JH', nameEn: 'Jharkhand', nameTa: 'ஜார்க்கண்ட்', kind: 'state', suggestedPetitionLang: 'hi-IN', gridCol: 5, gridRow: 5 },
  { code: 'KA', nameEn: 'Karnataka', nameTa: 'கர்நாடகா', kind: 'state', suggestedPetitionLang: 'kn-IN', gridCol: 2, gridRow: 7 },
  { code: 'KL', nameEn: 'Kerala', nameTa: 'கேரளா', kind: 'state', suggestedPetitionLang: 'ml-IN', gridCol: 2, gridRow: 8 },
  { code: 'MP', nameEn: 'Madhya Pradesh', nameTa: 'மத்தியப் பிரதேசம்', kind: 'state', suggestedPetitionLang: 'hi-IN', gridCol: 3, gridRow: 5 },
  { code: 'MH', nameEn: 'Maharashtra', nameTa: 'மகாராஷ்டிரா', kind: 'state', suggestedPetitionLang: 'mr-IN', gridCol: 2, gridRow: 5 },
  { code: 'MN', nameEn: 'Manipur', nameTa: 'மணிப்பூர்', kind: 'state', suggestedPetitionLang: 'mni-IN', gridCol: 8, gridRow: 5 },
  { code: 'ML', nameEn: 'Meghalaya', nameTa: 'மேகாலயா', kind: 'state', suggestedPetitionLang: 'en-IN', gridCol: 7, gridRow: 5 },
  { code: 'MZ', nameEn: 'Mizoram', nameTa: 'மிசோரம்', kind: 'state', suggestedPetitionLang: 'en-IN', gridCol: 8, gridRow: 6 },
  { code: 'NL', nameEn: 'Nagaland', nameTa: 'நாகாலாந்து', kind: 'state', suggestedPetitionLang: 'en-IN', gridCol: 8, gridRow: 4 },
  { code: 'OD', nameEn: 'Odisha', nameTa: 'ஒடிசா', kind: 'state', suggestedPetitionLang: 'od-IN', gridCol: 4, gridRow: 6 },
  { code: 'PB', nameEn: 'Punjab', nameTa: 'பஞ்சாப்', kind: 'state', suggestedPetitionLang: 'pa-IN', gridCol: 3, gridRow: 2 },
  { code: 'RJ', nameEn: 'Rajasthan', nameTa: 'ராஜஸ்தான்', kind: 'state', suggestedPetitionLang: 'hi-IN', gridCol: 2, gridRow: 3 },
  { code: 'SK', nameEn: 'Sikkim', nameTa: 'சிக்கிம்', kind: 'state', suggestedPetitionLang: 'ne-IN', gridCol: 7, gridRow: 3 },
  { code: 'TN', nameEn: 'Tamil Nadu', nameTa: 'தமிழ்நாடு', kind: 'state', suggestedPetitionLang: 'ta-IN', gridCol: 3, gridRow: 8 },
  { code: 'TS', nameEn: 'Telangana', nameTa: 'தெலங்கானா', kind: 'state', suggestedPetitionLang: 'te-IN', gridCol: 3, gridRow: 6 },
  { code: 'TR', nameEn: 'Tripura', nameTa: 'திரிபுரா', kind: 'state', suggestedPetitionLang: 'bn-IN', gridCol: 7, gridRow: 6 },
  { code: 'UP', nameEn: 'Uttar Pradesh', nameTa: 'உத்தரப் பிரதேசம்', kind: 'state', suggestedPetitionLang: 'hi-IN', gridCol: 5, gridRow: 3 },
  { code: 'UK', nameEn: 'Uttarakhand', nameTa: 'உத்தராகண்ட்', kind: 'state', suggestedPetitionLang: 'hi-IN', gridCol: 5, gridRow: 2 },
  { code: 'WB', nameEn: 'West Bengal', nameTa: 'மேற்கு வங்காளம்', kind: 'state', suggestedPetitionLang: 'bn-IN', gridCol: 6, gridRow: 5 },

  // 8 Union Territories
  { code: 'AN', nameEn: 'Andaman and Nicobar Islands', nameTa: 'அந்தமான் நிக்கோபார் தீவுகள்', kind: 'ut', suggestedPetitionLang: 'en-IN', gridCol: 8, gridRow: 8 },
  { code: 'CH', nameEn: 'Chandigarh', nameTa: 'சண்டிகர்', kind: 'ut', suggestedPetitionLang: 'en-IN', gridCol: 4, gridRow: 3 },
  { code: 'DN', nameEn: 'Dadra and Nagar Haveli and Daman and Diu', nameTa: 'தாத்ரா & நாகர் ஹவேலி மற்றும் டாமன் & டையூ', kind: 'ut', suggestedPetitionLang: 'gu-IN', gridCol: 1, gridRow: 5 },
  { code: 'DL', nameEn: 'Delhi', nameTa: 'டெல்லி', kind: 'ut', suggestedPetitionLang: 'hi-IN', gridCol: 3, gridRow: 4 },
  { code: 'JK', nameEn: 'Jammu and Kashmir', nameTa: 'ஜம்மு & காஷ்மீர்', kind: 'ut', suggestedPetitionLang: 'ur-IN', gridCol: 3, gridRow: 1 },
  { code: 'LA', nameEn: 'Ladakh', nameTa: 'லடாக்', kind: 'ut', suggestedPetitionLang: 'en-IN', gridCol: 4, gridRow: 1 },
  { code: 'LD', nameEn: 'Lakshadweep', nameTa: 'லட்சத்தீவு', kind: 'ut', suggestedPetitionLang: 'ml-IN', gridCol: 1, gridRow: 8 },
  { code: 'PY', nameEn: 'Puducherry', nameTa: 'புதுச்சேரி', kind: 'ut', suggestedPetitionLang: 'ta-IN', gridCol: 4, gridRow: 8 },
] as const;

export const STATE_BY_CODE: Record<StateCode, StateInfo> = Object.fromEntries(
  STATES.map((s) => [s.code, s])
) as Record<StateCode, StateInfo>;

export interface ProblemInfo {
  id: ProblemType;
  en: string;
  ta: string;
  prismDescription: string;
}

export const PROBLEMS: readonly ProblemInfo[] = [
  {
    id: 'drinking_water',
    en: 'Drinking water',
    ta: 'குடிநீர்',
    prismDescription: 'Shortage, contamination, broken pipe, motor failure, or irregular supply of drinking or tap water.',
  },
  {
    id: 'road',
    en: 'Road',
    ta: 'சாலை',
    prismDescription: 'Damaged roads, potholes, mud, broken pavement, or unsafe street surface.',
  },
  {
    id: 'street_light_power',
    en: 'Street light and power',
    ta: 'தெருவிளக்கு மற்றும் மின்சாரம்',
    prismDescription: 'Non-working street lights, dark streets, power outages, damaged electric poles or wires.',
  },
  {
    id: 'garbage_drainage',
    en: 'Garbage and drainage',
    ta: 'குப்பை மற்றும் கழிவுநீர்',
    prismDescription: 'Uncollected garbage, overflowing drains, blocked sewers, stagnant dirty water, or sanitation issues.',
  },
  {
    id: 'pension',
    en: 'Pension',
    ta: 'ஓய்வூதியம்',
    prismDescription: 'Delayed, stopped, or missing old-age, widow, disability, or social security pension payments.',
  },
  {
    id: 'ration',
    en: 'Ration',
    ta: 'ரேஷன்',
    prismDescription: 'Ration shop closed, missing food grains, ration card issues, biometric failure, or PDS supply problems.',
  },
] as const;

export const PROBLEM_BY_ID: Record<ProblemType, ProblemInfo> = Object.fromEntries(
  PROBLEMS.map((p) => [p.id, p])
) as Record<ProblemType, ProblemInfo>;

export interface VoiceEntry {
  id: string;
  languageCode: LanguageCode;
  transcript: string;
  en: string;
  days: number;
  countsInPetition: boolean;
  createdAt: string;
  ownerSecretHash?: string;
}

export interface FollowupEntry {
  id: string;
  languageCode: LanguageCode;
  transcript: string;
  en: string;
  choice: FollowupChoice;
  createdAt: string;
  ownerSecretHash?: string;
}

export interface PhotoEntry {
  id: string;
  createdAt: string;
  ownerSecretHash?: string;
}

export interface HandedInInfo {
  date: string;
  receiptNumber?: string;
  recordedAt: string;
}

export interface ReminderLetterData {
  languageCode: LanguageCode;
  bodyLocal: string;
  bodyEn: string;
  daysPassed: number;
  usedEnglishFallback: boolean;
  generatedAt: string;
}

export interface DuplicateStreetMatch {
  id: string;
  streetName: string;
  townName: string;
  peopleCount: number;
  languageCount: number;
  languages: LanguageCode[];
}

export interface PetitionHeaders {
  toLabel: string;
  collectorLine: string;
  fromLabel: string;
  residentsLabel: string;
  subjectLabel: string;
  problemLabel: string;
  closingLine: string;
  speakersLabel: string;
}

export interface PetitionData {
  languageCode: LanguageCode;
  bodyLocal: string;
  bodyEn: string;
  headersLocal?: PetitionHeaders;
  usedFallbackTemplate: boolean;
  approvedVoiceIds?: string[];
  correctionNotes?: string[];
  updatedAt: string;
}

export interface StreetRecord {
  id: string;
  isSample: boolean;
  stateCode: StateCode;
  petitionLanguageCode?: LanguageCode;
  streetName: string;
  townName: string;
  streetNameEn?: string;
  townNameEn?: string;
  problemType: ProblemType;
  createdAt: string;
  voices: VoiceEntry[];
  followups: FollowupEntry[];
  photos: PhotoEntry[];
  handedIn?: HandedInInfo | null;
  reminderLetter?: ReminderLetterData | null;
  petition: PetitionData;
}

export interface StreetCounts {
  peopleCount: number;
  languageCount: number;
  languages: LanguageCode[];
  daysMin: number | null;
  daysMax: number | null;
}

export interface FollowupSummary {
  verdict: FollowupVerdict;
  disputed: boolean;
  totalResponses: number;
  clearCount: number;
  fixedCount: number;
  partlyCount: number;
  notFixedCount: number;
  unclearCount: number;
}

export interface PublicStreetView {
  id: string;
  isSample: boolean;
  stateCode: StateCode;
  petitionLanguageCode: LanguageCode;
  streetName: string;
  townName: string;
  problemType: ProblemType;
  createdAt: string;
  voices: Array<Omit<VoiceEntry, 'ownerSecretHash'>>;
  followups: Array<Omit<FollowupEntry, 'ownerSecretHash'>>;
  photos: Array<Omit<PhotoEntry, 'ownerSecretHash'>>;
  handedIn: HandedInInfo | null;
  daysSinceHandedIn: number | null;
  reminderLetter: ReminderLetterData | null;
  petition: PetitionData;
  counts: StreetCounts;
  approvalSummary: PetitionApprovalSummary;
  followupSummary: FollowupSummary;
}

export interface PetitionApprovalSummary {
  approvedCount: number;
  totalSpeakers: number;
  allApproved: boolean;
  approvedVoiceIds: string[];
}

export interface StreetSummary {
  id: string;
  stateCode: StateCode;
  streetName: string;
  townName: string;
  problemType: ProblemType;
  createdAt: string;
  counts: StreetCounts;
}

export function computeStreetCounts(
  voices: readonly Pick<VoiceEntry, 'languageCode' | 'days' | 'countsInPetition'>[]
): StreetCounts {
  const counted = voices.filter((v) => v.countsInPetition);
  const langSet = new Set<LanguageCode>();
  const validDays: number[] = [];

  for (const v of counted) {
    langSet.add(v.languageCode);
    if (Number.isInteger(v.days) && v.days > 0) {
      validDays.push(v.days);
    }
  }

  return {
    peopleCount: counted.length,
    languageCount: langSet.size,
    languages: Array.from(langSet),
    daysMin: validDays.length > 0 ? Math.min(...validDays) : null,
    daysMax: validDays.length > 0 ? Math.max(...validDays) : null,
  };
}

export function computePetitionApprovalStats(
  voices: readonly Pick<VoiceEntry, 'id' | 'countsInPetition'>[],
  approvedVoiceIds?: readonly string[]
): PetitionApprovalSummary {
  const countedIds = new Set(voices.filter((v) => v.countsInPetition).map((v) => v.id));
  const validApproved = new Set<string>();
  if (Array.isArray(approvedVoiceIds)) {
    for (const id of approvedVoiceIds) {
      if (countedIds.has(id)) {
        validApproved.add(id);
      }
    }
  }
  const totalSpeakers = countedIds.size;
  const approvedCount = validApproved.size;
  return {
    approvedCount,
    totalSpeakers,
    allApproved: totalSpeakers > 0 && approvedCount >= totalSpeakers,
    approvedVoiceIds: Array.from(validApproved),
  };
}

export function computeFollowupVerdict(
  followups: readonly Pick<FollowupEntry, 'choice'>[]
): FollowupSummary {
  let fixedCount = 0;
  let partlyCount = 0;
  let notFixedCount = 0;
  let unclearCount = 0;

  for (const f of followups) {
    if (f.choice === 'fixed') fixedCount += 1;
    else if (f.choice === 'partly') partlyCount += 1;
    else if (f.choice === 'not_fixed') notFixedCount += 1;
    else unclearCount += 1;
  }

  const clearCount = fixedCount + partlyCount + notFixedCount;
  const hasConflict = fixedCount > 0 && (partlyCount > 0 || notFixedCount > 0);
  const mostNotFixed = clearCount > 0 && notFixedCount > clearCount / 2;
  const disputed = hasConflict || mostNotFixed;

  let verdict: FollowupVerdict = 'waiting';
  if (clearCount < 2) {
    verdict = 'waiting';
  } else if (fixedCount > clearCount / 2) {
    verdict = 'fixed';
  } else {
    verdict = 'still_open';
  }

  return {
    verdict,
    disputed,
    totalResponses: followups.length,
    clearCount,
    fixedCount,
    partlyCount,
    notFixedCount,
    unclearCount,
  };
}

// Convert all Indian script digits + Arabic-Indic / Extended Arabic-Indic / Ol Chiki / Meetei Mayek digits to ASCII 0-9
const NON_ASCII_DIGIT_BASES = [
  0x0966, // Devanagari (Hindi, Marathi, Nepali, Konkani, Sanskrit, Bodo, Maithili, Dogri)
  0x09e6, // Bengali / Assamese
  0x0a66, // Gurmukhi (Punjabi)
  0x0ae6, // Gujarati
  0x0b66, // Odia
  0x0be6, // Tamil
  0x0c66, // Telugu
  0x0ce6, // Kannada
  0x0d66, // Malayalam
  0x0660, // Arabic-Indic
  0x06f0, // Extended Arabic-Indic (Urdu, Kashmiri, Sindhi)
  0x1c50, // Ol Chiki (Santali)
  0xabf0, // Meetei Mayek (Manipuri)
];

export function normalizeIndianDigits(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    let replaced = false;
    for (const base of NON_ASCII_DIGIT_BASES) {
      if (code >= base && code <= base + 9) {
        out += String(code - base);
        replaced = true;
        break;
      }
    }
    if (!replaced) {
      out += text[i];
    }
  }
  return out;
}

const ENGLISH_NUMBER_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, thousand: 1000,
};

export function extractAllNumbers(
  text: string,
  includeEnglishWords = false,
  includeWordOne = false
): number[] {
  const normalized = normalizeIndianDigits(text);
  const found: number[] = [];

  // Matches standalone digits, decimals, and both sides of ranges like "8-9", "8–9", "8 to 9"
  const digitMatches = normalized.match(/\d+(?:\.\d+)?/g);
  if (digitMatches) {
    for (const m of digitMatches) {
      const n = Number(m);
      if (Number.isFinite(n)) found.push(n);
    }
  }

  if (includeEnglishWords) {
    const tokens = normalized
      .toLowerCase()
      .replace(/[^a-z\s–—-]/g, ' ')
      .split(/[\s–—-]+/)
      .filter(Boolean);
    for (let i = 0; i < tokens.length; i += 1) {
      const word = tokens[i];
      if (word in ENGLISH_NUMBER_WORDS) {
        const val = ENGLISH_NUMBER_WORDS[word];
        if (
          val >= 20 &&
          val <= 90 &&
          i + 1 < tokens.length &&
          tokens[i + 1] in ENGLISH_NUMBER_WORDS
        ) {
          const next = ENGLISH_NUMBER_WORDS[tokens[i + 1]];
          if (next >= 1 && next <= 9) {
            found.push(val + next);
            i += 1;
            continue;
          }
        }
        if (
          val >= 1 &&
          val <= 99 &&
          i + 1 < tokens.length &&
          (tokens[i + 1] === 'hundred' || tokens[i + 1] === 'thousand')
        ) {
          const mult = ENGLISH_NUMBER_WORDS[tokens[i + 1]];
          found.push(val * mult);
          i += 1;
          continue;
        }
        if (val >= 2 || (includeWordOne && val === 1)) {
          found.push(val);
        }
      }
    }
  }

  return found;
}

export function buildAllowedNumbersSet(
  streetName: string,
  townName: string,
  countedVoices: readonly Pick<VoiceEntry, 'transcript' | 'en' | 'days'>[],
  counts: StreetCounts,
  extraTexts: readonly (string | undefined)[] = []
): Set<number> {
  const allowed = new Set<number>();
  allowed.add(counts.peopleCount);
  allowed.add(counts.languageCount);
  if (counts.daysMin !== null) allowed.add(counts.daysMin);
  if (counts.daysMax !== null) allowed.add(counts.daysMax);

  for (const n of extractAllNumbers(streetName, true, true)) allowed.add(n);
  for (const n of extractAllNumbers(townName, true, true)) allowed.add(n);
  for (const extra of extraTexts) {
    if (!extra) continue;
    for (const n of extractAllNumbers(extra, true, true)) allowed.add(n);
  }

  for (const v of countedVoices) {
    if (v.days > 0) allowed.add(v.days);
    for (const n of extractAllNumbers(v.transcript, true, true)) allowed.add(n);
    for (const n of extractAllNumbers(v.en, true, true)) allowed.add(n);
  }

  return allowed;
}

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export interface DraftValidationResult {
  ok: boolean;
  reason?: string;
  logSummary?: string;
  wordCount: number;
  unauthorizedNumbers?: number[];
}

export const PETITION_MIN_WORDS = 60;
export const PETITION_MAX_WORDS = 180;

export function validatePetitionDraft(
  draftEn: string,
  allowedNumbers: ReadonlySet<number>
): DraftValidationResult {
  const trimmed = draftEn.trim();
  const words = countWords(trimmed);
  if (words < PETITION_MIN_WORDS || words > PETITION_MAX_WORDS) {
    return {
      ok: false,
      wordCount: words,
      reason: `Word count is ${words}, which is outside the allowed ${PETITION_MIN_WORDS} to ${PETITION_MAX_WORDS} words.`,
      logSummary: `word_count=${words} (allowed ${PETITION_MIN_WORDS}..${PETITION_MAX_WORDS})`,
    };
  }

  const draftNumbers = extractAllNumbers(trimmed, true, false);
  const unauthorized = Array.from(new Set(draftNumbers.filter((n) => !allowedNumbers.has(n)))).sort(
    (a, b) => a - b
  );
  if (unauthorized.length > 0) {
    const allowedSorted = Array.from(allowedNumbers).sort((a, b) => a - b);
    return {
      ok: false,
      wordCount: words,
      reason: `Unauthorized number(s) found: ${unauthorized.join(', ')}. Use ONLY allowed numbers: ${allowedSorted.join(', ')}.`,
      logSummary: `unauthorized_numbers=[${unauthorized.join(',')}] allowed=[${allowedSorted.join(',')}]`,
      unauthorizedNumbers: unauthorized,
    };
  }

  return { ok: true, wordCount: words };
}

export function validateTranslatedPetition(
  translatedText: string,
  allowedNumbers: ReadonlySet<number>,
  sourceEnWordCount: number
): DraftValidationResult {
  const trimmed = translatedText.trim();
  const words = countWords(trimmed);
  const minWords = Math.max(25, Math.floor(sourceEnWordCount * 0.35));
  const maxWords = Math.max(220, Math.ceil(sourceEnWordCount * 2.2));
  if (words < minWords || words > maxWords) {
    return {
      ok: false,
      wordCount: words,
      reason: `Translated word count is ${words}, outside expected ${minWords} to ${maxWords} words.`,
      logSummary: `translated_word_count=${words} (allowed ${minWords}..${maxWords})`,
    };
  }

  const translatedNumbers = extractAllNumbers(trimmed, false, false);
  const unauthorized = Array.from(
    new Set(translatedNumbers.filter((n) => !allowedNumbers.has(n)))
  ).sort((a, b) => a - b);
  if (unauthorized.length > 0) {
    const allowedSorted = Array.from(allowedNumbers).sort((a, b) => a - b);
    return {
      ok: false,
      wordCount: words,
      reason: `Unauthorized number(s) in translation: ${unauthorized.join(', ')}.`,
      logSummary: `translated_unauthorized_numbers=[${unauthorized.join(',')}] allowed=[${allowedSorted.join(',')}]`,
      unauthorizedNumbers: unauthorized,
    };
  }

  return { ok: true, wordCount: words };
}

export function buildPlainTemplatePetitionEn(
  streetName: string,
  townName: string,
  problemType: ProblemType,
  countedVoices: readonly Pick<VoiceEntry, 'en'>[],
  counts: StreetCounts
): string {
  const problemLabel = PROBLEM_BY_ID[problemType].en.toLowerCase();
  const peoplePhrase =
    counts.peopleCount === 1
      ? 'We are 1 resident'
      : `We are ${counts.peopleCount} residents speaking ${counts.languageCount} ${
          counts.languageCount === 1 ? 'language' : 'languages'
        }`;

  let durationSentence = '';
  if (counts.daysMin !== null && counts.daysMax !== null) {
    durationSentence =
      counts.daysMin === counts.daysMax
        ? ` Residents report that this ${problemLabel} problem has continued for ${counts.daysMin} days.`
        : ` Residents report that this ${problemLabel} problem has continued for ${counts.daysMin} to ${counts.daysMax} days.`;
  }

  const facts = countedVoices
    .map((v) => v.en.trim().replace(/\s+/g, ' '))
    .filter(Boolean)
    .map((s) => (/[.!?]$/.test(s) ? s : `${s}.`))
    .join(' ');

  return `${peoplePhrase} living on ${streetName}, ${townName}, and we are writing together about the ${problemLabel} problem on our street.${durationSentence} Here is what residents have shared: ${facts} We respectfully request ${NEUTRAL_COLLECTOR_EN} to inspect our street and take necessary action to resolve this ${problemLabel} issue at the earliest.`;
}

export function isValidLanguageCode(val: string): val is LanguageCode {
  return val in LANGUAGE_BY_CODE;
}

export function isValidStateCode(val: string): val is StateCode {
  return val in STATE_BY_CODE;
}

export function isValidProblemType(val: string): val is ProblemType {
  return val in PROBLEM_BY_ID;
}

// --- Deterministic Place Name Matching (One Street, One Petition) ---

const PLACE_STOP_WORDS = new Set([
  'street', 'st', 'str', 'theru', 'teru', 'road', 'rd', 'salai', 'nagar',
  'colony', 'layout', 'lane', 'ln', 'cross', 'main', 'avenue', 'ave',
  'ward', 'block', 'sector', 'gali', 'marg', 'path', 'veedhi', 'veethi',
  'vidhi', 'bazaar', 'bazar', 'extension', 'extn', 'phase', 'area', 'near',
  'தெரு', 'சாலை', 'நகர்', 'ரோடு', 'வீதி', 'காலனி',
  'रोड', 'मार्ग', 'गली', 'नगर', 'कॉलोनी',
  'వీధి', 'రోడ్డు', 'నగర్', 'కాలనీ',
  'ರಸ್ತೆ', 'ಬೀದಿ', 'ನಗರ', 'ಕಾಲೋನಿ',
  'റോഡ്', 'തെരുവ്', 'നഗർ', 'കോളനി',
]);

export function tokenizePlaceName(text: string): Set<string> {
  const cleaned = normalizeIndianDigits(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .trim();
  if (!cleaned) return new Set();

  const tokens = cleaned.split(/\s+/).filter(Boolean);
  const filtered = tokens.filter((tok) => !PLACE_STOP_WORDS.has(tok));
  return new Set(filtered.length > 0 ? filtered : tokens);
}

export function tokenOverlapRatio(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let overlap = 0;
  for (const tok of a) {
    if (b.has(tok)) overlap += 1;
  }
  return overlap / Math.max(a.size, b.size);
}

export function arePlaceNamesSimilar(
  aStreet: string,
  aTown: string,
  aStreetEn: string | undefined,
  aTownEn: string | undefined,
  bStreet: string,
  bTown: string,
  bStreetEn: string | undefined,
  bTownEn: string | undefined
): boolean {
  const aStreetSets = [tokenizePlaceName(aStreet)];
  if (aStreetEn && aStreetEn.trim()) aStreetSets.push(tokenizePlaceName(aStreetEn));

  const bStreetSets = [tokenizePlaceName(bStreet)];
  if (bStreetEn && bStreetEn.trim()) bStreetSets.push(tokenizePlaceName(bStreetEn));

  let bestStreetOverlap = 0;
  for (const sa of aStreetSets) {
    for (const sb of bStreetSets) {
      const ratio = tokenOverlapRatio(sa, sb);
      if (ratio > bestStreetOverlap) bestStreetOverlap = ratio;
    }
  }

  if (bestStreetOverlap < 0.5) {
    return false;
  }

  const aTownSets = [tokenizePlaceName(aTown)];
  if (aTownEn && aTownEn.trim()) aTownSets.push(tokenizePlaceName(aTownEn));

  const bTownSets = [tokenizePlaceName(bTown)];
  if (bTownEn && bTownEn.trim()) bTownSets.push(tokenizePlaceName(bTownEn));

  const aHasTown = aTownSets.some((s) => s.size > 0);
  const bHasTown = bTownSets.some((s) => s.size > 0);
  if (!aHasTown || !bHasTown) {
    return true;
  }

  let bestTownOverlap = 0;
  for (const ta of aTownSets) {
    for (const tb of bTownSets) {
      const ratio = tokenOverlapRatio(ta, tb);
      if (ratio > bestTownOverlap) bestTownOverlap = ratio;
    }
  }

  return bestTownOverlap >= 0.5;
}

// --- Handed-In Date & Reminder Letter Helpers ---

export function getTodayDateStringIST(now = new Date()): string {
  const istMs = now.getTime() + 330 * 60_000;
  const d = new Date(istMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getTodayDateStringUTC(now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isValidPastOrTodayDate(dateStr: string, now = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [yStr, mStr, dStr] = dateStr.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (!Number.isInteger(y) || y < 2000 || y > 2100) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return false;
  }

  const todayIST = getTodayDateStringIST(now);
  const todayUTC = getTodayDateStringUTC(now);
  const maxToday = todayIST > todayUTC ? todayIST : todayUTC;
  return dateStr <= maxToday;
}

export function computeDaysSinceHandedIn(dateStr: string, now = new Date()): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return 0;
  const [y, m, d] = dateStr.split('-').map(Number);
  const startUtc = Date.UTC(y, m - 1, d);
  const todayStr = getTodayDateStringIST(now);
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const diffDays = Math.floor((todayUtc - startUtc) / 86_400_000);
  return Math.max(0, diffDays);
}

export function buildReminderLetterEn(params: {
  streetName: string;
  townName: string;
  stateNameEn: string;
  problemType: ProblemType;
  peopleCount: number;
  handedInDate?: string;
  receiptNumber?: string;
  daysPassed?: number;
  repairCounts?: {
    fixedCount: number;
    partlyCount: number;
    notFixedCount: number;
  };
}): string {
  const problemLabel = PROBLEM_BY_ID[params.problemType].en.toLowerCase();
  const receiptPart = params.receiptNumber
    ? ` (receipt number: ${params.receiptNumber})`
    : '';
  const voicesPart =
    params.peopleCount === 1
      ? '1 recorded voice'
      : `${params.peopleCount} recorded voices`;

  const sentences: string[] = [
    `To ${NEUTRAL_COLLECTOR_EN}, ${params.townName}, ${params.stateNameEn}.`,
    `We are writing to follow up on our shared street petition about the ${problemLabel} problem on ${params.streetName}, ${params.townName}, backed by ${voicesPart}.`,
  ];

  if (params.handedInDate) {
    const days = params.daysPassed ?? 0;
    const daysPart = days === 1 ? '1 day has' : `${days} days have`;
    sentences.push(
      `Our petition was handed in on ${params.handedInDate}${receiptPart}, and ${daysPart} passed since then.`
    );
  }

  if (params.repairCounts) {
    const { fixedCount, partlyCount, notFixedCount } = params.repairCounts;
    if (fixedCount + partlyCount + notFixedCount > 0) {
      sentences.push(
        `Residents on the street checked whether the problem is fixed and reported: ${fixedCount} fixed, ${partlyCount} partly fixed, and ${notFixedCount} not fixed.`
      );
    }
  }

  sentences.push(
    `We kindly request an update on the status of this ${problemLabel} complaint and request your office to inspect our street and resolve the issue.`
  );

  return sentences.join(' ');
}

export function allNumbersSurvivedTranslation(
  englishText: string,
  translatedText: string
): boolean {
  const expected = extractAllNumbers(englishText, false);
  const actual = extractAllNumbers(translatedText, false);

  const actualCounts = new Map<number, number>();
  for (const n of actual) {
    actualCounts.set(n, (actualCounts.get(n) ?? 0) + 1);
  }

  for (const n of expected) {
    const remaining = actualCounts.get(n) ?? 0;
    if (remaining <= 0) {
      return false;
    }
    actualCounts.set(n, remaining - 1);
  }

  return true;
}

export function extractPlaceholders(text: string): string[] {
  const matches = text.match(/\{[a-zA-Z0-9_]+\}/g);
  return matches ? [...matches].sort() : [];
}

export function placeholdersIntact(sourceEn: string, translated: string): boolean {
  const expected = extractPlaceholders(sourceEn);
  if (expected.length === 0) return true;
  const actual = extractPlaceholders(translated);
  if (expected.length !== actual.length) return false;
  for (let i = 0; i < expected.length; i += 1) {
    if (expected[i] !== actual[i]) return false;
  }
  return true;
}

export function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match
  );
}

// ============================================================================
// UNIFIED 3-PATH TYPES & DETERMINISTIC PRIVACY / SAFETY HELPERS
// ============================================================================

export type ComplaintPath = 'street' | 'unsafe_place' | 'cyber_fraud' | 'unclear';

export const NEUTRAL_POLICE_EN = 'The Superintendent of Police / Commissioner of Police';
export const NEUTRAL_POLICE_TA = 'மாவட்ட காவல் கண்காணிப்பாளர் / காவல் ஆணையர்';

export const UNSAFE_PLACE_MIN_PEOPLE = 3;

export type UnsafeRequestKind = 'lighting' | 'patrols' | 'cameras';

/**
 * SERVER-ONLY voice record for Path 2 (An Unsafe Place).
 * NEVER return this object or any of its fields to API callers or the UI.
 */
export interface UnsafePlaceVoiceEntry {
  id: string;
  languageCode: LanguageCode;
  transcript: string;
  englishText: string;
  requestedLighting: boolean;
  requestedPatrols: boolean;
  requestedCameras: boolean;
  createdAt: string;
  ownerSecretHash: string;
}

export interface UnsafePlacePetition {
  languageCode: LanguageCode;
  bodyLocal: string;
  bodyEn: string;
  headersLocal: PetitionHeaders;
  usedFallbackTemplate: boolean;
  updatedAt: string;
}

/**
 * SERVER-ONLY storage record for Path 2 (An Unsafe Place).
 */
export interface UnsafePlaceRecord {
  id: string;
  stateCode: StateCode;
  petitionLanguageCode: LanguageCode;
  placeName: string;
  townName: string;
  placeNameEn?: string;
  townNameEn?: string;
  createdAt: string;
  updatedAt: string;
  voices: UnsafePlaceVoiceEntry[];
  petition: UnsafePlacePetition | null;
}

/**
 * STRICT PUBLIC API VIEW for Path 2 (An Unsafe Place).
 * Contains ONLY aggregate counts (peopleCount, languageCount), place info,
 * and the joint petition ONLY when peopleCount >= 3.
 * NEVER includes any individual voice, transcript, translation, timestamp, or language-per-person.
 */
export interface PublicUnsafePlaceView {
  id: string;
  stateCode: StateCode;
  petitionLanguageCode: LanguageCode;
  placeName: string;
  townName: string;
  peopleCount: number;
  languageCount: number;
  letterReady: boolean;
  minPeopleForLetter: number;
  requestedMeasures: {
    lighting: boolean;
    patrols: boolean;
    cameras: boolean;
  };
  petition: UnsafePlacePetition | null;
  createdAt: string;
}

export interface UnsafePlaceSummary {
  id: string;
  stateCode: StateCode;
  placeName: string;
  townName: string;
  peopleCount: number;
  languageCount: number;
  letterReady: boolean;
  createdAt: string;
}

export function computeUnsafePlaceStats(voices: readonly UnsafePlaceVoiceEntry[]): {
  peopleCount: number;
  languageCount: number;
  requestedMeasures: {
    lighting: boolean;
    patrols: boolean;
    cameras: boolean;
  };
} {
  const langSet = new Set<LanguageCode>();
  let lighting = false;
  let patrols = false;
  let cameras = false;

  for (const v of voices) {
    langSet.add(v.languageCode);
    if (v.requestedLighting) lighting = true;
    if (v.requestedPatrols) patrols = true;
    if (v.requestedCameras) cameras = true;
  }

  return {
    peopleCount: voices.length,
    languageCount: langSet.size,
    requestedMeasures: { lighting, patrols, cameras },
  };
}

/**
 * Strips phone numbers (Indian 10-digit mobile, +91, STD landlines, international 8-13 digit sequences)
 * from public unsafe-place text while leaving short counts (e.g. "3 residents") and 3-4 digit helplines untouched.
 */
export function stripPhoneNumbers(input: string): string {
  const normalized = normalizeIndianDigits(input);
  // Match +91 / 0091 / 0-prefixed or plain 10-digit phone numbers, or 8+ digit phone-like sequences with separators
  return normalized
    .replace(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{3,5}\b/g, (match) => {
      const digitsOnly = match.replace(/\D/g, '');
      // Strip anything with 8 to 15 digits (phone numbers); leave small numbers/years intact
      if (digitsOnly.length >= 8 && digitsOnly.length <= 15) {
        return '[phone removed]';
      }
      return match;
    })
    .replace(/\b[6-9]\d{9}\b/g, '[phone removed]');
}

export function buildUnsafePlaceFallbackEn(params: {
  placeName: string;
  townName: string;
  stateNameEn: string;
  peopleCount: number;
  languageCount: number;
  requestedMeasures: {
    lighting: boolean;
    patrols: boolean;
    cameras: boolean;
  };
}): string {
  const peoplePart =
    params.peopleCount === 1
      ? '1 local resident'
      : `${params.peopleCount} local residents`;
  const langPart =
    params.languageCount === 1
      ? '1 language'
      : `${params.languageCount} different languages`;

  const asks: string[] = [];
  if (params.requestedMeasures.lighting) asks.push('proper street lighting');
  if (params.requestedMeasures.patrols) asks.push('regular police patrols');
  if (params.requestedMeasures.cameras) asks.push('CCTV cameras');

  const askSentence =
    asks.length > 0
      ? `The residents specifically request ${asks.join(', ')} at this location.`
      : 'The residents request immediate preventive safety measures and inspection at this location.';

  return [
    `We, ${peoplePart} speaking ${langPart}, write jointly to report ongoing safety concerns at ${params.placeName}, ${params.townName}, ${params.stateNameEn}.`,
    `People passing through this area have reported feeling unsafe due to recurring harassment and unsafe conditions.`,
    askSentence,
    `We kindly request your office to inspect ${params.placeName} and take prompt preventive action so everyone can travel safely.`,
  ].join(' ');
}

// ============================================================================
// PATH 3: I LOST MONEY TO FRAUD (STATELESS / IN-MEMORY ONLY)
// ============================================================================

export interface FraudFacts {
  what_happened: string | null;
  amount: string | null;
  date: string | null;
  time: string | null;
  bank_or_wallet: string | null;
  transaction_id: string | null;
  fraudster_contact: string | null;
  how_contacted: string | null;
}

export type FraudFactKey = keyof FraudFacts;

export const FRAUD_FACT_KEYS: FraudFactKey[] = [
  'what_happened',
  'amount',
  'date',
  'time',
  'bank_or_wallet',
  'transaction_id',
  'fraudster_contact',
  'how_contacted',
];

export const EMPTY_FRAUD_FACTS: FraudFacts = {
  what_happened: null,
  amount: null,
  date: null,
  time: null,
  bank_or_wallet: null,
  transaction_id: null,
  fraudster_contact: null,
  how_contacted: null,
};

export interface FraudComplaintResult {
  languageCode: LanguageCode;
  complaintLocal: string;
  complaintEn: string;
  script1930Local: string;
  script1930En: string;
  usedEnglishFallback: boolean;
}

/**
 * Mask OTP, PIN, MPIN, CVV/CVC, password/passcode, and full 16-digit card numbers
 * BEFORE showing in the UI or sending to any downstream model.
 */
export function maskSensitiveFinancialSecrets(input: string): {
  masked: string;
  didMask: boolean;
  reasons: string[];
} {
  if (!input) return { masked: '', didMask: false, reasons: [] };

  let text = normalizeIndianDigits(input);
  let didMask = false;
  const reasons = new Set<string>();

  // 1. Full 16-digit card numbers (plain, space-separated, or hyphen-separated)
  text = text.replace(/(?<!\d)(?:\d[ -]?){15}\d(?!\d)/g, (match) => {
    const digitsOnly = match.replace(/\D/g, '');
    if (digitsOnly.length === 16) {
      didMask = true;
      reasons.add('card_number');
      return '[REDACTED CARD NUMBER]';
    }
    return match;
  });

  // 2. OTP / PIN / MPIN / UPI PIN / ATM PIN / CVV / CVC followed by digits (up to 4 short words/punctuation between)
  const numericSecretAfter =
    /\b((?:upi\s+|atm\s+|m)?pin|o\.?t\.?p\.?|cvv|cvc|secret\s*code)\b(\s*(?:number|no\.?|code|is|was|equals|:|-|=|of|the)?\s*){0,4}(\d(?:[\s-]?\d){2,7})\b/gi;
  text = text.replace(numericSecretAfter, (match, label: string, _mid: string, digits: string) => {
    const cleanDigits = digits.replace(/\D/g, '');
    if (cleanDigits.length >= 3 && cleanDigits.length <= 8) {
      didMask = true;
      reasons.add(label.toLowerCase().replace(/\s+/g, '_'));
      return `${label} [REDACTED]`;
    }
    return match;
  });

  // 3. Regional script keywords (Tamil/Hindi OTP, PIN, CVV) followed by digits
  const regionalSecretAfter =
    /(ஓடிபி|பின்|சிவிவி|ओटीपी|पिन|सीवीवी|पासवर्ड)(\s*(?:எண்|நம்பர்|नंबर|कोड|है|:|-|=)?\s*){0,3}(\d(?:[\s-]?\d){2,7})/gi;
  text = text.replace(regionalSecretAfter, (_match, label: string) => {
    didMask = true;
    reasons.add('otp_or_pin');
    return `${label} [REDACTED]`;
  });

  // 4. Digits immediately preceding OTP / PIN / CVV (e.g. "482910 is my OTP" or "321 CVV")
  const numericSecretBefore =
    /\b(\d{3,8})\s+(?:is\s+|was\s+)?(?:my\s+|the\s+)?((?:upi\s+|atm\s+|m)?pin|o\.?t\.?p\.?|cvv|cvc)\b/gi;
  text = text.replace(numericSecretBefore, (_match, _digits: string, label: string) => {
    didMask = true;
    reasons.add(label.toLowerCase().replace(/\s+/g, '_'));
    return `[REDACTED] ${label}`;
  });

  // 5. Password / passcode followed by a token
  const passwordStopWords = new Set([
    'and', 'or', 'to', 'for', 'from', 'in', 'on', 'at', 'with', 'by', 'about',
    'that', 'this', 'but', 'not', 'never', 'again', 'today', 'yesterday',
  ]);
  const passwordAfter =
    /\b(password|passcode)\b(\s*(?:is|was|:|-|=)\s*|\s+)([^\s,.;!?]{3,32})/gi;
  text = text.replace(passwordAfter, (match, label: string, sep: string, token: string) => {
    const hasExplicitSep = /(?:is|was|:|-|=)/i.test(sep);
    if (!hasExplicitSep && passwordStopWords.has(token.toLowerCase())) {
      return match;
    }
    didMask = true;
    reasons.add('password');
    return `${label}${sep}[REDACTED]`;
  });

  return {
    masked: text,
    didMask,
    reasons: Array.from(reasons),
  };
}

/**
 * Extracts normalized digit sequences from text, collapsing commas inside numbers (e.g. "25,000" -> "25000")
 * and handling all Indian script digits.
 */
export function extractNumericStrings(text: string): string[] {
  const normalized = normalizeIndianDigits(text);
  const matches = normalized.match(/\d+(?:,\d+)*(?:\.\d+)?/g) ?? [];
  return matches.map((m) => m.replace(/,/g, ''));
}

const EN_UNIT_WORDS: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  half: 0.5,
};

const EN_MULTIPLIERS: Record<string, number> = {
  hundred: 100,
  thousand: 1000,
  lakh: 100000,
  lakhs: 100000,
  lac: 100000,
  lacs: 100000,
  crore: 10000000,
  crores: 10000000,
  million: 1000000,
  hazaar: 1000,
  hajar: 1000,
  hazar: 1000,
  sau: 100,
};

const HI_NUMBER_WORDS: Record<string, number> = {
  शून्य: 0,
  एक: 1,
  दो: 2,
  तीन: 3,
  चार: 4,
  पांच: 5,
  पाँच: 5,
  छह: 6,
  छे: 6,
  सात: 7,
  आठ: 8,
  नौ: 9,
  दस: 10,
  ग्यारह: 11,
  बारह: 12,
  तेरह: 13,
  चौदह: 14,
  पंद्रह: 15,
  पन्द्रह: 15,
  सोलह: 16,
  सत्रह: 17,
  अठारह: 18,
  उन्नीस: 19,
  बीस: 20,
  इक्कीस: 21,
  बाईस: 22,
  तेईस: 23,
  चौबीस: 24,
  पच्चीस: 25,
  छब्बीस: 26,
  सत्ताईस: 27,
  अट्ठाईस: 28,
  उनतीस: 29,
  तीस: 30,
  पैंतीस: 35,
  चालीस: 40,
  पैंतालीस: 45,
  पचास: 50,
  पचपन: 55,
  साठ: 60,
  पैंसठ: 65,
  सत्तर: 70,
  पचहत्तर: 75,
  अस्सी: 80,
  पचासी: 85,
  नब्बे: 90,
  पचानवे: 95,
  निन्यानवे: 99,
  डेढ़: 1.5,
  ढाई: 2.5,
  आधा: 0.5,
  आधे: 0.5,
  // Common Romanized Hindi number words
  ek: 1,
  do: 2,
  teen: 3,
  chaar: 4,
  paanch: 5,
  panch: 5,
  chhe: 6,
  saat: 7,
  aath: 8,
  nau: 9,
  das: 10,
  gyarah: 11,
  barah: 12,
  terah: 13,
  chaudah: 14,
  pandrah: 15,
  pandra: 15,
  bees: 20,
  pachees: 25,
  tees: 30,
  chalis: 40,
  pachas: 50,
  pachaas: 50,
  saath: 60,
  sattar: 70,
  assi: 80,
  nabbe: 90,
};

const HI_MULTIPLIERS: Record<string, number> = {
  सौ: 100,
  हजार: 1000,
  हज़ार: 1000,
  लाख: 100000,
  करोड़: 10000000,
  करोड: 10000000,
};

interface ParsedNumberMention {
  value: string;
  startToken: number;
  endToken: number;
  rawText: string;
  hasExplicitCurrencySymbol: boolean;
}

function formatNormalizedNumber(n: number): string {
  if (!Number.isFinite(n)) return '';
  if (Math.abs(n - Math.round(n)) < 1e-9) {
    return String(Math.round(n));
  }
  return String(Number(n.toFixed(4)));
}

function parseNumberMentionsWithSpans(text: string): ParsedNumberMention[] {
  const normalized = normalizeIndianDigits(text)
    .replace(/₹/g, ' ₹ ')
    .replace(/\b(rs\.?|inr)\s*(?=\d)/gi, '$1 ');

  // Tokenize keeping words, Indic scripts, currency symbols, and numbers intact
  const rawTokens = normalized.match(/₹|[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)?|\d+(?:,\d+)*(?:\.\d+)?k?|[.:/-]/gu) ?? [];
  const mentions: ParsedNumberMention[] = [];

  const getWordUnit = (tok: string): number | null => {
    const low = tok.toLowerCase();
    if (low in EN_UNIT_WORDS) return EN_UNIT_WORDS[low];
    if (tok in HI_NUMBER_WORDS) return HI_NUMBER_WORDS[tok];
    if (low in HI_NUMBER_WORDS) return HI_NUMBER_WORDS[low];
    return null;
  };

  const getWordMult = (tok: string): number | null => {
    const low = tok.toLowerCase();
    if (low in EN_MULTIPLIERS) return EN_MULTIPLIERS[low];
    if (tok in HI_MULTIPLIERS) return HI_MULTIPLIERS[tok];
    return null;
  };

  let i = 0;
  while (i < rawTokens.length) {
    const tok = rawTokens[i];
    const cleanTok = tok.replace(/,/g, '');
    const isShorthandK = /^\d+(?:\.\d+)?k$/i.test(cleanTok);
    const isPlainNum = /^\d+(?:\.\d+)?$/.test(cleanTok);
    const unitVal = getWordUnit(tok);
    const multVal = getWordMult(tok);

    if (!isShorthandK && !isPlainNum && unitVal === null && multVal === null) {
      i += 1;
      continue;
    }

    const startIdx = i;
    const prevTok = i > 0 ? rawTokens[i - 1].toLowerCase() : '';
    const prevPrevTok = i > 1 ? rawTokens[i - 2].toLowerCase() : '';
    const hasExplicitCurrencySymbol =
      prevTok === '₹' ||
      prevTok === 'rs' ||
      prevTok === 'inr' ||
      (prevTok === '.' && prevPrevTok === 'rs');

    // Direct shorthand like "15k"
    if (isShorthandK) {
      const val = Number.parseFloat(cleanTok.slice(0, -1)) * 1000;
      mentions.push({
        value: formatNormalizedNumber(val),
        startToken: startIdx,
        endToken: i,
        rawText: tok,
        hasExplicitCurrencySymbol,
      });
      i += 1;
      continue;
    }

    // Consume a compound numeric phrase (e.g. "fifteen thousand", "1.5 lakh", "पंद्रह हज़ार", "one lakh fifty thousand")
    let total = 0;
    let current = 0;
    let sawNumeric = false;
    let endIdx = i;

    while (i < rawTokens.length) {
      const t = rawTokens[i];
      const tClean = t.replace(/,/g, '');
      const tLow = t.toLowerCase();

      if (tLow === 'and' && sawNumeric && i + 1 < rawTokens.length) {
        const nextU = getWordUnit(rawTokens[i + 1]);
        const nextM = getWordMult(rawTokens[i + 1]);
        const nextIsNum = /^\d+(?:,\d+)*(?:\.\d+)?$/.test(rawTokens[i + 1]);
        if (nextU !== null || nextM !== null || nextIsNum) {
          i += 1;
          continue;
        }
        break;
      }

      if (/^\d+(?:\.\d+)?$/.test(tClean)) {
        // Do not fuse two unrelated standalone digit numbers (like "10 15" or "12 / 05")
        if (sawNumeric && current > 0) break;
        current += Number.parseFloat(tClean);
        sawNumeric = true;
        endIdx = i;
        i += 1;
        continue;
      }

      const u = getWordUnit(t);
      if (u !== null) {
        // Avoid fusing two adjacent tens/units if a full number was already completed without a multiplier
        if (sawNumeric && current >= 10 && u >= 10 && current % 10 === 0 && u < 10) {
          current += u;
        } else if (sawNumeric && current >= 20 && current % 10 === 0 && u > 0 && u < 10) {
          current += u;
        } else if (!sawNumeric) {
          current = u;
        } else {
          break;
        }
        sawNumeric = true;
        endIdx = i;
        i += 1;
        continue;
      }

      const m = getWordMult(t);
      if (m !== null) {
        if (m === 100) {
          current = (current === 0 ? 1 : current) * 100;
        } else {
          total += (current === 0 ? 1 : current) * m;
          current = 0;
        }
        sawNumeric = true;
        endIdx = i;
        i += 1;
        continue;
      }

      break;
    }

    const finalVal = total + current;
    if (sawNumeric && Number.isFinite(finalVal)) {
      const phrase = rawTokens.slice(startIdx, endIdx + 1).join(' ');
      mentions.push({
        value: formatNormalizedNumber(finalVal),
        startToken: startIdx,
        endToken: endIdx,
        rawText: phrase,
        hasExplicitCurrencySymbol,
      });
    } else {
      i = startIdx + 1;
    }
  }

  return mentions;
}

/**
 * Extracts all numeric values from text, including:
 * - ASCII and Indian script digits (e.g. "15,000", "१५,०००")
 * - Spoken English & Hindi/Devanagari number words (e.g. "fifteen thousand", "पंद्रह हज़ार", "ten", "दस", "1.5 lakh")
 */
export function extractSpokenNumericValues(text: string): Set<string> {
  const values = new Set<string>();
  const normalized = normalizeIndianDigits(text);

  for (const m of parseNumberMentionsWithSpans(normalized)) {
    if (m.value) {
      values.add(m.value);
      const stripped = m.value.replace(/^0+(?=\d)/, '');
      if (stripped) values.add(stripped);
    }
  }

  // Handle "half an hour" -> 30 (minutes)
  if (/\bhalf\s+an?\s+hour\b|आधे?\s+घंट/iu.test(normalized)) {
    values.add('30');
  }

  return values;
}

export function allSpokenNumbersVerified(candidateText: string, sourceTexts: string[]): boolean {
  const candidateNums = extractSpokenNumericValues(candidateText);
  if (candidateNums.size === 0) return true;

  const sourceNums = new Set<string>();
  for (const src of sourceTexts) {
    if (!src) continue;
    for (const v of extractSpokenNumericValues(src)) {
      sourceNums.add(v);
    }
  }

  for (const num of candidateNums) {
    const noLeadingZero = num.replace(/^0+(?=\d)/, '');
    const found =
      sourceNums.has(num) || (noLeadingZero.length > 0 && sourceNums.has(noLeadingZero));
    if (!found) {
      return false;
    }
  }
  return true;
}

const DURATION_UNIT_AFTER_RE =
  /^(?:minutes?|mins?|min|hours?|hrs?|hr|seconds?|secs?|sec|days?|weeks?|months?|years?|am|pm|o'?clock|मिनट|घंटा|घंटे|घंटों|सेकंड|दिन|दिनों|हफ्ते|महीने|साल|बजे|baje|minute|ghante|din|நிமிடம்|மணி|நாள்|నిమిష|గంట|రోజు)/iu;

const NON_AMOUNT_ID_BEFORE_RE =
  /(?:utr|transaction|txn|ref(?:erence)?|account|a\s*\/\s*c|acct|phone|mobile|mob|call(?:ed|ing)?|contact|number|no\.?|id|upi|otp|pin|cvv|card|खाता|नंबर|आईडी|मोबाइल|फोन)(?:\s+(?:is|was|number|no\.?|id))?\s*[:#-]?\s*$/iu;

const CURRENCY_OR_MONEY_CONTEXT_RE =
  /(?:₹|\brs\.?\b|\binr\b|\brupees?\b|\bbucks?\b|\bamount\b|\bmoney\b|\bdebited\b|\bdeducted\b|\bwithdrawn\b|\btransferred\b|\blost\b|\bstolen\b|\bscammed\b|\bpaid\b|\bsent\b|\bfraud\w*\b|\bdebit\b|रुपये|रुपए|रुपया|रु\.?|पैसे|पैसा|राशि|रकम|निकाल|कट|धोखे|भेज|खो|rupaye|rupaiye|ரூபாய்|రూపాయలు|ರೂಪಾಯಿ|രൂപ|টাকা|रुपये)/iu;

/**
 * Extracts numeric values from source texts that have genuine money/currency evidence,
 * excluding durations ("10 minutes"), phone numbers, UTRs, and bank account numbers.
 */
export function extractEvidenceBackedAmounts(sourceTexts: string[]): Set<string> {
  const verified = new Set<string>();

  for (const rawSource of sourceTexts) {
    if (!rawSource || !rawSource.trim()) continue;
    const normalized = normalizeIndianDigits(rawSource)
      .replace(/₹/g, ' ₹ ')
      .replace(/\b(rs\.?|inr)\s*(?=\d)/gi, '$1 ');
    const tokens =
      normalized.match(/₹|[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)?|\d+(?:,\d+)*(?:\.\d+)?k?|[.:/-]/gu) ??
      [];
    const mentions = parseNumberMentionsWithSpans(rawSource);

    for (const m of mentions) {
      const numVal = Number.parseFloat(m.value);
      if (!Number.isFinite(numVal) || numVal <= 0) continue;

      const beforeTokens = tokens.slice(Math.max(0, m.startToken - 5), m.startToken);
      const afterTokens = tokens.slice(m.endToken + 1, Math.min(tokens.length, m.endToken + 6));
      const immediateAfter = afterTokens[0] ?? '';
      const immediateBefore = beforeTokens.slice(-3).join(' ');

      // 1. Never treat a duration or clock time ("10 minutes ago", "5 hours", "3 pm") as an amount
      if (!m.hasExplicitCurrencySymbol && DURATION_UNIT_AFTER_RE.test(immediateAfter)) {
        continue;
      }
      if (!m.hasExplicitCurrencySymbol && (immediateAfter === ':' || beforeTokens[beforeTokens.length - 1] === ':')) {
        continue;
      }

      // 2. Never treat a 10+ digit integer (phone number, UTR, bank account) as an amount without ₹/Rs/INR
      const digitOnly = m.value.replace(/\..*$/, '');
      if (!m.hasExplicitCurrencySymbol && digitOnly.length >= 10) {
        continue;
      }

      // 3. Never treat numbers explicitly labeled as UTR/account/phone/reference IDs as an amount
      if (!m.hasExplicitCurrencySymbol && NON_AMOUNT_ID_BEFORE_RE.test(immediateBefore)) {
        continue;
      }

      // 4. Require explicit currency symbol OR money/loss context near the number
      const nearbyWindow = [...beforeTokens, m.rawText, ...afterTokens].join(' ');
      if (m.hasExplicitCurrencySymbol || CURRENCY_OR_MONEY_CONTEXT_RE.test(nearbyWindow)) {
        verified.add(m.value);
      }
    }
  }

  return verified;
}

const CLOCK_TIME_CANDIDATE_RE = /\b\d{1,2}\s*:\s*\d{2}\b|\b\d{1,2}\s*(?:a\.?m\.?|p\.?m\.?|o'?clock)\b/i;
const SOURCE_CLOCK_CUE_RE =
  /\b\d{1,2}\s*:\s*\d{2}\b|\b(?:a\.?m\.?|p\.?m\.?|o'?clock)\b|बजे|baje|மணி|గంట/iu;

const RELATIVE_DAY_WORD_RE = /\b(today|yesterday)\b/i;
const SOURCE_TODAY_RE = /\btoday\b|आज|aaj|இன்று|ఈరోజు|ಇಂದು|ഇന്ന്|আজ|आज/iu;
const SOURCE_YESTERDAY_RE = /\byesterday\b|कल|kal|நேற்று|నిన్న|ನಿನ್ನೆ|ഇന്നലെ|গতকাল/iu;

/**
 * Deterministic evidence-backed fallback to preserve explicit spoken relative times
 * (e.g., "10 minutes ago", "half an hour ago") if an LLM omits them from `time`.
 */
export function extractSpokenRelativeTime(sourceTexts: string[]): string | null {
  const joined = normalizeIndianDigits(sourceTexts.join(' '));
  const enMatch = joined.match(
    /\b((?:about\s+|around\s+|nearly\s+)?(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty|forty-five|half\s+an?)\s+(?:minutes?|mins?|hours?|hrs?)\s+ago|just\s+now)\b/i
  );
  if (enMatch?.[1]) {
    return enMatch[1].trim();
  }
  const hiMatch = joined.match(
    /((?:\d+|एक|दो|तीन|चार|पांच|पाँच|दस|पंद्रह|पन्द्रह|बीस|तीस|आधे?)\s+(?:मिनट|घंटा|घंटे|घंटों)\s+पहले)/u
  );
  if (hiMatch?.[1]) {
    return hiMatch[1].trim();
  }
  return null;
}

/**
 * Deterministic evidence-backed fallback to preserve an unambiguous currency amount
 * (only when there is exactly ONE distinct verified currency amount in the spoken text).
 */
export function extractSingleVerifiedCurrencyAmount(sourceTexts: string[]): string | null {
  const amounts = Array.from(extractEvidenceBackedAmounts(sourceTexts));
  if (amounts.length !== 1) return null;
  const num = Number.parseFloat(amounts[0]);
  if (!Number.isFinite(num) || num <= 0) return null;
  return `₹${num.toLocaleString('en-IN')}`;
}

/**
 * Verifies every extracted fraud fact field:
 * 1. Masks any sensitive OTP/PIN/CVV/password/card number.
 * 2. Checks that EVERY number present in the field was actually spoken/typed by the user
 *    (supporting ASCII digits, Indian script digits, and English/Hindi spoken number words).
 * 3. For `amount`, requires currency/money evidence — never allows guessing from UTR, account,
 *    phone number, or duration (e.g., "10 minutes").
 * 4. For `time` and `date`, preserves spoken relative time and rejects invented clock times or dates.
 *    If a field contains a guessed/hallucinated value, clears it to null and flags it for confirmation.
 */
export function sanitizeFraudFacts(
  raw: Partial<FraudFacts>,
  sourceTexts: string[]
): {
  facts: FraudFacts;
  rejectedFields: FraudFactKey[];
  didMask: boolean;
} {
  const result: FraudFacts = { ...EMPTY_FRAUD_FACTS };
  const rejectedFields: FraudFactKey[] = [];
  let didMask = false;

  const combinedSource = normalizeIndianDigits(sourceTexts.join(' '));
  const verifiedAmounts = extractEvidenceBackedAmounts(sourceTexts);

  for (const key of FRAUD_FACT_KEYS) {
    const val = raw[key];
    if (typeof val !== 'string') {
      result[key] = null;
      continue;
    }
    const trimmed = val.trim();
    if (
      !trimmed ||
      trimmed.toLowerCase() === 'null' ||
      trimmed.toLowerCase() === 'none' ||
      trimmed.toLowerCase() === 'unknown' ||
      trimmed.toLowerCase() === 'not stated' ||
      trimmed.toLowerCase() === 'n/a'
    ) {
      result[key] = null;
      continue;
    }

    const maskedRes = maskSensitiveFinancialSecrets(trimmed);
    if (maskedRes.didMask) didMask = true;
    const candidate = maskedRes.masked;

    if (!allSpokenNumbersVerified(candidate, sourceTexts)) {
      rejectedFields.push(key);
      result[key] = null;
      continue;
    }

    // Amount must be backed by genuine money/currency evidence (never UTR, phone, account, or duration)
    if (key === 'amount') {
      const candidateNums = Array.from(extractSpokenNumericValues(candidate));
      if (candidateNums.length === 0) {
        rejectedFields.push(key);
        result[key] = null;
        continue;
      }
      const allMoneyBacked = candidateNums.every((n) => verifiedAmounts.has(n));
      if (!allMoneyBacked) {
        rejectedFields.push(key);
        result[key] = null;
        continue;
      }
    }

    // Time must never invent a clock time (e.g. "4:15 PM") when only a relative time ("10 minutes ago") was spoken
    if (key === 'time' && CLOCK_TIME_CANDIDATE_RE.test(candidate) && !SOURCE_CLOCK_CUE_RE.test(combinedSource)) {
      rejectedFields.push(key);
      result[key] = null;
      continue;
    }

    // Date must never invent "today"/"yesterday" if the speaker never stated it
    if (key === 'date') {
      const relDay = candidate.match(RELATIVE_DAY_WORD_RE)?.[1]?.toLowerCase();
      if (relDay === 'today' && !SOURCE_TODAY_RE.test(combinedSource)) {
        rejectedFields.push(key);
        result[key] = null;
        continue;
      }
      if (relDay === 'yesterday' && !SOURCE_YESTERDAY_RE.test(combinedSource)) {
        rejectedFields.push(key);
        result[key] = null;
        continue;
      }
    }

    result[key] = candidate.slice(0, 300);
  }

  return { facts: result, rejectedFields, didMask };
}

export function buildFraudComplaintEn(facts: FraudFacts, stateNameEn: string): string {
  const lines: string[] = [
    `To: National Cyber Crime Reporting Portal (cybercrime.gov.in) / Cyber Crime Police Station, ${stateNameEn}.`,
    'Subject: Report of financial cyber fraud.',
    '',
    'I am reporting a financial fraud incident with the following details:',
  ];

  if (facts.what_happened) lines.push(`- What happened: ${facts.what_happened}`);
  if (facts.amount) lines.push(`- Amount lost: ${facts.amount}`);
  if (facts.date) lines.push(`- Date: ${facts.date}`);
  if (facts.time) lines.push(`- Time: ${facts.time}`);
  if (facts.bank_or_wallet) lines.push(`- Bank / UPI / wallet involved: ${facts.bank_or_wallet}`);
  if (facts.transaction_id) lines.push(`- Transaction / UTR / reference ID: ${facts.transaction_id}`);
  if (facts.how_contacted) lines.push(`- How the fraudster contacted me: ${facts.how_contacted}`);
  if (facts.fraudster_contact) lines.push(`- Fraudster phone / UPI / account / link: ${facts.fraudster_contact}`);

  lines.push('');
  lines.push(
    'I kindly request immediate action to freeze the fraudulent transaction trail and register my complaint.'
  );

  return lines.join('\n');
}

export function buildFraud1930ScriptEn(facts: FraudFacts): string {
  const parts: string[] = [
    'Hello, I am calling to report a financial fraud and request an immediate transaction freeze.',
  ];
  if (facts.amount) parts.push(`The amount lost is ${facts.amount}.`);
  if (facts.date || facts.time) {
    const when = [facts.date, facts.time].filter(Boolean).join(' at ');
    parts.push(`It happened on ${when}.`);
  }
  if (facts.bank_or_wallet) parts.push(`My bank or wallet is ${facts.bank_or_wallet}.`);
  if (facts.transaction_id) parts.push(`The transaction or UTR number is ${facts.transaction_id}.`);
  if (facts.fraudster_contact) parts.push(`The fraudster contact or ID is ${facts.fraudster_contact}.`);
  if (facts.what_happened) parts.push(`Briefly: ${facts.what_happened}.`);
  return parts.join(' ');
}

