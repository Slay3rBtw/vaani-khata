import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LANGS } from './src/i18n';
import { demoData } from './src/logic';
import CustomersScreen from './src/screens/CustomersScreen';
import HomeScreen from './src/screens/HomeScreen';
import ReportsScreen from './src/screens/ReportsScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import { StoreProvider, useStore } from './src/store';
import { AudioProvider } from './src/audio';
import { Btn, Field, P, ToastHost, useTheme } from './src/ui';

type Tab = 'home' | 'customers' | 'reports' | 'settings';
const TABS: { id: Tab; glyph: string }[] = [
  { id: 'home', glyph: '🎙' },
  { id: 'customers', glyph: '👥' },
  { id: 'reports', glyph: '📊' },
  { id: 'settings', glyph: '⚙️' },
];

function Welcome() {
  const th = useTheme();
  const { data, setSettings, replaceAll, t } = useStore();
  const [shop, setShop] = useState('');
  return (
    <ScrollView contentContainerStyle={{ padding: 24, gap: 14, flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
      <View style={{ backgroundColor: th.track, borderRadius: 22, padding: 22, gap: 6 }}>
        <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>Vaani Khata · ವಾಣಿ ಖಾತಾ · वाणी खाता</Text>
        <Text style={{ color: '#fff', fontSize: 32, fontWeight: '900', lineHeight: 38 }}>Speak. Your khata writes itself.</Text>
        <Text style={{ color: '#fff', opacity: 0.92, fontSize: 15 }}>Say “Raju anna took 3 crates of water, paid 200, 150 balance” in your own language. The app records it, keeps every customer's balance and sends receipts on WhatsApp.</Text>
      </View>
      <Text style={{ color: th.ink, fontSize: 18, fontWeight: '800' }}>Choose your language</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {LANGS.map((l) => (
          <Pressable key={l.id} onPress={() => setSettings({ uiLang: l.id, msgLang: l.id, speechLang: l.id === 'en' ? 'unknown' : (l.speech as any) })} style={{ width: '31%', minHeight: 56, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: data.settings.uiLang === l.id ? th.ink : th.chip }}>
            <Text style={{ color: data.settings.uiLang === l.id ? th.bg : th.ink, fontSize: 18, fontWeight: '700' }}>{l.label}</Text>
          </Pressable>
        ))}
      </View>
      <Field label={t('shop_name')} value={shop} onChangeText={setShop} placeholder="Sri Lakshmi Stores" />
      <Btn big title={t('done') + ' →'} kind="track" onPress={() => setSettings({ shopName: shop.trim(), onboarded: true })} />
      <Btn title={t('demo')} kind="ghost" onPress={() => replaceAll(demoData(data))} />
      <P sub style={{ textAlign: 'center' }}>Works offline. Your khata stays on this phone.</P>
    </ScrollView>
  );
}

function Shell() {
  const th = useTheme();
  const ins = useSafeAreaInsets();
  const { data, loaded, t } = useStore();
  const [tab, setTab] = useState<Tab>('home');
  const [openId, setOpenId] = useState<string | null>(null);
  const openCustomer = (id: string) => {
    setOpenId(id);
    setTab('customers');
  };

  if (!loaded)
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: th.bg }}>
        <ActivityIndicator color={th.track} />
      </View>
    );

  return (
    <View style={{ flex: 1, backgroundColor: th.bg, paddingTop: ins.top }}>
      <StatusBar style="auto" />
      <View style={{ flex: 1 }}>
        {!data.settings.onboarded ? (
          <Welcome />
        ) : tab === 'home' ? (
          <HomeScreen openCustomer={openCustomer} />
        ) : tab === 'customers' ? (
          <CustomersScreen openId={openId} setOpenId={setOpenId} />
        ) : tab === 'reports' ? (
          <ReportsScreen openCustomer={openCustomer} />
        ) : (
          <SettingsScreen />
        )}
      </View>
      {data.settings.onboarded ? (
        <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: th.line, backgroundColor: th.bg, paddingBottom: ins.bottom }}>
          {TABS.map((x) => (
            <Pressable
              key={x.id}
              onPress={() => { setTab(x.id); if (x.id === 'customers' && tab === 'customers') setOpenId(null); }}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === x.id }}
              style={{ flex: 1, alignItems: 'center', paddingVertical: 8, minHeight: 58 }}
            >
              <Text style={{ fontSize: 20, opacity: tab === x.id ? 1 : 0.55 }}>{x.glyph}</Text>
              <Text style={{ fontSize: 12, fontWeight: '700', color: tab === x.id ? th.track : th.sub }}>{t('tab_' + x.id)}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <ToastHost>
          <AudioProvider>
            <Shell />
          </AudioProvider>
        </ToastHost>
      </StoreProvider>
    </SafeAreaProvider>
  );
}
