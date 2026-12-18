// Shop mode: the phone sits on the counter and listens hands-free, without spending Sarvam credits on
// ordinary talk. The phone's own free speech recognizer (Android / iOS) listens one sentence at a time
// and saves each sentence's audio. Only when it hears the keyword (default "khata", any language) is that
// sentence sent to Sarvam for the accurate reading. Everything else is deleted on the phone.
//
// Needs the installed app (Android APK or an iPhone build); Expo Go doesn't include the recognizer.
import { File } from 'expo-file-system';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { Draft, hasTrigger, newId, normName, VoiceNote } from './logic';
import { useStore } from './store';

import { isTalking, SR, srAvailable, watchTalk } from './sr';

export const shopModeAvailable = srAvailable;

const ARM_MS = 20000; // after a bare "khata", the next sentence within 20 s counts too

export interface ShopModeState {
  on: boolean;
  hearing: boolean;
  level: number;
  heardClips: number; // sentences the phone heard
  sent: number; // sentences sent to Sarvam (keyword found)
  found: number; // khata entries found
  lastHeard?: string;
  armed: boolean;
  error?: string;
}

const deleteFile = (uri?: string) => {
  if (!uri || Platform.OS === 'web') return;
  try { new File(uri).delete(); } catch {}
};

export function useShopMode(onDraft: (d: Draft) => void) {
  const { data, apiKey, addNote, processNote } = useStore();
  const [st, setSt] = useState<ShopModeState>({ on: false, hearing: false, level: 0, heardClips: 0, sent: 0, found: 0, armed: false });
  const onRef = useRef(false);
  const cur = useRef<{ texts: string[]; uri?: string; startedAt: number }>({ texts: [], startedAt: 0 });
  const armedAt = useRef(0);
  const subs = useRef<{ remove: () => void }[]>([]);
  const unwatch = useRef<(() => void) | null>(null);
  const ctx = useRef({ data, apiKey, onDraft });
  ctx.current = { data, apiKey, onDraft };

  const keyword = () => ctx.current.data.settings.triggerWord || 'khata';
  const locale = () => {
    const l = ctx.current.data.settings.speechLang;
    return l && l !== 'unknown' ? l : 'en-IN';
  };

  const listen = useCallback(() => {
    if (!onRef.current || !SR) return;
    cur.current = { texts: [], startedAt: Date.now() };
    try {
      SR.start({
        lang: locale(),
        interimResults: false,
        continuous: false,
        maxAlternatives: 5,
        contextualStrings: [keyword()],
        // Persisting the audio also stops Android's start/stop beep.
        recordingOptions: { persist: true },
        volumeChangeEventOptions: { enabled: true, intervalMillis: 150 },
        androidIntentOptions: { EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 1500, EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS: 1500 },
        iosTaskHint: 'dictation',
      });
    } catch (e: any) {
      setSt((s) => ({ ...s, error: e?.message || String(e) }));
    }
  }, []);

  /** One sentence finished: send it to Sarvam only if it has the keyword (or follows a bare keyword). */
  const finishSentence = useCallback(() => {
    const { texts, uri, startedAt } = cur.current;
    const said = texts[0] || '';
    if (!said.trim()) return deleteFile(uri);
    const kw = keyword();
    const hit = texts.some((t) => hasTrigger(t, kw));
    const armed = Date.now() - armedAt.current < ARM_MS;
    setSt((s) => ({ ...s, heardClips: s.heardClips + 1, lastHeard: said }));
    if (!hit && !armed) return deleteFile(uri);
    // A bare keyword ("khata") arms the next sentence.
    const words = normName(said).split(' ').filter(Boolean);
    if (hit && words.length <= 2) {
      armedAt.current = Date.now();
      setSt((s) => ({ ...s, armed: true }));
      return deleteFile(uri);
    }
    armedAt.current = 0;
    setSt((s) => ({ ...s, armed: false }));
    if (!uri) return;
    const { data: d, apiKey: key } = ctx.current;
    const note: VoiceNote = { id: newId(), uri, at: startedAt, durationMs: Date.now() - startedAt, speechLang: d.settings.speechLang, status: 'pending', handsFree: true, keywordOk: true };
    addNote(note);
    setSt((s) => ({ ...s, sent: s.sent + 1 }));
    if (!key) return;
    processNote(note)
      .then((draft) => {
        if (draft) {
          setSt((s) => ({ ...s, found: s.found + draft.entries.length }));
          ctx.current.onDraft(draft);
        }
      })
      .catch(() => {});
  }, [addNote, processNote]);

  const start = useCallback(async () => {
    if (!shopModeAvailable()) {
      setSt((s) => ({ ...s, error: 'Shop mode needs the installed app. Expo Go does not include the phone speech recognizer.' }));
      return;
    }
    const p = await SR.requestPermissionsAsync();
    if (!p.granted) {
      setSt((s) => ({ ...s, error: 'Allow the microphone and speech recognition for Vaani Khata in your phone settings.' }));
      return;
    }
    subs.current.forEach((s) => s.remove());
    subs.current = [
      SR.addListener('result', (e: any) => {
        if (isTalking()) return;
        if (e.isFinal) cur.current.texts = (e.results || []).map((r: any) => r.transcript || '');
      }),
      SR.addListener('audioend', (e: any) => {
        if (isTalking()) return deleteFile(e?.uri);
        if (e?.uri) cur.current.uri = e.uri;
      }),
      SR.addListener('speechstart', () => !isTalking() && setSt((s) => ({ ...s, hearing: true }))),
      SR.addListener('volumechange', (e: any) => {
        if (isTalking()) return;
        const v = Math.max(0, Math.min(1, ((e?.value ?? -2) + 2) / 12));
        setSt((s) => (Math.abs(s.level - v) > 0.05 ? { ...s, level: v, hearing: v > 0.25 || s.hearing } : s));
      }),
      SR.addListener('error', (e: any) => {
        if (isTalking()) return;
        // "no-speech" and "speech-timeout" just mean silence; keep listening.
        if (e?.error && !['no-speech', 'speech-timeout', 'aborted', 'nomatch'].includes(e.error)) {
          setSt((s) => ({ ...s, error: e.message || e.error }));
          if (['not-allowed', 'service-not-allowed', 'language-not-supported'].includes(e.error)) onRef.current = false;
        }
      }),
      SR.addListener('end', () => {
        if (isTalking()) {
          deleteFile(cur.current.uri);
          cur.current = { texts: [], startedAt: Date.now() };
          return; // talk-back has the mic; resume() restarts listening afterwards
        }
        setSt((s) => ({ ...s, hearing: false, level: 0 }));
        finishSentence();
        if (onRef.current) setTimeout(listen, 120);
        else setSt((s) => ({ ...s, on: false }));
      }),
    ];
    unwatch.current?.();
    unwatch.current = watchTalk({
      pause: () => {
        if (!onRef.current) return;
        try { SR.abort(); } catch {}
        setSt((s) => ({ ...s, hearing: false, level: 0 }));
      },
      resume: () => {
        if (onRef.current) listen();
      },
    });
    activateKeepAwakeAsync('shop-mode').catch(() => {});
    onRef.current = true;
    armedAt.current = 0;
    setSt({ on: true, hearing: false, level: 0, heardClips: 0, sent: 0, found: 0, armed: false });
    listen();
  }, [listen, finishSentence]);

  const stop = useCallback(() => {
    onRef.current = false;
    unwatch.current?.();
    unwatch.current = null;
    deactivateKeepAwake('shop-mode').catch(() => {});
    try { SR?.stop(); } catch {}
    setSt((s) => ({ ...s, on: false, hearing: false, armed: false }));
  }, []);

  useEffect(
    () => () => {
      onRef.current = false;
      try { SR?.abort(); } catch {}
      subs.current.forEach((s) => s.remove());
      unwatch.current?.();
      deactivateKeepAwake('shop-mode').catch(() => {});
    },
    []
  );

  return { ...st, start, stop, available: shopModeAvailable() };
}
