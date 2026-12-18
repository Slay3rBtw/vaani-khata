import React, { useMemo, useState } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import ConfirmSheet from '../ConfirmSheet';
import MicButton from '../MicButton';
import { useVoice } from '../useVoice';
import { EntryRow, useAfterSave } from './HomeScreen';
import { LANGS } from '../i18n';
import { balances, Customer, DAY, dayStart, daysOwed, Draft, fmtDate, itemsText, Lang, lastPayment, newId, rupees, statement, Txn, TxnKind } from '../logic';
import { openWhatsApp, receiptText, reminderText, scheduleReminder, sharePdf, statementHtml, statementText } from '../share';
import { useStore } from '../store';
import { Avatar, Btn, Card, Check, Chip, confirmAction, Field, H1, H2, Icon, IconBtn, P, Row, Segmented, SelectBar, useTheme, useToast } from '../ui';

type Sort = 'all' | 'owing' | 'oldest' | 'biggest';

function TextInputPlain(p: React.ComponentProps<typeof TextInput>) {
  const th = useTheme();
  return <TextInput placeholderTextColor={th.faint} {...p} style={{ flex: 1, fontSize: 16, color: th.ink, paddingVertical: 10 }} />;
}

function confirmDelete(msg: string, run: () => void) {
  if (Platform.OS === 'web') {
    if ((globalThis as any).confirm?.(msg)) run();
  } else Alert.alert(msg, undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: run }]);
}

export default function CustomersScreen({ openId, setOpenId }: { openId: string | null; setOpenId: (id: string | null) => void }) {
  const { data, t, update, undo } = useStore();
  const th = useTheme();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>('owing');
  const [adding, setAdding] = useState(false);
  const [nName, setNName] = useState('');
  const [nPhone, setNPhone] = useState('');
  const bal = useMemo(() => balances(data), [data]);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    let l = data.customers.filter((c) => !s || c.name.toLowerCase().includes(s) || (c.phone || '').includes(s) || c.aliases.some((a) => a.toLowerCase().includes(s)));
    if (sort !== 'all') l = l.filter((c) => (bal.get(c.id) || 0) > 0);
    const owed = new Map(l.map((c) => [c.id, daysOwed(data, c.id)]));
    if (sort === 'oldest') l.sort((a, b) => owed.get(b.id)! - owed.get(a.id)!);
    else if (sort === 'biggest' || sort === 'owing') l.sort((a, b) => (bal.get(b.id) || 0) - (bal.get(a.id) || 0));
    else l.sort((a, b) => a.name.localeCompare(b.name));
    return l;
  }, [data, q, sort, bal]);

  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const toast = useToast();
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const removePicked = () => {
    const ids = picked;
    update((d) => ({ ...d, customers: d.customers.filter((c) => !ids.has(c.id)), txns: d.txns.filter((x) => !x.customerId || !ids.has(x.customerId)) }), 'delete customers');
    setSelecting(false);
    setPicked(new Set());
    toast({ text: `${ids.size} removed`, tone: 'ok', action: { label: t('undo'), run: () => undo() } });
  };

  const open = openId ? data.customers.find((c) => c.id === openId) : undefined;
  if (open) return <CustomerDetail c={open} onBack={() => setOpenId(null)} />;

  const total = Array.from(bal.values()).reduce((s, v) => s + (v > 0 ? v : 0), 0);
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <H1>{t('tab_customers')}</H1>
      <P sub>{data.customers.length} · {t('to_collect')} <Text style={{ color: th.owe, fontWeight: '600' }}>{rupees(total)}</Text></P>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: th.card, borderRadius: 12, paddingHorizontal: 14, minHeight: 46 }}>
        <Icon name="search" size={17} color={th.faint} />
        <TextInputPlain value={q} onChangeText={setQ} placeholder={t('search')} />
      </View>
      <Segmented value={sort} options={(['owing', 'oldest', 'biggest', 'all'] as Sort[]).map((v) => ({ v, label: t(v) }))} onChange={setSort} />
      {adding ? (
        <Card>
          <Field label={t('name')} value={nName} onChangeText={setNName} autoFocus />
          <Field label={t('phone')} value={nPhone} onChangeText={setNPhone} keyboardType="phone-pad" />
          <Row>
            <Btn title={t('save')} disabled={!nName.trim()} onPress={() => {
              const c: Customer = { id: newId(), name: nName.trim(), phone: nPhone.trim() || undefined, aliases: [], createdAt: Date.now() };
              update((d) => ({ ...d, customers: [...d.customers, c] }), 'add customer');
              setNName(''); setNPhone(''); setAdding(false);
            }} />
            <Btn title={t('cancel')} kind="quiet" onPress={() => setAdding(false)} />
          </Row>
        </Card>
      ) : (
        <Row style={{ justifyContent: 'space-between' }}>
          <Btn icon="user-plus" title={t('add_customer')} kind="quiet" onPress={() => setAdding(true)} />
          {list.length && !selecting ? <Btn title={t('select')} kind="ghost" onPress={() => { setSelecting(true); setPicked(new Set()); }} /> : null}
        </Row>
      )}
      {selecting ? (
        <SelectBar
          count={picked.size}
          total={list.length}
          onAll={() => setPicked(picked.size === list.length ? new Set() : new Set(list.map((c) => c.id)))}
          onDone={() => setSelecting(false)}
          actions={[{ label: t('remove_selected'), icon: 'trash-2', danger: true, run: () => confirmAction(t('confirm_remove').replace('{n}', String(picked.size)), t('confirm_remove_cust'), t('remove_selected'), removePicked) }]}
        />
      ) : null}
      {list.map((c) => {
        const b = bal.get(c.id) || 0;
        const days = b > 0 ? daysOwed(data, c.id) : 0;
        return (
          <Pressable key={c.id} onPress={() => (selecting ? toggle(c.id) : setOpenId(c.id))} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: th.line, opacity: pressed ? 0.6 : 1 })}>
            {selecting ? <Check on={picked.has(c.id)} onPress={() => toggle(c.id)} /> : null}
            <Avatar name={c.name} tone={b > 0 ? 'owe' : b < 0 ? 'adv' : 'plain'} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: th.ink, fontSize: 16, fontWeight: '600' }}>{c.name}</Text>
              <Text style={{ color: days > 30 ? th.owe : th.sub, fontSize: 13, marginTop: 1 }}>{b > 0 ? `${days} ${t('days')}` : b < 0 ? t('you_owe') : t('settled')}{c.phone ? ' · ' + c.phone : ''}</Text>
            </View>
            <Text style={{ fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'], color: b > 0 ? th.owe : b < 0 ? th.adv : th.sub }}>{rupees(Math.abs(b))}</Text>
          </Pressable>
        );
      })}
      {!list.length ? <P sub>{t('no_entries')}</P> : null}
    </ScrollView>
  );
}

function CustomerDetail({ c, onBack }: { c: Customer; onBack: () => void }) {
  const { data, t, update, undo } = useStore();
  const th = useTheme();
  const toast = useToast();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editing, setEditing] = useState(false);
  const [edit, setEdit] = useState({ name: c.name, phone: c.phone || '', aliases: c.aliases.join(', '), limit: c.creditLimit ? String(c.creditLimit) : '' });
  const [openTx, setOpenTx] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const st = useMemo(() => statement(data, c.id), [data, c.id]);
  const bal = st.closing;
  const days = bal > 0 ? daysOwed(data, c.id) : 0;
  const lp = lastPayment(data, c.id);

  const manual = (kind: TxnKind) =>
    setDraft({ id: newId(), at: Date.now(), transcript: '', source: 'text', engine: 'offline', entries: [{ customerId: c.id, customerName: c.name, isNewCustomer: false, kind, items: [], total: 0, paid: 0, confidence: 1, warnings: [] }] });

  const remind = async (inDays: number) => {
    const at = dayStart(Date.now()) + inDays * DAY + 10 * 3600000;
    try {
      await scheduleReminder(`${c.name}: ${rupees(bal)}`, `${t('send_reminder')} · ${data.settings.shopName || 'Vaani Khata'}`, at);
      update((d) => ({ ...d, customers: d.customers.map((x) => (x.id === c.id ? { ...x, remindAt: at } : x)) }), 'reminder');
      toast({ text: `${t('remind_me')}: ${fmtDate(at, true)}`, tone: 'ok' });
    } catch (e: any) {
      toast({ text: e?.message || String(e), tone: 'warn' });
    }
  };

  const afterSave = useAfterSave();
  const voice = useVoice({ hint: c, onDraft: setDraft, onAutoSaved: afterSave.onSaved });
  const errToast = (e: any) => toast({ text: String(e?.message || e), tone: 'warn' });

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Btn icon="chevron-left" title={t('tab_customers')} kind="ghost" onPress={onBack} />
          <Row>
            {c.phone ? <IconBtn icon="phone" label={t('call')} onPress={() => Linking.openURL('tel:' + c.phone)} /> : null}
            <IconBtn icon={editing ? 'x' : 'edit-2'} label={t('edit')} onPress={() => setEditing(!editing)} />
          </Row>
        </Row>
        <View style={{ alignItems: 'center', gap: 6, paddingVertical: 8 }}>
          <Avatar name={c.name} size={64} tone={bal > 0 ? 'owe' : bal < 0 ? 'adv' : 'plain'} />
          <Text style={{ color: th.ink, fontSize: 22, fontWeight: '700', letterSpacing: -0.4 }}>{c.name}</Text>
          {c.phone ? <Text style={{ color: th.sub, fontSize: 14 }}>{c.phone}</Text> : null}
          <Text style={{ color: th.sub, fontSize: 14, marginTop: 8 }}>{bal > 0 ? t('owes_you') : bal < 0 ? t('you_owe') : t('settled')}</Text>
          <Text style={{ color: bal > 0 ? th.owe : bal < 0 ? th.adv : th.ink, fontSize: 40, fontWeight: '700', letterSpacing: -1, fontVariant: ['tabular-nums'] }}>{rupees(Math.abs(bal))}</Text>
          <Text style={{ color: th.sub, fontSize: 13, textAlign: 'center' }}>
            {[bal > 0 ? `${days} ${t('days')}` : '', lp ? `${t('got_payment')} ${fmtDate(lp.at)}` : '', c.creditLimit && bal > c.creditLimit ? `Over limit ${rupees(c.creditLimit)}` : '', c.remindAt && c.remindAt > Date.now() ? `${t('remind_me')} ${fmtDate(c.remindAt)}` : ''].filter(Boolean).join('  ·  ')}
          </Text>
        </View>

        {/* Speak straight into this customer's khata: no need to say the name. */}
        <Row style={{ flexWrap: 'nowrap', gap: 14, backgroundColor: th.card, borderRadius: 18, padding: 14 }}>
          <MicButton size={64} recording={voice.recording} working={voice.working} level={voice.level} onPress={voice.toggle} label={voice.recording ? t('listening') : t('tap_to_speak')} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: th.ink, fontSize: 16, fontWeight: '600' }}>{voice.working ? t('reading') : voice.recording ? `${t('listening')} ${voice.seconds}s` : t('tap_to_speak')}</Text>
            <Text style={{ color: th.sub, fontSize: 13, marginTop: 2 }}>“3 crate water, 200 paid”</Text>
          </View>
        </Row>
        <Row style={{ flexWrap: 'nowrap' }}>
          <Btn icon="arrow-up-right" title={t('gave_credit')} style={{ flex: 1 }} kind="danger" onPress={() => manual('credit')} />
          <Btn icon="arrow-down-left" title={t('got_payment')} style={{ flex: 1 }} kind="track" onPress={() => manual('payment')} />
        </Row>
        {afterSave.card}
        <Row style={{ flexWrap: 'nowrap' }}>
          {bal > 0 ? <Btn icon="bell" title={t('send_reminder')} style={{ flex: 1 }} kind="quiet" onPress={() => openWhatsApp(c.phone, reminderText(data, c)).catch(errToast)} /> : null}
          <Btn icon="file-text" title={t('share_statement')} style={{ flex: 1 }} kind="quiet" onPress={() => setShareOpen(!shareOpen)} />
        </Row>
        {shareOpen ? (
          <Row>
            <Chip icon="message-circle" label="WhatsApp" onPress={() => openWhatsApp(c.phone, statementText(data, c)).catch(errToast)} />
            <Chip icon="file" label="PDF + UPI QR" onPress={() => sharePdf(statementHtml(data, c), `${c.name}-statement.pdf`).catch(errToast)} />
          </Row>
        ) : null}
        {bal > 0 ? (
          <Row>
            <Icon name="clock" size={15} color={th.sub} />
            <Text style={{ color: th.sub }}>{t('remind_me')}</Text>
            {[1, 3, 7, 30].map((n) => <Chip key={n} label={`+${n}`} onPress={() => remind(n)} />)}
            <Text style={{ color: th.sub }}>{t('days')}</Text>
          </Row>
        ) : null}

        {editing ? (
          <Card>
            <Field label={t('name')} value={edit.name} onChangeText={(v) => setEdit({ ...edit, name: v })} />
            <Field label={t('phone')} value={edit.phone} onChangeText={(v) => setEdit({ ...edit, phone: v })} keyboardType="phone-pad" />
            <Field label="Other names (comma separated)" value={edit.aliases} onChangeText={(v) => setEdit({ ...edit, aliases: v })} />
            <Field label="Credit limit ₹" value={edit.limit} onChangeText={(v) => setEdit({ ...edit, limit: v })} keyboardType="number-pad" />
            <P sub>{t('message_language')}</P>
            <Row>
              {LANGS.map((l) => <Chip key={l.id} label={l.label} on={(c.lang || data.settings.msgLang) === l.id} onPress={() => update((d) => ({ ...d, customers: d.customers.map((x) => (x.id === c.id ? { ...x, lang: l.id as Lang } : x)) }), 'lang')} />)}
            </Row>
            <Row>
              <Btn title={t('save')} onPress={() => {
                update((d) => ({ ...d, customers: d.customers.map((x) => (x.id === c.id ? { ...x, name: edit.name.trim() || x.name, phone: edit.phone.trim() || undefined, aliases: edit.aliases.split(',').map((v) => v.trim()).filter(Boolean), creditLimit: Number(edit.limit) || undefined } : x)) }), 'edit customer');
                setEditing(false);
              }} />
              <Btn title={t('delete')} kind="danger" onPress={() => confirmDelete(`${t('delete')} ${c.name}?`, () => { update((d) => ({ ...d, customers: d.customers.filter((x) => x.id !== c.id), txns: d.txns.filter((x) => x.customerId !== c.id) }), 'delete customer'); onBack(); })} />
            </Row>
          </Card>
        ) : null}

        <H2>Khata</H2>
        {[...st.lines].reverse().map(({ txn, balance }) => (
          <View key={txn.id}>
            <EntryRow x={txn} balance={balance} withDate onPress={() => setOpenTx(openTx === txn.id ? null : txn.id)} />
            {openTx === txn.id ? (
              <View style={{ gap: 8, paddingVertical: 8 }}>
                {txn.transcript ? <P sub>“{txn.transcript}”</P> : null}
                <Row>
                   <Btn icon="message-circle" title={t('receipt')} kind="quiet" onPress={() => openWhatsApp(c.phone, receiptText(data, txn)).catch(errToast)} />
                  <Btn icon="edit-2" title={t('edit')} kind="quiet" onPress={() => setDraft({ id: newId(), at: txn.at, transcript: txn.transcript || '', source: 'text', engine: 'offline', audioUri: txn.audioUri, entries: [{ customerId: c.id, customerName: c.name, isNewCustomer: false, kind: txn.kind, items: txn.items, total: txn.total, paid: txn.paid, note: txn.note, confidence: 1, warnings: ['edit'] }], replaces: txn.id } as Draft & { replaces: string })} />
                  <Btn icon="trash-2" title={t('delete')} kind="quiet" onPress={() => { update((d) => ({ ...d, txns: d.txns.filter((x) => x.id !== txn.id) }), 'delete entry'); toast({ text: t('delete'), action: { label: t('undo'), run: () => undo() } }); }} />
                </Row>
              </View>
            ) : null}
          </View>
        ))}
        {!st.lines.length ? <P sub>{t('no_entries')}</P> : null}
      </ScrollView>
      <ConfirmSheet
        draft={draft}
        onClose={() => setDraft(null)}
        onSaved={(ids) => {
          const rep = (draft as any)?.replaces as string | undefined;
          if (rep) update((d) => ({ ...d, txns: d.txns.filter((x) => x.id !== rep) }), 'edit entry');
          setDraft(null);
          if (rep) toast({ text: t('saved'), tone: 'ok', action: { label: t('undo'), run: () => { undo(); undo(); } } });
          else afterSave.onSaved(ids);
        }}
      />
    </View>
  );
}
