import { useCallback, useEffect, useMemo, useState } from 'react';
import { Globe, Phone, WifiOff } from 'lucide-react';
import {
  isRtlLanguage,
  LANGUAGE_BY_CODE,
  STATES,
  type LanguageCode,
  type StateCode,
  type StreetSummary,
} from '../shared/constants.ts';
import { SAMPLE_STREET_ID } from '../shared/sampleStreet.ts';
import { UI_STRINGS_EN, UI_STRINGS_TA, type UIStrings } from '../shared/uiStrings.ts';
import { FraudFlow } from './components/FraudFlow.tsx';
import { HomePage, type CarriedHomeVoice } from './components/HomePage.tsx';
import { LanguagePickerModal } from './components/LanguagePickerModal.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { GlobalAudioPlayerBar, ListenButton } from './components/SpeechControls.tsx';
import { StartStreetFlow } from './components/StartStreetFlow.tsx';
import { StreetPage } from './components/StreetPage.tsx';
import { UnsafePlaceFlow } from './components/UnsafePlaceFlow.tsx';
import { fetchStats, fetchStatus, fetchUiStrings } from './lib/api.ts';
import { ensureFontForLanguage } from './lib/fonts.ts';
import { readSavedUiLang, saveUiLang } from './lib/i18n.ts';
import { useOnlineStatus } from './lib/pwa.ts';
import { SpeechProvider, useSpeech } from './lib/speechContext.tsx';

type Route =
  | { view: 'home' }
  | {
      view: 'new';
      stateCode?: StateCode | null;
      streetName?: string;
      townName?: string;
    }
  | { view: 'street'; id: string; autoPlay?: boolean }
  | { view: 'unsafe'; placeId: string | null }
  | { view: 'fraud' };

function parseHashRoute(hash: string): Route {
  const clean = hash.replace(/^#/, '');
  const streetMatch = clean.match(/^\/s\/([a-zA-Z0-9_-]+)/);
  if (streetMatch) {
    return { view: 'street', id: streetMatch[1] };
  }
  const unsafeMatch = clean.match(/^\/u\/([a-zA-Z0-9_-]+)/);
  if (unsafeMatch) {
    return { view: 'unsafe', placeId: unsafeMatch[1] };
  }
  if (clean.startsWith('/unsafe')) {
    return { view: 'unsafe', placeId: null };
  }
  if (clean.startsWith('/fraud')) {
    return { view: 'fraud' };
  }
  if (clean.startsWith('/new')) {
    return { view: 'new' };
  }
  return { view: 'home' };
}

const EMPTY_COUNTS: Record<StateCode, number> = Object.fromEntries(
  STATES.map((s) => [s.code, 0])
) as Record<StateCode, number>;

interface AppShellProps {
  uiLang: LanguageCode;
  setUiLang: (lang: LanguageCode) => void;
  strings: UIStrings;
  uiTranslationSource: 'handwritten' | 'sarvam' | 'english_fallback';
  loadingLang: boolean;
  pickerOpen: boolean;
  setPickerOpen: (open: boolean) => void;
  isOnline: boolean;
}

function AppShell({
  uiLang,
  setUiLang,
  strings,
  uiTranslationSource,
  loadingLang,
  pickerOpen,
  setPickerOpen,
  isOnline,
}: AppShellProps) {
  const speech = useSpeech();
  const [route, setRoute] = useState<Route>(() => parseHashRoute(window.location.hash));
  const [carriedVoice, setCarriedVoice] = useState<CarriedHomeVoice | null>(null);
  const [liveVoiceReady, setLiveVoiceReady] = useState(false);
  const [stateCounts, setStateCounts] = useState<Record<StateCode, number>>(EMPTY_COUNTS);
  const [streets, setStreets] = useState<StreetSummary[]>([]);
  const [selectedState, setSelectedState] = useState<StateCode | null>(null);

  const routeKey =
    route.view === 'street'
      ? `street-${route.id}`
      : route.view === 'unsafe'
      ? `unsafe-${route.placeId ?? 'new'}`
      : route.view;

  // Cancel any in-flight or active playback whenever the user navigates
  useEffect(() => {
    speech.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey]);

  const refreshStats = useCallback(async () => {
    try {
      const data = await fetchStats();
      setStateCounts(data.stateCounts);
      setStreets(data.streets);
    } catch {
      // Keep zero counts on transient fetch error
    }
  }, []);

  useEffect(() => {
    if (!isOnline) return;
    void fetchStatus()
      .then((s) => setLiveVoiceReady(Boolean(s.liveVoiceReady)))
      .catch(() => setLiveVoiceReady(false));
    void refreshStats();
  }, [refreshStats, isOnline]);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashRoute(window.location.hash);
      setRoute(parsed);
      if (parsed.view === 'home') {
        setCarriedVoice(null);
        void refreshStats();
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [refreshStats]);

  const navigateHome = () => {
    setCarriedVoice(null);
    window.location.hash = '/';
    setRoute({ view: 'home' });
    void refreshStats();
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const navigateNew = (
    stateCode?: StateCode,
    voice?: CarriedHomeVoice,
    placePrefill?: { streetName?: string; townName?: string }
  ) => {
    setCarriedVoice(voice ?? null);
    window.location.hash = '/new';
    setRoute({
      view: 'new',
      stateCode: stateCode ?? null,
      streetName: placePrefill?.streetName,
      townName: placePrefill?.townName,
    });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const navigateStreet = (id: string, autoPlay = false) => {
    setCarriedVoice(null);
    window.location.hash = `/s/${id}`;
    setRoute({ view: 'street', id, autoPlay });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const navigateUnsafe = (placeId: string | null = null, voice?: CarriedHomeVoice) => {
    setCarriedVoice(voice ?? null);
    window.location.hash = placeId ? `/u/${placeId}` : '/unsafe';
    setRoute({ view: 'unsafe', placeId });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const navigateFraud = (voice?: CarriedHomeVoice) => {
    setCarriedVoice(voice ?? null);
    window.location.hash = '/fraud';
    setRoute({ view: 'fraud' });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  // Meaningful, de-duplicated visible page summary for "Listen to this page" (never includes hidden fields or masked text)
  const pageReadAloudText = useMemo(() => {
    const parts: string[] = [];
    if (!isOnline) {
      parts.push(strings.offlineBannerTitle, strings.offlineBannerDetail);
    }
    if (route.view === 'home') {
      parts.push(
        `${strings.heroHeadlinePart1} ${strings.heroHeadlinePart2}`,
        strings.heroSubline,
        `${strings.speakYourProblem}. ${strings.maxSecondsNote}.`,
        `${strings.orPickPath}: ${strings.pathStreetTitle} — ${strings.pathStreetShort}`,
        `${strings.pathUnsafeTitle} — ${strings.pathUnsafeShort}`,
        `${strings.pathFraudTitle} — ${strings.pathFraudShort}`,
        `${strings.helplinesRowLabel}: 112, 181, 1930.`,
        strings.notSentNote
      );
    } else if (route.view === 'new') {
      parts.push(
        strings.startTitle,
        `${strings.step1Label}. ${strings.step2Label}. ${strings.step3Label}.`,
        strings.petitionLanguageHint,
        strings.notSentNote
      );
    } else if (route.view === 'street') {
      parts.push(
        strings.petitionHeading,
        route.id === SAMPLE_STREET_ID ? strings.sampleLabel : strings.draftNotice,
        strings.voicesCountNote,
        strings.govNote,
        strings.followupHeading
      );
    } else if (route.view === 'unsafe') {
      parts.push(
        strings.unsafeTopHelplineLine,
        strings.unsafeTitle,
        strings.unsafePrivacyNote,
        strings.unsafeNotEmergencyNote
      );
    } else if (route.view === 'fraud') {
      parts.push(
        strings.fraudUrgentTitle,
        strings.alsoCallBank,
        strings.fraudNoSaveNotice,
        strings.fraudNoRecoveryPromise,
        strings.fraudWhileYouWait
      );
    }
    return parts.filter(Boolean).join('\n');
  }, [isOnline, route, strings]);

  const activeLangInfo = LANGUAGE_BY_CODE[uiLang];
  const rootFontClass =
    uiTranslationSource === 'english_fallback' ? 'font-script-en' : activeLangInfo.scriptClass;
  const pageReadLang: LanguageCode =
    uiTranslationSource === 'english_fallback' ? 'en-IN' : uiLang;
  const playerBarOpen = speech.status !== 'idle';

  return (
    <div
      className={`min-h-screen bg-[#EEF1EC] text-[#1D3A36] flex flex-col ${rootFontClass} ${
        playerBarOpen ? 'pb-40' : ''
      }`}
    >
      {/* Compact bilingual header with always-visible Language and Listen controls */}
      <header className="border-b border-[#D5DED6] bg-[#EEF1EC] sticky top-0 z-40 no-print">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 min-h-[64px] py-2 flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand: "Oor Kural" with ஊர் குரல் beside it */}
          <button
            type="button"
            onClick={navigateHome}
            dir="ltr"
            className="min-h-[48px] flex items-baseline gap-2 text-left cursor-pointer min-w-0 shrink"
          >
            <span className="text-lg sm:text-2xl font-bold text-[#1D3A36] whitespace-nowrap font-script-en">
              Oor Kural
            </span>
            <span className="text-xs sm:text-sm font-semibold text-[#49635B] whitespace-nowrap font-script-ta">
              ஊர் குரல்
            </span>
          </button>

          {/* Desktop single-line navigation */}
          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-5 text-base font-semibold text-[#49635B]"
          >
            <button
              type="button"
              onClick={() => navigateNew()}
              className="hover:text-[#1D3A36] hover:underline whitespace-nowrap shrink-0 cursor-pointer min-h-[48px]"
            >
              {strings.pathStreetTitle}
            </button>
            <button
              type="button"
              onClick={() => navigateUnsafe(null)}
              className="hover:text-[#1D3A36] hover:underline whitespace-nowrap shrink-0 cursor-pointer min-h-[48px]"
            >
              {strings.pathUnsafeTitle}
            </button>
            <button
              type="button"
              onClick={() => navigateFraud()}
              className="hover:text-[#1D3A36] hover:underline whitespace-nowrap shrink-0 cursor-pointer min-h-[48px]"
            >
              {strings.pathFraudTitle}
            </button>
            <button
              type="button"
              onClick={() => navigateStreet(SAMPLE_STREET_ID, true)}
              className="hover:text-[#1D3A36] hover:underline whitespace-nowrap shrink-0 cursor-pointer min-h-[48px]"
            >
              {strings.navSample}
            </button>
          </nav>

          {/* PWA install + compact Language picker button */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton strings={strings} />
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              aria-label={strings.languageButton}
              className="min-h-[48px] px-3 sm:px-4 rounded-xl border border-[#D5DED6] bg-[#FFFEFA] text-[#1D3A36] hover:border-[#1D3A36] inline-flex items-center gap-1.5 sm:gap-2 text-sm sm:text-base font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="w-4 h-4 shrink-0 text-[#49635B]" />
              <span>{strings.languageButton}</span>
              <span
                className={`hidden sm:inline text-xs font-semibold text-[#49635B] ${activeLangInfo.scriptClass}`}
              >
                · {activeLangInfo.native}
              </span>
            </button>
          </div>
        </div>

        {/* Always-visible "Listen to this page" marigold bar right under the header on EVERY screen */}
        <div className="border-t border-[#D5DED6] bg-[#FFFEFA]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2">
            <ListenButton
              sourceId={`page-read-${routeKey}`}
              text={pageReadAloudText}
              languageCode={pageReadLang}
              strings={strings}
              label={strings.listenToPage}
              buttonText={strings.listenToPage}
              variant="marigold"
              ephemeral={route.view === 'fraud' || route.view === 'unsafe'}
            />

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-[#49635B]">
              {loadingLang ? (
                <span className="font-semibold text-[#1D3A36]">{strings.loadingLanguage}</span>
              ) : uiTranslationSource === 'sarvam' ? (
                <span>
                  {strings.translatedBySarvam} ({activeLangInfo.native})
                </span>
              ) : uiTranslationSource === 'english_fallback' ? (
                <span>
                  {activeLangInfo.en}: {strings.translationUnavailableNote}
                </span>
              ) : (
                <span>{strings.ttsVoicesSummary}</span>
              )}
            </div>
          </div>
        </div>

        {/* Offline banner with working phone helpline buttons (112, 181, 1930) */}
        {!isOnline && (
          <div className="border-t border-[#1D3A36] bg-[#1D3A36] text-[#FFFEFA]">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm">
              <div className="flex items-center gap-2">
                <WifiOff className="w-4 h-4 shrink-0 text-[#F2B632]" />
                <span>
                  <strong>{strings.offlineBannerTitle}</strong> {strings.offlineBannerDetail}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href="tel:112"
                  className="min-h-[48px] px-3.5 rounded-xl bg-[#B83232] text-[#FFFEFA] font-bold inline-flex items-center gap-1 focus-on-dark"
                >
                  <Phone className="w-4 h-4" />
                  <span>112</span>
                </a>
                <a
                  href="tel:181"
                  className="min-h-[48px] px-3.5 rounded-xl bg-[#B83232] text-[#FFFEFA] font-bold inline-flex items-center gap-1 focus-on-dark"
                >
                  <Phone className="w-4 h-4" />
                  <span>181</span>
                </a>
                <a
                  href="tel:1930"
                  className="min-h-[48px] px-3.5 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold inline-flex items-center gap-1 focus-on-dark"
                >
                  <Phone className="w-4 h-4" />
                  <span>1930</span>
                </a>
              </div>
            </div>
          </div>
        )}
      </header>

      <main
        className={
          route.view === 'home'
            ? 'flex-1 w-full min-w-0 pb-12'
            : 'flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 min-w-0'
        }
      >
        {route.view === 'home' && (
          <HomePage
            uiLang={uiLang}
            strings={strings}
            liveVoiceReady={liveVoiceReady}
            stateCounts={stateCounts}
            streets={streets}
            selectedState={selectedState}
            onSelectState={setSelectedState}
            onStartStreet={(code, voice) => navigateNew(code, voice)}
            onStartUnsafe={(voice) => navigateUnsafe(null, voice)}
            onStartFraud={(voice) => navigateFraud(voice)}
            onOpenSample={() => navigateStreet(SAMPLE_STREET_ID, true)}
            onOpenStreet={(id) => navigateStreet(id, false)}
          />
        )}

        {route.view === 'new' && (
          <StartStreetFlow
            uiLang={uiLang}
            strings={strings}
            liveVoiceReady={liveVoiceReady}
            initialState={route.stateCode}
            initialStreetName={route.streetName}
            initialTownName={route.townName}
            carriedVoice={carriedVoice}
            onCancel={navigateHome}
            onCreated={(id) => {
              void refreshStats();
              navigateStreet(id, true);
            }}
            onOpenSample={() => navigateStreet(SAMPLE_STREET_ID, true)}
          />
        )}

        {route.view === 'street' && (
          <StreetPage
            key={route.id}
            uiLang={uiLang}
            strings={strings}
            streetId={route.id}
            liveVoiceReady={liveVoiceReady}
            autoPlaySignature={Boolean(route.autoPlay)}
            onBackHome={navigateHome}
            onStartOwnStreet={() => navigateNew()}
            onStartSeparatePetition={(stateCode, streetName, townName, voice) =>
              navigateNew(stateCode, voice, { streetName, townName })
            }
          />
        )}

        {route.view === 'unsafe' && (
          <UnsafePlaceFlow
            key={route.placeId ?? 'new-unsafe'}
            uiLang={uiLang}
            strings={strings}
            liveVoiceReady={liveVoiceReady}
            placeId={route.placeId}
            carriedVoice={carriedVoice}
            onBackHome={navigateHome}
            onOpenPlace={(id) => navigateUnsafe(id)}
            onOpenSample={() => navigateStreet(SAMPLE_STREET_ID, true)}
          />
        )}

        {route.view === 'fraud' && (
          <FraudFlow
            uiLang={uiLang}
            strings={strings}
            liveVoiceReady={liveVoiceReady}
            carriedVoice={carriedVoice}
            onBackHome={navigateHome}
            onOpenSample={() => navigateStreet(SAMPLE_STREET_ID, true)}
          />
        )}
      </main>

      <footer className="border-t border-[#D5DED6] py-6 no-print">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-sm sm:text-base text-[#49635B]">
          <p className="font-semibold text-[#1D3A36]" dir="ltr">
            Oor Kural · <span className="font-script-ta font-medium">ஊர் குரல்</span>
          </p>
          <p className="flex-1 sm:text-end">{strings.notSentNote}</p>
        </div>
      </footer>

      <GlobalAudioPlayerBar strings={strings} />

      <LanguagePickerModal
        open={pickerOpen}
        currentLang={uiLang}
        strings={strings}
        onSelect={setUiLang}
        onClose={() => setPickerOpen(false)}
      />
    </div>
  );
}

export default function App() {
  const isOnline = useOnlineStatus();

  // English first by default; remembered via try/catch localStorage
  const [uiLang, setUiLang] = useState<LanguageCode>(() => readSavedUiLang());
  const [strings, setStrings] = useState<UIStrings>(() => {
    const initial = readSavedUiLang();
    return initial === 'ta-IN' ? UI_STRINGS_TA : UI_STRINGS_EN;
  });
  const [uiTranslationSource, setUiTranslationSource] = useState<
    'handwritten' | 'sarvam' | 'english_fallback'
  >('handwritten');
  const [loadingLang, setLoadingLang] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  // Load interface strings whenever uiLang changes
  useEffect(() => {
    let cancelled = false;
    saveUiLang(uiLang);
    ensureFontForLanguage(uiLang);

    if (uiLang === 'en-IN') {
      setStrings(UI_STRINGS_EN);
      setUiTranslationSource('handwritten');
      setLoadingLang(false);
      return;
    }

    if (uiLang === 'ta-IN') {
      setStrings(UI_STRINGS_TA);
      setUiTranslationSource('handwritten');
      setLoadingLang(false);
      return;
    }

    setLoadingLang(true);
    void fetchUiStrings(uiLang)
      .then((res) => {
        if (cancelled) return;
        // Older translation bundles lack the voice controls and hero copy.
        setStrings(uiLang === 'hi-IN' ? {
          ...res.strings,
          heroHeadline: 'कई भाषाएँ। एक आवाज़।',
          heroHeadlinePart1: 'कई भाषाएँ।',
          heroHeadlinePart2: 'एक आवाज़।',
          heroSubline: 'अपनी भाषा में बोलें। हम आपकी बात को सही शिकायत में लिखने में मदद करेंगे।',
          homeTagline: 'कई भाषाएँ। एक आवाज़। गली के लोग ही बताएँगे कि समस्या हल हुई या नहीं।',
          listenToPage: 'यह पन्ना सुनें',
          listenButton: 'सुनें',
          hearLetterInMyLanguage: 'यह पत्र अपनी भाषा में सुनें',
          playerPause: 'रोकें', playerResume: 'आगे सुनें', playerReplay: 'फिर से सुनें',
          playerSlower: 'धीरे सुनें', playerNormalSpeed: 'सामान्य गति',
          playerSpeaking: 'पढ़कर सुनाया जा रहा है',
          playerFailed: 'अभी आवाज़ नहीं चल रही। आप यहाँ लिखा हुआ पढ़ सकते हैं।',
          playerSentenceOf: 'कुल {total} में से पंक्ति {current}',
          approvedShort: '{total} में से {approved} ने सहमति दी',
          helplinesRowLabel: 'आपातकालीन हेल्पलाइन',
          ttsVoicesSummary: 'बोलने के लिए 23 भाषाएँ · सुनने के लिए 11 आवाज़ें',
          retrySpeech: 'फिर कोशिश करें',
        } : res.strings);
        setUiTranslationSource(res.source);
      })
      .catch(() => {
        if (cancelled) return;
        setStrings(UI_STRINGS_EN);
        setUiTranslationSource('english_fallback');
      })
      .finally(() => {
        if (!cancelled) setLoadingLang(false);
      });

    return () => {
      cancelled = true;
    };
  }, [uiLang]);

  // Keep <html lang> and <html dir> synchronized (RTL for ur-IN, ks-IN, and Arabic-script sd-IN)
  useEffect(() => {
    const effectiveLang = uiTranslationSource === 'english_fallback' ? 'en-IN' : uiLang;
    document.documentElement.lang = effectiveLang;
    const sampleTranslatedText = `${strings.headline} ${strings.subheadline}`;
    const rtl =
      effectiveLang !== 'en-IN' && isRtlLanguage(effectiveLang, sampleTranslatedText);
    document.documentElement.dir = rtl ? 'rtl' : 'ltr';
  }, [uiLang, uiTranslationSource, strings]);

  return (
    <SpeechProvider uiLang={uiLang} strings={strings}>
      <AppShell
        uiLang={uiLang}
        setUiLang={setUiLang}
        strings={strings}
        uiTranslationSource={uiTranslationSource}
        loadingLang={loadingLang}
        pickerOpen={pickerOpen}
        setPickerOpen={setPickerOpen}
        isOnline={isOnline}
      />
    </SpeechProvider>
  );
}
