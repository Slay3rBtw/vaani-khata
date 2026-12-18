import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  useColorScheme,
  View,
  ViewStyle,
} from 'react-native';

const light = {
  bg: '#FBFAF6',
  card: '#F1EFE7',
  ink: '#15171C',
  sub: '#5D616B',
  line: '#E2E2DE',
  track: '#0E6B4E', // khata-book green: the brand colour
  trackInk: '#FFFFFF',
  accent: '#0E6B4E',
  saffron: '#E07A0B',
  owe: '#B3261E', // customer owes you
  adv: '#1E7F4F', // you hold an advance
  ok: '#1E7F4F',
  warn: '#B86E00',
  danger: '#B3261E',
  chip: '#ECECE8',
};
const dark: typeof light = {
  bg: '#101114',
  card: '#1B1D22',
  ink: '#F3F3F1',
  sub: '#A2A6AF',
  line: '#2C2F36',
  track: '#1C8A67',
  trackInk: '#FFFFFF',
  accent: '#4CC79B',
  saffron: '#F29A35',
  owe: '#FF7A70',
  adv: '#45C07F',
  ok: '#45C07F',
  warn: '#E8A33A',
  danger: '#FF7A70',
  chip: '#262930',
};
export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export const font = {
  num: { fontVariant: ['tabular-nums'] as TextStyle['fontVariant'], fontWeight: '800' as const },
};

export function H1({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  const t = useTheme();
  return <Text style={[{ fontSize: 28, fontWeight: '800', color: t.ink, letterSpacing: -0.5 }, style]}>{children}</Text>;
}
export function H2({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  const t = useTheme();
  return <Text style={[{ fontSize: 18, fontWeight: '700', color: t.ink, marginTop: 8 }, style]}>{children}</Text>;
}
export function P({ children, style, sub }: { children: React.ReactNode; style?: StyleProp<TextStyle>; sub?: boolean }) {
  const t = useTheme();
  return <Text style={[{ fontSize: 15, lineHeight: 21, color: sub ? t.sub : t.ink }, style]}>{children}</Text>;
}

type Kind = 'primary' | 'track' | 'ghost' | 'danger' | 'quiet';
export function Btn({
  title,
  onPress,
  kind = 'primary',
  style,
  big,
  disabled,
  icon,
}: {
  title: string;
  onPress: () => void;
  kind?: Kind;
  style?: StyleProp<ViewStyle>;
  big?: boolean;
  disabled?: boolean;
  icon?: string;
}) {
  const t = useTheme();
  const bg = { primary: t.accent, track: t.track, ghost: 'transparent', danger: t.danger, quiet: t.chip }[kind];
  const fg = kind === 'ghost' ? t.accent : kind === 'quiet' ? t.ink : '#fff';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          minHeight: big ? 64 : 46,
          paddingHorizontal: 16,
          borderRadius: 14,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 6,
          opacity: disabled ? 0.4 : pressed ? 0.75 : 1,
          borderWidth: kind === 'ghost' ? 1.5 : 0,
          borderColor: t.accent,
        },
        style,
      ]}
    >
      {icon ? <Text style={{ color: fg, fontSize: big ? 22 : 17 }}>{icon}</Text> : null}
      <Text style={{ color: fg, fontWeight: '700', fontSize: big ? 20 : 16 }}>{title}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[{ backgroundColor: t.card, borderRadius: 16, padding: 14, gap: 10 }, style]}>{children}</View>;
}

export function Row({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }, style]}>{children}</View>;
}

export function Field({ label, style, ...p }: TextInputProps & { label: string }) {
  const t = useTheme();
  return (
    <View style={[{ gap: 4, flexGrow: 1, flexShrink: 1, minWidth: 80 }, style as ViewStyle]}>
      <Text style={{ color: t.sub, fontSize: 13, fontWeight: '600' }}>{label}</Text>
      <TextInput
        placeholderTextColor={t.sub}
        {...p}
        style={{
          fontSize: 16,
          color: t.ink,
          backgroundColor: t.bg,
          borderWidth: 1,
          borderColor: t.line,
          borderRadius: 12,
          paddingHorizontal: 12,
          paddingVertical: 10,
          minHeight: 46,
          textAlignVertical: p.multiline ? 'top' : 'center',
        }}
      />
    </View>
  );
}

export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress?: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingHorizontal: 14,
        minHeight: 38,
        justifyContent: 'center',
        borderRadius: 19,
        backgroundColor: on ? t.ink : t.chip,
      }}
    >
      <Text style={{ color: on ? t.bg : t.ink, fontWeight: '600', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <Row>
      {options.map((o) => (
        <Chip key={o.v} label={o.label} on={o.v === value} onPress={() => onChange(o.v)} />
      ))}
    </Row>
  );
}

export function Toggle({ label, value, onChange, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  const t = useTheme();
  return (
    <Pressable onPress={() => onChange(!value)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
      <View style={{ width: 46, height: 28, borderRadius: 14, backgroundColor: value ? t.ok : t.line, padding: 3, alignItems: value ? 'flex-end' : 'flex-start' }}>
        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff' }} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.ink, fontSize: 15, fontWeight: '600' }}>{label}</Text>
        {hint ? <Text style={{ color: t.sub, fontSize: 13 }}>{hint}</Text> : null}
      </View>
    </Pressable>
  );
}

// ---------- toast with optional action (used for Undo) ----------

interface ToastMsg { text: string; action?: { label: string; run: () => void }; tone?: 'ok' | 'warn' | 'info' }
const ToastCtx = createContext<(m: ToastMsg) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastHost({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const op = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback(
    (m: ToastMsg) => {
      setMsg(m);
      Animated.timing(op, { toValue: 1, duration: 120, useNativeDriver: true }).start();
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => Animated.timing(op, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => setMsg(null)), m.action ? 5000 : 2500);
    },
    [op]
  );
  const toneBg = msg?.tone === 'warn' ? t.warn : msg?.tone === 'ok' ? t.ok : t.ink;
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg ? (
        <Animated.View pointerEvents="box-none" style={[styles.toastWrap, { opacity: op }]}>
          <View style={[styles.toast, { backgroundColor: toneBg }]}>
            <Text style={{ color: msg.tone ? '#fff' : t.bg, fontSize: 15, flex: 1, fontWeight: '600' }}>{msg.text}</Text>
            {msg.action ? (
              <Pressable
                onPress={() => {
                  msg.action!.run();
                  setMsg(null);
                }}
                style={{ paddingHorizontal: 12, minHeight: 40, justifyContent: 'center' }}
              >
                <Text style={{ color: msg.tone ? '#fff' : t.bg, fontWeight: '800', fontSize: 15, textDecorationLine: 'underline' }}>{msg.action.label}</Text>
              </Pressable>
            ) : null}
          </View>
        </Animated.View>
      ) : null}
    </ToastCtx.Provider>
  );
}

const styles = StyleSheet.create({
  toastWrap: { position: 'absolute', left: 12, right: 12, bottom: 96, alignItems: 'center' },
  toast: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, paddingLeft: 16, paddingVertical: 6, minHeight: 50, width: '100%', maxWidth: 520 },
});
