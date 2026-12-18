import * as Speech from 'expo-speech';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { textToDraft } from '../ai';
import { PlayButton } from '../audio';
import ConfirmSheet from '../ConfirmSheet';
import { LANGS, spokenConfirm, titleFor } from '../i18n';
import MicButton from '../MicButton';
import { balanceOf, balances, dayStart, Draft, fmtDate, fmtTime, rupees, summary, Txn } from '../logic';
import { openWhatsApp, receiptText } from '../share';
import { useStore } from '../store';
import { Btn, Card, Field, H2, P, Row, useTheme, useToast } from '../ui';
import { useVoice } from '../useVoice';
import { useShopMode } from '../useShopMode';

/** One ledger line: ▶ replay (for voice entries), a plain-language title, time and the change in balance. */
export function EntryRow({ x, onPress, balance, withDate }: { x: Txn; onPress?: () => void; balance?: number; withDate?: boolean }) {
  const { data, lang, t } = useStore();
  const th = useTheme();
  const name = x.customerId ? data.customers.find((c) => c.id === x.customerId)?.name || '?' : '';
  const dl = x.total - x.paid;
  const title = titleFor(lang, name, x);
  return (
    <Pressable onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: th.line }}>
      {x.audioUri ? (
        <PlayButton uri={x.audioUri} size={38} />
      ) : (
        <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: th.chip, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 17 }}>{x.kind === 'payment' ? '💰' : x.kind === 'cash' ? '🧾' : '📦'}</Text>
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={{ color: th.ink, fontSize: 16, fontWeight: '700' }} numberOfLines={2}>{title}</Text>
        <Text style={{ color: th.sub, fontSize: 13 }} numberOfLines={1}>{withDate ? fmtDate(x.at, true) : fmtTime(x.at)}{x.note ? ' · ' + x.note : ''}</Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={{ fontWeight: '900', fontSize: 16, color: dl > 0 ? th.owe : dl < 0 ? th.adv : th.sub }}>{dl === 0 ? rupees(x.total) : rupees(dl, { sign: true })}</Text>
        {balance != null ? <Text style={{ color: th.sub, fontSize: 12 }}>{t('balance')} {rupees(balance)}</Text> : null}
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
    toast({ text: `✓ ${t('saved')}`, tone: 'ok', action: { label: t('undo'), run: () => undo() } });
    if (ids.length) setLastId(ids[ids.length - 1]);
  };
  const card =
    txn && cust ? (
      <Card style={{ backgroundColor: th.chip }}>
        <P>✓ {cust.name} · {t('new_balance')} <Text style={{ fontWeight: '900' }}>{rupees(balanceOf(data, cust.id))}</Text></P>
        <Row>
          <Btn title={'💬 ' + t('receipt')} kind="track" onPress={() => { openWhatsApp(cust.phone, receiptText(data, txn)); setLastId(null); }} />
          <Btn title={t('done')} kind="quiet" onPress={() => setLastId(null)} />
        </Row>
      </Card>
    ) : null;
  return { onSaved, card };
}

export default function HomeScreen({ openCustomer }: { openCustomer: (id: string) => void }) {
  const { data, t, apiKey, geminiKey, skipped, online, processNote, busyNotes, update, lang } = useStore();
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
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View>
          <Text style={{ color: th.sub, fontWeight: '600' }}>{data.settings.shopName || 'Vaani Khata'}{!online ? '  ·  ● Offline' : ''}</Text>
          <Text style={{ color: th.ink, fontSize: 26, fontWeight: '900' }}>{t('to_collect')} <Text style={{ color: th.owe }}>{rupees(outstanding)}</Text></Text>
          <Text style={{ color: th.sub, marginTop: 2 }}>{t('today')}: {t('sales')} {rupees(today.sales)} · {t('collected')} {rupees(today.collected)}</Text>
        </View>

        {shop.on ? (
          <Card style={{ backgroundColor: th.track, gap: 10, paddingVertical: 20 }}>
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '900' }}>{shop.hearing ? '🗣 ' + t('shop_hearing') : '👂 ' + t('shop_listening')}</Text>
            <View style={{ height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' }}>
              <View style={{ height: 10, width: `${Math.round(shop.level * 100)}%`, backgroundColor: shop.hearing ? th.saffron : '#fff' }} />
            </View>
            <Text style={{ color: '#fff', opacity: 0.92 }}>{shop.heardClips} {t('heard_n')} · {shop.found} {t('found_n')}{data.settings.triggerWord ? ` · ${t('start_with')} “${data.settings.triggerWord}”` : ''}</Text>
            <Text style={{ color: '#fff', opacity: 0.8, fontSize: 13 }}>{geminiKey ? `Free filter on · ${skipped} skipped (no Sarvam credits used)` : 'Tip: add a free Gemini key in Settings so ordinary talk costs no Sarvam credits.'}</Text>
            {shop.error ? <Text style={{ color: '#fff' }}>⚠ {shop.error}</Text> : null}
            <Btn title={'■ ' + t('stop')} kind="quiet" onPress={shop.stop} />
          </Card>
        ) : (
        <View style={{ alignItems: 'center', paddingVertical: 6, gap: 10 }}>
          <MicButton recording={voice.recording} working={voice.working} level={voice.level} onPress={voice.toggle} label={voice.recording ? t('listening') : t('tap_to_speak')} />
          <Text style={{ color: th.ink, fontSize: 21, fontWeight: '800', textAlign: 'center' }}>
            {voice.working ? t('reading') : voice.recording ? `${t('listening')}  ${voice.seconds}s` : t('tap_to_speak')}
          </Text>
          {firstTime && idle ? <P sub style={{ textAlign: 'center', paddingHorizontal: 8 }}>{t('speak_hint')}</P> : null}
          {idle ? (
            <Pressable onPress={() => setTyping(!typing)} hitSlop={10}>
              <Text style={{ color: th.accent, fontWeight: '700', fontSize: 15 }}>⌨ {t('type_instead')}</Text>
            </Pressable>
          ) : null}
          {typing ? (
            <View style={{ width: '100%', gap: 8 }}>
              <Field label="" value={text} onChangeText={setText} placeholder="Raju 3 crate water, paid 200, 150 baaki" multiline autoFocus />
              <Btn title={t('check_save')} onPress={submitText} disabled={!text.trim() || voice.working} />
            </View>
          ) : null}
          {idle && !typing ? (
            <Pressable onPress={() => (apiKey ? shop.start() : toast({ text: 'Add your Sarvam AI key in Settings first.', tone: 'warn' }))} style={{ borderWidth: 1.5, borderColor: th.line, borderRadius: 14, padding: 12, width: '100%' }}>
              <Text style={{ color: th.ink, fontWeight: '800', fontSize: 16 }}>👂 {t('shop_mode')}</Text>
              <Text style={{ color: th.sub, fontSize: 13 }}>{t('shop_mode_hint')}</Text>
            </Pressable>
          ) : null}
        </View>
        )}

        {after.card}

        {data.drafts.length ? (
          <>
            <H2>{t('to_review')}</H2>
            {data.drafts.map((d) => (
              <Pressable key={d.id} onPress={() => setDraft(d)}>
                <Card style={{ borderWidth: 2, borderColor: th.saffron, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <PlayButton uri={d.audioUri} size={38} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: th.ink, fontSize: 16, fontWeight: '700' }} numberOfLines={2}>{d.entries.map((e) => titleFor(lang, e.customerName, e)).join(' · ') || d.transcript}</Text>
                    <Text style={{ color: th.saffron, fontWeight: '700' }}>{t('check_save')} ›</Text>
                  </View>
                </Card>
              </Pressable>
            ))}
          </>
        ) : null}

        {data.notes.length ? (
          <>
            <H2>{t('waiting_notes')}</H2>
            {data.notes.map((n, i) => (
              <Card key={n.id} style={{ gap: 8 }}>
                <Row style={{ flexWrap: 'nowrap' }}>
                  <PlayButton uri={n.uri} size={38} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: th.ink, fontWeight: '700', fontSize: 16 }}>{t('voice_note')} {i + 1} · {fmtTime(n.at)} · {Math.max(1, Math.round(n.durationMs / 1000))}s</Text>
                    {n.error ? <Text style={{ color: th.sub, fontSize: 13 }}>{n.error}</Text> : null}
                  </View>
                  {busyNotes.has(n.id) ? <ActivityIndicator color={th.accent} /> : null}
                </Row>
                <Row>
                  <Btn title={t('retry')} kind="quiet" disabled={busyNotes.has(n.id)} onPress={() => processNote(n).then((d) => d && voice.handleDraft(d)).catch((e) => toast({ text: e?.message || String(e), tone: 'warn' }))} />
                  <Btn title={t('delete')} kind="ghost" onPress={() => update((x) => ({ ...x, notes: x.notes.filter((y) => y.id !== n.id) }), 'delete note')} />
                </Row>
              </Card>
            ))}
          </>
        ) : null}

        <H2>{t('recent')}</H2>
        {!recent.length ? <P sub>{t('no_entries')}</P> : null}
        {recent.map((x) => (
          <EntryRow key={x.id} x={x} onPress={() => (x.customerId ? openCustomer(x.customerId) : undefined)} />
        ))}
      </ScrollView>
      <ConfirmSheet draft={draft} onClose={() => setDraft(null)} onSaved={(ids) => { setDraft(null); after.onSaved(ids); }} />
    </View>
  );
}
