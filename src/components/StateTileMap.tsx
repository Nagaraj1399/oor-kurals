import {
  LANGUAGE_BY_CODE,
  STATE_BY_CODE,
  STATES,
  type LanguageCode,
  type StateCode,
  type StreetSummary,
} from '../../shared/constants.ts';
import type { UIStrings } from '../../shared/uiStrings.ts';
import { getProblemLabel, getStateDisplayName } from '../lib/i18n.ts';
import { ListenButton } from './SpeechControls.tsx';

// Static Tailwind grid placement classes (no inline styles) for the 8x8 positional India tile grid
const COL_START_CLASS: Record<number, string> = {
  1: 'col-start-1',
  2: 'col-start-2',
  3: 'col-start-3',
  4: 'col-start-4',
  5: 'col-start-5',
  6: 'col-start-6',
  7: 'col-start-7',
  8: 'col-start-8',
};

const ROW_START_CLASS: Record<number, string> = {
  1: 'row-start-1',
  2: 'row-start-2',
  3: 'row-start-3',
  4: 'row-start-4',
  5: 'row-start-5',
  6: 'row-start-6',
  7: 'row-start-7',
  8: 'row-start-8',
};

interface StateTileMapProps {
  uiLang: LanguageCode;
  strings: UIStrings;
  stateCounts: Record<StateCode, number>;
  streets: StreetSummary[];
  selectedState: StateCode | null;
  onSelectState: (code: StateCode | null) => void;
  onOpenStreet: (id: string) => void;
  onStartInState: (code: StateCode) => void;
}

export function StateTileMap({
  uiLang,
  strings,
  stateCounts,
  streets,
  selectedState,
  onSelectState,
  onOpenStreet,
  onStartInState,
}: StateTileMapProps) {
  const filteredStreets = selectedState
    ? streets.filter((s) => s.stateCode === selectedState)
    : [];

  const selectedInfo = selectedState ? STATE_BY_CODE[selectedState] : null;
  const selectedLangInfo = selectedInfo
    ? LANGUAGE_BY_CODE[selectedInfo.suggestedPetitionLang]
    : null;

  return (
    <section id="states" className="space-y-6 min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#1D3A36] break-words">
            {strings.statesSectionTitle}
          </h2>
          <p className="text-base text-[#49635B]">{strings.statesSectionSub}</p>
        </div>
        <ListenButton
          sourceId="home-states-section"
          text={`${strings.statesSectionTitle}. ${strings.statesSectionSub} ${strings.tapTileHint}`}
          languageCode={uiLang}
          sourceLanguageCode={uiLang}
          strings={strings}
          variant="paper"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* 8x8 positional grid of all 36 equal small rounded tiles (28 states + 8 UTs) */}
        <div className="lg:col-span-7 min-w-0">
          <div
            dir="ltr"
            aria-label={strings.statesSectionTitle}
            className="grid grid-cols-8 grid-rows-8 gap-1 sm:gap-2 max-w-[540px]"
          >
            {STATES.map((info) => {
              const count = stateCounts[info.code] ?? 0;
              const lit = count > 0;
              const isSelected = selectedState === info.code;
              const displayName = getStateDisplayName(info.code, uiLang);
              const unit = count === 1 ? strings.streetUnitOne : strings.streetsUnit;

              return (
                <button
                  key={info.code}
                  type="button"
                  onClick={() => onSelectState(isSelected ? null : info.code)}
                  title={`${displayName}: ${count} ${unit}`}
                  aria-label={`${displayName}: ${count} ${unit}`}
                  aria-pressed={isSelected}
                  className={`${COL_START_CLASS[info.gridCol]} ${ROW_START_CLASS[info.gridRow]} aspect-square min-w-0 rounded-lg sm:rounded-xl border flex flex-col items-center justify-center p-0.5 sm:p-1 transition-colors cursor-pointer select-none ${
                    lit
                      ? isSelected
                        ? 'bg-[#1D3A36] text-[#FFFEFA] border-[#F2B632] ring-2 ring-[#F2B632] focus-on-dark'
                        : 'bg-[#1D3A36] text-[#FFFEFA] border-[#1D3A36] focus-on-dark'
                      : isSelected
                      ? 'bg-[#FFFEFA] text-[#1D3A36] border-[#1D3A36] ring-2 ring-[#1D3A36]'
                      : 'bg-[#FFFEFA] text-[#1D3A36] border-[#D5DED6] hover:border-[#1D3A36]'
                  }`}
                >
                  <span className="text-[11px] sm:text-sm font-bold leading-none tracking-tight font-script-en">
                    {info.code}
                  </span>
                  <span
                    className={`text-[10px] sm:text-xs font-bold tabular-nums leading-none mt-0.5 ${
                      lit ? 'text-[#F2B632]' : 'text-[#49635B]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-sm text-[#49635B] mt-3">{strings.tapTileHint}</p>
        </div>

        {/* Selected state/UT detail card */}
        <div className="lg:col-span-5 min-w-0">
          {selectedState && selectedInfo && selectedLangInfo ? (
            <div className="bg-[#FFFEFA] border border-[#D5DED6] rounded-[18px] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#49635B]">
                    {selectedInfo.code} ·{' '}
                    {selectedInfo.kind === 'ut'
                      ? strings.unionTerritoriesLabel
                      : strings.statesLabel}
                  </p>
                  <h3 className="text-xl font-bold text-[#1D3A36] break-words">
                    {getStateDisplayName(selectedState, uiLang)}
                  </h3>
                  <p className="text-sm text-[#49635B]">
                    {strings.petitionIn}:{' '}
                    <strong className={`text-[#1D3A36] ${selectedLangInfo.scriptClass}`}>
                      {selectedLangInfo.native}
                    </strong>{' '}
                    <span className="text-xs">({selectedLangInfo.en})</span>
                  </p>
                </div>
                <ListenButton
                  sourceId={`state-detail-${selectedState}`}
                  text={`${getStateDisplayName(selectedState, uiLang)}. ${strings.petitionIn}: ${
                    selectedLangInfo.en
                  }. ${filteredStreets.length} ${
                    filteredStreets.length === 1 ? strings.streetUnitOne : strings.streetsUnit
                  }.`}
                  languageCode={uiLang}
                  sourceLanguageCode={uiLang}
                  strings={strings}
                  variant="subtle"
                />
              </div>

              <button
                type="button"
                onClick={() => onStartInState(selectedState)}
                className="w-full min-h-[56px] px-5 py-2.5 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-base hover:bg-[#e5a824] transition-colors cursor-pointer"
              >
                {strings.startInThisState}
              </button>

              <div className="pt-3 border-t border-[#E3E8E2] space-y-2">
                <p className="text-sm font-semibold text-[#49635B]">
                  {strings.recentStreetsTitle}
                </p>
                {filteredStreets.length === 0 ? (
                  <p className="text-base text-[#49635B]">{strings.noRealStreetsYet}</p>
                ) : (
                  <div className="divide-y divide-[#E3E8E2]">
                    {filteredStreets.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => onOpenStreet(st.id)}
                        className="w-full min-h-[64px] py-3 text-start flex flex-wrap items-center justify-between gap-2 hover:bg-[#EEF1EC] px-3 -mx-3 rounded-xl transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-lg font-bold text-[#1D3A36] break-words">
                            {st.streetName}, {st.townName}
                          </p>
                          <p className="text-sm text-[#49635B]">
                            {getProblemLabel(st.problemType, strings)}
                          </p>
                        </div>
                        <p className="text-sm font-semibold text-[#1D3A36] tabular-nums shrink-0">
                          {st.counts.peopleCount} {strings.peopleLabel} · {st.counts.languageCount}{' '}
                          {strings.languagesLabel}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-[#FFFEFA] border border-[#D5DED6] rounded-[18px] p-5 sm:p-6 space-y-2 text-[#49635B]">
              <p className="text-base font-bold text-[#1D3A36]">{strings.statesSectionTitle}</p>
              <p className="text-sm leading-relaxed">{strings.tapTileHint}</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
