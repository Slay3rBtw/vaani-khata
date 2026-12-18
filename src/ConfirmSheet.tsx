// The "check and save" step: shows what was heard and what the app understood, every field editable.
import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PlayButton } from './audio';
import { titleFor } from './i18n';
import { balanceOf, cleanPhone, Customer, delta, Draft, DraftEntry, Item, matchCustomer, reconcile, round2, rupees, TxnKind } from './logic';
import { useStore } from './store';
import { useTalkBack } from './useTalkBack';
import { Avatar, Btn, Card, Field, H1, Icon, IconDot, P, Row, Segmented, useTheme } from './ui';

const numStr = (n?: number) => (n == null || n === 0 ? '' : String(n));
const toNum = (s: string) => {
  const v = Number(s.replace(/[^\d.]/g, ''));
  return isFinite(v) ? v : 0;
};

export function CustomerPicker({ visible, onClose, onPick, initial }: { visible: boolean; onClose: () => void; onPick: (c: Customer | null, newName?: string) => void; initial: string }) {
  const { data, t } = useStore();
  const th = useTheme();
  const [q, setQ] = useState(initial);
  useEffect(() => setQ(initial), [initial, visible]);
  const list = useMemo(() => {
    const s = q.trim();
    if (!s) return data.customers.slice(0, 50);
    return data.customers
      .map((c) => ({ c, s: Math.max(matchCustomer([c], s)?.score || 0, c.name.toLowerCase().includes(s.toLowerCase()) ? 0.9 : 0, (c.phone || '').includes(s) ? 0.9 : 0) }))
      .filter((x) => x.s > 0.5)
      .sort((a, b) => b.s - a.s)
      .map((x) => x.c);
  }, [q, data.customers]);
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={{ flex: 1, backgroundColor: th.bg, padding: 16, gap: 10 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <H1 style={{ fontSize: 24 }}>{t('customer')}</H1>
          <Btn title={t('cancel')} kind="quiet" onPress={onClose} />
        </Row>
        <Field label={t('search')} value={q} onChangeText={setQ} autoFocus />
        {q.trim() ? <Btn icon="user-plus" title={`${t('new_customer')}: ${q.trim()}`} kind="quiet" onPress={() => onPick(null, q.trim())} /> : null}
        <ScrollView keyboardShouldPersistTaps="handled">
          {list.map((c) => (
            <Pressable key={c.id} onPress={() => onPick(c)} style={{ paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: th.line, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar name={c.name} size={38} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: th.ink, fontSize: 16, fontWeight: '600' }}>{c.name}</Text>
                {c.phone ? <Text style={{ color: th.sub }}>{c.phone}</Text> : null}
              </View>
              <Text style={{ color: balanceOf(data, c.id) > 0 ? th.owe : th.sub, fontWeight: '600', fontSize: 15, fontVariant: ['tabular-nums'] }}>{rupees(balanceOf(data, c.id))}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

function EntryEditor({ e, onChange, onRemove, multi }: { e: DraftEntry; onChange: (e: DraftEntry) => void; onRemove: () => void; multi: boolean }) {
  const { data, t, lang } = useStore();
  const th = useTheme();
  const [pick, setPick] = useState(false);
  const old = e.customerId ? balanceOf(data, e.customerId) : 0;
  const after = round2(old + delta(e));
  const warns = e.warnings.filter((w) => w !== 'edit');
  const lowConf = e.confidence < 0.7 || warns.length > 0 || (!e.customerName && e.kind !== 'cash');
  const [open, setOpen] = useState(lowConf || e.warnings.includes('edit') || (!e.total && !e.paid));
  const known = e.customerId ? data.customers.find((c) => c.id === e.customerId)?.phone || '' : '';
  const phone = e.phone || known;
  const newNumber = !!e.phone && cleanPhone(e.phone) !== cleanPhone(known);
  const setItem = (i: number, p: Partial<Item>) => {
    const items = e.items.map((x, j) => (j === i ? { ...x, ...p } : x));
    const sum = round2(items.reduce((s, x) => s + (x.amount || 0), 0));
    onChange({ ...e, items, total: sum || e.total });
  };
  const kinds: { v: TxnKind; label: string }[] = [
    { v: 'credit', label: t('gave_credit') },
    { v: 'payment', label: t('got_payment') },
    { v: 'cash', label: t('cash_sale') },
  ];
  const tone = after > 0 ? 'owe' : after < 0 ? 'adv' : 'plain';
  return (
    <Card style={lowConf ? { borderColor: th.saffron, borderWidth: 1.5 } : undefined}>
      {lowConf ? (
        <Row style={{ backgroundColor: th.saffronSoft, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, flexWrap: 'nowrap' }}>
          <Icon name="alert-triangle" size={16} color={th.saffron} />
          <Text style={{ color: th.saffron, fontWeight: '600', fontSize: 14, flex: 1 }}>{warns.includes('numbers_mismatch') || warns.includes('items_total_mismatch') ? t('mismatch') : !e.customerName ? t('not_sure_customer') : t('confidence_low')}</Text>
        </Row>
      ) : null}
      <Row style={{ flexWrap: 'nowrap', alignItems: 'flex-start', gap: 12 }}>
        {e.kind === 'cash' || !e.customerName ? <IconDot icon={e.kind === 'cash' ? 'shopping-bag' : 'user'} /> : <Avatar name={e.customerName} tone={tone} size={40} />}
        <View style={{ flex: 1, gap: 4 }}>
          {/* Plain-language summary first; the fields are one tap away. */}
          <Text style={{ color: th.ink, fontSize: 19, fontWeight: '600', lineHeight: 25, letterSpacing: -0.3 }}>{titleFor(lang, e.customerName || '?', e)}</Text>
          {e.kind !== 'cash' && e.customerName ? (
            <Text style={{ color: tone === 'owe' ? th.owe : tone === 'adv' ? th.adv : th.sub, fontSize: 15, fontWeight: '600' }}>
              {after > 0 ? `${t('now_owes')} ${rupees(after)}` : after < 0 ? `${rupees(-after)} ${t('advance_now')}` : t('settled_now')}
              {e.isNewCustomer ? <Text style={{ color: th.sub, fontWeight: '500' }}>{`  ·  ${t('new_customer')}`}</Text> : null}
            </Text>
          ) : null}
        </View>
      </Row>
      {e.note ? (
        <Row style={{ flexWrap: 'nowrap' }}>
          <Icon name="file-text" size={15} color={th.sub} />
          <P sub style={{ flex: 1 }}>{e.note}</P>
        </Row>
      ) : null}
      {e.kind !== 'cash' && cleanPhone(phone) ? (
        <Row style={{ flexWrap: 'nowrap', backgroundColor: th.brandSoft, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 }}>
          <Icon name="message-circle" size={16} color={th.track} />
          <Text style={{ color: th.ink, fontSize: 14, flex: 1 }}>
            {t('wa_receipt_to')} <Text style={{ fontWeight: '700' }}>{prettyPhone(phone)}</Text>
            {newNumber ? <Text style={{ color: th.track, fontWeight: '600' }}>{`  ·  ${t('new_number')}`}</Text> : null}
          </Text>
        </Row>
      ) : null}
      {e.kind !== 'cash' && e.customerName.trim() && !cleanPhone(phone) && !e.noPhone && data.settings.askPhone !== false ? (
        <View style={{ backgroundColor: th.card, borderRadius: 12, padding: 12, gap: 8 }}>
          <Row style={{ flexWrap: 'nowrap' }}>
            <Icon name="message-circle" size={16} color={th.track} />
            <Text style={{ color: th.ink, fontSize: 15, fontWeight: '600', flex: 1 }}>{t('ask_phone_q').replace('{name}', e.customerName)}</Text>
          </Row>
          <Row style={{ flexWrap: 'nowrap' }}>
            <Field label="" value={e.phone || ''} onChangeText={(s) => onChange({ ...e, phone: s.replace(/[^\d+ ]/g, '') })} keyboardType="phone-pad" placeholder="98450 12345" />
            <Btn title={t('skip')} kind="quiet" onPress={() => onChange({ ...e, noPhone: true })} />
          </Row>
        </View>
      ) : null}
      <Pressable onPress={() => setOpen(!open)} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' }}>
        <Icon name={open ? 'chevron-down' : 'chevron-right'} size={17} color={th.accent} />
        <Text style={{ color: th.accent, fontWeight: '600', fontSize: 15 }}>{t('change_details')}</Text>
      </Pressable>
      {open ? (
        <View style={{ gap: 12 }}>
          <Pressable onPress={() => setPick(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, backgroundColor: th.card, borderRadius: 12, paddingHorizontal: 14 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: th.sub, fontSize: 13, fontWeight: '500' }}>{t('customer')}</Text>
              <Text style={{ color: e.customerName ? th.ink : th.saffron, fontSize: 17, fontWeight: '600' }}>{e.customerName || (e.kind === 'cash' ? t('walk_in') : t('not_sure_customer'))}</Text>
            </View>
            <Icon name="edit-2" size={16} color={th.sub} />
          </Pressable>
          <Segmented value={e.kind} options={kinds} onChange={(k) => onChange({ ...e, kind: k, total: k === 'payment' ? 0 : e.total })} />
          {e.kind !== 'payment' ? (
            <View style={{ gap: 6 }}>
              <Text style={{ color: th.sub, fontSize: 13, fontWeight: '500' }}>{t('items')}</Text>
              {e.items.map((it, i) => (
                <Row key={i} style={{ flexWrap: 'nowrap', gap: 6 }}>
                  <TextInput value={it.qty != null ? String(it.qty) : ''} onChangeText={(s) => setItem(i, { qty: s ? toNum(s) : undefined, amount: it.rate && s ? round2(it.rate * toNum(s)) : it.amount })} keyboardType="decimal-pad" placeholder="Qty" placeholderTextColor={th.faint} style={[inp(th), { width: 50 }]} />
                  <TextInput value={it.unit || ''} onChangeText={(s) => setItem(i, { unit: s })} placeholder="unit" placeholderTextColor={th.faint} style={[inp(th), { width: 56 }]} />
                  <TextInput value={it.name} onChangeText={(s) => setItem(i, { name: s })} placeholder={t('items')} placeholderTextColor={th.faint} style={[inp(th), { flex: 1, minWidth: 0 }]} />
                  <TextInput value={numStr(it.amount)} onChangeText={(s) => setItem(i, { amount: toNum(s) || undefined })} keyboardType="decimal-pad" placeholder="₹" placeholderTextColor={th.faint} style={[inp(th), { width: 70, textAlign: 'right' }]} />
                  <Pressable accessibilityLabel={t('delete')} onPress={() => onChange({ ...e, items: e.items.filter((_, j) => j !== i) })} hitSlop={8}><Icon name="x" size={18} color={th.faint} /></Pressable>
                </Row>
              ))}
              <Pressable onPress={() => onChange({ ...e, items: [...e.items, { name: '' }] })} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 }}>
                <Icon name="plus" size={16} color={th.accent} />
                <Text style={{ color: th.accent, fontWeight: '600' }}>{t('add')}</Text>
              </Pressable>
            </View>
          ) : null}
          <Row style={{ flexWrap: 'nowrap' }}>
            {e.kind !== 'payment' ? <Field label={t('total') + ' ₹'} value={numStr(e.total)} onChangeText={(s) => onChange({ ...e, total: toNum(s), paid: e.kind === 'cash' ? toNum(s) : e.paid })} keyboardType="decimal-pad" /> : null}
            <Field label={t('paid') + ' ₹'} value={numStr(e.paid)} onChangeText={(s) => onChange({ ...e, paid: toNum(s) })} keyboardType="decimal-pad" />
          </Row>
          {e.kind !== 'cash' ? (
            <>
              <Field label={t('wa_number')} value={phone} onChangeText={(s) => onChange({ ...e, phone: s.replace(/[^\d+ ]/g, '') })} keyboardType="phone-pad" placeholder="98450 12345" />
              {!phone ? <P sub style={{ fontSize: 13 }}>{t('no_number')}</P> : null}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: th.card, borderRadius: 12, padding: 14 }}>
                <View>
                  <Text style={{ color: th.sub, fontSize: 13 }}>{t('old_balance')}</Text>
                  <Text style={{ color: th.ink, fontSize: 17, fontWeight: '600' }}>{rupees(old)}</Text>
                </View>
                <Icon name="arrow-right" size={18} color={th.faint} />
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ color: th.sub, fontSize: 13 }}>{t('new_balance')}</Text>
                  <Text style={{ color: after > 0 ? th.owe : th.adv, fontSize: 20, fontWeight: '700' }}>{rupees(after)}</Text>
                </View>
              </View>
            </>
          ) : null}
        </View>
      ) : null}
      {multi ? (
        <Pressable onPress={onRemove} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' }}>
          <Icon name="trash-2" size={15} color={th.sub} />
          <Text style={{ color: th.sub, fontWeight: '500' }}>{t('delete')}</Text>
        </Pressable>
      ) : null}
      <CustomerPicker
        visible={pick}
        initial={e.isNewCustomer ? e.customerName : ''}
        onClose={() => setPick(false)}
        onPick={(c, newName) => {
          setPick(false);
          if (c) onChange({ ...e, customerId: c.id, customerName: c.name, isNewCustomer: false, warnings: e.warnings.filter((w) => w !== 'check_customer' && w !== 'no_customer'), confidence: Math.max(e.confidence, 0.9) });
          else onChange({ ...e, customerId: null, customerName: newName || '', isNewCustomer: true, warnings: e.warnings.filter((w) => w !== 'no_customer') });
        }}
      />
    </Card>
  );
}

/** 9845012345 -> 98450 12345 */
const prettyPhone = (p: string) => {
  const d = (cleanPhone(p) || p).replace(/\D/g, '');
  return d.length === 10 ? `${d.slice(0, 5)} ${d.slice(5)}` : p;
};

const inp = (th: ReturnType<typeof useTheme>) => ({ fontSize: 16, color: th.ink, backgroundColor: th.card, borderRadius: 10, paddingHorizontal: 8, minHeight: 44 });

export default function ConfirmSheet({ draft, onClose, onSaved }: { draft: Draft | null; onClose: () => void; onSaved: (txIds: string[], spokenAs: string[]) => void }) {
  const { t, commitDraft, update, data } = useStore();
  const th = useTheme();
  const ins = useSafeAreaInsets();
  const [entries, setEntries] = useState<DraftEntry[]>([]);
  useEffect(() => setEntries(draft?.entries || []), [draft]);
  const tb = useTalkBack({ entries, setEntries, transcript: draft?.transcript || '', onSave: (list) => save(list) });
  // Voice notes start the spoken check by themselves.
  useEffect(() => {
    if (!draft) return tb.stop();
    if (draft.source !== 'voice' || !data.settings.talkBack) return;
    const h = setTimeout(() => tb.start(), 500);
    return () => { clearTimeout(h); tb.stop(); };
  }, [draft?.id]);
  if (!draft) return null;

  const close = () => { tb.stop(); onClose(); };
  const save = (list: DraftEntry[] = entries) => {
    tb.stop();
    const clean = list.map((e) => reconcile({ ...e, warnings: [] })).filter((e) => e.total || e.paid);
    if (!clean.length) return close();
    // Learn: if the shopkeeper moved an entry to a different customer than the AI guessed, remember
    // how the name was spoken so next time it matches on its own.
    if (!draft) return;
    const learnt: { id: string; alias: string }[] = [];
    clean.forEach((e, i) => {
      const orig = draft.entries[i];
      if (e.customerId && orig && orig.customerName && orig.customerId !== e.customerId) learnt.push({ id: e.customerId, alias: orig.customerName });
    });
    if (learnt.length)
      update((d) => ({ ...d, customers: d.customers.map((c) => { const a = learnt.filter((l) => l.id === c.id).map((l) => l.alias).filter((x) => x !== c.name && !c.aliases.includes(x)); return a.length ? { ...c, aliases: [...c.aliases, ...a] } : c; }) }), 'learn');
    const saved = commitDraft(draft, clean);
    onSaved(saved.map((s) => s.id), clean.map((e) => e.customerName));
  };
  const discard = () => {
    update((d) => ({ ...d, drafts: d.drafts.filter((x) => x.id !== draft.id) }), 'discard');
    close();
  };

  return (
    <Modal visible animationType="slide" onRequestClose={close} presentationStyle="pageSheet">
      <View style={{ flex: 1, backgroundColor: th.bg }}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingTop: 16 + (ins.top ? 0 : 8) }} keyboardShouldPersistTaps="handled">
          <Row style={{ justifyContent: 'space-between' }}>
            <H1 style={{ fontSize: 24 }}>{t('check_save')}</H1>
            <Btn title={t('cancel')} kind="quiet" onPress={close} />
          </Row>
          <TalkBar tb={tb} />
          {draft.transcript ? (
            <Card style={{ backgroundColor: th.card, borderWidth: 0 }}>
              <Row style={{ flexWrap: 'nowrap', alignItems: 'flex-start', gap: 12 }}>
                <PlayButton uri={draft.audioUri} size={44} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: th.sub, fontSize: 13, fontWeight: '600' }}>{draft.source === 'voice' ? (draft.engine === 'offline' ? t('offline_reading') : t('heard')) : t('typed')}</Text>
                  <Text style={{ color: th.ink, fontSize: 16, lineHeight: 23 }}>“{draft.transcript}”</Text>
                </View>
              </Row>
            </Card>
          ) : null}
          {entries.map((e, i) => (
            <EntryEditor key={i} e={e} multi={entries.length > 1} onChange={(n) => setEntries(entries.map((x, j) => (j === i ? n : x)))} onRemove={() => setEntries(entries.filter((_, j) => j !== i))} />
          ))}
          <Pressable onPress={() => setEntries([...entries, { customerId: null, customerName: '', isNewCustomer: false, kind: 'credit', items: [], total: 0, paid: 0, confidence: 1, warnings: [] }])} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10 }}>
            <Icon name="plus" size={16} color={th.accent} />
            <Text style={{ color: th.accent, fontWeight: '600' }}>{t('add_entry')}</Text>
          </Pressable>
        </ScrollView>
        <View style={{ padding: 16, paddingBottom: 16 + ins.bottom, gap: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: th.line }}>
          <Btn big icon="check" title={t('save')} kind="track" onPress={() => save()} disabled={!entries.some((e) => e.total || e.paid)} />
          {data.drafts.some((x) => x.id === draft.id) ? <Btn icon="trash-2" title={t('delete')} kind="ghost" onPress={discard} style={{ alignSelf: 'center' }} /> : null}
        </View>
      </View>
    </Modal>
  );
}

/** The spoken check: what the phone is saying or waiting for, with Stop. */
function TalkBar({ tb }: { tb: ReturnType<typeof useTalkBack> }) {
  const { t } = useStore();
  const th = useTheme();
  if (!tb.active)
    return <Btn icon="message-square" title={t('talk_start')} kind="quiet" onPress={tb.start} style={{ alignSelf: 'flex-start' }} />;
  const icon = tb.state === 'listening' ? 'mic' : tb.state === 'thinking' ? 'loader' : 'volume-2';
  const label = tb.state === 'listening' ? t('talk_listening') : tb.state === 'thinking' ? t('talk_thinking') : t('talk_speaking');
  return (
    <View style={{ backgroundColor: th.brandSoft, borderRadius: 16, padding: 14, gap: 6 }}>
      <Row style={{ flexWrap: 'nowrap', gap: 10 }}>
        <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: tb.state === 'listening' ? th.track : th.raised, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={17} color={tb.state === 'listening' ? th.trackInk : th.track} />
        </View>
        <Text style={{ color: th.track, fontWeight: '600', fontSize: 14, flex: 1 }}>{label}</Text>
        <Btn title={t('stop')} kind="ghost" onPress={tb.stop} />
      </Row>
      {tb.line ? <Text style={{ color: th.ink, fontSize: 16, lineHeight: 22 }}>{tb.line}</Text> : null}
      {tb.heard && tb.state !== 'speaking' ? <Text style={{ color: th.sub, fontSize: 14 }}>“{tb.heard}”</Text> : null}
    </View>
  );
}
