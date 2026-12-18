import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import React, { useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { testKey } from '../ai';
import { testGeminiKey } from '../gate';
import { LANGS } from '../i18n';
import { AppData, demoData, emptyData, newId, Product, SpeechLang } from '../logic';
import { shareTextFile } from '../share';
import { useStore } from '../store';
import { Btn, Card, Chip, Field, H1, H2, P, Row, Toggle, useTheme, useToast } from '../ui';

const SPEECH: { v: SpeechLang; label: string }[] = [
  { v: 'unknown', label: 'Auto' },
  { v: 'kn-IN', label: 'ಕನ್ನಡ' },
  { v: 'hi-IN', label: 'हिन्दी' },
  { v: 'ml-IN', label: 'മലയാളം' },
  { v: 'ta-IN', label: 'தமிழ்' },
  { v: 'te-IN', label: 'తెలుగు' },
  { v: 'en-IN', label: 'English' },
  { v: 'mr-IN', label: 'मराठी' },
  { v: 'bn-IN', label: 'বাংলা' },
  { v: 'gu-IN', label: 'ગુજરાતી' },
  { v: 'pa-IN', label: 'ਪੰਜਾਬੀ' },
  { v: 'od-IN', label: 'ଓଡ଼ିଆ' },
];

export default function SettingsScreen() {
  const { data, t, setSettings, apiKey, setApiKey, geminiKey, setGeminiKey, update, replaceAll } = useStore();
  const [gkey, setGkey] = useState(geminiKey);
  const th = useTheme();
  const toast = useToast();
  const s = data.settings;
  const [key, setKey] = useState(apiKey);
  const [testing, setTesting] = useState(false);
  const [p, setP] = useState({ name: '', aliases: '', unit: '', price: '' });

  const saveKey = async () => {
    await setApiKey(key);
    if (!key.trim()) return;
    setTesting(true);
    try {
      await testKey(key.trim());
      toast({ text: '✓ Sarvam key works', tone: 'ok' });
    } catch (e: any) {
      toast({ text: e?.message || String(e), tone: 'warn' });
    } finally {
      setTesting(false);
    }
  };

  const restore = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', '*/*'], copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.[0]) return;
    try {
      const txt = Platform.OS === 'web' ? await (await fetch(res.assets[0].uri)).text() : await new File(res.assets[0].uri).text();
      const d = JSON.parse(txt) as AppData;
      if (d.version !== 1 || !Array.isArray(d.txns)) throw new Error('This is not a Vaani Khata backup.');
      replaceAll({ ...emptyData(), ...d, notes: [] });
      toast({ text: `✓ ${d.customers.length} customers, ${d.txns.length} entries`, tone: 'ok' });
    } catch (e: any) {
      toast({ text: e?.message || String(e), tone: 'warn' });
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <H1>{t('tab_settings')}</H1>

      <H2>{t('app_language')}</H2>
      <Row>{LANGS.map((l) => <Chip key={l.id} label={l.label} on={s.uiLang === l.id} onPress={() => setSettings({ uiLang: l.id })} />)}</Row>
      <H2>{t('message_language')}</H2>
      <Row>{LANGS.map((l) => <Chip key={l.id} label={l.label} on={s.msgLang === l.id} onPress={() => setSettings({ msgLang: l.id })} />)}</Row>

      <H2>🎙 {t('speech_language')}</H2>
      <Row>{SPEECH.map((x) => <Chip key={x.v} label={x.v === 'unknown' ? t('auto_detect') : x.label} on={s.speechLang === x.v} onPress={() => setSettings({ speechLang: x.v })} />)}</Row>
      <P sub>Auto works for mixed speech. Picking your language is a little more accurate if you always speak the same one.</P>
      <Toggle label={t('speak_back')} value={s.speakBack} onChange={(v) => setSettings({ speakBack: v })} />
      <Field label={'👂 ' + t('shop_mode') + ': ' + t('trigger_word')} value={s.triggerWord} onChangeText={(v) => setSettings({ triggerWord: v.trim() })} placeholder="khata" autoCapitalize="none" />
      <P sub>{t('trigger_hint')}</P>
      <Toggle label={t('save_auto')} hint={t('save_auto_hint')} value={s.autoSave} onChange={(v) => setSettings({ autoSave: v })} />

      <Card>
        <Text style={{ color: th.ink, fontWeight: '800', fontSize: 16 }}>{t('api_key')}</Text>
        <P sub>Voice notes are read by Sarvam AI, built for Indian languages. Make a free account, open API keys, and paste the key here. It is stored securely on this phone only.</P>
        <Pressable onPress={() => Linking.openURL('https://dashboard.sarvam.ai')}><Text style={{ color: th.accent, fontWeight: '700' }}>dashboard.sarvam.ai ↗</Text></Pressable>
        <Field label="API key" value={key} onChangeText={setKey} autoCapitalize="none" autoCorrect={false} secureTextEntry={!!apiKey && key === apiKey} placeholder="sk_..." />
        <Row>
          <Btn title={testing ? '…' : apiKey ? t('save') + ' & test' : t('save')} onPress={saveKey} disabled={testing} />
          {apiKey ? <Text style={{ color: th.adv, fontWeight: '700' }}>● connected</Text> : <Text style={{ color: th.saffron, fontWeight: '700' }}>● not set</Text>}
        </Row>
      </Card>

      <Card>
        <Text style={{ color: th.ink, fontWeight: '800', fontSize: 16 }}>👂 {t('shop_mode')}: free filter (optional)</Text>
        <P sub>In Shop mode, a free Gemini check listens to each clip first and throws away ordinary talk, so Sarvam credits are only used for real khata notes. Get a free key at Google AI Studio (sign in with your Google account, then “Create API key”). Your Gemini or ChatGPT subscription is not needed and does not include this.</P>
        <P sub>Note: on Google's free tier, Google may use the clips to improve its products. Leave this empty if you don't want that.</P>
        <Pressable onPress={() => Linking.openURL('https://aistudio.google.com/apikey')}><Text style={{ color: th.accent, fontWeight: '700' }}>aistudio.google.com/apikey ↗</Text></Pressable>
        <Field label="Gemini API key" value={gkey} onChangeText={setGkey} autoCapitalize="none" autoCorrect={false} secureTextEntry={!!geminiKey && gkey === geminiKey} placeholder="AIza..." />
        <Row>
          <Btn title={t('save') + (gkey.trim() ? ' & test' : '')} onPress={async () => {
            await setGeminiKey(gkey);
            if (!gkey.trim()) return;
            try { await testGeminiKey(gkey.trim()); toast({ text: '✓ Gemini key works', tone: 'ok' }); } catch (e: any) { toast({ text: e?.message || String(e), tone: 'warn' }); }
          }} />
          {geminiKey ? <Text style={{ color: th.adv, fontWeight: '700' }}>● on</Text> : <Text style={{ color: th.sub, fontWeight: '700' }}>● off</Text>}
        </Row>
      </Card>

      <H2>{t('shop')}</H2>
      <Field label={t('shop_name')} value={s.shopName} onChangeText={(v) => setSettings({ shopName: v })} />
      <Field label={t('phone')} value={s.shopPhone} onChangeText={(v) => setSettings({ shopPhone: v })} keyboardType="phone-pad" />
      <Field label={t('upi_id')} value={s.upiId} onChangeText={(v) => setSettings({ upiId: v.trim() })} autoCapitalize="none" placeholder="shopname@okaxis" />

      <H2>{t('products')}</H2>
      <P sub>Add what you sell with the usual price. Then “3 crates water” fills in the amount, and the names you add help the voice reading.</P>
      {data.products.map((x) => (
        <Row key={x.id} style={{ justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: th.line, flexWrap: 'nowrap' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: th.ink, fontWeight: '700' }}>{x.name}</Text>
            {x.aliases.length ? <Text style={{ color: th.sub, fontSize: 13 }}>{x.aliases.join(', ')}</Text> : null}
          </View>
          <Text style={{ color: th.ink }}>{x.price != null ? `₹${x.price}${x.unit ? '/' + x.unit : ''}` : ''}</Text>
          <Pressable onPress={() => update((d) => ({ ...d, products: d.products.filter((y) => y.id !== x.id) }), 'delete product')} hitSlop={10}><Text style={{ color: th.sub, fontSize: 20, paddingLeft: 10 }}>×</Text></Pressable>
        </Row>
      ))}
      <Card>
        <Field label={t('name')} value={p.name} onChangeText={(v) => setP({ ...p, name: v })} placeholder="Water crate" />
        <Field label="Other names (any language)" value={p.aliases} onChangeText={(v) => setP({ ...p, aliases: v })} placeholder="neeru, paani, vellam" />
        <Row style={{ flexWrap: 'nowrap' }}>
          <Field label="Unit" value={p.unit} onChangeText={(v) => setP({ ...p, unit: v })} placeholder="crate" />
          <Field label="Price ₹" value={p.price} onChangeText={(v) => setP({ ...p, price: v })} keyboardType="decimal-pad" />
        </Row>
        <Btn title={'+ ' + t('add')} disabled={!p.name.trim()} onPress={() => {
          const prod: Product = { id: newId(), name: p.name.trim(), aliases: p.aliases.split(',').map((x) => x.trim()).filter(Boolean), unit: p.unit.trim() || undefined, price: p.price ? Number(p.price) : undefined };
          update((d) => ({ ...d, products: [...d.products, prod] }), 'add product');
          setP({ name: '', aliases: '', unit: '', price: '' });
        }} />
      </Card>

      <H2>{t('backup')}</H2>
      <P sub>Everything is saved on this phone and works without internet. Keep a backup file in WhatsApp or Google Drive in case the phone is lost.</P>
      <Row>
        <Btn title={'⬇ ' + t('backup')} kind="ghost" onPress={() => shareTextFile(`vaani-khata-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ ...data, notes: [] }), 'application/json').catch((e) => toast({ text: String(e?.message || e), tone: 'warn' }))} />
        <Btn title={'⬆ ' + t('restore')} kind="ghost" onPress={restore} />
      </Row>
      <Row>
        <Btn title={t('demo')} kind="quiet" onPress={() => replaceAll(demoData({ ...data }))} />
      </Row>
      <P sub style={{ marginTop: 12 }}>Vaani Khata 1.0 · Speech: Sarvam Saaras v4 · Understanding: {s.llmModel}</P>
    </ScrollView>
  );
}
