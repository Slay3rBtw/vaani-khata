import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import React, { useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { testKey } from '../ai';
import { LANGS } from '../i18n';
import { AppData, demoData, emptyData, newId, Product, SpeechLang } from '../logic';
import { shareTextFile } from '../share';
import { useStore } from '../store';
import { Btn, Card, Chip, confirmAction, Field, H1, H2, Icon, IconBtn, ListItem, P, Row, Toggle, useTheme, useToast } from '../ui';
import { shopModeAvailable } from '../useShopMode';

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

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const th = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <H2>{title}</H2>
      <View style={{ backgroundColor: th.raised, borderRadius: 18, borderWidth: 1, borderColor: th.line, paddingHorizontal: 16, paddingVertical: 8, gap: 4 }}>{children}</View>
    </View>
  );
}

export default function SettingsScreen() {
  const { data, t, setSettings, apiKey, setApiKey, update, replaceAll, stores, storeId, switchStore, addStore, deleteStore, resetStore } = useStore();
  const [newStore, setNewStore] = useState('');
  const [addingStore, setAddingStore] = useState(false);
  const th = useTheme();
  const toast = useToast();
  const s = data.settings;
  const [key, setKey] = useState(apiKey);
  const [testing, setTesting] = useState(false);
  const [p, setP] = useState({ name: '', aliases: '', unit: '', price: '' });
  const [addingProduct, setAddingProduct] = useState(false);

  const saveKey = async () => {
    await setApiKey(key);
    if (!key.trim()) return;
    setTesting(true);
    try {
      await testKey(key.trim());
      toast({ text: 'Sarvam key works', tone: 'ok' });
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
      toast({ text: `${d.customers.length} customers, ${d.txns.length} entries restored`, tone: 'ok' });
    } catch (e: any) {
      toast({ text: e?.message || String(e), tone: 'warn' });
    }
  };

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, gap: 8, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <H1>{t('tab_settings')}</H1>

      <Group title={t('stores')}>
        {stores.map((x) => (
          <ListItem
            key={x.id}
            icon={x.id === storeId ? 'check-circle' : 'circle'}
            title={x.name || 'My shop'}
            detail={x.id === storeId ? t('store_open') : undefined}
            onPress={x.id === storeId ? undefined : () => switchStore(x.id).then(() => toast({ text: `${t('store_open')}: ${x.name || 'My shop'}`, tone: 'ok' }))}
            right={x.id !== storeId ? <IconBtn icon="trash-2" size={36} tone="plain" label={t('delete')} onPress={() => confirmAction(`${t('delete')} “${x.name || 'My shop'}”?`, t('delete_store_msg'), t('delete'), () => deleteStore(x.id))} /> : undefined}
          />
        ))}
        {addingStore ? (
          <View style={{ gap: 10, paddingVertical: 8 }}>
            <Field label={t('shop_name')} value={newStore} onChangeText={setNewStore} placeholder="Sri Ganesh Flowers" autoFocus />
            <Row>
              <Btn title={t('add_store')} disabled={!newStore.trim()} onPress={() => { addStore(newStore).then(() => toast({ text: `${t('store_open')}: ${newStore.trim()}`, tone: 'ok' })); setNewStore(''); setAddingStore(false); }} />
              <Btn title={t('cancel')} kind="ghost" onPress={() => setAddingStore(false)} />
            </Row>
          </View>
        ) : (
          <ListItem icon="plus" title={t('add_store')} detail={t('add_store_hint')} onPress={() => setAddingStore(true)} />
        )}
      </Group>

      <Group title={t('speech_language')}>
        <Row style={{ paddingVertical: 8 }}>{SPEECH.map((x) => <Chip key={x.v} label={x.v === 'unknown' ? t('auto_detect') : x.label} on={s.speechLang === x.v} onPress={() => setSettings({ speechLang: x.v })} />)}</Row>
        <P sub style={{ fontSize: 13, paddingBottom: 6 }}>Auto works for mixed speech. Picking your language is a little more accurate if you always speak the same one.</P>
        <Toggle label={t('talk_back')} hint={t('talk_back_hint')} value={s.talkBack !== false} onChange={(v) => setSettings({ talkBack: v })} />
        {s.talkBack !== false ? <Toggle label={t('ask_phone_set')} hint={t('ask_phone_hint')} value={s.askPhone !== false} onChange={(v) => setSettings({ askPhone: v })} /> : null}
        <Toggle label={t('speak_back')} value={s.speakBack} onChange={(v) => setSettings({ speakBack: v })} />
        <Toggle label={t('save_auto')} hint={t('save_auto_hint')} value={s.autoSave} onChange={(v) => setSettings({ autoSave: v })} />
      </Group>

      <Group title={t('shop_mode')}>
        <View style={{ paddingVertical: 8, gap: 10 }}>
          <P sub style={{ fontSize: 13 }}>
            The phone listens for free and only sends a sentence to Sarvam when it hears your keyword. Say the keyword, then the entry: “khata, Raju 200 kotru”.
          </P>
          <Field label="Keyword" value={s.triggerWord} onChangeText={(v) => setSettings({ triggerWord: v.trim() })} placeholder="khata" autoCapitalize="none" autoCorrect={false} />
          <P sub style={{ fontSize: 13 }}>Pick a short word you don't say often to customers, like khata, lekha, hisaab or your shop's name. It works in any language.</P>
          {!shopModeAvailable() ? (
            <Row style={{ flexWrap: 'nowrap', gap: 8, alignItems: 'flex-start' }}>
              <Icon name="info" size={16} color={th.saffron} style={{ marginTop: 2 }} />
              <Text style={{ color: th.saffron, fontSize: 13, flex: 1 }}>Shop mode needs the installed app (Android APK or iPhone build). It isn't available in Expo Go or the browser.</Text>
            </Row>
          ) : null}
        </View>
      </Group>

      <Group title="Sarvam AI">
        <View style={{ paddingVertical: 8, gap: 10 }}>
          <P sub style={{ fontSize: 13 }}>Voice notes are read by Sarvam AI, built for Indian languages. The key is stored securely on this phone only.</P>
          <Field label="API key" value={key} onChangeText={setKey} autoCapitalize="none" autoCorrect={false} secureTextEntry={!!apiKey && key === apiKey} placeholder="sk_..." />
          <Row style={{ justifyContent: 'space-between' }}>
            <Pressable onPress={() => Linking.openURL('https://dashboard.sarvam.ai')}>
              <Row style={{ gap: 4 }}>
                <Text style={{ color: th.accent, fontWeight: '600' }}>Get a key</Text>
                <Icon name="external-link" size={14} color={th.accent} />
              </Row>
            </Pressable>
            <Row style={{ gap: 10 }}>
              <Row style={{ gap: 6 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: apiKey ? th.adv : th.faint }} />
                <Text style={{ color: th.sub, fontSize: 13 }}>{apiKey ? 'Connected' : 'Not set'}</Text>
              </Row>
              <Btn title={testing ? 'Testing…' : t('save')} onPress={saveKey} disabled={testing} />
            </Row>
          </Row>
        </View>
      </Group>

      <Group title={t('shop')}>
        <View style={{ paddingVertical: 8, gap: 10 }}>
          <Field label={t('shop_name')} value={s.shopName} onChangeText={(v) => setSettings({ shopName: v })} />
          <Field label={t('phone')} value={s.shopPhone} onChangeText={(v) => setSettings({ shopPhone: v })} keyboardType="phone-pad" />
          <Field label={t('upi_id')} value={s.upiId} onChangeText={(v) => setSettings({ upiId: v.trim() })} autoCapitalize="none" placeholder="shopname@okaxis" />
        </View>
      </Group>

      <Group title={t('app_language')}>
        <Row style={{ paddingVertical: 8 }}>{LANGS.map((l) => <Chip key={l.id} label={l.label} on={s.uiLang === l.id} onPress={() => setSettings({ uiLang: l.id })} />)}</Row>
      </Group>
      <Group title={t('message_language')}>
        <Row style={{ paddingVertical: 8 }}>{LANGS.map((l) => <Chip key={l.id} label={l.label} on={s.msgLang === l.id} onPress={() => setSettings({ msgLang: l.id })} />)}</Row>
      </Group>

      <Group title={t('products')}>
        {data.products.map((x) => (
          <ListItem
            key={x.id}
            title={x.name}
            detail={[x.price != null ? `₹${x.price}${x.unit ? ' / ' + x.unit : ''}` : '', x.aliases.join(', ')].filter(Boolean).join(' · ')}
            right={
              <Pressable onPress={() => update((d) => ({ ...d, products: d.products.filter((y) => y.id !== x.id) }), 'delete product')} hitSlop={10}>
                <Icon name="x" size={18} color={th.faint} />
              </Pressable>
            }
          />
        ))}
        {addingProduct ? (
          <View style={{ gap: 10, paddingVertical: 8 }}>
            <Field label={t('name')} value={p.name} onChangeText={(v) => setP({ ...p, name: v })} placeholder="Water crate" autoFocus />
            <Field label="Other names (any language)" value={p.aliases} onChangeText={(v) => setP({ ...p, aliases: v })} placeholder="neeru, paani, vellam" />
            <Row style={{ flexWrap: 'nowrap' }}>
              <Field label="Unit" value={p.unit} onChangeText={(v) => setP({ ...p, unit: v })} placeholder="crate" />
              <Field label="Price ₹" value={p.price} onChangeText={(v) => setP({ ...p, price: v })} keyboardType="decimal-pad" />
            </Row>
            <Row>
              <Btn title={t('add')} disabled={!p.name.trim()} onPress={() => {
                const prod: Product = { id: newId(), name: p.name.trim(), aliases: p.aliases.split(',').map((x) => x.trim()).filter(Boolean), unit: p.unit.trim() || undefined, price: p.price ? Number(p.price) : undefined };
                update((d) => ({ ...d, products: [...d.products, prod] }), 'add product');
                setP({ name: '', aliases: '', unit: '', price: '' });
                setAddingProduct(false);
              }} />
              <Btn title={t('cancel')} kind="ghost" onPress={() => setAddingProduct(false)} />
            </Row>
          </View>
        ) : (
          <ListItem icon="plus" title={t('add')} detail="Usual prices fill in amounts, and the names help the voice reading." onPress={() => setAddingProduct(true)} />
        )}
      </Group>

      <Group title={t('backup')}>
        <ListItem icon="download" title={t('backup')} detail="Save a copy to WhatsApp or Google Drive" onPress={() => shareTextFile(`vaani-khata-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ ...data, notes: [] }), 'application/json').catch((e) => toast({ text: String(e?.message || e), tone: 'warn' }))} />
        <ListItem icon="upload" title={t('restore')} onPress={restore} />
        <ListItem icon="shopping-bag" title={t('demo')} onPress={() => confirmAction(t('demo') + '?', t('demo_msg'), t('demo'), () => replaceAll(demoData({ ...data })))} />
      </Group>

      <Group title={t('danger_zone')}>
        <ListItem
          icon="alert-octagon"
          title={t('reset_store')}
          detail={t('reset_store_hint')}
          onPress={() =>
            confirmAction(`${t('reset_store')}: ${s.shopName || 'My shop'}?`, t('reset_store_msg').replace('{c}', String(data.customers.length)).replace('{e}', String(data.txns.length)), t('reset'), () => {
              resetStore();
              toast({ text: t('reset_done'), tone: 'ok' });
            })
          }
        />
      </Group>
      <P sub style={{ marginTop: 16, fontSize: 12, textAlign: 'center' }}>Vaani Khata 1.1 · Speech: Sarvam Saaras v4 · Understanding: {s.llmModel}</P>
    </ScrollView>
  );
}
