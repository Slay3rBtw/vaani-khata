// Talk-back: after a voice note the app reads the entry aloud, asks for anything missing (who it was
// for, the bill total, the customer's WhatsApp number) and saves when the shopkeeper says "yes".
//
// Answers are heard with the phone's own free recognizer in the installed app. In Expo Go (no
// recognizer) a short answer is recorded and read by Sarvam (a few paise per answer).
import { RecordingPresets, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef, useState } from 'react';
import { correct, keyterms, transcribe } from './ai';
import { LANGS, sayAmounts, talk, titleFor } from './i18n';
import { applyAnswer, AskField, balanceOf, cleanPhone, delta, DraftEntry, nameFix, nextAsk, normName, renameEntry, round2, rupees, similarity, yesNo } from './logic';
import { claimMic, releaseMic, SR, srAvailable } from './sr';
import { useStore } from './store';

export type TalkState = 'off' | 'speaking' | 'listening' | 'thinking';

const PRESET = { ...RecordingPresets.HIGH_QUALITY, sampleRate: 16000, numberOfChannels: 1, bitRate: 48000, isMeteringEnabled: true };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function useTalkBack(opts: {
  entries: DraftEntry[];
  setEntries: (e: DraftEntry[]) => void;
  transcript: string;
  onSave: (e: DraftEntry[]) => void;
}) {
  const { data, apiKey, lang } = useStore();
  const recorder = useAudioRecorder(PRESET);
  const [state, setState] = useState<TalkState>('off');
  const [line, setLine] = useState('');
  const [heard, setHeard] = useState('');
  const run = useRef(0);
  const ref = useRef({ ...opts, data, apiKey, lang });
  ref.current = { ...opts, data, apiKey, lang };

  const ttsLang = () => LANGS.find((l) => l.id === ref.current.lang)?.speech || 'en-IN';
  const listenLang = () => {
    const s = ref.current.data.settings.speechLang;
    return s && s !== 'unknown' ? s : ttsLang();
  };

  const say = (text: string, my: number) =>
    new Promise<void>((resolve) => {
      if (my !== run.current) return resolve();
      setState('speaking');
      setLine(text);
      Speech.stop();
      Speech.speak(sayAmounts(ref.current.lang, text), { language: ttsLang(), rate: 0.95, onDone: () => resolve(), onStopped: () => resolve(), onError: () => resolve() });
    });

  /** On-device recognizer: free. Returns all alternatives, best first. */
  const hearOnDevice = (my: number, hints: string[]) =>
    new Promise<string[]>((resolve) => {
      let started = false;
      let texts: string[] = [];
      const subs: { remove: () => void }[] = [];
      const done = () => {
        subs.forEach((s) => s.remove());
        clearTimeout(cap);
        resolve(texts);
      };
      const cap = setTimeout(() => { try { SR.stop(); } catch {} }, 12000);
      subs.push(
        SR.addListener('start', () => (started = true)),
        SR.addListener('result', (e: any) => { if (e.isFinal) texts = (e.results || []).map((r: any) => r.transcript || '').filter(Boolean); }),
        SR.addListener('end', () => started && done()),
        SR.addListener('error', () => { if (!started) done(); })
      );
      if (my !== run.current) return done();
      try {
        SR.start({ lang: listenLang(), interimResults: false, continuous: false, maxAlternatives: 3, contextualStrings: hints.slice(0, 50), androidIntentOptions: { EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 1200 } });
      } catch {
        done();
      }
    });

  /** Expo Go fallback: record until a pause, then Sarvam reads it. */
  const hearWithSarvam = async (my: number): Promise<string[]> => {
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    const t0 = Date.now();
    let spoke = false;
    let quietSince = 0;
    while (my === run.current) {
      await sleep(120);
      const now = Date.now();
      const m = recorder.getStatus().metering;
      if (m == null) {
        // No level meter (web): take a fixed 5 s answer.
        spoke = true;
        if (now - t0 > 5000) break;
        continue;
      }
      if (m > -38) { spoke = true; quietSince = 0; }
      else if (spoke) { quietSince ||= now; if (now - quietSince > 1300) break; }
      if (!spoke && now - t0 > 6000) break;
      if (now - t0 > 10000) break;
    }
    await recorder.stop().catch(() => {});
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
    if (!spoke || my !== run.current || !recorder.uri) return [];
    setState('thinking');
    const { data: d, apiKey: key } = ref.current;
    const r = await transcribe(key, { uri: recorder.uri }, d.settings.speechLang, keyterms(d.customers, d.products));
    return r.transcript ? [r.transcript] : [];
  };

  /** Say a line, then listen for the answer. */
  const ask = async (text: string, my: number): Promise<string[]> => {
    await say(text, my);
    if (my !== run.current) return [];
    setState('listening');
    setHeard('');
    const d = ref.current.data;
    try {
      const res = srAvailable() ? await hearOnDevice(my, [...d.customers.map((c) => c.name), 'yes', 'haan', 'skip']) : await hearWithSarvam(my);
      if (res[0]) setHeard(res[0]);
      return res;
    } catch {
      return [];
    }
  };

  const readBack = (e: DraftEntry) => {
    const { data: d, lang: l } = ref.current;
    const name = e.customerName || '';
    let s = titleFor(l, name || '?', e);
    if (e.kind !== 'cash' && name) {
      const after = round2((e.customerId ? balanceOf(d, e.customerId) : 0) + delta(e));
      s += `. ${name}, ${talkBalance(l)} ${rupees(after)}`;
    }
    const p = cleanPhone(e.phone);
    if (p) s += `. WhatsApp ${p.slice(0, 5).split('').join(' ')}, ${p.slice(5).split('').join(' ')}`;
    return s;
  };

  const stop = useCallback(() => {
    run.current++;
    Speech.stop();
    try { SR?.abort(); } catch {}
    recorder.stop().catch(() => {});
    setState('off');
    releaseMic();
  }, [recorder]);

  const start = useCallback(async () => {
    const my = ++run.current;
    await claimMic();
    const alive = () => my === run.current;
    const L = () => ref.current.lang;
    let es = ref.current.entries;
    let asked: Set<AskField>[] = es.map(() => new Set());
    const tries = new Map<string, number>();
    const bump = (k: string) => { const n = (tries.get(k) || 0) + 1; tries.set(k, n); return n; };
    const put = (next: DraftEntry[]) => { es = next; ref.current.setEntries(next); };
    try {
      for (let turn = 0; turn < 12 && alive(); turn++) {
        const { data: d, apiKey: key } = ref.current;
        // 1. Ask for what's missing, one thing at a time.
        let idx = -1;
        let field: AskField | null = null;
        for (let i = 0; i < es.length && !field; i++) {
          field = nextAsk(es[i], d.customers, asked[i], d.settings.askPhone !== false);
          if (field) idx = i;
        }
        if (field) {
          const e = es[idx];
          const k = `${idx}:${field}`;
          const ans = await ask(talk(L(), `ask_${field}` as any, e.customerName), my);
          if (!alive()) return;
          if (!ans.length) { if (bump(k) >= 2) asked[idx].add(field); continue; }
          const yn = yesNo(ans[0]);
          if (yn === 'skip' || yn === 'no') {
            asked[idx].add(field);
            if (field === 'phone') put(es.map((x, j) => (j === idx ? { ...x, noPhone: true } : x)));
            continue;
          }
          const fixed = ans.map((a) => applyAnswer(e, field!, a, d.customers)).find(Boolean);
          if (fixed) put(es.map((x, j) => (j === idx ? fixed : x)));
          else {
            await say(talk(L(), 'not_understood'), my);
            if (bump(k) >= 2) asked[idx].add(field);
          }
          continue;
        }
        // 2. Nothing missing: read it back and ask to save.
        const ans = await ask(es.map(readBack).join('. ') + '. ' + talk(L(), 'ask_save'), my);
        if (!alive()) return;
        if (!ans.length) {
          if (bump('save') >= 2) { await say(talk(L(), 'ok_screen'), my); break; }
          continue;
        }
        const yn = ans.map(yesNo).find((x) => x) || null;
        if (yn === 'yes') {
          stop();
          ref.current.onSave(es);
          return;
        }
        let change = ans;
        if (yn === 'no' || yn === 'skip') {
          const c = await ask(talk(L(), 'ask_change'), my);
          if (!alive()) return;
          if (!c.length || yesNo(c[0])) { await say(talk(L(), 'ok_screen'), my); break; }
          change = c;
        }
        const before = JSON.stringify(es);
        // 3a. A name fix ("it's Yohan, not Johan") is applied right here: free and exact.
        const fix = change.map(nameFix).find(Boolean);
        const target = fix
          ? es.length === 1
            ? 0
            : fix.wrong
              ? es.findIndex((x) => similarity(x.customerName, fix.wrong!) >= 0.6)
              : -1
          : -1;
        if (fix && target >= 0 && normName(es[target].customerName) !== normName(fix.right)) {
          put(es.map((x, j) => (j === target ? renameEntry(x, fix.right, d.customers) : x)));
        } else {
          // 3b. Anything else: Sarvam edits the current entries with the correction (one small call).
          if (!key) { await say(talk(L(), 'ok_screen'), my); break; }
          setState('thinking');
          setLine(change[0]);
          const prev = es;
          const next = await correct(key, d.settings.llmModel, d, ref.current.transcript, es, change.slice(0, 3)).catch(() => [] as DraftEntry[]);
          if (!alive()) return;
          if (next.length)
            put(next.map((x) => {
              const old = prev.find((o) => (o.customerId && o.customerId === x.customerId) || normName(o.customerName) === normName(x.customerName));
              return { ...x, phone: x.phone || old?.phone, noPhone: old?.noPhone };
            }));
        }
        if (JSON.stringify(es) === before) {
          // Nothing changed: don't go round in circles.
          await say(talk(L(), 'not_understood') + ' ' + talk(L(), 'ok_screen'), my);
          break;
        }
        asked = es.map(() => new Set());
      }
    } finally {
      if (alive()) {
        setState('off');
        releaseMic();
      }
    }
  }, [stop]);

  useEffect(() => () => {
    run.current++;
    Speech.stop();
    try { SR?.abort(); } catch {}
    releaseMic();
  }, []);

  return { state, line, heard, start, stop, active: state !== 'off' };
}

function talkBalance(l: string) {
  return ({ en: 'balance', hi: 'बाकी', kn: 'ಬಾಕಿ', ml: 'ബാക്കി', ta: 'பாக்கி', te: 'బాకీ' } as Record<string, string>)[l] || 'balance';
}
