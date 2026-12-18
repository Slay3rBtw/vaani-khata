import * as Speech from 'expo-speech';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { textToDraft } from '../ai';
import { PlayButton } from '../audio';
import ConfirmSheet from '../ConfirmSheet';
import { LANGS, spokenConfirm, titleFor } from '../i18n';
import MicButton from '../MicButton';
import { balanceOf, balances, dayStart, Draft, fmtDate, fmtTime, reconcile, rupees, summary, Txn } from '../logic';
import { openWhatsApp, receiptText } from '../share';
import { useStore } from '../store';
import { Btn, Card, Check, confirmAction, Field, H2, Icon, IconDot, P, Row, SelectBar, useTheme, useToast } from '../ui';
import { useShopMode } from '../useShopMode';
import { useVoice } from '../useVoice';

/** One ledger line: play button for voice entries, a plain-language title, time and the balance change. */
export function EntryRow({ x, onPress, balance, withDate }: { x: Txn; onPress?: () => void; balance?: number; withDate?: boolean }) {
  const { data, lang, t } = useStore();
  const th = useTheme();
  const name = x.customerId ? data.customers.find((c) => c.id === x.customerId)?.name || '?' : '';
  const dl = x.total - x.paid;
  const title = titleFor(lang, name, x);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, opacity: pressed && onPress ? 0.6 : 1 })}>
      {x.audioUri ? (
        <PlayButton uri={x.audioUri} size={40} />
      ) : (
        <IconDot icon={x.kind === 'payment' ? 'arrow-down-left' : x.kind === 'cash' ? 'shopping-bag' : 'arrow-up-right'} tone={x.kind === 'payment' ? 'adv' : x.kind === 'cash' ? 'plain' : 'owe'} />
      )}
      <View style={{ flex: 1 }}>
        <Text style={{ color: th.ink, fontSize: 15, fontWeight: '600' }} numberOfLines={2}>{title}</Text>
        <Text style={{ color: th.sub, fontSize: 13, marginTop: 2 }} numberOfLines={1}>{withDate ? fmtDate(x.at, true) : fmtTime(x.at)}{x.note ? ' · ' + x.note : ''}</Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={{ fontWeight: '700', fontSize: 15, fontVariant: ['tabular-nums'], color: dl > 0 ? th.owe : dl < 0 ? th.adv : th.ink }}>{dl === 0 ? rupees(x.total) : rupees(dl, { sign: true })}</Text>
        {balance != null ? <Text style={{ color: th.faint, fontSize: 12, marginTop: 2 }}>{t('balance')} {rupees(balance)}</Text> : null}
      </View>
    </Pressable>
  );
}

/** After saving: Undo toast, the new balance read aloud, and a one-tap WhatsApp receipt. */
export function useAfterSave() {
  const { data, t, undo, lang } = useStore();
  const th = useTheme();
  const toast = useToast();
  const [lastId, setLastId] = useState<string | null>(null);
  const spoken = useRef<string | null>(null);
  const txn = lastId ? data.txns.find((x) => x.id === lastId) : undefined;
  const cust = txn?.customerId ? data.customers.find((c) => c.id === txn.customerId) : undefined;
  useEffect(() => {
    if (!lastId) return;
    const h = setTimeout(() => setLastId(null), 15000);
    return () => clearTimeout(h);
  }, [lastId]);
  useEffect(() => {
    if (!txn || !cust || spoken.current === txn.id || !data.settings.speakBack) return;
    spoken.current = txn.id;
    Speech.stop();
    Speech.speak(spokenConfirm(lang, cust.name, rupees(balanceOf(data, cust.id)).replace('₹', '') + ' rupees'), { language: LANGS.find((l) => l.id === lang)?.speech });
  }, [txn, cust, data, lang]);
  const onSaved = (ids: string[]) => {
    toast({ text: t('saved'), tone: 'ok', action: { label: t('undo'), run: () => undo() } });
    if (ids.length) setLastId(ids[ids.length - 1]);
  };
  const card =
    txn && cust ? (
      <Card style={{ backgroundColor: th.brandSoft, borderColor: th.brandSoft }}>
        <Row style={{ flexWrap: 'nowrap', gap: 10 }}>
          <Icon name="check-circle" size={20} color={th.track} />
          <Text style={{ color: th.ink, fontSize: 15, flex: 1 }}>
            {cust.name} · {t('new_balance')} <Text style={{ fontWeight: '700' }}>{rupees(balanceOf(data, cust.id))}</Text>
          </Text>
        </Row>
        <Row>
          <Btn icon="message-circle" title={t('receipt')} kind="primary" onPress={() => { openWhatsApp(cust.phone, receiptText(data, txn)); setLastId(null); }} />
          <Btn title={t('done')} kind="ghost" onPress={() => setLastId(null)} />
        </Row>
      </Card>
    ) : null;
  return { onSaved, card };
}

export default function HomeScreen({ openCustomer }: { openCustomer: (id: string) => void }) {
  const { data, t, apiKey, online, processNote, busyNotes, update, lang, undo, commitDraft, stores, storeId, switchStore } = useStore();
  const th = useTheme();
  const toast = useToast();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');
  const after = useAfterSave();
  const voice = useVoice({ onDraft: setDraft, onAutoSaved: after.onSaved });
  // Hands-free drafts wait in "To check" instead of popping up while the shopkeeper is busy.
  const shop = useShopMode(() => {});

  const submitText = async () => {
    if (!text.trim()) return;
    voice.setWorking(true);
    try {
      voice.handleDraft(await textToDraft(apiKey, data, text.trim()));
      setText('');
      setTyping(false);
    } catch (e: any) {
      toast({ text: e?.message || String(e), tone: 'warn' });
    } finally {
      voice.setWorking(false);
    }
  };

  // "Select" mode for the To check and waiting lists.
  const [sel, setSel] = useState<'drafts' | 'notes' | null>(null);
  const [pickStore, setPickStore] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const startSel = (k: 'drafts' | 'notes') => { setSel(k); setPicked(new Set()); };
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const removeSelected = (k: 'drafts' | 'notes') => {
    const ids = picked;
    update((x) => (k === 'drafts' ? { ...x, drafts: x.drafts.filter((d) => !ids.has(d.id)) } : { ...x, notes: x.notes.filter((n) => !ids.has(n.id)) }), 'remove');
    setSel(null);
    toast({ text: `${ids.size} removed`, tone: 'ok', action: { label: t('undo'), run: () => undo() } });
  };
  const saveSelected = () => {
    let n = 0;
    for (const d of data.drafts.filter((x) => picked.has(x.id))) {
      const clean = d.entries.map((e) => reconcile({ ...e, warnings: [] })).filter((e) => e.total || e.paid);
      if (clean.length) { commitDraft(d, clean); n += clean.length; }
    }
    setSel(null);
    toast({ text: `${n} ${t('saved').toLowerCase()}`, tone: 'ok' });
  };

  const now = Date.now();
  const today = summary(data, dayStart(now), now);
  const outstanding = useMemo(() => {
    let s = 0;
    balances(data).forEach((v) => (s += v > 0 ? v : 0));
    return s;
  }, [data]);
  const recent = useMemo(() => [...data.txns].sort((a, b) => b.at - a.at).slice(0, 15), [data.txns]);
  const firstTime = data.txns.length === 0;
  const idle = !voice.recording && !voice.working;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, gap: 12, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        {/* Header: what matters most, at a glance. */}
        <Row style={{ justifyContent: 'space-between' }}>
          <Pressable onPress={() => stores.length > 1 && setPickStore(!pickStore)} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={{ color: th.sub, fontSize: 15, fontWeight: '500' }}>{data.settings.shopName || 'Vaani Khata'}</Text>
            {stores.length > 1 ? <Icon name={pickStore ? 'chevron-up' : 'chevron-down'} size={16} color={th.sub} /> : null}
          </Pressable>
          {!online ? (
            <Row style={{ backgroundColor: th.chip, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, gap: 6 }}>
              <Icon name="wifi-off" size={13} color={th.sub} />
              <Text style={{ color: th.sub, fontSize: 12, fontWeight: '500' }}>Offline</Text>
            </Row>
          ) : null}
        </Row>
        {pickStore ? (
          <Card style={{ paddingVertical: 6, gap: 0 }}>
            {stores.map((x) => (
              <Pressable key={x.id} onPress={() => { setPickStore(false); switchStore(x.id); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46 }}>
                <Icon name={x.id === storeId ? 'check-circle' : 'circle'} size={18} color={x.id === storeId ? th.track : th.faint} />
                <Text style={{ color: th.ink, fontSize: 16, fontWeight: x.id === storeId ? '600' : '400' }}>{x.name || 'My shop'}</Text>
              </Pressable>
            ))}
          </Card>
        ) : null}
        <View>
          <Text style={{ color: th.sub, fontSize: 14 }}>{t('to_collect')}</Text>
          <Text style={{ color: th.ink, fontSize: 40, fontWeight: '700', letterSpacing: -1.2, fontVariant: ['tabular-nums'] }}>{rupees(outstanding)}</Text>
          <Row style={{ gap: 16, marginTop: 2 }}>
            <Text style={{ color: th.sub, fontSize: 13 }}>{t('today')} · {t('sales')} <Text style={{ color: th.ink, fontWeight: '600' }}>{rupees(today.sales)}</Text></Text>
            <Text style={{ color: th.sub, fontSize: 13 }}>{t('collected')} <Text style={{ color: th.adv, fontWeight: '600' }}>{rupees(today.collected)}</Text></Text>
          </Row>
        </View>

        {shop.on ? (
          <Card style={{ backgroundColor: th.brandSoft, borderColor: th.brandSoft, gap: 12, marginTop: 8 }}>
            <Row style={{ flexWrap: 'nowrap', gap: 10 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: shop.hearing ? th.owe : th.track }} />
              <Text style={{ color: th.ink, fontSize: 18, fontWeight: '700', flex: 1 }}>{shop.hearing ? t('shop_hearing') : t('shop_listening')}</Text>
            </Row>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: th.raised, overflow: 'hidden' }}>
              <View style={{ height: 6, width: `${Math.round(shop.level * 100)}%`, backgroundColor: th.track }} />
            </View>
            <Text style={{ color: th.ink, fontSize: 15 }}>
              {shop.armed ? 'Keyword heard. Say the entry now.' : <>Say <Text style={{ fontWeight: '700' }}>“{data.settings.triggerWord || 'khata'}”</Text> first, then the entry.</>}
            </Text>
            {shop.lastHeard ? <Text style={{ color: th.sub, fontSize: 13 }} numberOfLines={2}>Last heard: “{shop.lastHeard}”</Text> : null}
            <Text style={{ color: th.sub, fontSize: 13 }}>{shop.heardClips} {t('heard_n')} · {shop.sent} sent to Sarvam · {shop.found} {t('found_n')}</Text>
            {shop.error ? <Text style={{ color: th.owe, fontSize: 13 }}>{shop.error}</Text> : null}
            <Btn icon="square" title={t('stop')} kind="dark" onPress={shop.stop} />
          </Card>
        ) : (
          <View style={{ alignItems: 'center', paddingTop: 12, gap: 6 }}>
            <MicButton recording={voice.recording} working={voice.working} level={voice.level} onPress={voice.toggle} label={voice.recording ? t('listening') : t('tap_to_speak')} size={148} />
            <Text style={{ color: th.ink, fontSize: 18, fontWeight: '600', textAlign: 'center', marginTop: 4 }}>
              {voice.working ? t('reading') : voice.recording ? `${t('listening')}  0:${String(voice.seconds).padStart(2, '0')}` : t('tap_to_speak')}
            </Text>
            {firstTime && idle ? <P sub style={{ textAlign: 'center', paddingHorizontal: 12, fontSize: 14 }}>{t('speak_hint')}</P> : null}
            {idle ? (
              <Row style={{ marginTop: 8, gap: 10 }}>
                <Btn icon="type" title={t('type_instead')} kind="quiet" onPress={() => setTyping(!typing)} />
                <Btn icon="radio" title={t('shop_mode').split('·')[0].trim()} kind="quiet" onPress={() => (apiKey ? shop.start() : toast({ text: 'Add your Sarvam AI key in Settings first.', tone: 'warn' }))} />
              </Row>
            ) : null}
            {idle && shop.error ? <Text style={{ color: th.owe, fontSize: 13, textAlign: 'center' }}>{shop.error}</Text> : null}
            {typing && idle ? (
              <View style={{ width: '100%', gap: 8, marginTop: 8 }}>
                <Field label="" value={text} onChangeText={setText} placeholder="Raju 3 crate water, paid 200, 150 baaki" multiline autoFocus />
                <Btn title={t('check_save')} onPress={submitText} disabled={!text.trim() || voice.working} />
              </View>
            ) : null}
          </View>
        )}

        {after.card}

        {data.drafts.length ? (
          <>
            <Row style={{ justifyContent: 'space-between', marginTop: 14 }}>
              <H2 style={{ marginTop: 0 }}>{t('to_review')} · {data.drafts.length}</H2>
              {sel !== 'drafts' ? <Btn title={t('select')} kind="ghost" onPress={() => startSel('drafts')} /> : null}
            </Row>
            {sel === 'drafts' ? (
              <SelectBar
                count={picked.size}
                total={data.drafts.length}
                onAll={() => setPicked(picked.size === data.drafts.length ? new Set() : new Set(data.drafts.map((d) => d.id)))}
                onDone={() => setSel(null)}
                actions={[
                  { label: t('save_selected'), icon: 'check', run: () => confirmAction(t('confirm_save').replace('{n}', String(picked.size)), t('confirm_save_msg'), t('save_selected'), saveSelected) },
                  { label: t('remove_selected'), icon: 'trash-2', danger: true, run: () => confirmAction(t('confirm_remove').replace('{n}', String(picked.size)), t('confirm_remove_msg'), t('remove_selected'), () => removeSelected('drafts')) },
                ]}
              />
            ) : null}
            {data.drafts.map((d) => (
              <Pressable key={d.id} onPress={() => (sel === 'drafts' ? toggle(d.id) : setDraft(d))}>
                <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderColor: th.saffronSoft, backgroundColor: th.saffronSoft }}>
                  {sel === 'drafts' ? <Check on={picked.has(d.id)} onPress={() => toggle(d.id)} /> : null}
                  {d.audioUri ? <PlayButton uri={d.audioUri} size={40} /> : <IconDot icon="edit-3" />}
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: th.ink, fontSize: 15, fontWeight: '600' }} numberOfLines={2}>{d.entries.map((e) => titleFor(lang, e.customerName, e)).join(' · ') || d.transcript}</Text>
                    <Text style={{ color: th.saffron, fontSize: 13, fontWeight: '600', marginTop: 2 }}>{t('check_save')}</Text>
                  </View>
                  <Icon name="chevron-right" size={18} color={th.faint} />
                </Card>
              </Pressable>
            ))}
          </>
        ) : null}

        {data.notes.length ? (
          <>
            <Row style={{ justifyContent: 'space-between', marginTop: 14 }}>
              <H2 style={{ marginTop: 0 }}>{t('waiting_notes')}</H2>
              {sel !== 'notes' ? <Btn title={t('select')} kind="ghost" onPress={() => startSel('notes')} /> : null}
            </Row>
            {sel === 'notes' ? (
              <SelectBar
                count={picked.size}
                total={data.notes.length}
                onAll={() => setPicked(picked.size === data.notes.length ? new Set() : new Set(data.notes.map((n) => n.id)))}
                onDone={() => setSel(null)}
                actions={[{ label: t('remove_selected'), icon: 'trash-2', danger: true, run: () => confirmAction(t('confirm_remove').replace('{n}', String(picked.size)), t('confirm_remove_msg'), t('remove_selected'), () => removeSelected('notes')) }]}
              />
            ) : null}
            {data.notes.map((n, i) => (
              <View key={n.id} style={{ gap: 6, paddingVertical: 8 }}>
                <Row style={{ flexWrap: 'nowrap', gap: 12 }}>
                  {sel === 'notes' ? <Check on={picked.has(n.id)} onPress={() => toggle(n.id)} /> : null}
                  <PlayButton uri={n.uri} size={40} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: th.ink, fontWeight: '600', fontSize: 15 }}>{t('voice_note')} {i + 1}</Text>
                    <Text style={{ color: th.sub, fontSize: 13 }}>{fmtTime(n.at)} · {Math.max(1, Math.round(n.durationMs / 1000))}s{n.error ? ' · ' + n.error : ''}</Text>
                  </View>
                  {busyNotes.has(n.id) ? (
                    <ActivityIndicator color={th.accent} />
                  ) : (
                    <Row style={{ gap: 4 }}>
                      <Btn icon="rotate-cw" title="" kind="quiet" onPress={() => processNote(n).then((d) => d && voice.handleDraft(d)).catch((e) => toast({ text: e?.message || String(e), tone: 'warn' }))} />
                      <Btn icon="trash-2" title="" kind="quiet" onPress={() => update((x) => ({ ...x, notes: x.notes.filter((y) => y.id !== n.id) }), 'delete note')} />
                    </Row>
                  )}
                </Row>
              </View>
            ))}
          </>
        ) : null}

        <H2>{t('recent')}</H2>
        {!recent.length ? <P sub>{t('no_entries')}</P> : null}
        <View>
          {recent.map((x, i) => (
            <View key={x.id} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: th.line }}>
              <EntryRow x={x} onPress={() => (x.customerId ? openCustomer(x.customerId) : undefined)} />
            </View>
          ))}
        </View>
      </ScrollView>
      <ConfirmSheet draft={draft} onClose={() => setDraft(null)} onSaved={(ids) => { setDraft(null); after.onSaved(ids); }} />
    </View>
  );
}
