import { useState } from 'react';
import { Calendar, Check, Copy, FileText } from 'lucide-react';
import {
  formatTemplate,
  getTodayDateStringIST,
  isRtlLanguage,
  LANGUAGE_BY_CODE,
  type LanguageCode,
  type PublicStreetView,
} from '../../shared/constants.ts';
import type { UIStrings } from '../../shared/uiStrings.ts';
import {
  generateReminderLetter,
  getErrorText,
  recordHandedIn,
} from '../lib/api.ts';
import { HighlightedSentences, LetterListenBar, ListenButton } from './SpeechControls.tsx';

interface HandedInSectionProps {
  uiLang: LanguageCode;
  strings: UIStrings;
  street: PublicStreetView;
  onStreetUpdated: (street: PublicStreetView) => void;
}

export function HandedInSection({
  uiLang,
  strings,
  street,
  onStreetUpdated,
}: HandedInSectionProps) {
  const todayMax = getTodayDateStringIST();

  const [editing, setEditing] = useState(false);
  const [dateValue, setDateValue] = useState(street.handedIn?.date ?? todayMax);
  const [receiptValue, setReceiptValue] = useState(street.handedIn?.receiptNumber ?? '');
  const [saving, setSaving] = useState(false);
  const [writingReminder, setWritingReminder] = useState(false);
  const [showReminderEnglish, setShowReminderEnglish] = useState(false);
  const [copiedReminder, setCopiedReminder] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (street.isSample) {
    return null;
  }

  const handleSaveHandedIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dateValue) return;
    setSaving(true);
    setError(null);
    try {
      const res = await recordHandedIn(street.id, dateValue, receiptValue.trim() || undefined);
      onStreetUpdated(res.street);
      setEditing(false);
    } catch (err) {
      setError(getErrorText(err, uiLang, strings));
    } finally {
      setSaving(false);
    }
  };

  const handleWriteReminder = async () => {
    setWritingReminder(true);
    setError(null);
    try {
      const res = await generateReminderLetter(street.id);
      onStreetUpdated(res.street);
      setShowReminderEnglish(false);
    } catch (err) {
      setError(getErrorText(err, uiLang, strings));
    } finally {
      setWritingReminder(false);
    }
  };

  const handleCopyReminder = async () => {
    if (!street.reminderLetter) return;
    const text = showReminderEnglish
      ? street.reminderLetter.bodyEn
      : street.reminderLetter.bodyLocal;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedReminder(true);
      window.setTimeout(() => setCopiedReminder(false), 2500);
    } catch {
      setCopiedReminder(false);
    }
  };

  const petitionLangCode = street.petitionLanguageCode ?? street.petition.languageCode;
  const petitionLangInfo = LANGUAGE_BY_CODE[petitionLangCode];
  const daysSince = street.daysSinceHandedIn ?? 0;

  const reminderIsEnglish =
    showReminderEnglish || Boolean(street.reminderLetter?.usedEnglishFallback);
  const reminderRtl =
    !reminderIsEnglish &&
    street.reminderLetter &&
    isRtlLanguage(street.reminderLetter.languageCode, street.reminderLetter.bodyLocal);

  const activeReminderText = street.reminderLetter
    ? showReminderEnglish
      ? street.reminderLetter.bodyEn
      : street.reminderLetter.bodyLocal
    : '';
  const activeReminderLang: LanguageCode = street.reminderLetter
    ? reminderIsEnglish
      ? 'en-IN'
      : street.reminderLetter.languageCode
    : uiLang;
  const reminderSourceId = `handedin-reminder-${street.id}-${showReminderEnglish ? 'en' : 'local'}`;

  return (
    <section className="bg-[#FFFEFA] border border-[#D5DED6] rounded-[18px] p-5 sm:p-6 space-y-5 no-print">
      {!street.handedIn && !editing && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setDateValue(todayMax);
              setReceiptValue('');
              setError(null);
              setEditing(true);
            }}
            className="w-full sm:w-auto min-h-[56px] px-6 py-3 rounded-xl border border-[#1D3A36] bg-[#EEF1EC] text-[#1D3A36] font-bold text-lg flex items-center justify-center gap-2 hover:bg-[#e2e7df] transition-colors cursor-pointer"
          >
            <Calendar className="w-5 h-5 shrink-0" />
            <span>{strings.handedInButton}</span>
          </button>
          <ListenButton
            sourceId={`handedin-cta-${street.id}`}
            text={strings.handedInButton}
            languageCode={uiLang}
            sourceLanguageCode={uiLang}
            strings={strings}
            variant="subtle"
          />
        </div>
      )}

      {street.handedIn && !editing && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="text-2xl sm:text-3xl font-bold text-[#1D3A36] tabular-nums leading-tight break-words">
                {formatTemplate(strings.daysSinceHandedInLine, { n: daysSince })}
              </p>
              <p className="text-base text-[#49635B] tabular-nums">
                {strings.handedInOnLabel}:{' '}
                <strong className="text-[#1D3A36]">{street.handedIn.date}</strong>
                {street.handedIn.receiptNumber ? (
                  <>
                    {' · '}
                    {strings.receiptLabel}:{' '}
                    <strong className="text-[#1D3A36]">{street.handedIn.receiptNumber}</strong>
                  </>
                ) : null}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <ListenButton
                sourceId={`handedin-status-${street.id}`}
                text={`${formatTemplate(strings.daysSinceHandedInLine, { n: daysSince })}. ${
                  strings.handedInOnLabel
                }: ${street.handedIn.date}.${
                  street.handedIn.receiptNumber
                    ? ` ${strings.receiptLabel}: ${street.handedIn.receiptNumber}.`
                    : ''
                }`}
                languageCode={uiLang}
                sourceLanguageCode={uiLang}
                strings={strings}
                variant="subtle"
              />
              <button
                type="button"
                onClick={() => {
                  setDateValue(street.handedIn?.date ?? todayMax);
                  setReceiptValue(street.handedIn?.receiptNumber ?? '');
                  setError(null);
                  setEditing(true);
                }}
                className="min-h-[48px] px-4 py-2 text-base font-bold text-[#1D3A36] underline cursor-pointer shrink-0"
              >
                {strings.updateHandedIn}
              </button>
            </div>
          </div>

          <button
            type="button"
            disabled={writingReminder}
            onClick={() => void handleWriteReminder()}
            className="w-full sm:w-auto min-h-[56px] px-6 py-3 rounded-xl bg-[#F2B632] text-[#1D3A36] font-bold text-lg flex items-center justify-center gap-2 hover:bg-[#e5a824] transition-colors cursor-pointer disabled:opacity-60"
          >
            <FileText className="w-5 h-5 shrink-0" />
            <span>{writingReminder ? strings.writingReminder : strings.writeReminderLetter}</span>
          </button>
        </div>
      )}

      {editing && (
        <form onSubmit={(e) => void handleSaveHandedIn(e)} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xl font-bold text-[#1D3A36]">{strings.handedInButton}</h3>
            <ListenButton
              sourceId={`handedin-form-help-${street.id}`}
              text={`${strings.handedInButton}. ${strings.handedInDateLabel}. ${strings.receiptNumberLabel}.`}
              languageCode={uiLang}
              sourceLanguageCode={uiLang}
              strings={strings}
              variant="subtle"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="handed-in-date"
                className="block text-base font-semibold text-[#1D3A36]"
              >
                {strings.handedInDateLabel}
              </label>
              <input
                id="handed-in-date"
                type="date"
                required
                max={todayMax}
                value={dateValue}
                onChange={(e) => setDateValue(e.target.value)}
                className="w-full min-h-[56px] px-4 py-3 rounded-xl border border-[#D5DED6] bg-[#EEF1EC] text-[#1D3A36] text-lg tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="handed-in-receipt"
                className="block text-base font-semibold text-[#1D3A36]"
              >
                {strings.receiptNumberLabel}
              </label>
              <input
                id="handed-in-receipt"
                type="text"
                maxLength={40}
                value={receiptValue}
                onChange={(e) => setReceiptValue(e.target.value)}
                placeholder={strings.receiptNumberPlaceholder}
                className="w-full min-h-[56px] px-4 py-3 rounded-xl border border-[#D5DED6] bg-[#EEF1EC] text-[#1D3A36] text-lg placeholder:text-[#49635B]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[56px] px-6 py-3 rounded-xl bg-[#1D3A36] text-[#FFFEFA] font-bold text-lg hover:bg-[#152c29] cursor-pointer disabled:opacity-60 focus-on-dark"
            >
              {saving ? strings.savingHandedIn : strings.saveHandedIn}
            </button>

            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setError(null);
              }}
              className="min-h-[56px] px-5 py-3 rounded-xl border border-[#D5DED6] bg-[#FFFEFA] text-[#1D3A36] font-semibold text-lg hover:bg-[#EEF1EC] cursor-pointer"
            >
              {strings.cancel}
            </button>
          </div>
        </form>
      )}

      {error && (
        <p role="alert" className="text-base font-semibold text-[#B83232]">
          {error}
        </p>
      )}

      {street.reminderLetter && (
        <div className="pt-4 border-t border-[#D5DED6] space-y-4">
          <div className="space-y-1">
            <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#49635B]">
              {strings.draftLabel} · {strings.draftNotice}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xl font-bold text-[#1D3A36]">{strings.reminderLetterHeading}</h3>
              {street.reminderLetter.usedEnglishFallback && (
                <p className="text-sm text-[#49635B]">{strings.reminderEnglishFallbackNote}</p>
              )}
            </div>
          </div>

          {/* Full-width Listen bar ABOVE the draft reminder letter */}
          <LetterListenBar
            sourceId={reminderSourceId}
            text={activeReminderText}
            sourceLanguageCode={activeReminderLang}
            defaultLanguageCode={uiLang}
            strings={strings}
            label={strings.reminderLetterHeading}
          />

          <div
            dir={reminderRtl ? 'rtl' : 'ltr'}
            className={`p-5 rounded-[18px] bg-[#EEF1EC] border border-[#D5DED6] text-lg leading-relaxed text-[#1D3A36] ${
              reminderIsEnglish ? 'font-script-en' : petitionLangInfo.scriptClass
            }`}
          >
            <HighlightedSentences
              sourceId={reminderSourceId}
              text={activeReminderText}
              asParagraphs
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void handleCopyReminder()}
              className="min-h-[56px] px-5 py-3 rounded-xl bg-[#1D3A36] text-[#FFFEFA] font-bold text-base flex items-center gap-2 hover:bg-[#152c29] cursor-pointer focus-on-dark"
            >
              {copiedReminder ? (
                <>
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{strings.reminderCopied}</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 shrink-0" />
                  <span>{strings.copyReminder}</span>
                </>
              )}
            </button>

            {!street.reminderLetter.usedEnglishFallback &&
              street.reminderLetter.languageCode !== 'en-IN' && (
                <button
                  type="button"
                  onClick={() => setShowReminderEnglish((prev) => !prev)}
                  className="min-h-[56px] px-5 py-3 rounded-xl border border-[#1D3A36] bg-[#FFFEFA] text-[#1D3A36] font-semibold text-base hover:bg-[#EEF1EC] cursor-pointer"
                >
                  {showReminderEnglish ? strings.viewInPetitionLang : strings.viewInEnglish}
                </button>
              )}
          </div>
        </div>
      )}
    </section>
  );
}
