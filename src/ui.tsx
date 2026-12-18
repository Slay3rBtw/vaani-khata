// Design system: calm neutrals, one brand green, red for money owed, line icons (Feather), generous spacing.
import { Feather } from '@expo/vector-icons';
import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Alert, Animated, Platform, Pressable, StyleProp, StyleSheet, Text, TextInput, TextInputProps, TextStyle, useColorScheme, View, ViewStyle } from 'react-native';

const light = {
  bg: '#FFFFFF',
  card: '#F5F6F8', // quiet surface
  raised: '#FFFFFF',
  ink: '#0B0D12',
  sub: '#667085',
  faint: '#98A2B3',
  line: '#EAECF0',
  track: '#0B7A57', // brand green
  brandSoft: '#E7F4EF',
  trackInk: '#FFFFFF',
  accent: '#0B7A57',
  saffron: '#DC6803', // attention
  saffronSoft: '#FEF0C7',
  owe: '#D92D20',
  oweSoft: '#FEE4E2',
  adv: '#079455',
  advSoft: '#DCFAE6',
  warn: '#DC6803',
  ok: '#079455',
  danger: '#D92D20',
  chip: '#F2F4F7',
};
const dark: typeof light = {
  bg: '#0B0D12',
  card: '#161A22',
  raised: '#1D222C',
  ink: '#F5F6F8',
  sub: '#98A2B3',
  faint: '#667085',
  line: '#242A35',
  track: '#27B386',
  brandSoft: '#0F2A22',
  trackInk: '#04130E',
  accent: '#3CCB9A',
  saffron: '#F79009',
  saffronSoft: '#3A2606',
  owe: '#F97066',
  oweSoft: '#3A1513',
  adv: '#47CD89',
  advSoft: '#0F2A1C',
  warn: '#F79009',
  ok: '#47CD89',
  danger: '#F97066',
  chip: '#1D222C',
};
export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export const font = {
  num: { fontVariant: ['tabular-nums'] as TextStyle['fontVariant'], fontWeight: '700' as const },
};

export type IconName = React.ComponentProps<typeof Feather>['name'];
export function Icon({ name, size = 20, color, style }: { name: IconName; size?: number; color?: string; style?: StyleProp<TextStyle> }) {
  const t = useTheme();
  return <Feather name={name} size={size} color={color || t.ink} style={style} />;
}

export function H1({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  const t = useTheme();
  return <Text style={[{ fontSize: 30, fontWeight: '700', color: t.ink, letterSpacing: -0.8 }, style]}>{children}</Text>;
}
/** Small grey section label, e.g. "RECENT". */
export function H2({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  const t = useTheme();
  return <Text style={[{ fontSize: 13, fontWeight: '600', color: t.sub, marginTop: 14, textTransform: 'uppercase', letterSpacing: 0.6 }, style]}>{children}</Text>;
}
export function P({ children, style, sub }: { children: React.ReactNode; style?: StyleProp<TextStyle>; sub?: boolean }) {
  const t = useTheme();
  return <Text style={[{ fontSize: 15, lineHeight: 21, color: sub ? t.sub : t.ink }, style]}>{children}</Text>;
}

type Kind = 'primary' | 'track' | 'ghost' | 'danger' | 'quiet' | 'dark';
export function Btn({ title, onPress, kind = 'primary', style, big, disabled, icon }: { title: string; onPress: () => void; kind?: Kind; style?: StyleProp<ViewStyle>; big?: boolean; disabled?: boolean; icon?: IconName }) {
  const t = useTheme();
  const bg = { primary: t.track, track: t.track, dark: t.ink, ghost: 'transparent', danger: t.oweSoft, quiet: t.chip }[kind];
  const fg = { primary: t.trackInk, track: t.trackInk, dark: t.bg, ghost: t.accent, danger: t.owe, quiet: t.ink }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        { backgroundColor: bg, minHeight: big ? 56 : 46, paddingHorizontal: kind === 'ghost' ? 4 : 16, borderRadius: 14, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 },
        style,
      ]}
    >
      {icon ? <Feather name={icon} size={big ? 20 : 17} color={fg} /> : null}
      {title ? <Text style={{ color: fg, fontWeight: '600', fontSize: big ? 17 : 15 }}>{title}</Text> : null}
    </Pressable>
  );
}

export function IconBtn({ icon, onPress, label, tone = 'quiet', size = 44 }: { icon: IconName; onPress: () => void; label: string; tone?: 'quiet' | 'brand' | 'plain'; size?: number }) {
  const t = useTheme();
  const bg = tone === 'brand' ? t.track : tone === 'quiet' ? t.chip : 'transparent';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6} style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Feather name={icon} size={size * 0.45} color={tone === 'brand' ? t.trackInk : t.ink} />
    </Pressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[{ backgroundColor: t.raised, borderRadius: 18, padding: 16, gap: 10, borderWidth: 1, borderColor: t.line }, style]}>{children}</View>;
}

export function Row({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }, style]}>{children}</View>;
}

/** Initials in a soft circle: a calmer stand-in for photos and emoji. */
export function Avatar({ name, size = 42, tone }: { name: string; size?: number; tone?: 'owe' | 'adv' | 'plain' }) {
  const t = useTheme();
  const initials = (name || '?').trim().split(/\s+/).slice(0, 2).map((w) => Array.from(w)[0] || '').join('').toUpperCase();
  const bg = tone === 'owe' ? t.oweSoft : tone === 'adv' ? t.advSoft : t.brandSoft;
  const fg = tone === 'owe' ? t.owe : tone === 'adv' ? t.adv : t.track;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: fg, fontWeight: '700', fontSize: size * 0.36 }}>{initials}</Text>
    </View>
  );
}

/** Icon in a soft circle for list rows without a voice note. */
export function IconDot({ icon, tone = 'plain', size = 40 }: { icon: IconName; tone?: 'owe' | 'adv' | 'plain'; size?: number }) {
  const t = useTheme();
  const bg = tone === 'owe' ? t.oweSoft : tone === 'adv' ? t.advSoft : t.chip;
  const fg = tone === 'owe' ? t.owe : tone === 'adv' ? t.adv : t.sub;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Feather name={icon} size={size * 0.45} color={fg} />
    </View>
  );
}

export function Field({ label, style, ...p }: TextInputProps & { label: string }) {
  const t = useTheme();
  return (
    <View style={[{ gap: 6, flexGrow: 1, flexShrink: 1, minWidth: 80 }, style as ViewStyle]}>
      {label ? <Text style={{ color: t.sub, fontSize: 13, fontWeight: '500' }}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={t.faint}
        {...p}
        style={{ fontSize: 16, color: t.ink, backgroundColor: t.card, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 48, textAlignVertical: p.multiline ? 'top' : 'center' }}
      />
    </View>
  );
}

export function Chip({ label, on, onPress, icon }: { label: string; on?: boolean; onPress?: () => void; icon?: IconName }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} style={{ paddingHorizontal: 14, minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 18, backgroundColor: on ? t.ink : t.chip }}>
      {icon ? <Feather name={icon} size={14} color={on ? t.bg : t.ink} /> : null}
      <Text style={{ color: on ? t.bg : t.ink, fontWeight: '500', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

/** iOS-style segmented control. */
export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: t.chip, borderRadius: 12, padding: 3 }}>
      {options.map((o) => {
        const on = o.v === value;
        return (
          <Pressable key={o.v} onPress={() => onChange(o.v)} style={{ flex: 1, minHeight: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.raised : 'transparent', shadowColor: '#000', shadowOpacity: on ? 0.08 : 0, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: on ? 1 : 0 }}>
            <Text style={{ color: on ? t.ink : t.sub, fontWeight: on ? '600' : '500', fontSize: 14 }} numberOfLines={1}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Toggle({ label, value, onChange, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  const t = useTheme();
  return (
    <Pressable onPress={() => onChange(!value)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.ink, fontSize: 15, fontWeight: '500' }}>{label}</Text>
        {hint ? <Text style={{ color: t.sub, fontSize: 13, marginTop: 2 }}>{hint}</Text> : null}
      </View>
      <View style={{ width: 46, height: 28, borderRadius: 14, backgroundColor: value ? t.track : t.line, padding: 3, alignItems: value ? 'flex-end' : 'flex-start' }}>
        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff' }} />
      </View>
    </Pressable>
  );
}

/** A tappable settings/list row with an icon, title, optional detail and chevron. */
export function ListItem({ icon, title, detail, onPress, right }: { icon?: IconName; title: string; detail?: string; onPress?: () => void; right?: React.ReactNode }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 8, opacity: pressed && onPress ? 0.6 : 1 })}>
      {icon ? <Feather name={icon} size={19} color={t.sub} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.ink, fontSize: 15, fontWeight: '500' }}>{title}</Text>
        {detail ? <Text style={{ color: t.sub, fontSize: 13, marginTop: 1 }} numberOfLines={2}>{detail}</Text> : null}
      </View>
      {right}
      {onPress && !right ? <Feather name="chevron-right" size={18} color={t.faint} /> : null}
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
      timer.current = setTimeout(() => Animated.timing(op, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => setMsg(null)), m.action ? 5000 : 2800);
    },
    [op]
  );
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg ? (
        <Animated.View pointerEvents="box-none" style={[styles.toastWrap, { opacity: op }]}>
          <View style={[styles.toast, { backgroundColor: t.ink }]}>
            <Feather name={msg.tone === 'warn' ? 'alert-circle' : msg.tone === 'ok' ? 'check-circle' : 'info'} size={18} color={msg.tone === 'warn' ? '#FDB022' : msg.tone === 'ok' ? '#47CD89' : t.bg} />
            <Text style={{ color: t.bg, fontSize: 15, flex: 1, fontWeight: '500' }}>{msg.text}</Text>
            {msg.action ? (
              <Pressable onPress={() => { msg.action!.run(); setMsg(null); }} style={{ paddingHorizontal: 12, minHeight: 40, justifyContent: 'center' }}>
                <Text style={{ color: t.bg, fontWeight: '700', fontSize: 15 }}>{msg.action.label}</Text>
              </Pressable>
            ) : null}
          </View>
        </Animated.View>
      ) : null}
    </ToastCtx.Provider>
  );
}

const styles = StyleSheet.create({
  toastWrap: { position: 'absolute', left: 16, right: 16, bottom: 96, alignItems: 'center' },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, paddingLeft: 16, paddingVertical: 8, minHeight: 52, width: '100%', maxWidth: 520 },
});

/** Ask before doing something that removes data. Uses the system dialog on phones. */
export function confirmAction(title: string, message: string, okLabel: string, run: () => void, cancelLabel = 'Cancel') {
  if (Platform.OS === 'web') {
    if ((globalThis as any).confirm?.(`${title}\n\n${message}`)) run();
    return;
  }
  Alert.alert(title, message, [
    { text: cancelLabel, style: 'cancel' },
    { text: okLabel, style: 'destructive', onPress: run },
  ]);
}

/** Round tick box for "select" lists. */
export function Check({ on, onPress, label }: { on: boolean; onPress: () => void; label?: string }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={label} onPress={onPress} hitSlop={8} style={{ width: 26, height: 26, borderRadius: 13, borderWidth: on ? 0 : 1.5, borderColor: t.faint, backgroundColor: on ? t.track : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
      {on ? <Feather name="check" size={16} color={t.trackInk} /> : null}
    </Pressable>
  );
}

/** Bar shown while picking items: count, Select all, and the destructive action. */
export function SelectBar({ count, total, onAll, onDone, actions }: { count: number; total: number; onAll: () => void; onDone: () => void; actions: { label: string; icon: IconName; danger?: boolean; run: () => void }[] }) {
  const t = useTheme();
  return (
    <View style={{ backgroundColor: t.card, borderRadius: 14, padding: 10, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable onPress={onAll} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
          <Check on={count === total && total > 0} onPress={onAll} label="Select all" />
          <Text style={{ color: t.ink, fontWeight: '600', fontSize: 15 }}>{count === total && total > 0 ? `All ${total} selected` : count ? `${count} selected · Select all` : 'Select all'}</Text>
        </Pressable>
        <Pressable onPress={onDone} hitSlop={8}><Text style={{ color: t.accent, fontWeight: '600', fontSize: 15 }}>Done</Text></Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {actions.map((a) => (
          <Btn key={a.label} icon={a.icon} title={a.label} kind={a.danger ? 'danger' : 'quiet'} disabled={!count} onPress={a.run} style={{ flex: 1 }} />
        ))}
      </View>
    </View>
  );
}
