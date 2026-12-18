// Shop mode: the phone sits on the counter with the app open and listens hands-free.
// A simple voice-activity detector on the mic level cuts speech into clips. Each clip goes through
// speech-to-text; the AI keeps only real khata talk and everything else (and its audio) is thrown away.
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import { File } from 'expo-file-system';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { persistAudio } from './audio';
import { Draft, newId, VoiceNote } from './logic';
import { useStore } from './store';

const PRESET = { ...RecordingPresets.HIGH_QUALITY, sampleRate: 16000, numberOfChannels: 1, bitRate: 48000, isMeteringEnabled: true };
const TICK_MS = 100;
const END_SILENCE_MS = 1300; // a pause this long ends a clip
const MIN_SPEECH_MS = 700; // shorter bursts (a cough, a door) are ignored
const MAX_CLIP_MS = 27000; // Sarvam REST limit is 30 s
const IDLE_RESTART_MS = 30000; // throw away silent audio regularly so files stay small

export interface ShopModeState {
  on: boolean;
  hearing: boolean;
  level: number;
  heardClips: number;
  found: number;
  error?: string;
}

export function useShopMode(onDraft: (d: Draft) => void) {
  const { data, apiKey, addNote, processNote } = useStore();
  const recorder = useAudioRecorder(PRESET);
  const [st, setSt] = useState<ShopModeState>({ on: false, hearing: false, level: 0, heardClips: 0, found: 0 });
  const onRef = useRef(false);
  const loop = useRef<ReturnType<typeof setInterval> | null>(null);
  const v = useRef({ started: 0, speechStart: 0, lastVoice: 0, speechMs: 0, floor: -50 });
  const busy = useRef(false);
  const draftCb = useRef(onDraft);
  draftCb.current = onDraft;

  const begin = useCallback(async () => {
    await recorder.prepareToRecordAsync();
    recorder.record();
    v.current = { ...v.current, started: Date.now(), speechStart: 0, lastVoice: 0, speechMs: 0 };
  }, [recorder]);

  /** Stop the current recording; keep it as a clip if it had enough speech, then start listening again. */
  const cut = useCallback(
    async (keep: boolean) => {
      if (busy.current) return;
      busy.current = true;
      const durationMs = Date.now() - v.current.started;
      try {
        await recorder.stop();
        const raw = recorder.uri;
        if (onRef.current) await begin();
        if (!raw) return;
        if (!keep) {
          if (Platform.OS !== 'web') try { new File(raw).delete(); } catch {}
          return;
        }
        const uri = await persistAudio(raw);
        const note: VoiceNote = { id: newId(), uri, at: Date.now() - durationMs, durationMs, speechLang: data.settings.speechLang, status: 'pending', handsFree: true };
        addNote(note);
        setSt((s) => ({ ...s, heardClips: s.heardClips + 1 }));
        if (!apiKey) return;
        processNote(note)
          .then((d) => {
            if (d) {
              setSt((s) => ({ ...s, found: s.found + d.entries.length }));
              draftCb.current(d);
            }
          })
          .catch(() => {});
      } catch (e: any) {
        setSt((s) => ({ ...s, error: e?.message || String(e) }));
      } finally {
        busy.current = false;
      }
    },
    [recorder, begin, addNote, apiKey, processNote, data.settings.speechLang]
  );

  const tick = useCallback(() => {
    if (busy.current || !onRef.current) return;
    const now = Date.now();
    const status = recorder.getStatus();
    const db = status.metering ?? -160;
    const s = v.current;
    // Track the background noise level slowly; speech is ~12 dB above it.
    if (db < s.floor + 6) s.floor = s.floor * 0.97 + db * 0.03;
    const threshold = Math.max(-48, Math.min(-22, s.floor + 12));
    const voiced = db > threshold;
    if (voiced) {
      if (!s.speechStart) s.speechStart = now;
      s.lastVoice = now;
      s.speechMs += TICK_MS;
    }
    setSt((x) => ({ ...x, hearing: voiced || (s.lastVoice > 0 && now - s.lastVoice < END_SILENCE_MS), level: Math.max(0, Math.min(1, (db + 60) / 60)) }));
    const elapsed = now - s.started;
    if (s.speechStart && now - s.lastVoice > END_SILENCE_MS) cut(s.speechMs >= MIN_SPEECH_MS);
    else if (elapsed > MAX_CLIP_MS) cut(s.speechMs >= MIN_SPEECH_MS);
    else if (!s.speechStart && elapsed > IDLE_RESTART_MS) cut(false);
  }, [recorder, cut]);
  const tickRef = useRef(tick);
  tickRef.current = tick;

  const start = useCallback(async () => {
    const p = await requestRecordingPermissionsAsync();
    if (!p.granted) {
      setSt((s) => ({ ...s, error: 'Allow the microphone for Vaani Khata in your phone settings.' }));
      return;
    }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    activateKeepAwakeAsync('shop-mode').catch(() => {});
    onRef.current = true;
    setSt({ on: true, hearing: false, level: 0, heardClips: 0, found: 0 });
    await begin();
    loop.current = setInterval(() => tickRef.current(), TICK_MS);
  }, [begin]);

  const stop = useCallback(async () => {
    onRef.current = false;
    if (loop.current) clearInterval(loop.current);
    loop.current = null;
    deactivateKeepAwake('shop-mode').catch(() => {});
    const hadSpeech = v.current.speechMs >= MIN_SPEECH_MS;
    setSt((s) => ({ ...s, on: false, hearing: false }));
    // Whatever was being said when the shopkeeper switched off still counts.
    if (recorder.getStatus().isRecording) await cut(hadSpeech);
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
  }, [recorder, cut]);

  useEffect(() => () => {
    onRef.current = false;
    if (loop.current) clearInterval(loop.current);
    deactivateKeepAwake('shop-mode').catch(() => {});
  }, []);

  return { ...st, start, stop };
}
