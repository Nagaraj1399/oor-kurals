import {
  computeDaysSinceHandedIn,
  computeFollowupVerdict,
  computePetitionApprovalStats,
  computeStreetCounts,
  NEUTRAL_COLLECTOR_TA,
  STATE_BY_CODE,
  type PublicStreetView,
  type StreetRecord,
} from './constants.ts';

export const SAMPLE_STREET_ID = 'sample-madurai';

export const SAMPLE_STREET_RECORD: StreetRecord = {
  id: SAMPLE_STREET_ID,
  isSample: true,
  stateCode: 'TN',
  petitionLanguageCode: 'ta-IN',
  streetName: 'மாதிரித் தெரு',
  townName: 'மதுரை',
  streetNameEn: 'Mathiri Street',
  townNameEn: 'Madurai',
  problemType: 'drinking_water',
  createdAt: '2026-12-20T06:00:00.000Z',
  voices: [
    {
      id: 'sample-v1',
      languageCode: 'ta-IN',
      transcript: 'எங்க தெருவுல ஒன்பது நாளா தண்ணி வரல. தினமும் லாரி தண்ணிய காசு கொடுத்து வாங்குறோம்.',
      en: 'No water in our street for nine days. We pay for tanker water every day.',
      days: 9,
      countsInPetition: true,
      createdAt: '2026-12-20T06:05:00.000Z',
    },
    {
      id: 'sample-v2',
      languageCode: 'hi-IN',
      transcript: 'नल में पानी नहीं आ रहा, आठ दिन हो गए। बच्चों को लेकर दूर से पानी लाना पड़ता है।',
      en: 'No water in the tap for eight days. We take the children along and carry water from far away.',
      days: 8,
      countsInPetition: true,
      createdAt: '2026-12-20T06:12:00.000Z',
    },
    {
      id: 'sample-v3',
      languageCode: 'te-IN',
      transcript: 'తొమ్మిది రోజులుగా నీళ్ళు రావడం లేదు. ఇంట్లో పెద్దవాళ్ళు ఉన్నారు, చాలా కష్టంగా ఉంది.',
      en: 'Water has not come for nine days. There are old people at home and it is very hard.',
      days: 9,
      countsInPetition: true,
      createdAt: '2026-12-20T06:18:00.000Z',
    },
    {
      id: 'sample-v4',
      languageCode: 'ml-IN',
      transcript: 'ഒൻപത് ദിവസമായി പൈപ്പിൽ വെള്ളമില്ല. മോട്ടോർ കേടായെന്ന് പറയുന്നു.',
      en: 'No water in the pipe for nine days. They say the motor has failed.',
      days: 9,
      countsInPetition: true,
      createdAt: '2026-12-20T06:24:00.000Z',
    },
    {
      id: 'sample-v5',
      languageCode: 'kn-IN',
      transcript: 'ನಮ್ಮ ಬೀದಿ ದೀಪ ಎರಡು ವಾರದಿಂದ ಉರಿಯುತ್ತಿಲ್ಲ.',
      en: 'Our street light has not worked for two weeks.',
      days: 14,
      countsInPetition: false,
      createdAt: '2026-12-20T06:30:00.000Z',
    },
  ],
  followups: [],
  photos: [],
  handedIn: null,
  reminderLetter: null,
  petition: {
    languageCode: 'ta-IN',
    headersLocal: {
      toLabel: 'பெறுநர்',
      collectorLine: NEUTRAL_COLLECTOR_TA,
      fromLabel: 'அனுப்புநர்',
      residentsLabel: 'குடியிருப்பாளர்கள்',
      subjectLabel: 'பொருள்',
      problemLabel: 'குடிநீர் பிரச்சனை',
      closingLine: 'இப்படிக்கு, தெரு குடியிருப்பாளர்கள்',
      speakersLabel: 'பேசியவர்களின் மொழிகள்',
    },
    bodyLocal:
      'நாங்கள் மதுரை, மாதிரித் தெருவில் வசிக்கிறோம். 4 மொழிகள் பேசும் நாங்கள் 4 பேரும் ஒரே பிரச்சனையைத் தெரிவிக்கிறோம்: எங்கள் தெருவில் 8 முதல் 9 நாட்களாகக் குழாயில் தண்ணீர் வரவில்லை. தினமும் லாரித் தண்ணீரை விலைக்கு வாங்குகிறோம், அல்லது குழந்தைகளுடன் தொலைவிலிருந்து சுமந்து வருகிறோம். எங்கள் வீடுகளில் முதியவர்கள் இருக்கிறார்கள். மோட்டார் பழுதாகிவிட்டதாகச் சொல்கிறார்கள். குடிநீர் விநியோகத்தை ஆய்வு செய்து, எங்கள் தெருவுக்குத் தண்ணீர் கிடைக்கச் செய்யுமாறு கேட்டுக்கொள்கிறோம்.',
    bodyEn:
      'We live on Mathiri Street, Madurai. All 4 of us, speaking 4 languages, are reporting the same problem: tap water has not come to our street for 8 to 9 days. Every day we either pay for tanker water or walk far with our children to carry water home. There are elderly people in our homes, and it is very difficult. People say the motor has failed. We request you to inspect the drinking water supply and restore water to our street.',
    usedFallbackTemplate: false,
    updatedAt: '2026-12-20T06:25:00.000Z',
  },
};

export function toPublicStreetView(record: StreetRecord): PublicStreetView {
  const photos = Array.isArray(record.photos) ? record.photos : [];
  const handedIn = record.handedIn ?? null;
  const daysSinceHandedIn = handedIn ? computeDaysSinceHandedIn(handedIn.date) : null;
  const petitionLanguageCode =
    record.petitionLanguageCode ??
    record.petition?.languageCode ??
    STATE_BY_CODE[record.stateCode].suggestedPetitionLang;

  return {
    id: record.id,
    isSample: record.isSample,
    stateCode: record.stateCode,
    petitionLanguageCode,
    streetName: record.streetName,
    townName: record.townName,
    problemType: record.problemType,
    createdAt: record.createdAt,
    voices: record.voices.map(({ ownerSecretHash: _ignored, ...rest }) => rest),
    followups: record.followups.map(({ ownerSecretHash: _ignored, ...rest }) => rest),
    photos: photos.map(({ ownerSecretHash: _ignored, ...rest }) => rest),
    handedIn,
    daysSinceHandedIn,
    reminderLetter: record.reminderLetter ?? null,
    petition: record.petition,
    counts: computeStreetCounts(record.voices),
    approvalSummary: computePetitionApprovalStats(record.voices, record.petition.approvedVoiceIds),
    followupSummary: computeFollowupVerdict(record.followups),
  };
}
