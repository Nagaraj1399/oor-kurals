# Oor Kural (ஊர் குரல்)

**A resident says the taps have been dry for eight days. A neighbour says nine. The petition keeps both accounts.**

[Open Oor Kural](https://oor-kural.ai.studio/) · [Try the Madurai street](https://oor-kural.ai.studio/#/s/sample-madurai) · [Run locally](#how-to-run)

Nagarajan R · Solo project · Open Initiative · Sarvam Year-End Hackathon

Oor Kural turns spoken accounts into drafts that people can hear, correct and file themselves. It never calls a helpline or sends a complaint for you.

## Try three examples without signing in

Use the examples without a microphone, real personal details or a phone call. The examples use fictional data.

| Open | Try | Check the result |
| --- | --- | --- |
| I lost money to fraud | Expand **Try a sample** below the emergency contacts. | The call script keeps ₹15,000 and 10 minutes. The unknown transaction ID stays blank. |
| An unsafe place | Open the **Sample Bus Stop** example. Select **Show next confirmation** twice. | Two confirmations keep the police draft locked. Three reveal a request for lighting and patrols. |
| [Sample street](https://oor-kural.ai.studio/#/s/sample-madurai) | Compare the four included voices with the excluded streetlight report. | Listen to the water petition and check the 8–9 day range. Explore the follow-up vote. |

**Try live speech** on Home with this fictional Tamil example. Stop after the suggested path to avoid creating a report.

> எங்கள் தெருவில் மூன்று நாட்களாகக் குடிநீர் வரவில்லை. தயவுசெய்து தண்ணீர் வர ஏற்பாடு செய்யுங்கள்.

The speaker is asking to restore drinking water after three days. The app should suggest **My street**. The speaker can choose a different path.

## Language and location coverage


- **English-first** interface (`Oor Kural` with `ஊர் குரல்` beside it), remembering each visitor's language choice in `localStorage`.
- **23 input languages including English and 22 Indian languages** (`en-IN`, `hi-IN`, `bn-IN`, `ta-IN`, `te-IN`, `mr-IN`, `gu-IN`, `kn-IN`, `ml-IN`, `pa-IN`, `od-IN`, `as-IN`, `ur-IN`, `ne-IN`, `kok-IN`, `ks-IN`, `sd-IN`, `sa-IN`, `sat-IN`, `mni-IN`, `brx-IN`, `mai-IN`, `doi-IN`): English and Tamil UI strings are hand-written; the other 21 are batch-translated once on the server via Sarvam Translate (with `{n}` placeholder protection) and cached to `data/i18n/<lang>.json`.
- **All 28 states and 8 union territories** (36 total) with a suggested petition language per state/UT and an editable 23-language selector.
- **RTL & on-demand script fonts**: Right-to-left layout for `ur-IN`, `ks-IN`, and Arabic-script `sd-IN`. Rare fonts (`Noto Sans Ol Chiki`, `Noto Nastaliq Urdu`, `Noto Naskh Arabic`, `Noto Sans Meetei Mayek`) are loaded only on demand when needed.
- Code calculates report totals, language counts, reported day ranges and follow-up votes. Check the transcript and figures before approving a draft.

---

## One Home, Three Paths

On the home page, visitors see one large **"Speak your problem"** microphone button and three plain choices underneath: **My street**, **An unsafe place**, and **I lost money to fraud**. If a visitor speaks directly on the home screen, Sarvam Prism (`choice: street | unsafe_place | cyber_fraud | unclear`) suggests the matching path and asks the person to **explicitly confirm** before opening it — carrying their already-spoken voice forward so they never have to speak twice. The clearly labelled Madurai sample street and 36-tile India grid stay on the home page.

### Path 1: My street
- Neighbours on one street speak a civic issue (drinking water, road, street light/power, garbage/drainage, pension, or ration) in any of the 23 languages (or auto-detect `"unknown"`).
- **One Street, One Petition**: checks open streets in the same state/UT with the same problem type and similar place name before confirmation, letting the speaker join without re-speaking (never listing existing voices' words at that step).
- Generates one shared petition addressed to **The District Collector (or District Magistrate / Deputy Commissioner)** in the chosen petition language and English, with a flying-script reveal, Print, Share, and **Hear it in my language**.
- Supports up to 3 browser-resized, EXIF-stripped JPEG **photo enclosures** (printable on page 2; no AI inspects photos), a **days since handed in** counter + reminder letter, and voice follow-up checks.

### Path 2: An unsafe place
- For dark streets, harassment at bus stops, stalking on a route, or unsafe public areas.
- **Fixed top helpline bar before the microphone**: *"In danger now? Call 112. Women's helpline: 181."* with direct `tel:112` and `tel:181` buttons (working offline) and a clear notice that this is not an emergency service and sends nothing to the police by itself.
- **Strict privacy by design**:
  - Never asks for a name or gender, and has no photo uploads.
  - The speaker can review their own transcript and translation. Public safety summaries exclude individual statements and timestamps.
  - A joint draft for the police appears after three confirmed reports. The app counts confirmations and does not verify three distinct identities.
  - Requests street lighting, police patrols, or CCTV cameras **only if speakers asked for them**.
  - The safety draft uses a template with the location, counts and requested measures. The public draft omits individual stories. The speaker should check the original if the translation is flagged as uncertain.
  - Speakers can remove their own voice anytime using their device-local owner secret.

### Path 3: I lost money to fraud (private, one person)
- **Urgent first screen before anything else**: *"Call 1930 now. Every minute matters."* (`tel:1930`), *"Also call your bank"*, and a direct link to `https://cybercrime.gov.in`.
- **"While you wait, speak. I will put your facts in order."**: Sarvam 105B fills a strict JSON schema (`what_happened`, `amount`, `date`, `time`, `bank_or_wallet`, `transaction_id`, `fraudster_contact`, `how_contacted`), using `null` for anything not said.
- **Code number check**: every number in the extracted facts is checked against what the person actually spoke or typed; guessed numbers are cleared to `null`.
- Displays an editable checklist and asks for missing details **one at a time by voice** (at most 4 questions, all skippable, all editable by typing).
- Produces a formal fraud complaint text (in the state's language and English) and a short **"What to say to 1930"** script with Copy, Print, and Hear it.
- Do not include PINs, OTPs, passwords or full card details. Pattern checks mask recognised secrets in text. Audio goes to speech recognition before text masking is possible.
- The app processes fraud details through the server and Sarvam without writing a fraud case to its data store. Changing a fact, state or petition language clears the previous approval and draft.

### Weak or No Internet (PWA & Offline Queue)
- Installable Progressive Web App (`manifest.webmanifest`, 180/192/512/maskable icons, in-app **Install app** button) with a Workbox service worker that caches **only the app shell** (`NetworkOnly` for all `/api/*` routes — API responses are never cached).
- Offline: helpline buttons (`112`, `181`, `1930`) still place phone calls, and the microphone still records.
  - Home, Path 1, and Path 2 recordings are stored in **IndexedDB on this phone only**, marked *"Will be sent when the internet is back"* with **Delete**, and prompt *"Send it now?"* once online.
  - Path 3 (fraud) offline recordings are kept **only in the tab's memory** until the tab closes — never written to IndexedDB.
- States plainly that understanding speech requires an internet connection.

---

## How to Run

### Prerequisites
- Use Node.js 24 LTS or newer with npm. The start and test scripts run TypeScript directly.
- A Sarvam AI API key (`SARVAM_API_KEY`) for live voice and on-the-fly UI translation of the 21 non-EN/TA languages. Without a key, the labelled Madurai sample street works in full, live voice shows `"Live voice is not connected yet"`, and non-EN/TA interface languages show the English interface with a plain notice.

### Setup & Development
```bash
npm install
cp .env.example .env
# Optional: set SARVAM_API_KEY in Secrets or a local .env file
npm run dev
```
On Windows PowerShell use `Copy-Item .env.example .env` for the copy step. Keep an existing configured .env file. Set `SARVAM_API_KEY` only on the server and restart after changing it. Open [localhost:3000](http://localhost:3000).

### Production Build & Start
```bash
npm run build
NODE_ENV=production npm start
```

In Windows PowerShell run `npm run build`, then `$env:NODE_ENV="production"`, then `npm start`.

### Verify the build and the 15 mocked journey suites
```bash
npm run lint
npm test
npm run build
```

---

The tests use synthetic fixtures and mocked Sarvam responses. They cover the safety privacy threshold, unsupported claims, number checks, language fallbacks and approval resets. Try live audio separately. A correct route does not establish that the translation is accurate.

## Sarvam AI Products Used

All Sarvam AI calls run strictly from the Express server using `process.env.SARVAM_API_KEY` (never sent to the browser), via plain `fetch` with a 45 s timeout and two retries on HTTP 429 / 5xx.

| Sarvam Endpoint | Model | Used For |
| :--- | :--- | :--- |
| `POST /speech-to-text` | `saaras:v4` (`mode: "transcribe"`, 23 languages + `"unknown"`) | Transcribing voice across Home triage, Path 1 (street, place dictation, follow-ups), Path 2 (unsafe place), and Path 3 (fraud & follow-up questions) |
| `POST /v2/chat/completions` | `sarvam-105b-conversations` (`json_schema` strict) | Street voice understanding & petition drafting, a second translation check for selected conflicting safety reports, and structured fraud fact extraction |
| `POST /v2/systemone` | `sarvam-prism` (`choice` & `noul`) | Home path triage (`street` / `unsafe_place` / `cyber_fraud` / `unclear`), immediate danger-to-life check (`noul >= 0.6`), street problem & same-problem checks, follow-up verdicts, and unsafe-place requested-measure checks (`lighting`, `patrols`, `cameras`) |
| `POST /translate` | `sarvam-translate:v1` (23 languages, split at sentence ends > 1800 chars) | Server-cached UI translations, place-name normalization, localized petitions/reminders/fraud complaints/1930 scripts, and *"Hear it in my language"* |
| `POST /text-to-speech` | `bulbul:v4-flash` (fallback `bulbul:v3` / `priya`, guarded to 11 supported codes, in-memory cached) | Spoken confirmations, 112 danger alerts, petitions, fraud scripts, and follow-up questions (with large native text + Hindi/English voice buttons for the other 12 languages) |

---

## Limits & Honest Boundaries

- **Not an emergency service and never contacts authorities**: Oor Kural never dials `112`, `181`, or `1930` automatically and never submits complaints to the government, police, or `cybercrime.gov.in`. Visitors must place helpline calls themselves and print, copy, or file their complaint directly.
- **No promise of fraud recovery**: Path 3 only organises spoken facts into a clean checklist, complaint text, and 1930 script. It cannot freeze accounts or promise that lost money will be recovered.
- **Understanding speech needs the internet**: While the PWA shell loads offline, helplines (`tel:`) work offline, and recordings can be captured offline, Sarvam AI speech-to-text, Prism, Chat, Translate, and TTS require an active internet connection and a valid `SARVAM_API_KEY`.
- **Unsafe-place privacy threshold**: Joint safety petitions on Path 2 remain locked until there are at least 3 confirmations for that place; if speakers remove their voices and the count drops below 3, the letter hides again.
- **Voice playback covers 11 of 23 languages**: Sarvam Bulbul speaks `bn-IN`, `en-IN`, `gu-IN`, `hi-IN`, `kn-IN`, `ml-IN`, `mr-IN`, `od-IN`, `pa-IN`, `ta-IN`, and `te-IN`. For the other 12 languages, TTS is never called with an unsupported code; native text is shown in large letters with Hindi and English audio options.
- **No AI reads photos**: Path 1 photos are resized and stripped of EXIF/location metadata in the browser and attached only as printable enclosures. Path 2 has no photos.
- **Local storage boundaries**: Path 1 streets, Path 2 unsafe places, and UI translation caches are stored on server disk (`data/`); Path 3 writes nothing to server disk or browser storage. Owner-secret removal relies on `localStorage` on the browser that added the voice or photo. Hosted instances with temporary filesystems can lose stored cases on restart or redeployment. Use durable storage before relying on follow-up across sessions.
