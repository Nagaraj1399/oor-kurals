import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createApp } from '../server.ts';
import { guardSafetyTranslation, guardTamilSafety } from '../server/unifiedRoutes.ts';
import { configureStoreDirForTest, reloadStreetStoreFromDisk } from '../server/store.ts';
import {
  buildAllowedNumbersSet,
  buildUnsafePlaceFallbackEn,
  getTodayDateStringIST,
  isRtlLanguage,
  isTtsSupported,
  LANGUAGES,
  maskSensitiveFinancialSecrets,
  NEUTRAL_COLLECTOR_EN,
  NEUTRAL_POLICE_EN,
  STATES,
  stripPhoneNumbers,
  validatePetitionDraft,
  validateTranslatedPetition,
} from '../shared/constants.ts';
import { UI_STRINGS_EN } from '../shared/uiStrings.ts';

function makeMinimalWav(): Uint8Array<ArrayBuffer> {
  const dataSize = 3200; // 0.1s at 16kHz mono 16-bit
  const ab = new ArrayBuffer(44 + dataSize);
  const buf = Buffer.from(ab);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(16000, 24);
  buf.writeUInt32LE(32000, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataSize, 40);
  return new Uint8Array(ab);
}

function makeMinimalJpeg(sizeBytes = 512): Uint8Array<ArrayBuffer> {
  const ab = new ArrayBuffer(sizeBytes);
  const buf = new Uint8Array(ab);
  buf.fill(0x42);
  buf[0] = 0xff;
  buf[1] = 0xd8;
  buf[2] = 0xff;
  buf[3] = 0xe0;
  buf[sizeBytes - 2] = 0xff;
  buf[sizeBytes - 1] = 0xd9;
  return buf;
}

function subtractDaysFromIST(daysAgo: number): string {
  const today = getTodayDateStringIST();
  const [y, m, d] = today.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d - daysAgo));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate()
  ).padStart(2, '0')}`;
}

async function run() {
  const followed = 'బస్ స్టాప్ దగ్గర ప్రజలు నన్ను వెంబడిస్తున్నారు. దయచేసి వీధి దీపాలు ఏర్పాటు చేయండి.';
  const teReport = 'ప్రతి సాయంత్రం బస్ స్టాప్ దగ్గర ప్రజలు నన్ను వెంబడిస్తుండటం వల్ల నాకు భద్రంగా లేదనిపిస్తుంది.';
  const teLight = ' దయచేసి అక్కడ వీధి దీపాలు ఏర్పాటు చేయండి.';
  const teBad = 'The bus stop is occupied by thugs.';
  const teCorrect = 'I feel unsafe because people follow me near the bus stop every evening.';
  assert.equal(guardSafetyTranslation(teReport, teBad), teCorrect);
  assert.equal(guardSafetyTranslation(teReport + teLight, teBad), teCorrect + ' Please install streetlights there.');
  assert.equal(guardSafetyTranslation(teReport.replace('ప్రతి సాయంత్రం', 'ప్రతి ఉదయం'), teBad), teCorrect.replace('evening', 'morning'));
  assert.equal(guardSafetyTranslation(teReport.replace('ప్రతి సాయంత్రం ', ''), teBad), teCorrect.replace(' every evening', ''));
  assert.match(guardSafetyTranslation(teReport + ' పోలీసులను పిలవండి.', teBad), /^Translation uncertain/);
  assert.match(guardSafetyTranslation(teReport.replace('వల్ల', 'లేదు'), teBad), /^Translation uncertain/);
  const faithful = 'People are following me near the bus stop. Please install streetlights.';
  assert.equal(guardSafetyTranslation(followed, faithful), faithful);
  for (const bad of ['The bus stop is occupied by thugs.', 'People follow me to the bus stop. Please install lights.',
    'People follow me near the bus stop.', 'Criminals follow me near the bus stop. Please install lights.']) {
    assert.match(guardSafetyTranslation(followed, bad), /^Translation uncertain/);
  }
  const ordinary = 'The bus stops here.';
  assert.equal(guardSafetyTranslation('यहाँ बस रुकती है।', ordinary), ordinary);
  const hindi = 'यहाँ रात में बार-बार छेड़छाड़ होती है। पुलिस की गश्त बढ़ाइए।';
  const broken = 'It is very often tampered with in the night. Increase police patrolling.';
  const repaired = 'The speaker reports repeated harassment here at night. Please increase police patrols.';
  assert.equal(guardSafetyTranslation(hindi, broken), repaired);
  assert.equal(guardSafetyTranslation(hindi.normalize('NFD'), repaired), repaired);
  const meter = 'The meter was tampered with.';
  assert.equal(guardSafetyTranslation('मीटर से छेड़छाड़ हुई।', meter), meter);
  for (const statement of ['मीटर से छेड़छाड़ हुई।', 'महिला और कैमरे से छेड़छाड़ हुई।',
    'यहाँ छेड़छाड़ नहीं हुई।', 'छेड़छाड़ हुई।']) {
    assert.match(guardSafetyTranslation(statement, 'Someone was harassed.'), /^Translation uncertain/);
  }
  const tamil = 'நான் இங்கு பாதுகாப்பாக உணரவில்லை.';
  assert.equal(guardTamilSafety(tamil, 'I feel safe here.'), 'I do not feel safe here.');
  assert.equal(guardTamilSafety(tamil, 'I feel unsafe here.'), 'I feel unsafe here.');
  assert.match(guardTamilSafety(tamil, 'It is safe.'), /^Translation uncertain/);
  const safetyDraft = buildUnsafePlaceFallbackEn({
    placeName: 'Sample Bus Stop', townName: 'Sample Town', stateNameEn: 'Tamil Nadu',
    peopleCount: 3, languageCount: 2, requestedMeasures: { lighting: true, patrols: false, cameras: false },
  });
  assert.match(safetyDraft, /3 confirmed reports in 2 different languages/);
  assert.match(safetyDraft, /street lighting/);
  assert.doesNotMatch(safetyDraft, /harass|3 local residents|cameras|patrols/i);
  console.log('Safety translation and evidence-only letter checks passed.');
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'oor-kural-test-'));
  configureStoreDirForTest(tempDir);

  const originalFetch = globalThis.fetch;
  const originalKey = process.env.SARVAM_API_KEY;

  // Scenario controls for mocked Sarvam endpoints
  let reviewedEnglish = faithful;
  const mockState = {
    sttTranscript: 'எங்க தெருவுல ஆறு நாளா தண்ணி வரல.',
    sttLang: 'ta-IN',
    lastSttRequestedLang: '',
    chatEn: 'No drinking water in our street for six days.',
    chatDays: 6,
    prismProblem: 'drinking_water',
    prismProblemProb: 0.92,
    prismSameProblemNoul: 0.88,
    prismDangerNoul: 0.05,
    prismFollowupChoice: 'fixed',
    prismTriagePath: 'unsafe_place',
    prismAskedLighting: 0.85,
    prismAskedPatrols: 0.1,
    prismAskedCameras: 0.1,
    prismApprovalDecision: 'approve' as 'approve' | 'object' | 'unclear',
    forcedSarvamFailure: null as null | '403' | '429' | 'network',
    unsafePetitionDraft: '',
    fraudChatPromptsSeen: [] as string[],
    fraudMockFacts: {
      what_happened: null as string | null,
      amount: null as string | null,
      date: null as string | null,
      time: null as string | null,
      bank_or_wallet: null as string | null,
      transaction_id: null as string | null,
      fraudster_contact: null as string | null,
      how_contacted: null as string | null,
    },
    petitionAttempt: 0,
    petitionMessagesSeen: [] as Array<Array<{ role: string; content: string }>>,
    lastSameProblemPayload: null as null | { state: string; question: string },
    corruptPetitionTranslationOnce: false,
    corruptReminderNumbers: false,
    corruptUiPlaceholder: false,
    forceTts422Once: false,
    ttsCallCount: 0,
    sttCallCount: 0,
    translateCallCount: 0,
    ttsLangsSeen: [] as string[],
    ttsModelsSeen: [] as string[],
  };

  // Intercept ONLY https://api.sarvam.ai/* while allowing local Express HTTP calls through
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (!url.startsWith('https://api.sarvam.ai')) {
      return originalFetch(input, init);
    }

    if (mockState.forcedSarvamFailure === 'network') {
      throw new TypeError('fetch failed: ENOTFOUND api.sarvam.ai');
    }
    if (mockState.forcedSarvamFailure === '403') {
      return new Response(
        JSON.stringify({ error: { message: 'Invalid or missing authentication credentials', code: 'invalid_api_key_error' } }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (mockState.forcedSarvamFailure === '429') {
      return new Response(
        JSON.stringify({ error: { message: 'Rate limit exceeded' } }),
        { status: 429, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const endpoint = url.replace('https://api.sarvam.ai', '');
    const jsonResp = (data: unknown, status = 200) =>
      new Response(JSON.stringify(data), {
        status,
        headers: { 'Content-Type': 'application/json' },
      });

    if (endpoint === '/speech-to-text') {
      mockState.sttCallCount += 1;
      if (init?.body instanceof FormData) {
        mockState.lastSttRequestedLang = String(init.body.get('language_code') ?? '');
      }
      return jsonResp({
        transcript: mockState.sttTranscript,
        language_code: mockState.sttLang,
      });
    }

    if (endpoint === '/v2/chat/completions') {
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        response_format?: { json_schema?: { name?: string } };
      };
      const schemaName = body.response_format?.json_schema?.name;
      if (schemaName === 'safety_translation_review') {
        return jsonResp({ choices: [{ message: { content: JSON.stringify({ english: reviewedEnglish }) } }] });
      }
      if (schemaName === 'speech_understanding') {
        return jsonResp({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  en: mockState.chatEn,
                  days: mockState.chatDays,
                }),
              },
            },
          ],
        });
      }
      if (schemaName === 'petition_body') {
        const fullBody = JSON.parse(String(init?.body ?? '{}')) as {
          messages?: Array<{ role: string; content: string }>;
        };
        if (Array.isArray(fullBody.messages)) {
          mockState.petitionMessagesSeen.push(fullBody.messages);
        }
        mockState.petitionAttempt += 1;
        // First draft hallucinates an unstated number (2029) to test rejection!
        if (mockState.petitionAttempt === 1) {
          const badDraft =
            'We are 1 resident speaking 1 language on our street in Madurai reporting a drinking water shortage under Section 2029. ' +
            'Water has not arrived in our pipes for 6 days and families are struggling daily to manage cooking, drinking, and basic household needs across every home in the neighbourhood. ' +
            'Elderly residents and school children are facing severe hardship because regular tap water supply has completely stopped without notice. ' +
            'We respectfully request the District Collector to inspect the drinking water line on our street promptly and restore regular supply to all affected homes as soon as possible.';
          return jsonResp({
            choices: [{ message: { content: JSON.stringify({ body_en: badDraft }) } }],
          });
        }
        // Valid 90-140 word draft with ONLY allowed numbers
        const goodDraft =
          'We live on Gandhi Street in Madurai and are reporting a drinking water shortage on our street. ' +
          'Residents speaking together share that tap water has not come to our homes for 6 days, making daily drinking, cooking, and household care very difficult for families. ' +
          'Everyone on the street depends on this regular municipal pipe supply, and the ongoing interruption is causing hardship across households every morning and evening. ' +
          'We are bringing this shared concern to your notice together as neighbours so that our street receives prompt attention. ' +
          'We respectfully request the District Collector to inspect our street water supply and restore drinking water at the earliest.';
        return jsonResp({
          choices: [{ message: { content: JSON.stringify({ body_en: goodDraft }) } }],
        });
      }
      if (schemaName === 'unsafe_place_petition') {
        const draft =
          mockState.unsafePetitionDraft ||
          'We, 3 local residents speaking 3 languages, report ongoing safety concerns at Bus Stand Road in Madurai. ' +
            'Commuters feel unsafe here in the evenings and request proper street lighting and regular police patrols. ' +
            'Contact 9876543210 for details. We kindly request immediate preventive inspection.';
        return jsonResp({
          choices: [{ message: { content: JSON.stringify({ body_en: draft }) } }],
        });
      }
      if (schemaName === 'fraud_facts') {
        const fullBody = JSON.parse(String(init?.body ?? '{}')) as {
          messages?: Array<{ content: string }>;
        };
        const userMsg = fullBody.messages?.map((m) => m.content).join('\n') ?? '';
        mockState.fraudChatPromptsSeen.push(userMsg);
        return jsonResp({
          choices: [{ message: { content: JSON.stringify(mockState.fraudMockFacts) } }],
        });
      }
    }

    if (endpoint === '/v2/systemone') {
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        questions?: Record<string, { type: string }>;
      };
      const answers: Record<string, unknown> = {};
      if (body.questions?.problem) {
        answers.problem = {
          choice: mockState.prismProblem,
          probabilities: { [mockState.prismProblem]: mockState.prismProblemProb },
        };
      }
      if (body.questions?.same_problem) {
        const fullPrism = JSON.parse(String(init?.body ?? '{}')) as {
          state?: string;
          questions?: { same_problem?: { instructions?: string } };
        };
        mockState.lastSameProblemPayload = {
          state: String(fullPrism.state ?? ''),
          question: String(fullPrism.questions?.same_problem?.instructions ?? ''),
        };
        answers.same_problem = { noul: mockState.prismSameProblemNoul };
      }
      if (body.questions?.danger_to_life) {
        answers.danger_to_life = { noul: mockState.prismDangerNoul };
      }
      if (body.questions?.status) {
        answers.status = {
          choice: mockState.prismFollowupChoice,
          probabilities: { [mockState.prismFollowupChoice]: 0.9 },
        };
      }
      if (body.questions?.path) {
        answers.path = {
          choice: mockState.prismTriagePath,
          probabilities: { [mockState.prismTriagePath]: 0.91 },
        };
      }
      if (body.questions?.asked_lighting) {
        answers.asked_lighting = { noul: mockState.prismAskedLighting };
      }
      if (body.questions?.asked_patrols) {
        answers.asked_patrols = { noul: mockState.prismAskedPatrols };
      }
      if (body.questions?.asked_cameras) {
        answers.asked_cameras = { noul: mockState.prismAskedCameras };
      }
      if (body.questions?.approval) {
        answers.approval = {
          choice: mockState.prismApprovalDecision,
          probabilities: { [mockState.prismApprovalDecision]: 0.92 },
        };
      }
      return jsonResp({ answers });
    }

    if (endpoint === '/translate') {
      mockState.translateCallCount += 1;
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        input: string;
        target_language_code: string;
      };
      if (body.target_language_code === 'en-IN') {
        if (body.input.includes('காந்தி')) return jsonResp({ translated_text: 'Gandhi Street' });
        if (body.input.includes('மதுரை')) return jsonResp({ translated_text: 'Madurai' });
        return jsonResp({ translated_text: body.input });
      }
      if (mockState.corruptReminderNumbers) {
        return jsonResp({
          translated_text: 'நினைவூட்டல் கடிதம்: உங்கள் மனு குறித்து நடவடிக்கை எடுக்கவும்.',
        });
      }
      // Line-preserving batch translation for UI strings / petition headers
      if (body.input.includes('\n')) {
        const lines = body.input.split('\n');
        const translatedLines = lines.map((line) => {
          if (mockState.corruptUiPlaceholder && line.includes('{n}')) {
            // Deliberately break placeholder to test fallback to English
            return 'दिन बीत गए';
          }
          return `[${body.target_language_code}] ${line}`;
        });
        return jsonResp({ translated_text: translatedLines.join('\n') });
      }

      if (mockState.corruptPetitionTranslationOnce) {
        mockState.corruptPetitionTranslationOnce = false;
        return jsonResp({
          translated_text: `[${body.target_language_code}] பிரிவு 9999: ${body.input}`,
        });
      }

      const nums = body.input.match(/\d+/g) ?? [];
      return jsonResp({
        translated_text: `[${body.target_language_code}] (${nums.join(', ')}): ${body.input}`,
      });
    }

    if (endpoint === '/text-to-speech') {
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        model: string;
        speaker: string;
        language_code: string;
      };
      mockState.ttsCallCount += 1;
      mockState.ttsLangsSeen.push(body.language_code);
      mockState.ttsModelsSeen.push(`${body.model}:${body.speaker}`);
      if (mockState.forceTts422Once && body.model === 'bulbul:v4-flash') {
        mockState.forceTts422Once = false;
        return jsonResp({ error: 'unsupported speaker' }, 422);
      }
      return jsonResp({ audios: [Buffer.from(makeMinimalWav()).toString('base64')] });
    }

    return jsonResp({ error: 'Unhandled mock endpoint ' + endpoint }, 404);
  }) as typeof fetch;

  const app = await createApp({ attachFrontend: false, rateLimitDisabled: true });
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  const base = `http://127.0.0.1:${port}`;

  try {
    // Sanity check static constants: 23 languages, 11 TTS languages, 36 states/UTs, RTL logic
    assert.equal(LANGUAGES.length, 23);
    assert.equal(LANGUAGES.filter((l) => isTtsSupported(l.code)).length, 11);
    assert.equal(STATES.length, 36);
    assert.equal(STATES.filter((s) => s.kind === 'state').length, 28);
    assert.equal(STATES.filter((s) => s.kind === 'ut').length, 8);
    assert.equal(isRtlLanguage('ur-IN'), true);
    assert.equal(isRtlLanguage('ks-IN'), true);
    assert.equal(isRtlLanguage('sd-IN', 'سنڌي متن'), true);
    assert.equal(isRtlLanguage('sd-IN', 'सिंधी पाठ'), false);
    assert.equal(isRtlLanguage('en-IN'), false);

    // 1. Without API key: sample street works, all 36 states/UTs are 0, live voice reports not connected, i18n falls back to English
    delete process.env.SARVAM_API_KEY;
    const statusNoKey = await (await fetch(`${base}/api/status`)).json();
    assert.equal(statusNoKey.liveVoiceReady, false);

    const statsInitial = await (await fetch(`${base}/api/stats`)).json();
    assert.equal(Object.keys(statsInitial.stateCounts).length, 36);
    for (const st of STATES) {
      assert.equal(statsInitial.stateCounts[st.code], 0, `${st.code} must start at 0`);
    }
    assert.equal(statsInitial.streets.length, 0);

    const i18nNoKeyHi = await (await fetch(`${base}/api/i18n/hi-IN`)).json();
    assert.equal(i18nNoKeyHi.fallbackToEnglish, true);
    assert.equal(i18nNoKeyHi.strings.headline, UI_STRINGS_EN.headline);

    const i18nTa = await (await fetch(`${base}/api/i18n/ta-IN`)).json();
    assert.equal(i18nTa.source, 'handwritten');
    assert.equal(i18nTa.fallbackToEnglish, false);

    const sampleRes = await (await fetch(`${base}/api/streets/sample-madurai`)).json();
    assert.equal(sampleRes.street.counts.peopleCount, 4);
    assert.equal(sampleRes.street.counts.languageCount, 4);
    assert.equal(sampleRes.street.counts.daysMin, 8);
    assert.equal(sampleRes.street.counts.daysMax, 9);

    const noKeyVoice = await fetch(`${base}/api/voice/understand`, {
      method: 'POST',
      headers: { 'Content-Type': 'audio/wav' },
      body: makeMinimalWav(),
    });
    assert.equal(noKeyVoice.status, 503);
    const noKeyErr = await noKeyVoice.json();
    assert.equal(noKeyErr.error.code, 'no_key');
    assert.ok(noKeyErr.error.en.startsWith('Live voice is not connected yet'));
    console.log('PASS 1: No-key mode (36 states/UTs at 0, sample works, i18n English fallback)');

    // Enable mocked Sarvam API key
    process.env.SARVAM_API_KEY = 'mock-test-key';
    const statusWithKey = await (await fetch(`${base}/api/status`)).json();
    assert.equal(statusWithKey.liveVoiceReady, true);

    // 2. Server-side UI translation batching, placeholder protection, and disk file caching
    mockState.corruptUiPlaceholder = true;
    const translatesBeforeI18n = mockState.translateCallCount;
    const hiStrings1 = await (await fetch(`${base}/api/i18n/hi-IN`)).json();
    assert.equal(hiStrings1.source, 'sarvam');
    assert.equal(hiStrings1.fallbackToEnglish, false);
    assert.ok(hiStrings1.strings.headline.startsWith('[hi-IN]'));
    // Corrupted {n} placeholder MUST fall back to English!
    assert.equal(
      hiStrings1.strings.daysSinceHandedInLine,
      UI_STRINGS_EN.daysSinceHandedInLine,
      'Damaged {n} placeholder must fall back to English'
    );
    const translatesAfterFirstHi = mockState.translateCallCount;
    assert.ok(translatesAfterFirstHi > translatesBeforeI18n);

    // Second request MUST hit disk cache (0 additional Sarvam Translate calls)
    const hiStrings2 = await (await fetch(`${base}/api/i18n/hi-IN`)).json();
    assert.equal(hiStrings2.source, 'sarvam');
    assert.equal(
      mockState.translateCallCount,
      translatesAfterFirstHi,
      'Cached UI language must not re-call Sarvam Translate'
    );
    const cacheFileStat = await fs.stat(path.join(tempDir, 'i18n', 'hi-IN.json'));
    assert.ok(cacheFileStat.size > 100);
    mockState.corruptUiPlaceholder = false;
    console.log('PASS 2: Server-side UI translation batching, {n} placeholder guard, and disk cache');

    // 3. First voice -> understand -> confirm TTS cache -> create street (with 1st hallucinated draft rejected)
    const understand1Res = await fetch(`${base}/api/voice/understand`, {
      method: 'POST',
      headers: {
        'Content-Type': 'audio/wav',
        'x-voice-mode': 'first',
        'x-language-code': 'ta-IN',
        'x-state-code': 'TN',
        'x-street-name-b64': Buffer.from('காந்தி தெரு', 'utf8').toString('base64'),
        'x-town-name-b64': Buffer.from('மதுரை', 'utf8').toString('base64'),
      },
      body: makeMinimalWav(),
    });
    assert.equal(understand1Res.status, 200);
    const u1 = await understand1Res.json();
    assert.equal(u1.problemType, 'drinking_water');
    assert.equal(u1.dangerToLife, false);
    assert.equal(u1.matchingStreets.length, 0);
    assert.equal(u1.streetNameEn, 'Gandhi Street');

    // Confirm TTS + in-memory cache check
    const ttsCountBefore = mockState.ttsCallCount;
    const confirmTts1 = await (
      await fetch(`${base}/api/tts/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: u1.transcript, languageCode: 'ta-IN' }),
      })
    ).json();
    assert.equal(confirmTts1.audios.length, 1);
    await fetch(`${base}/api/tts/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transcript: u1.transcript, languageCode: 'ta-IN' }),
    });
    assert.equal(mockState.ttsCallCount, ttsCountBefore + 1, 'TTS repeat must hit memory cache');

    const createdRes = await fetch(`${base}/api/streets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stateCode: 'TN',
        streetName: 'காந்தி தெரு',
        townName: 'மதுரை',
        streetNameEn: u1.streetNameEn,
        townNameEn: u1.townNameEn,
        problemType: u1.problemType,
        voice: {
          languageCode: u1.languageCode,
          transcript: u1.transcript,
          en: u1.en,
          days: u1.days,
        },
      }),
    });
    assert.equal(createdRes.status, 201);
    const created = await createdRes.json();
    const streetId: string = created.street.id;
    assert.equal(mockState.petitionAttempt, 2, 'First draft with hallucinated 2029 must be rejected, 2nd accepted');
    assert.equal(created.street.petition.usedFallbackTemplate, false);
    assert.equal(created.street.counts.peopleCount, 1);
    console.log('PASS 3: Street creation, hallucinated-number rejection, and TTS memory cache');

    // 4. Auto-detect ("unknown") + Bulbul 11-language guard + Hindi/English fallback + custom petition language on UT
    mockState.sttTranscript = 'ᱱᱚᱣᱟ ᱰᱟᱦᱟᱨ ᱨᱮ ᱫᱟᱜ ᱵᱟᱹᱱᱩᱜᱼᱟ';
    mockState.sttLang = 'sat-IN';
    mockState.chatEn = 'There is no drinking water on this street.';
    mockState.chatDays = 4;

    const unknownRes = await fetch(`${base}/api/voice/understand`, {
      method: 'POST',
      headers: {
        'Content-Type': 'audio/wav',
        'x-voice-mode': 'first',
        'x-language-code': 'unknown',
      },
      body: makeMinimalWav(),
    });
    assert.equal(unknownRes.status, 200);
    const unknownData = await unknownRes.json();
    assert.equal(mockState.lastSttRequestedLang, 'unknown', 'Must send language_code unknown to Sarvam STT');
    assert.equal(unknownData.languageCode, 'sat-IN', 'Must use returned language_code from Sarvam STT');

    // Bulbul 11-language guard: MUST NEVER call Sarvam /text-to-speech for sat-IN or ur-IN
    const ttsCountBeforeGuard = mockState.ttsCallCount;
    const blockedConfirm = await fetch(`${base}/api/tts/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transcript: unknownData.transcript, languageCode: 'sat-IN' }),
    });
    assert.equal(blockedConfirm.status, 400);

    const blockedDanger = await fetch(`${base}/api/tts/danger`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ languageCode: 'ur-IN' }),
    });
    assert.equal(blockedDanger.status, 400);

    const unsupportedPetitionSpeak = await fetch(`${base}/api/petition/speak`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ streetId, languageCode: 'ur-IN' }),
    });
    assert.equal(unsupportedPetitionSpeak.status, 200);
    const urSpeakJson = await unsupportedPetitionSpeak.json();
    assert.equal(urSpeakJson.ttsSupported, false);
    assert.equal(urSpeakJson.audios.length, 0);
    assert.ok(urSpeakJson.translatedText.length > 10);
    assert.equal(
      mockState.ttsCallCount,
      ttsCountBeforeGuard,
      'Sarvam /text-to-speech must NEVER be called for unsupported TTS languages'
    );

    // Hindi and English fallback voices for unsupported speaker languages MUST succeed
    const hiFallbackConfirm = await fetch(`${base}/api/tts/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transcript: unknownData.transcript,
        en: unknownData.en,
        languageCode: 'sat-IN',
        speakLanguageCode: 'hi-IN',
      }),
    });
    assert.equal(hiFallbackConfirm.status, 200);
    const hiFallbackData = await hiFallbackConfirm.json();
    assert.equal(hiFallbackData.spokenLanguageCode, 'hi-IN');

    // Create street in Union Territory (JK) with custom editable petition language (ur-IN) + neutral collector header
    const jkRes = await fetch(`${base}/api/streets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stateCode: 'JK',
        petitionLanguageCode: 'ur-IN',
        streetName: 'Residency Road',
        townName: 'Srinagar',
        problemType: 'road',
        voice: {
          languageCode: 'ks-IN',
          transcript: 'سڑک خراب چھ',
          en: 'The road has deep potholes for 6 days.',
          days: 6,
        },
      }),
    });
    assert.equal(jkRes.status, 201);
    const jkStreet = (await jkRes.json()).street;
    assert.equal(jkStreet.stateCode, 'JK');
    assert.equal(jkStreet.petitionLanguageCode, 'ur-IN');
    assert.equal(jkStreet.petition.languageCode, 'ur-IN');
    assert.ok(
      jkStreet.petition.headersLocal.collectorLine.includes(NEUTRAL_COLLECTOR_EN),
      'Localized headers must translate the neutral Collector/DM/DC address'
    );
    console.log('PASS 4: Auto-detect unknown, Bulbul 11-lang guard, Hindi/English fallback, and UT custom petition language');

    // 5. FEATURE 1: One Street, One Petition — duplicate open street found before confirmation, moved without re-speaking
    mockState.sttTranscript = 'नल में आठ दिन से पानी नहीं आ रहा।';
    mockState.sttLang = 'hi-IN';
    mockState.chatEn = 'Tap water has not come for eight days.';
    mockState.chatDays = 8;

    const sttBeforeJoin = mockState.sttCallCount;
    const dupCheckRes = await fetch(`${base}/api/voice/understand`, {
      method: 'POST',
      headers: {
        'Content-Type': 'audio/wav',
        'x-voice-mode': 'first',
        'x-language-code': 'hi-IN',
        'x-state-code': 'TN',
        'x-street-name-b64': Buffer.from('Gandhi Road', 'utf8').toString('base64'),
        'x-town-name-b64': Buffer.from('Madurai', 'utf8').toString('base64'),
      },
      body: makeMinimalWav(),
    });
    const dupData = await dupCheckRes.json();
    assert.equal(dupData.matchingStreets.length, 1);
    assert.equal(dupData.matchingStreets[0].id, streetId);
    assert.equal('voices' in dupData.matchingStreets[0], false, 'Must never list voices words at duplicate step');
    assert.equal(mockState.sttCallCount, sttBeforeJoin + 1);

    const checkExistingRes = await fetch(`${base}/api/streets/${streetId}/check-voice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ en: dupData.en }),
    });
    assert.equal(checkExistingRes.status, 200);
    const checkExisting = await checkExistingRes.json();
    assert.equal(checkExisting.matchStatus, 'same');
    assert.equal(mockState.sttCallCount, sttBeforeJoin + 1, 'Must NOT call STT again');

    const addedVoiceRes = await fetch(`${base}/api/streets/${streetId}/voices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        voice: {
          languageCode: dupData.languageCode,
          transcript: dupData.transcript,
          en: dupData.en,
          days: dupData.days,
          countsInPetition: true,
        },
      }),
    });
    assert.equal(addedVoiceRes.status, 201);
    const addedVoice = await addedVoiceRes.json();
    assert.equal(addedVoice.street.counts.peopleCount, 2);
    assert.equal(addedVoice.street.counts.languageCount, 2);
    assert.equal(addedVoice.street.counts.daysMin, 6);
    assert.equal(addedVoice.street.counts.daysMax, 8);

    const badDelVoice = await fetch(`${base}/api/streets/${streetId}/voices/${addedVoice.voiceId}`, {
      method: 'DELETE',
      headers: { 'x-owner-secret': 'wrong-secret' },
    });
    assert.equal(badDelVoice.status, 403);
    console.log('PASS 5: Feature 1 (One Street One Petition match, no voice words leaked, moved without re-speaking)');

    // 6. FEATURE 2: Photo Proof (magic bytes, 600KB cap, max 3 photos, owner secret delete)
    const badPngRes = await fetch(`${base}/api/streets/${streetId}/photos`, {
      method: 'POST',
      headers: { 'Content-Type': 'image/jpeg' },
      body: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    });
    assert.equal(badPngRes.status, 400);

    const oversizedRes = await fetch(`${base}/api/streets/${streetId}/photos`, {
      method: 'POST',
      headers: { 'Content-Type': 'image/jpeg' },
      body: makeMinimalJpeg(650 * 1024),
    });
    assert.equal(oversizedRes.status, 413);

    const uploadedPhotos: Array<{ photoId: string; ownerSecret: string }> = [];
    for (let i = 0; i < 3; i += 1) {
      const pRes = await fetch(`${base}/api/streets/${streetId}/photos`, {
        method: 'POST',
        headers: { 'Content-Type': 'image/jpeg' },
        body: makeMinimalJpeg(1024),
      });
      assert.equal(pRes.status, 201);
      const pJson = await pRes.json();
      uploadedPhotos.push({ photoId: pJson.photoId, ownerSecret: pJson.ownerSecret });
    }

    const fourthPhotoRes = await fetch(`${base}/api/streets/${streetId}/photos`, {
      method: 'POST',
      headers: { 'Content-Type': 'image/jpeg' },
      body: makeMinimalJpeg(1024),
    });
    assert.equal(fourthPhotoRes.status, 400);

    const getPhotoRes = await fetch(`${base}/api/streets/${streetId}/photos/${uploadedPhotos[0].photoId}`);
    assert.equal(getPhotoRes.status, 200);
    assert.equal(getPhotoRes.headers.get('content-type'), 'image/jpeg');

    const badDelPhoto = await fetch(`${base}/api/streets/${streetId}/photos/${uploadedPhotos[2].photoId}`, {
      method: 'DELETE',
      headers: { 'x-owner-secret': 'wrong' },
    });
    assert.equal(badDelPhoto.status, 403);

    const okDelPhoto = await fetch(`${base}/api/streets/${streetId}/photos/${uploadedPhotos[2].photoId}`, {
      method: 'DELETE',
      headers: { 'x-owner-secret': uploadedPhotos[2].ownerSecret },
    });
    assert.equal(okDelPhoto.status, 200);
    const afterDelPhoto = await okDelPhoto.json();
    assert.equal(afterDelPhoto.street.photos.length, 2);
    console.log('PASS 6: Feature 2 (Photo proof JPEG magic bytes, 600 KB cap, max 3, owner-secret removal)');

    // 7. FEATURE 3: Days Since Handed In + Reminder Letter + Number Survival Check
    const futureDateRes = await fetch(`${base}/api/streets/${streetId}/handed-in`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date: '2099-05-01' }),
    });
    assert.equal(futureDateRes.status, 400);

    const handedInDate = subtractDaysFromIST(5);
    const handedInRes = await fetch(`${base}/api/streets/${streetId}/handed-in`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date: handedInDate, receiptNumber: 'COL-2026-881' }),
    });
    assert.equal(handedInRes.status, 200);
    const handedInJson = await handedInRes.json();
    assert.equal(handedInJson.street.daysSinceHandedIn, 5);

    mockState.corruptReminderNumbers = false;
    const remOk = await (
      await fetch(`${base}/api/streets/${streetId}/reminder-letter`, { method: 'POST' })
    ).json();
    assert.equal(remOk.reminderLetter.usedEnglishFallback, false);
    assert.equal(remOk.reminderLetter.languageCode, 'ta-IN');
    assert.ok(remOk.reminderLetter.bodyEn.includes(NEUTRAL_COLLECTOR_EN));
    assert.ok(!/deadline|days limit|statutory|under section/i.test(remOk.reminderLetter.bodyEn));

    mockState.corruptReminderNumbers = true;
    const remFallback = await (
      await fetch(`${base}/api/streets/${streetId}/reminder-letter`, { method: 'POST' })
    ).json();
    assert.equal(remFallback.reminderLetter.usedEnglishFallback, true);
    assert.equal(remFallback.reminderLetter.languageCode, 'en-IN');
    mockState.corruptReminderNumbers = false;
    console.log('PASS 7: Feature 3 (Handed-in counter, neutral address, reminder letter & number-survival fallback)');

    // 8. FEATURE 4: Danger to Life First + Follow-up verdict + Bulbul v3 fallback + closed street exclusion
    mockState.sttTranscript = 'தெருவுல மின்சார கம்பி அறுந்து கீழே கிடக்கு, தீப்பொறி வருது!';
    mockState.sttLang = 'ta-IN';
    mockState.chatEn = 'A live electric wire has fallen on the street and sparks are flying right now.';
    mockState.prismProblem = 'street_light_power';
    mockState.prismDangerNoul = 0.91;

    const dangerData = await (
      await fetch(`${base}/api/voice/understand`, {
        method: 'POST',
        headers: {
          'Content-Type': 'audio/wav',
          'x-voice-mode': 'first',
          'x-language-code': 'ta-IN',
        },
        body: makeMinimalWav(),
      })
    ).json();
    assert.equal(dangerData.dangerToLife, true);

    const dangerTts = await (
      await fetch(`${base}/api/tts/danger`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ languageCode: 'ta-IN' }),
      })
    ).json();
    assert.equal(dangerTts.audios.length, 1);
    mockState.prismDangerNoul = 0.05;

    mockState.forceTts422Once = true;
    const speakPetitionRes = await fetch(`${base}/api/petition/speak`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ streetId, languageCode: 'ml-IN' }),
    });
    assert.equal(speakPetitionRes.status, 200);
    assert.ok(mockState.ttsModelsSeen.includes('bulbul:v3:priya'));

    // Verify no unsupported TTS code ever reached Sarvam /text-to-speech in the entire suite
    for (const langSeen of mockState.ttsLangsSeen) {
      assert.ok(
        isTtsSupported(langSeen as never),
        `Unsupported TTS code ${langSeen} must never reach Sarvam /text-to-speech`
      );
    }

    await fetch(`${base}/api/streets/${streetId}/followups`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        followup: { languageCode: 'ta-IN', transcript: 'தண்ணீர் வந்துவிட்டது.', en: 'Water restored.', choice: 'fixed' },
      }),
    });
    const fu2 = await (
      await fetch(`${base}/api/streets/${streetId}/followups`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          followup: { languageCode: 'hi-IN', transcript: 'पानी आ गया है।', en: 'Water working now.', choice: 'fixed' },
        }),
      })
    ).json();
    assert.equal(fu2.street.followupSummary.verdict, 'fixed');

    mockState.prismProblem = 'drinking_water';
    const closedDupCheck = await (
      await fetch(`${base}/api/voice/understand`, {
        method: 'POST',
        headers: {
          'Content-Type': 'audio/wav',
          'x-voice-mode': 'first',
          'x-language-code': 'hi-IN',
          'x-state-code': 'TN',
          'x-street-name-b64': Buffer.from('Gandhi Road', 'utf8').toString('base64'),
          'x-town-name-b64': Buffer.from('Madurai', 'utf8').toString('base64'),
        },
        body: makeMinimalWav(),
      })
    ).json();
    assert.equal(closedDupCheck.matchingStreets.length, 0);
    console.log('PASS 8: Feature 4 danger 112, Bulbul v3 fallback, strict TTS guard audit, and closed-street exclusion');

    // 9. HOME VOICE TRIAGE: Prism suggests path (never opens without user confirmation) + masks OTP on Home
    mockState.sttTranscript = 'Bus stand road is completely dark and unsafe at night.';
    mockState.sttLang = 'en-IN';
    mockState.prismTriagePath = 'unsafe_place';
    const wavB64 = Buffer.from(makeMinimalWav()).toString('base64');

    const triageRes = await fetch(`${base}/api/triage/understand`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ audioBase64: wavB64, languageCode: 'unknown' }),
    });
    assert.equal(triageRes.status, 200);
    const triageJson = await triageRes.json();
    assert.equal(triageJson.suggestedPath, 'unsafe_place');
    assert.equal(triageJson.dangerToLife, false);
    const previewFollowing = async () => {
      const preview = await fetch(`${base}/api/unsafe/understand`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prefilledTranscript: followed, languageCode: 'te-IN',
          prefilledEnglish: 'The bus stop is occupied by thugs. Please install lights.' }),
      });
      assert.equal(preview.status, 200);
      return (await preview.json()).englishText;
    };
    assert.equal(await previewFollowing(), faithful);
    reviewedEnglish = 'People are following us near the bus stop. Please install lights.';
    assert.match(await previewFollowing(), /^Translation uncertain/);
    console.log('PASS 9: Home voice triage suggests path via Prism for explicit user confirmation');

    // 10. PATH 2 (AN UNSAFE PLACE): Strict Privacy Rule + 3-person letter threshold + phone stripping + owner removal
    const secretSpeaker1Phrase = 'SECRET_SPEAKER_ONE_TRANSCRIPT_NEVER_EXPOSE';
    const secretSpeaker2Phrase = 'SECRET_SPEAKER_TWO_TRANSCRIPT_NEVER_EXPOSE';
    const secretSpeaker3Phrase = 'SECRET_SPEAKER_THREE_TRANSCRIPT_NEVER_EXPOSE';

    // Speaker 1 creates unsafe place (asks for lighting only)
    const uCreateRes = await fetch(`${base}/api/unsafe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stateCode: 'TN',
        petitionLanguageCode: 'ta-IN',
        placeName: 'Bus Stand Road',
        townName: 'Madurai',
        languageCode: 'ta-IN',
        transcript: secretSpeaker1Phrase,
        englishText: `${secretSpeaker1Phrase} please fix lights`,
        requestedLighting: true,
        requestedPatrols: false,
        requestedCameras: false,
      }),
    });
    assert.equal(uCreateRes.status, 201);
    const uCreated = await uCreateRes.json();
    const unsafeId = uCreated.place.id as string;
    assert.equal(uCreated.place.peopleCount, 1);
    assert.equal(uCreated.place.languageCount, 1);
    assert.equal(uCreated.place.letterReady, false);
    assert.equal(uCreated.place.petition, null, 'Letter MUST stay hidden below 3 people');
    assert.equal('voices' in uCreated.place, false, 'Public view must NEVER expose voices array');

    // Speaker 2 joins (asks for patrols only) — still below 3 people
    const uAdd2Res = await fetch(`${base}/api/unsafe/${unsafeId}/voices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageCode: 'hi-IN',
        transcript: secretSpeaker2Phrase,
        englishText: `${secretSpeaker2Phrase} please increase police patrols`,
        requestedLighting: false,
        requestedPatrols: true,
        requestedCameras: false,
      }),
    });
    assert.equal(uAdd2Res.status, 201);
    const uAfter2 = await uAdd2Res.json();
    assert.equal(uAfter2.place.peopleCount, 2);
    assert.equal(uAfter2.place.languageCount, 2);
    assert.equal(uAfter2.place.letterReady, false);
    assert.equal(uAfter2.place.petition, null, 'Letter MUST remain hidden at 2 people');

    // Verify NO endpoint leaks any individual voice, transcript, translation, voice timestamp, or per-person language
    for (const checkUrl of [
      `${base}/api/unsafe/${unsafeId}`,
      `${base}/api/unsafe`,
    ]) {
      const rawText = await (await fetch(checkUrl)).text();
      assert.ok(!rawText.includes(secretSpeaker1Phrase), `Privacy leak in ${checkUrl}`);
      assert.ok(!rawText.includes(secretSpeaker2Phrase), `Privacy leak in ${checkUrl}`);
      assert.ok(!rawText.includes('"voices"'), `voices array leaked in ${checkUrl}`);
      assert.ok(!rawText.includes('"transcript"'), `transcript leaked in ${checkUrl}`);
      assert.ok(!rawText.includes('"englishText"'), `englishText leaked in ${checkUrl}`);
    }
    const matchUnsafeRaw = await (
      await fetch(`${base}/api/unsafe/match`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stateCode: 'TN', placeName: 'Bus Stand Street', townName: 'Madurai' }),
      })
    ).text();
    assert.ok(!matchUnsafeRaw.includes(secretSpeaker1Phrase));
    assert.ok(!matchUnsafeRaw.includes('"voices"'));

    // Speaker 3 confirms -> hits 3 people -> joint letter unlocks!
    const uAdd3Res = await fetch(`${base}/api/unsafe/${unsafeId}/voices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageCode: 'te-IN',
        transcript: secretSpeaker3Phrase,
        englishText: `${secretSpeaker3Phrase} call 9876543210 dark area`,
        requestedLighting: true,
        requestedPatrols: false,
        requestedCameras: false,
      }),
    });
    assert.equal(uAdd3Res.status, 201);
    const uAfter3 = await uAdd3Res.json();
    assert.equal(uAfter3.place.peopleCount, 3);
    assert.equal(uAfter3.place.languageCount, 3);
    assert.equal(uAfter3.place.letterReady, true);
    assert.ok(uAfter3.place.petition !== null, 'Joint letter must unlock at 3 people');
    assert.equal(uAfter3.place.petition.headersLocal.collectorLine.includes('காவல்'), true);
    // Phone numbers MUST be stripped in code even if 105B emitted one!
    assert.ok(
      !uAfter3.place.petition.bodyEn.includes('9876543210'),
      'Phone number must be stripped from English unsafe-place petition'
    );
    assert.ok(
      !uAfter3.place.petition.bodyLocal.includes('9876543210'),
      'Phone number must be stripped from localized unsafe-place petition'
    );
    // Cameras were NOT requested by anyone -> must not appear in requestedMeasures or letter
    assert.equal(uAfter3.place.requestedMeasures.cameras, false);
    assert.ok(!/cctv|camera/i.test(uAfter3.place.petition.bodyEn));

    // Verify GET /api/unsafe/:id STILL leaks zero individual voices even after letter unlocks
    const getUnsafe3Raw = await (await fetch(`${base}/api/unsafe/${unsafeId}`)).text();
    assert.ok(!getUnsafe3Raw.includes(secretSpeaker1Phrase));
    assert.ok(!getUnsafe3Raw.includes(secretSpeaker2Phrase));
    assert.ok(!getUnsafe3Raw.includes(secretSpeaker3Phrase));
    assert.ok(!getUnsafe3Raw.includes('"voices"'));
    assert.ok(stripPhoneNumbers('Call +91 98765-43210 now').includes('[phone removed]'));
    assert.ok(stripPhoneNumbers('Call 112 or 181 now').includes('112'));

    // Wrong owner secret blocked (403); real owner secret removes voice 3 and re-locks letter (< 3 people)
    const badUnsafeDel = await fetch(`${base}/api/unsafe/${unsafeId}/voices/${uAfter3.voiceId}`, {
      method: 'DELETE',
      headers: { 'x-owner-secret': 'wrong-secret' },
    });
    assert.equal(badUnsafeDel.status, 403);

    const okUnsafeDel = await fetch(`${base}/api/unsafe/${unsafeId}/voices/${uAfter3.voiceId}`, {
      method: 'DELETE',
      headers: { 'x-owner-secret': uAfter3.ownerSecret },
    });
    assert.equal(okUnsafeDel.status, 200);
    const uAfterDel = await okUnsafeDel.json();
    assert.equal(uAfterDel.place.peopleCount, 2);
    assert.equal(uAfterDel.place.letterReady, false);
    assert.equal(uAfterDel.place.petition, null, 'Letter must hide again if count drops below 3');
    console.log('PASS 10: Path 2 Unsafe Place privacy rule (no individual voice leaks, hidden below 3, phone stripped, owner removal)');

    // 11. PATH 3 (FRAUD): OTP / PIN / CVV / password / 16-digit card masking BEFORE any model or UI
    const unitMask = maskSensitiveFinancialSecrets(
      'My card is 4111 2222 3333 4444, OTP is 849201, UPI PIN 4321, CVV 789, password secretpass'
    );
    assert.equal(unitMask.didMask, true);
    assert.ok(!unitMask.masked.includes('4111'));
    assert.ok(!unitMask.masked.includes('849201'));
    assert.ok(!unitMask.masked.includes('4321'));
    assert.ok(!unitMask.masked.includes('789'));
    assert.ok(!unitMask.masked.includes('secretpass'));

    // Snapshot dataDir BEFORE all Path 3 calls to prove the NO-SAVE rule
    const snapshotDir = async () => {
      const entries = await fs.readdir(tempDir, { recursive: true });
      const stats: Record<string, number> = {};
      for (const e of entries) {
        const full = path.join(tempDir, e);
        const st = await fs.stat(full);
        if (st.isFile()) stats[e] = st.size;
      }
      return stats;
    };
    const beforeFraudDisk = await snapshotDir();

    mockState.fraudChatPromptsSeen = [];
    mockState.sttTranscript =
      'Someone called about KYC, I lost Rs 25000 from SBI UPI, my card is 4532-1111-2222-3333 and my OTP was 918273 and CVV 654.';
    mockState.sttLang = 'en-IN';
    mockState.fraudMockFacts = {
      what_happened: 'Fake KYC caller tricked me into approving a UPI payment.',
      amount: 'Rs. 25,000',
      date: '14/02/2026', // HALLUCINATED number NOT spoken by user -> MUST be rejected!
      time: null,
      bank_or_wallet: 'SBI UPI',
      transaction_id: 'UTR99887766', // HALLUCINATED number NOT spoken by user -> MUST be rejected!
      fraudster_contact: null,
      how_contacted: 'Phone call',
    };

    const fraudExtRes = await fetch(`${base}/api/fraud/extract`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        audioBase64: wavB64,
        languageCode: 'en-IN',
      }),
    });
    assert.equal(fraudExtRes.status, 200);
    const fraudExt = await fraudExtRes.json();
    assert.equal(fraudExt.sensitiveMasked, true, 'Must flag sensitiveMasked when card/OTP/CVV spoken');
    assert.ok(!fraudExt.transcriptMasked.includes('4532'));
    assert.ok(!fraudExt.transcriptMasked.includes('918273'));
    assert.ok(!fraudExt.transcriptMasked.includes('654'));
    // Verify raw secrets NEVER reached 105B chat model!
    assert.equal(mockState.fraudChatPromptsSeen.length, 1);
    assert.ok(!mockState.fraudChatPromptsSeen[0].includes('4532'), 'Card number must NEVER reach 105B');
    assert.ok(!mockState.fraudChatPromptsSeen[0].includes('918273'), 'OTP must NEVER reach 105B');
    assert.ok(!mockState.fraudChatPromptsSeen[0].includes('654'), 'CVV must NEVER reach 105B');
    console.log('PASS 11: Path 3 OTP / PIN / CVV / password / 16-digit card masking before any downstream model');

    // 12. PATH 3 NUMBER CHECK + COMPLAINT & 1930 SCRIPT + ZERO SERVER SAVE RULE
    // Spoken amount (25000 -> Rs. 25,000) MUST survive; guessed date (14/02/2026) and guessed UTR99887766 MUST be dropped!
    assert.equal(fraudExt.facts.amount, 'Rs. 25,000');
    assert.equal(fraudExt.facts.date, null, 'Unspoken guessed date must be cleared to null');
    assert.equal(fraudExt.facts.transaction_id, null, 'Unspoken guessed transaction_id must be cleared to null');
    assert.ok(fraudExt.droppedNumberFields.includes('date'));
    assert.ok(fraudExt.droppedNumberFields.includes('transaction_id'));

    const fraudCompRes = await fetch(`${base}/api/fraud/complaint`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        facts: fraudExt.facts,
        stateCode: 'TN',
        petitionLanguageCode: 'ta-IN',
      }),
    });
    assert.equal(fraudCompRes.status, 200);
    const fraudComp = await fraudCompRes.json();
    assert.ok(fraudComp.complaint.complaintEn.includes('25,000'));
    assert.ok(fraudComp.complaint.script1930En.includes('25,000'));
    assert.equal(fraudComp.complaint.languageCode, 'ta-IN');
    assert.equal('id' in fraudComp, false, 'Path 3 must never issue a saved shareable ID');

    // Verify NO-SAVE rule: disk directory snapshot is 100% identical before & after Path 3!
    const afterFraudDisk = await snapshotDir();
    assert.deepEqual(afterFraudDisk, beforeFraudDisk, 'Path 3 must NEVER write anything to server disk');
    assert.ok(NEUTRAL_POLICE_EN.includes('Superintendent of Police'));
    console.log('PASS 12: Path 3 spoken-number verification, 1930 script & complaint, and strict zero-save rule');

    // 13. SPEAKER APPROVAL & OBJECTION FLOW (3 speakers -> 2 of 3 approved -> objection rewrites & resets all approvals to 0)
    const apCreateRes = await fetch(`${base}/api/streets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stateCode: 'TN',
        petitionLanguageCode: 'ta-IN',
        streetName: 'Nehru Street',
        townName: 'Madurai',
        problemType: 'drinking_water',
        voice: {
          languageCode: 'ta-IN',
          transcript: 'தண்ணீர் 6 நாட்களாக வரவில்லை.',
          en: 'No drinking water for 6 days.',
          days: 6,
        },
      }),
    });
    assert.equal(apCreateRes.status, 201);
    const apCreated = await apCreateRes.json();
    const apStreetId = apCreated.street.id as string;
    const sp1 = { voiceId: apCreated.voiceId as string, secret: apCreated.ownerSecret as string };
    assert.equal(apCreated.street.approvalSummary.approvedCount, 0);
    assert.equal(apCreated.street.approvalSummary.totalSpeakers, 1);

    const apAdd2 = await (
      await fetch(`${base}/api/streets/${apStreetId}/voices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voice: {
            languageCode: 'hi-IN',
            transcript: 'हमारे गली में 6 दिन से पानी नहीं है।',
            en: 'No water in our street for 6 days.',
            days: 6,
            countsInPetition: true,
          },
        }),
      })
    ).json();
    const sp2 = { voiceId: apAdd2.voiceId as string, secret: apAdd2.ownerSecret as string };

    const apAdd3 = await (
      await fetch(`${base}/api/streets/${apStreetId}/voices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voice: {
            languageCode: 'te-IN',
            transcript: 'మా వీధిలో 6 రోజులుగా నీరు రాలేదు.',
            en: 'No water on our street for 6 days.',
            days: 6,
            countsInPetition: true,
          },
        }),
      })
    ).json();
    const sp3 = { voiceId: apAdd3.voiceId as string, secret: apAdd3.ownerSecret as string };
    assert.equal(apAdd3.street.approvalSummary.totalSpeakers, 3);
    assert.equal(apAdd3.street.approvalSummary.approvedCount, 0);

    // Speaker 1 approves (wrong secret must return 403)
    const badApRes = await fetch(`${base}/api/streets/${apStreetId}/petition/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-owner-secret': 'bad-secret' },
      body: JSON.stringify({ voiceId: sp1.voiceId }),
    });
    assert.equal(badApRes.status, 403);

    const okAp1 = await (
      await fetch(`${base}/api/streets/${apStreetId}/petition/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-owner-secret': sp1.secret },
        body: JSON.stringify({ voiceId: sp1.voiceId }),
      })
    ).json();
    assert.equal(okAp1.street.approvalSummary.approvedCount, 1);
    assert.equal(okAp1.street.approvalSummary.totalSpeakers, 3);

    // Speaker 2 answers by voice -> Prism returns 'approve'
    mockState.sttTranscript = 'हाँ, यह सही है।';
    mockState.sttLang = 'hi-IN';
    mockState.prismApprovalDecision = 'approve';
    const judgeAp = await (
      await fetch(`${base}/api/streets/${apStreetId}/petition/judge-approval`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audioBase64: wavB64, languageCode: 'hi-IN' }),
      })
    ).json();
    assert.equal(judgeAp.decision, 'approve');

    const okAp2 = await (
      await fetch(`${base}/api/streets/${apStreetId}/petition/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-owner-secret': sp2.secret },
        body: JSON.stringify({ voiceId: sp2.voiceId }),
      })
    ).json();
    assert.equal(okAp2.street.approvalSummary.approvedCount, 2);
    assert.equal(okAp2.street.approvalSummary.totalSpeakers, 3);
    assert.equal(okAp2.street.approvalSummary.allApproved, false);

    // Speaker 3 objects -> letter is rewritten & ALL approvals reset to 0 of 3!
    mockState.sttTranscript = 'Please also mention that the hand pump is broken.';
    mockState.sttLang = 'en-IN';
    const objRes = await fetch(`${base}/api/streets/${apStreetId}/petition/object`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-owner-secret': sp3.secret },
      body: JSON.stringify({
        voiceId: sp3.voiceId,
        audioBase64: wavB64,
        languageCode: 'en-IN',
      }),
    });
    assert.equal(objRes.status, 200);
    const objData = await objRes.json();
    assert.equal(
      objData.street.approvalSummary.approvedCount,
      0,
      'Objection rewrite MUST reset all speaker approvals to 0'
    );
    assert.equal(objData.street.approvalSummary.totalSpeakers, 3);
    assert.ok(Array.isArray(objData.street.petition.correctionNotes));
    assert.equal(objData.street.petition.correctionNotes.length, 1);
    console.log('PASS 13: Speaker approval counts (2 of 3), Prism spoken judge, and objection rewrite resetting all approvals');

    // 14. DIFFERENT PROBLEM CARRY-OVER, DISPUTED REPAIR + REMINDER LETTER COUNTS, AND 4 DISTINCT SARVAM ERROR STATES
    // 14a. Carried excluded voice text -> /api/voice/understand-text without re-speaking
    mockState.prismProblem = 'street_light_power';
    const carriedRes = await fetch(`${base}/api/voice/understand-text`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        languageCode: 'ta-IN',
        transcript: 'தெருவிளக்கு எரியவில்லை.',
        en: 'The street light is not working.',
        days: 4,
        stateCode: 'TN',
        streetName: 'Nehru Street',
        townName: 'Madurai',
      }),
    });
    assert.equal(carriedRes.status, 200);
    const carriedData = await carriedRes.json();
    assert.equal(carriedData.needsRetry, false);
    assert.equal(carriedData.problemType, 'street_light_power');
    assert.equal(carriedData.days, 4);

    // 14b. Disputed repair: 1 fixed + 2 not_fixed -> disputed=true, reminder letter includes counts even without handedIn
    await fetch(`${base}/api/streets/${apStreetId}/followups`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        followup: { languageCode: 'ta-IN', transcript: 'தண்ணீர் வந்தது.', en: 'Water came.', choice: 'fixed' },
      }),
    });
    await fetch(`${base}/api/streets/${apStreetId}/followups`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        followup: { languageCode: 'hi-IN', transcript: 'पानी नहीं आया।', en: 'Still no water.', choice: 'not_fixed' },
      }),
    });
    const fuDisputed = await (
      await fetch(`${base}/api/streets/${apStreetId}/followups`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          followup: { languageCode: 'te-IN', transcript: 'నీరు రాలేదు.', en: 'Not fixed at all.', choice: 'not_fixed' },
        }),
      })
    ).json();
    assert.equal(fuDisputed.street.followupSummary.disputed, true);
    assert.equal(fuDisputed.street.followupSummary.fixedCount, 1);
    assert.equal(fuDisputed.street.followupSummary.notFixedCount, 2);

    const disputedRemRes = await fetch(`${base}/api/streets/${apStreetId}/reminder-letter`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    assert.equal(disputedRemRes.status, 200);
    const disputedRem = await disputedRemRes.json();
    assert.ok(disputedRem.reminderLetter.bodyEn.includes('1 fixed'));
    assert.ok(disputedRem.reminderLetter.bodyEn.includes('2 not fixed'));

    // 14c. Verify all 4 distinct Sarvam error states: no_key, key_rejected, sarvam_busy, cannot_reach_sarvam
    const prevKey = process.env.SARVAM_API_KEY;
    delete process.env.SARVAM_API_KEY;
    const noKeyRes = await fetch(`${base}/api/voice/understand`, {
      method: 'POST',
      headers: { 'Content-Type': 'audio/wav', 'x-voice-mode': 'first', 'x-language-code': 'en-IN' },
      body: makeMinimalWav(),
    });
    assert.equal(noKeyRes.status, 503);
    assert.equal((await noKeyRes.json()).error.code, 'no_key');

    process.env.SARVAM_API_KEY = prevKey;
    mockState.forcedSarvamFailure = '403';
    const keyRejRes = await fetch(`${base}/api/voice/understand`, {
      method: 'POST',
      headers: { 'Content-Type': 'audio/wav', 'x-voice-mode': 'first', 'x-language-code': 'en-IN' },
      body: makeMinimalWav(),
    });
    assert.equal(keyRejRes.status, 502);
    assert.equal((await keyRejRes.json()).error.code, 'key_rejected');

    mockState.forcedSarvamFailure = '429';
    const busyRes = await fetch(`${base}/api/voice/understand`, {
      method: 'POST',
      headers: { 'Content-Type': 'audio/wav', 'x-voice-mode': 'first', 'x-language-code': 'en-IN' },
      body: makeMinimalWav(),
    });
    assert.equal(busyRes.status, 503);
    assert.equal((await busyRes.json()).error.code, 'sarvam_busy');

    mockState.forcedSarvamFailure = 'network';
    const netRes = await fetch(`${base}/api/voice/understand`, {
      method: 'POST',
      headers: { 'Content-Type': 'audio/wav', 'x-voice-mode': 'first', 'x-language-code': 'en-IN' },
      body: makeMinimalWav(),
    });
    assert.equal(netRes.status, 502);
    assert.equal((await netRes.json()).error.code, 'cannot_reach_sarvam');
    mockState.forcedSarvamFailure = null;
    console.log('PASS 14: Separate petition carry-over, disputed repair reminder counts, and all 4 Sarvam error states');

    // 15. PETITION GUARD RULES (WORDS, INDIAN DIGITS, RANGES, 60-180 WORDS, RETRY REASON), TRANSLATION RETRY, PRISM PHRASING, AND RESTART PERSISTENCE
    // 15a. Attempt 2 received the exact rejection reason (2029) from attempt 1
    assert.ok(mockState.petitionMessagesSeen.length >= 2);
    const attempt2Messages = mockState.petitionMessagesSeen[1];
    assert.ok(
      attempt2Messages.some((m) => m.content.includes('2029') && m.content.includes('rejected')),
      '105B second attempt must receive attempt-1 rejection reason'
    );

    // 15b. Direct guard tests: English words, Indian digits, ranges, 60-180 words
    const guardAllowed = buildAllowedNumbersSet(
      'Temple Street',
      'Madurai',
      [
        { transcript: 'எங்க தெருவுல ௯ நாளா தண்ணி வரல.', en: 'No water for nine days.', days: 9 },
        { transcript: 'नल में ८ दिन से पानी नहीं आया।', en: 'No water for eight days.', days: 8 },
      ],
      { peopleCount: 2, languageCount: 2, daysMin: 8, daysMax: 9, languages: ['ta-IN', 'hi-IN'] }
    );
    assert.ok(guardAllowed.has(2) && guardAllowed.has(8) && guardAllowed.has(9));

    const validRangeAndWordsDraft =
      'We live on Temple Street in Madurai and are writing together as two residents speaking two languages about our drinking water supply. ' +
      'Tap water has not reached our homes for 8 to 9 days, and families are facing daily hardship for drinking, cooking, and basic household needs across the street. ' +
      'Residents say the supply interruption has continued for eight or nine days without relief, affecting households every morning and evening. ' +
      'We kindly request the District Collector to inspect the drinking water line on Temple Street and restore regular water supply promptly.';
    const okGuard = validatePetitionDraft(validRangeAndWordsDraft, guardAllowed);
    assert.equal(okGuard.ok, true, `Expected valid range/word draft to pass, got: ${okGuard.logSummary}`);

    const badNumberDraft = validRangeAndWordsDraft.replace('promptly.', 'within twenty days.');
    const badNumCheck = validatePetitionDraft(badNumberDraft, guardAllowed);
    assert.equal(badNumCheck.ok, false);
    assert.deepEqual(badNumCheck.unauthorizedNumbers, [20]);
    assert.ok(badNumCheck.logSummary?.includes('unauthorized_numbers=[20]'));

    const tooShortCheck = validatePetitionDraft('We have no water for 8 to 9 days on Temple Street.', guardAllowed);
    assert.equal(tooShortCheck.ok, false);
    assert.ok(tooShortCheck.logSummary?.includes('word_count='));

    const indianDigitTranslated =
      'மதுரை கோவில் தெருவில் வசிக்கிறோம். ௨ மொழிகள் பேசும் ௨ குடியிருப்பாளர்கள் ௮ முதல் ௯ நாட்களாக குடிநீர் வரவில்லை என்று தெரிவிக்கிறோம். ' +
      'தினமும் குடும்பங்கள் சமையல், குடிநீர் மற்றும் அன்றாட தேவைகளுக்கு மிகவும் சிரமப்படுகின்றனர். மாவட்ட ஆட்சியர் குடிநீர் குழாயை ஆய்வு செய்து உடனடியாக தண்ணீர் விநியோகத்தை சரிசெய்யுமாறு தாழ்மையுடன் கேட்டுக்கொள்கிறோம்.';
    assert.equal(validateTranslatedPetition(indianDigitTranslated, guardAllowed, 70).ok, true);
    assert.equal(
      validateTranslatedPetition(indianDigitTranslated + ' பிரிவு ௫௫.', guardAllowed, 70).ok,
      false,
      'Unauthorized Indian-script number 55 in translation must be rejected'
    );

    // 15c. Translation-only failure retries translation once before falling back to plain template
    mockState.corruptPetitionTranslationOnce = true;
    const trBefore = mockState.translateCallCount;
    const restartCreateRes = await fetch(`${base}/api/streets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stateCode: 'TN',
        petitionLanguageCode: 'ta-IN',
        streetName: 'Restart Test Street',
        townName: 'Madurai',
        problemType: 'drinking_water',
        voice: {
          languageCode: 'ta-IN',
          transcript: 'எங்க தெருவுல ஆறு நாளா தண்ணி வரல.',
          en: 'No drinking water in our street for six days.',
          days: 6,
        },
      }),
    });
    assert.equal(restartCreateRes.status, 201);
    const restartCreated = await restartCreateRes.json();
    assert.equal(
      restartCreated.street.petition.usedFallbackTemplate,
      false,
      'Second translation attempt should succeed without falling back to plain template'
    );
    assert.ok(
      mockState.translateCallCount >= trBefore + 2,
      'Corrupted first translation must trigger a retry'
    );

    // 15d. Simulated server restart: reload store from disk, then join a 2nd voice and check Prism payload + approval with pre-restart ownerSecret
    await reloadStreetStoreFromDisk();
    const afterRestartGet = await fetch(`${base}/api/streets/${restartCreated.street.id}`);
    assert.equal(afterRestartGet.status, 200);

    mockState.sttTranscript = 'తొమ్మిది రోజులుగా నీళ్ళు రావడం లేదు.';
    mockState.sttLang = 'te-IN';
    mockState.chatEn = 'Water has not come for nine days.';
    mockState.chatDays = 9;
    mockState.prismSameProblemNoul = 0.86;
    const joinAfterRestartRes = await fetch(`${base}/api/voice/understand`, {
      method: 'POST',
      headers: {
        'Content-Type': 'audio/wav',
        'x-voice-mode': 'join',
        'x-language-code': 'te-IN',
        'x-street-id': restartCreated.street.id,
      },
      body: makeMinimalWav(),
    });
    assert.equal(joinAfterRestartRes.status, 200);
    const joinAfterRestart = await joinAfterRestartRes.json();
    assert.equal(joinAfterRestart.matchStatus, 'same');
    assert.ok(mockState.lastSameProblemPayload);
    assert.equal(
      mockState.lastSameProblemPayload.question,
      'Are both people reporting the same kind of problem on the same street?'
    );
    assert.ok(mockState.lastSameProblemPayload.state.includes('Drinking water'));
    assert.ok(mockState.lastSameProblemPayload.state.includes('No drinking water in our street for six days.'));
    assert.ok(mockState.lastSameProblemPayload.state.includes('Water has not come for nine days.'));

    const addAfterRestartRes = await fetch(`${base}/api/streets/${restartCreated.street.id}/voices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        voice: {
          languageCode: 'te-IN',
          transcript: joinAfterRestart.transcript,
          en: joinAfterRestart.en,
          days: joinAfterRestart.days,
          countsInPetition: true,
        },
      }),
    });
    assert.equal(addAfterRestartRes.status, 201);
    const addedAfterRestart = await addAfterRestartRes.json();
    assert.equal(addedAfterRestart.street.counts.peopleCount, 2);

    // Pre-restart speaker 1 ownerSecret must still work after disk reload
    const approveAfterRestart = await fetch(`${base}/api/streets/${restartCreated.street.id}/petition/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-owner-secret': restartCreated.ownerSecret },
      body: JSON.stringify({ voiceId: restartCreated.voiceId }),
    });
    assert.equal(approveAfterRestart.status, 200);
    const approvedData = await approveAfterRestart.json();
    assert.equal(approvedData.street.approvalSummary.approvedCount, 1);
    console.log('PASS 15: Petition guard (words/Indian digits/ranges/60-180/retry reason), translation retry, Prism same_problem payload, and server restart persistence');

    console.log('\nALL 15 END-TO-END MOCKED JOURNEY SUITES PASSED.');
  } finally {
    server.close();
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = originalKey;
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
