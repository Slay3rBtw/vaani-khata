import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Pressable, Text, View } from 'react-native';
import { useTheme } from './ui';

export default function MicButton({ recording, working, level, onPress, size = 168, label }: { recording: boolean; working: boolean; level: number; onPress: () => void; size?: number; label: string }) {
  const th = useTheme();
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!recording) return;
    const loop = Animated.loop(Animated.sequence([Animated.timing(pulse, { toValue: 1, duration: 600, useNativeDriver: true }), Animated.timing(pulse, { toValue: 0, duration: 600, useNativeDriver: true })]));
    loop.start();
    return () => loop.stop();
  }, [recording, pulse]);
  const outer = size * 1.2;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: outer, height: outer, alignItems: 'center', justifyContent: 'center' }}>
      {recording ? (
        <Animated.View style={{ position: 'absolute', width: outer, height: outer, borderRadius: outer / 2, backgroundColor: th.saffron, opacity: 0.25, transform: [{ scale: Animated.add(0.85, Animated.multiply(pulse, 0.1 + level * 0.2)) }] }} />
      ) : null}
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: recording ? th.saffron : th.track, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 6 }}>
        {working ? <ActivityIndicator color="#fff" size="large" /> : <Text style={{ fontSize: size * 0.38, color: '#fff' }}>{recording ? '■' : '🎙'}</Text>}
      </View>
    </Pressable>
  );
}
