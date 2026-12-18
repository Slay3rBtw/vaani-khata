// Tap-to-talk recording shared by the Home screen and each customer's page.
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { useRef, useState } from 'react';
import { persistAudio } from './audio';
import { Customer, Draft, newId, VoiceNote } from './logic';
import { useStore } from './store';
import { useToast } from './ui';

const MAX_MS = 29000; // Sarvam's REST API takes notes up to 30 s.

// 16 kHz mono is what speech models use, and small files upload fast on shop Wi-Fi or 3G.
const VOICE_PRESET = { ...RecordingPresets.HIGH_QUALITY, sampleRate: 16000, numberOfChannels: 1, bitRate: 48000, isMeteringEnabled: true };

/** Entries the app is sure about: known customer, no warnings, high confidence. */
export function isClear(d: Draft, customers: Customer[] = [], askPhone = false): boolean {
  const hasPhone = (e: Draft['entries'][number]) => {
    if (!askPhone || e.kind === 'cash' || e.phone) return true;
    const c = customers.find((x) => x.id === e.customerId);
    return !!(c?.phone || c?.noPhone);
  };
  return d.engine === 'ai' && d.entries.length > 0 && d.entries.every((e) => e.confidence >= 0.85 && !e.warnings.length && !e.isNewCustomer && (e.customerId || e.kind === 'cash') && (e.total || e.paid) && hasPhone(e));
}

export function useVoice(opts: { hint?: Customer; onDraft: (d: Draft) => void; onAutoSaved: (txIds: string[]) => void }) {
  const { data, apiKey, addNote, processNote, commitDraft } = useStore();
  const toast = useToast();
  const recorder = useAudioRecorder(VOICE_PRESET);
  const rec = useAudioRecorderState(recorder, 100);
  const [recording, setRecording] = useState(false);
  const [working, setWorking] = useState(false);
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopping = useRef(false);

  const handleDraft = (d: Draft) => {
    if (data.settings.autoSave && isClear(d, data.customers, data.settings.askPhone !== false)) {
      const saved = commitDraft(d, d.entries);
      opts.onAutoSaved(saved.map((s) => s.id));
    } else opts.onDraft(d);
  };

  const start = async () => {
    const p = await requestRecordingPermissionsAsync();
    if (!p.granted) return toast({ text: 'Allow the microphone for Vaani Khata in your phone settings.', tone: 'warn' });
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    stopping.current = false;
    setRecording(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    stopTimer.current = setTimeout(() => stop(), MAX_MS);
  };

  const stop = async () => {
    if (stopping.current) return;
    stopping.current = true;
    if (stopTimer.current) clearTimeout(stopTimer.current);
    const dur = recorder.getStatus().durationMillis || rec.durationMillis || 0;
    setRecording(false);
    setWorking(true);
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      const raw = recorder.uri;
      if (!raw) throw new Error('The recording could not be saved. Please try again.');
      if (dur < 700) {
        toast({ text: 'Too short. Tap, speak, then tap again.', tone: 'warn' });
        return;
      }
      const uri = await persistAudio(raw);
      const note: VoiceNote = { id: newId(), uri, at: Date.now(), durationMs: dur, speechLang: data.settings.speechLang, status: 'pending' };
      addNote(note);
      if (!apiKey) {
        toast({ text: 'Saved. Add your Sarvam AI key in Settings to turn voice notes into entries.', tone: 'warn' });
        return;
      }
      let d: Draft | null = null;
      try {
        d = await processNote(note, opts.hint);
      } catch (e: any) {
        // One automatic retry covers a slow file system or a brief network blip.
        await new Promise((r) => setTimeout(r, 1200));
        d = await processNote({ ...note, status: 'pending' }, opts.hint);
      }
      if (d) handleDraft(d);
    } catch (e: any) {
      toast({ text: e?.message || 'Could not read the note. It is saved; tap Retry.', tone: 'warn' });
    } finally {
      setWorking(false);
    }
  };

  const level = rec.metering != null ? Math.max(0, Math.min(1, (rec.metering + 60) / 60)) : 0.3;
  return { recording, working, seconds: Math.floor((rec.durationMillis || 0) / 1000), level, toggle: recording ? stop : working ? () => {} : start, handleDraft, setWorking };
}
