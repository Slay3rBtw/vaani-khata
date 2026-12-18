// The phone's own speech recognizer (free, on-device), shared by Shop mode and talk-back.
// Only one of them can use it at a time: talk-back borrows it and Shop mode pauses meanwhile.
import { Platform } from 'react-native';

let mod: any = null;
try {
  // Not in Expo Go; present in the installed app (APK / iPhone build).
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  mod = require('expo-speech-recognition').ExpoSpeechRecognitionModule;
} catch {
  mod = null;
}
export const SR = mod;

export const srAvailable = () => {
  try {
    return !!SR && Platform.OS !== 'web' && SR.isRecognitionAvailable() && SR.supportsRecording();
  } catch {
    return false;
  }
};

let talking = false;
const watchers = new Set<{ pause: () => void; resume: () => void }>();

/** Is talk-back using the recognizer right now? Shop mode ignores events while it is. */
export const isTalking = () => talking;

/** Shop mode registers here so it can step aside for talk-back. */
export function watchTalk(w: { pause: () => void; resume: () => void }) {
  watchers.add(w);
  return () => watchers.delete(w);
}

export async function claimMic(): Promise<void> {
  if (talking) return;
  talking = true;
  if (watchers.size) {
    watchers.forEach((w) => w.pause());
    await new Promise((r) => setTimeout(r, 350)); // let the paused session finish ending
  }
}

export function releaseMic() {
  if (!talking) return;
  // Deferred so the last recognizer "end" event is still seen as talk-back's.
  setTimeout(() => {
    talking = false;
    watchers.forEach((w) => w.resume());
  }, 300);
}
