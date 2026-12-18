import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { textToDraft } from '../ai';
import ConfirmSheet from '../ConfirmSheet';
import { LANGS, spokenConfirm } from '../i18n';
import { balanceOf, balances, dayStart, Draft, fmtTime, itemsText, newId, rupees, summary, VoiceNote } from '../logic';
import { receiptText, openWhatsApp } from '../share';
import { useStore } from '../store';
import { Btn, Card, Chip, Field, H2, P, Row, useTheme, useToast } from '../ui';

const MAX_MS = 29000; // Sarvam's REST API takes notes up to 30 s.

// Small files upload fast on shop Wi-Fi or 3G; 16 kHz mono is what speech models use anyway.
const VOICE_PRESET = {
  ...RecordingPresets.HIGH_QUALITY,
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 48000,
  isMeteringEnabled: true,
};

function persistAudio(uri: string): string {
  if (Platform.OS === 'web') return uri;
  try {
    const dir = new Directory(Paths.document, 'voice');
    if (!dir.exists) dir.create({ intermediates: true });
    const src = new File(uri);
    const dest = new File(dir, `${Date.now()}.m4a`);
    src.move(dest);
    return dest.uri;
  } catch {
    return uri;
  }
}

export default function HomeScreen({ openCustomer }: { openCustomer: (id: string) => void }) {
  const { data, t, apiKey, online, addNote, processNote, busyNotes, undo, update } = useStore();
  const th = useTheme();
  const toast = useToast();
  const recorder = useAudioRecorder(VOICE_PRESET);
  const rec = useAudioRecorderState(recorder, 100);
  const [recording, setRecording] = useState(false);
  const [working, setWorking] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');
  const pulse = useRef(new Animated.Value(0)).current;
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!recording) return;
    const loop = Animated.loop(Animated.sequence([Animated.timing(pulse, { toValue: 1, duration: 600, useNativeDriver: true }), Animated.timing(pulse, { toValue: 0, duration: 600, useNativeDriver: true })]));
    loop.start();
    return () => loop.stop();
  }, [recording, pulse]);

  const start = async () => {
    const p = await requestRecordingPermissionsAsync();
    if (!p.granted) return toast({ text: 'Allow the microphone for Vaani Khata in your phone settings.', tone: 'warn' });
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    setRecording(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    stopTimer.current = setTimeout(() => stop(), MAX_MS);
  };

  const stop = async () => {
    if (stopTimer.current) clearTimeout(stopTimer.current);
    const dur = recorder.getStatus().durationMillis || rec.durationMillis || 0;
    await recorder.stop();
    setRecording(false);
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const uri = recorder.uri;
    if (!uri) return;
    if (dur < 700) return toast({ text: 'Too short. Tap, speak, then tap again.', tone: 'warn' });
    const note: VoiceNote = { id: newId(), uri: persistAudio(uri), at: Date.now(), durationMs: dur, speechLang: data.settings.speechLang, status: 'pending' };
    addNote(note);
    if (!apiKey) return toast({ text: 'Saved. Add your Sarvam AI key in Settings to turn voice notes into entries.', tone: 'warn' });
    setWorking(true);
    try {
      const d = await processNote(note);
      if (d) setDraft(d);
    } catch (e: any) {
      toast({ text: e?.message || 'Could not read the note. It is saved below.', tone: 'warn' });
    } finally {
      setWorking(false);
    }
  };

  const submitText = async () => {
    if (!text.trim()) return;
    setWorking(true);
    try {
      const d = await textToDraft(apiKey, data, text.trim());
      setDraft(d);
      setText('');
      setTyping(false);
    } catch (e: any) {
      toast({ text: e?.message || String(e), tone: 'warn' });
    } finally {
      setWorking(false);
    }
  };

  const onSaved = (ids: string[]) => {
    setDraft(null);
    toast({ text: `✓ ${t('saved')}`, tone: 'ok', action: { label: t('undo'), run: () => undo() } });
    const last = ids[ids.length - 1];
    if (last) setReceiptFor(last);
  };
  const [receiptFor, setReceiptFor] = useState<string | null>(null);
  const receiptTxn = receiptFor ? data.txns.find((x) => x.id === receiptFor) : undefined;
  const receiptCust = receiptTxn?.customerId ? data.customers.find((c) => c.id === receiptTxn.customerId) : undefined;
  useEffect(() => {
    if (!receiptFor) return;
    const h = setTimeout(() => setReceiptFor(null), 12000);
    return () => clearTimeout(h);
  }, [receiptFor]);
  // Speak the new balance once the saved entry is in state.
  const spokenFor = useRef<string | null>(null);
  useEffect(() => {
    if (!receiptTxn || !receiptCust || spokenFor.current === receiptTxn.id || !data.settings.speakBack) return;
    spokenFor.current = receiptTxn.id;
    const lang = data.settings.uiLang;
    Speech.stop();
    Speech.speak(spokenConfirm(lang, receiptCust.name, rupees(balanceOf(data, receiptCust.id)).replace('₹', '') + ' rupees'), { language: LANGS.find((l) => l.id === lang)?.speech });
  }, [receiptTxn, receiptCust, data]);

  const now = Date.now();
  const today = summary(data, dayStart(now), now);
  const outstanding = useMemo(() => {
    let s = 0;
    balances(data).forEach((v) => (s += v > 0 ? v : 0));
    return s;
  }, [data]);
  const recent = useMemo(() => [...data.txns].sort((a, b) => b.at - a.at).slice(0, 12), [data.txns]);
  const cname = (id: string | null) => (id ? data.customers.find((c) => c.id === id)?.name || '?' : 'Walk-in');
  const level = rec.metering != null ? Math.max(0, Math.min(1, (rec.metering + 60) / 60)) : 0.3;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: th.sub, fontWeight: '600' }}>{data.settings.shopName || 'Vaani Khata'}</Text>
            <Text style={{ color: th.ink, fontSize: 26, fontWeight: '900' }}>{t('to_collect')}: <Text style={{ color: th.owe }}>{rupees(outstanding)}</Text></Text>
          </View>
          {!online ? <Chip label="● Offline" /> : null}
        </Row>

        <Row style={{ flexWrap: 'nowrap' }}>
          {[
            { k: 'sales', v: today.sales },
            { k: 'collected', v: today.collected },
            { k: 'credit_given', v: today.creditGiven },
          ].map((x) => (
            <Card key={x.k} style={{ flex: 1, padding: 12, gap: 2 }}>
              <Text style={{ color: th.sub, fontSize: 12, fontWeight: '600' }}>{t('today')} · {t(x.k)}</Text>
              <Text style={{ color: th.ink, fontSize: 18, fontWeight: '800' }}>{rupees(x.v)}</Text>
            </Card>
          ))}
        </Row>

        {/* The big voice button */}
        <View style={{ alignItems: 'center', paddingVertical: 10, gap: 12 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={recording ? t('listening') : t('tap_to_speak')}
            onPress={recording ? stop : working ? undefined : start}
            style={{ width: 190, height: 190, alignItems: 'center', justifyContent: 'center' }}
          >
            {recording ? (
              <Animated.View style={{ position: 'absolute', width: 190, height: 190, borderRadius: 95, backgroundColor: th.saffron, opacity: 0.25, transform: [{ scale: Animated.add(0.85, Animated.multiply(pulse, 0.1 + level * 0.2)) }] }} />
            ) : null}
            <View style={{ width: 160, height: 160, borderRadius: 80, backgroundColor: recording ? th.saffron : th.track, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 6 }}>
              {working ? <ActivityIndicator color="#fff" size="large" /> : <Text style={{ fontSize: 64 }}>{recording ? '■' : '🎙'}</Text>}
            </View>
          </Pressable>
          <Text style={{ color: th.ink, fontSize: 20, fontWeight: '800' }}>
            {working ? t('reading') : recording ? `${t('listening')}  ${Math.floor((rec.durationMillis || 0) / 1000)}s` : t('tap_to_speak')}
          </Text>
          {!recording && !working ? <P sub style={{ textAlign: 'center', paddingHorizontal: 8 }}>{t('speak_hint')}</P> : null}
          <Row>
            <Chip label={'⌨ ' + t('type_instead')} on={typing} onPress={() => setTyping(!typing)} />
            <Chip label={'🗣 ' + (data.settings.speechLang === 'unknown' ? t('auto_detect') : LANGS.find((l) => l.speech === data.settings.speechLang)?.label || data.settings.speechLang)} />
          </Row>
          {typing ? (
            <View style={{ width: '100%', gap: 8 }}>
              <Field label={t('type_instead')} value={text} onChangeText={setText} placeholder="Raju 3 crate water, paid 200, 150 baaki" multiline onSubmitEditing={submitText} />
              <Btn title={t('check_save')} onPress={submitText} disabled={!text.trim() || working} />
            </View>
          ) : null}
        </View>

        {receiptTxn && receiptCust ? (
          <Card style={{ backgroundColor: th.chip }}>
            <P>✓ {receiptCust.name}: {t('new_balance')} <Text style={{ fontWeight: '800' }}>{rupees(balanceOf(data, receiptCust.id))}</Text></P>
            <Row>
              <Btn title={'💬 ' + t('receipt')} kind="track" onPress={() => { openWhatsApp(receiptCust.phone, receiptText(data, receiptTxn)); setReceiptFor(null); }} />
              <Btn title={t('done')} kind="quiet" onPress={() => setReceiptFor(null)} />
            </Row>
          </Card>
        ) : null}

        {data.drafts.length ? (
          <>
            <H2>{t('to_review')} ({data.drafts.length})</H2>
            {data.drafts.map((d) => (
              <Pressable key={d.id} onPress={() => setDraft(d)}>
                <Card style={{ borderWidth: 2, borderColor: th.saffron }}>
                  <Text style={{ color: th.ink, fontSize: 16 }} numberOfLines={2}>“{d.transcript}”</Text>
                  <Text style={{ color: th.saffron, fontWeight: '700' }}>{d.entries.map((e) => e.customerName || '?').join(', ')} · {t('check_save')} ›</Text>
                </Card>
              </Pressable>
            ))}
          </>
        ) : null}

        {data.notes.length ? (
          <>
            <H2>{t('waiting_notes')} ({data.notes.length})</H2>
            {data.notes.map((n) => (
              <Card key={n.id}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text style={{ color: th.ink, fontWeight: '600' }}>🎙 {fmtTime(n.at)} · {Math.round(n.durationMs / 1000)}s</Text>
                  {busyNotes.has(n.id) ? <ActivityIndicator color={th.accent} /> : null}
                </Row>
                {n.error ? <P sub>{n.error}</P> : null}
                <Row>
                  <Btn title={t('retry')} kind="quiet" disabled={busyNotes.has(n.id)} onPress={() => processNote(n).then((d) => d && setDraft(d)).catch((e) => toast({ text: e?.message || String(e), tone: 'warn' }))} />
                  <Btn title={t('delete')} kind="ghost" onPress={() => update((x) => ({ ...x, notes: x.notes.filter((y) => y.id !== n.id) }), 'delete note')} />
                </Row>
              </Card>
            ))}
          </>
        ) : null}

        <H2>{t('recent')}</H2>
        {!recent.length ? <P sub>{t('no_entries')}</P> : null}
        {recent.map((x) => {
          const dl = x.total - x.paid;
          return (
            <Pressable key={x.id} onPress={() => x.customerId && openCustomer(x.customerId)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: th.line }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: th.chip, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 18 }}>{x.kind === 'payment' ? '💰' : x.kind === 'cash' ? '🧾' : '📦'}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: th.ink, fontSize: 16, fontWeight: '700' }}>{cname(x.customerId)}</Text>
                <Text style={{ color: th.sub }} numberOfLines={1}>{fmtTime(x.at)} · {itemsText(x.items) || (x.kind === 'payment' ? t('got_payment') : '')}{x.source === 'voice' ? ' · 🎙' : ''}</Text>
              </View>
              <Text style={{ fontWeight: '800', fontSize: 16, color: dl > 0 ? th.owe : dl < 0 ? th.adv : th.sub }}>{dl === 0 ? rupees(x.total) : rupees(dl, { sign: true })}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <ConfirmSheet draft={draft} onClose={() => setDraft(null)} onSaved={onSaved} />
    </View>
  );
}
