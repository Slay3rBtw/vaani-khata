# Vaani Khata: a voice khata for small shops

A phone app (iPhone and Android) for flower sellers, kirana shops, canteens, auto drivers and anyone who
keeps a credit book (khata). The shopkeeper taps the mic and says, in their own language:

> “ರಾಜು ಅಣ್ಣ ಮೂರು ಕ್ರೇಟ್ ನೀರು ತಗೊಂಡ್ರು, ಇನ್ನೂರು ಕೊಟ್ರು, ನೂರೈವತ್ತು ಬಾಕಿ”
> (Raju anna took 3 crates of water, paid 200, 150 balance)

and the app writes a clean ledger entry: **Raju · 3 crates water · bill ₹350 · paid ₹200 · balance +₹150**,
updates Raju's running balance, reads it back aloud, and offers a WhatsApp receipt.

## How the voice part works (and why it is accurate)

1. **Recording** on the phone (16 kHz mono, up to 29 seconds per note). Notes are saved to the phone first,
   so nothing is lost without internet. Waiting notes are read automatically when the phone is back online.
2. **Speech to text: Sarvam AI Saaras v4.** Built in India for Indian speech: 22 Indian languages plus
   Indian English, automatic language detection, and a *codemix* mode for the way shopkeepers actually talk
   (“Raju anna 3 crate water tagondru”). Sarvam reports Saaras v3 at about 19% word error rate on the
   IndicVoices benchmark, ahead of Gemini 3 Pro, GPT-4o Transcribe, Deepgram Nova-3 and ElevenLabs
   Scribe v2. The app also sends your **customer and product names as “keyterms”**, so names come out right.
3. **Understanding: Sarvam 105B** (an Indian-language LLM) turns the text into structured entries
   (customer, items, quantities, bill, paid, balance, due date). The prompt knows number words in
   Kannada, Hindi, Malayalam, Tamil and Telugu (nooraivattu = 150, dedh sau = 150, anjuru = 500…), and
   words for paid and owed in each language. One note can hold several customers.
4. **Checks in the app, not just the AI:**
   - Names are matched against your real customers across scripts (ರಾಜು = राजू = Raju) with fuzzy
     matching that ignores honorifics (anna, akka, bhai, ji, chechi, garu…).
   - The maths is redone: total = paid + balance, catalogue prices fill in missing amounts, and anything
     that doesn't add up is flagged in orange.
   - When you correct a customer, the app **learns** that spoken name as an alias for next time.
5. **Check and save**: you see what was heard (with ▶ Play), and every field is editable before saving.
6. **Offline fallback**: typed notes, and spoken notes when the AI can't be reached, go through an
   on-phone parser that understands digits, common number words and paid/balance words in all six
   languages.

## Features

- Big one-tap mic, live listening level, read-back in the shop's language (device text-to-speech).
- Every entry gets a plain title in your language (“Raju took 3 crate water · paid ₹200”) and a ▶ button
  to replay the original voice note, on the Home list, in each customer's khata and on waiting notes.
- Speak straight into a customer's khata from their page: no need to say the name.
- Forgives slips: “paod 200”, “300 balnce”, “500 rupess” and misheard names still work.
- Optional: save entries the app is sure about without asking (Settings), with Undo.
- **Shop mode (hands-free):** leave the phone on the counter with the app open. It listens, cuts speech into
  clips by voice level, and the AI keeps only khata talk (credit, payments, cash sales) in “To check”.
  Ordinary conversation is thrown away, audio included. An optional start word (e.g. “khata”) in Settings
  makes it stricter and saves Sarvam credits. It works while the app is open on screen, not in the background.
- “Type instead” for noisy places.
- Customers with running balance, days owed, last payment, credit limit warning, other names (aliases).
- Every entry: goods given, payment received or cash sale, items with qty/unit/amount, notes, the original
  voice note and transcript.
- **WhatsApp**: receipt after every entry, payment reminder, and account statement, each in the
  customer's language (English, Hindi, Kannada, Malayalam, Tamil, Telugu).
- **PDF statement** with a **UPI QR code** for the exact amount due.
- **Reminders**: “remind me in 1 / 3 / 7 / 30 days” as phone notifications.
- **Reports**: today / week / month sales, collections, credit given, cash sales, a 7-day chart,
  who owes you (oldest first), top items.
- Products and prices list (with names in any language) so “3 crates water” fills in the amount.
- Export to CSV for Excel or Google Sheets, backup and restore, undo on every change.
- App in 6 languages: English, हिन्दी, ಕನ್ನಡ, മലയാളം, தமிழ், తెలుగు. Speech in 11+ Indian languages.
- Dark mode. Works offline; all data stays on the phone.

## Setup

### 1. Get a Sarvam AI key (free credits to start)

Sign up at https://dashboard.sarvam.ai, create an API key, and paste it in the app under
**Settings → Sarvam AI key → Save & test**. The key is kept in the phone's secure storage.

> For a real launch, put the key on a small server (proxy) instead of in each phone, so it can't be
> copied out of the app. The code calls Sarvam from one file, `src/ai.ts`, so swapping the URL is easy.

### 2. Run it on your phone with Expo Go (no build needed, about 10 minutes)

Everything in this app works inside Expo Go, including voice.

1. Install Node.js 20 or newer on your computer (https://nodejs.org).
2. Install **Expo Go** on your phone from the App Store or Play Store.
3. In this folder run:
   ```
   npm install
   npx expo start
   ```
4. Scan the QR code (iPhone: Camera app; Android: Expo Go). Phone and computer must be on the same Wi-Fi.
   If they can't be on the same Wi-Fi, run `npx expo start --tunnel`.

### 3. Install it as a real app

**Android (free).**
- *GitHub, no tools needed:* push this folder to a GitHub repository. The workflow in
  `.github/workflows/android-apk.yml` builds an APK. Open **Actions → Android APK → latest run**,
  download `vaani-khata-apk`, copy the APK to the phone and open it.
- *Expo cloud build:* `npx eas-cli@latest login`, then `npx eas-cli@latest build -p android --profile preview`.

**iPhone.**
- *Free, needs a Mac:* install Xcode, plug in the iPhone and run `npx expo run:ios --device`.
  A free Apple ID install lasts 7 days; run it again to refresh.
- *TestFlight / App Store:* needs an Apple Developer account ($99/year), then
  `npx eas-cli@latest build -p ios` and `npx eas-cli@latest submit -p ios`.

## Code map

| File | What it does |
| --- | --- |
| `src/logic.ts` | Data model, balances, statements, Indic-script romanizer and name matching, offline parser, AI-answer checks |
| `src/ai.ts` | Sarvam speech-to-text and entry extraction (prompt lives here) |
| `src/store.tsx` | Saved data, undo, the offline voice-note queue, secure key storage |
| `src/ConfirmSheet.tsx` | The “check and save” screen |
| `src/share.ts` | WhatsApp messages, PDF statement with UPI QR, CSV, reminders |
| `src/i18n.ts` | App text and WhatsApp messages in 6 languages |
| `src/screens/*` | Home (mic), Customers, Reports, Settings |
| `tests/logic.test.ts` | Unit tests: `npm test` |

## Testing with real vendors

For your application, try it with a few shopkeepers for a week. Reports → Khata CSV keeps each spoken
note next to the saved entry, so you can count how many entries were saved without any correction
(a simple accuracy figure to quote).
