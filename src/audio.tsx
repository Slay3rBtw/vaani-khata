// One shared audio player for the whole app, so any entry's voice note can be replayed from anywhere,
// plus helpers that make sure a fresh recording is fully on disk before we use it.
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';
import React, { createContext, useCallback, useContext, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { Icon, useTheme } from './ui';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Right after recorder.stop() the file can still be being finalized (seen on iPhone): it may not exist
 * yet or its size may still be growing. Wait until it exists and its size stops changing.
 */
export async function waitForFile(uri: string, timeoutMs = 4000): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  const end = Date.now() + timeoutMs;
  let last = -1;
  while (Date.now() < end) {
    try {
      const f = new File(uri);
      const size = f.exists ? f.size || 0 : 0;
      if (size > 0 && size === last) return true;
      last = size;
    } catch {}
    await sleep(150);
  }
  try {
    const f = new File(uri);
    return f.exists && (f.size || 0) > 0;
  } catch {
    return false;
  }
}

/** Copy a finished recording out of the cache into the app's documents folder so it is kept. */
export async function persistAudio(uri: string): Promise<string> {
  if (Platform.OS === 'web') return uri;
  await waitForFile(uri);
  try {
    const dir = new Directory(Paths.document, 'voice');
    if (!dir.exists) dir.create({ intermediates: true });
    const dest = new File(dir, `${Date.now()}.m4a`);
    new File(uri).copy(dest);
    if (dest.exists && (dest.size || 0) > 0) {
      try { new File(uri).delete(); } catch {}
      return dest.uri;
    }
  } catch {}
  return uri;
}

export function audioExists(uri?: string): boolean {
  if (!uri) return false;
  if (Platform.OS === 'web') return true;
  try {
    return new File(uri).exists;
  } catch {
    return false;
  }
}

interface AudioCtxT { play: (uri: string) => void; stop: () => void; current: string | null; playing: boolean }
const AudioCtx = createContext<AudioCtxT>({ play: () => {}, stop: () => {}, current: null, playing: false });

export function AudioProvider({ children }: { children: React.ReactNode }) {
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const [current, setCurrent] = useState<string | null>(null);
  const play = useCallback(
    (uri: string) => {
      setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => {});
      if (current !== uri) {
        player.replace({ uri });
        setCurrent(uri);
      } else player.seekTo(0).catch(() => {});
      player.play();
    },
    [player, current]
  );
  const stop = useCallback(() => player.pause(), [player]);
  const playing = !!status.playing && !status.didJustFinish;
  return <AudioCtx.Provider value={{ play, stop, current, playing }}>{children}</AudioCtx.Provider>;
}

export const useAudio = () => useContext(AudioCtx);

/** Round ▶ button that plays a voice note (■ while it plays). */
export function PlayButton({ uri, size = 40, label }: { uri?: string; size?: number; label?: string }) {
  const th = useTheme();
  const { play, stop, current, playing } = useAudio();
  if (!uri || !audioExists(uri)) return null;
  const on = playing && current === uri;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={on ? 'Stop' : 'Play voice note'}
      hitSlop={8}
      onPress={() => (on ? stop() : play(uri))}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
    >
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: on ? th.track : th.brandSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={on ? 'pause' : 'play'} size={size * 0.42} color={on ? th.trackInk : th.track} style={{ marginLeft: on ? 0 : 2 }} />
      </View>
      {label ? <Text style={{ color: th.ink, fontWeight: '700', fontSize: 15 }}>{label}</Text> : null}
    </Pressable>
  );
}
