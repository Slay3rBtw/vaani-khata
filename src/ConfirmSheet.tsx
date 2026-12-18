// The "check and save" step: shows what was heard and what the app understood, every field editable.
import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PlayButton } from './audio';
import { titleFor } from './i18n';
import { balanceOf, Customer, delta, Draft, DraftEntry, Item, matchCustomer, reconcile, round2, rupees, TxnKind } from './logic';
import { useStore } from './store';
import { Btn, Card, Chip, Field, H2, P, Row, useTheme } from './ui';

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
          <H2>{t('customer')}</H2>
          <Btn title={t('cancel')} kind="quiet" onPress={onClose} />
        </Row>
        <Field label={t('search')} value={q} onChangeText={setQ} autoFocus />
        {q.trim() ? <Btn title={`+ ${t('new_customer')}: ${q.trim()}`} kind="ghost" onPress={() => onPick(null, q.trim())} /> : null}
        <ScrollView keyboardShouldPersistTaps="handled">
          {list.map((c) => (
            <Pressable key={c.id} onPress={() => onPick(c)} style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: th.line, flexDirection: 'row', justifyContent: 'space-between' }}>
              <View>
                <Text style={{ color: th.ink, fontSize: 17, fontWeight: '600' }}>{c.name}</Text>
                {c.phone ? <Text style={{ color: th.sub }}>{c.phone}</Text> : null}
              </View>
              <Text style={{ color: balanceOf(data, c.id) > 0 ? th.owe : th.sub, fontWeight: '700', fontSize: 16 }}>{rupees(balanceOf(data, c.id))}</Text>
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
  return (
    <Card style={{ borderWidth: lowConf ? 2 : 0, borderColor: th.saffron }}>
      {lowConf ? <Text style={{ color: th.saffron, fontWeight: '700' }}>⚠ {warns.includes('numbers_mismatch') || warns.includes('items_total_mismatch') ? t('mismatch') : !e.customerName ? t('not_sure_customer') : t('confidence_low')}</Text> : null}
      {/* Plain-language summary first; the fields are one tap away. */}
      <Text style={{ color: th.ink, fontSize: 21, fontWeight: '800', lineHeight: 28 }}>{titleFor(lang, e.customerName || '?', e)}</Text>
      {e.kind !== 'cash' && e.customerName ? (
        <Text style={{ color: after > 0 ? th.owe : th.adv, fontSize: 18, fontWeight: '800' }}>
          {after > 0 ? `${e.customerName} ${t('now_owes')} ${rupees(after)}` : after < 0 ? `${e.customerName}: ${rupees(-after)} ${t('advance_now')}` : `${e.customerName}: ${t('settled_now')}`}
          {e.isNewCustomer ? `  · + ${t('new_customer')}` : ''}
        </Text>
      ) : null}
      {e.note ? <P sub>📝 {e.note}</P> : null}
      <Pressable onPress={() => setOpen(!open)} hitSlop={8}>
        <Text style={{ color: th.accent, fontWeight: '700', fontSize: 15 }}>{open ? '▾' : '▸'} {t('change_details')}</Text>
      </Pressable>
      {open ? (
      <View style={{ gap: 10 }}>
      <Pressable onPress={() => setPick(true)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: th.sub, fontSize: 13, fontWeight: '600' }}>{t('customer')}</Text>
          <Text style={{ color: th.ink, fontSize: 22, fontWeight: '800' }}>{e.customerName || (e.kind === 'cash' ? 'Walk-in' : '— ' + t('not_sure_customer'))}</Text>
          {e.isNewCustomer ? <Text style={{ color: th.saffron, fontWeight: '700' }}>+ {t('new_customer')}</Text> : null}
        </View>
        <Text style={{ color: th.accent, fontWeight: '700' }}>{t('edit')} ›</Text>
      </Pressable>
      <Row>{kinds.map((k) => <Chip key={k.v} label={k.label} on={e.kind === k.v} onPress={() => onChange({ ...e, kind: k.v, total: k.v === 'payment' ? 0 : e.total })} />)}</Row>
      {e.kind !== 'payment' ? (
        <View style={{ gap: 6 }}>
          <Text style={{ color: th.sub, fontSize: 13, fontWeight: '600' }}>{t('items')}</Text>
          {e.items.map((it, i) => (
            <Row key={i} style={{ flexWrap: 'nowrap' }}>
              <TextInput value={it.qty != null ? String(it.qty) : ''} onChangeText={(s) => setItem(i, { qty: s ? toNum(s) : undefined, amount: it.rate && s ? round2(it.rate * toNum(s)) : it.amount })} keyboardType="decimal-pad" placeholder="Qty" placeholderTextColor={th.sub} style={[inp(th), { width: 52 }]} />
              <TextInput value={it.unit || ''} onChangeText={(s) => setItem(i, { unit: s })} placeholder="unit" placeholderTextColor={th.sub} style={[inp(th), { width: 60 }]} />
              <TextInput value={it.name} onChangeText={(s) => setItem(i, { name: s })} placeholder={t('items')} placeholderTextColor={th.sub} style={[inp(th), { flex: 1, minWidth: 0 }]} />
              <TextInput value={numStr(it.amount)} onChangeText={(s) => setItem(i, { amount: toNum(s) || undefined })} keyboardType="decimal-pad" placeholder="₹" placeholderTextColor={th.sub} style={[inp(th), { width: 72, textAlign: 'right' }]} />
              <Pressable onPress={() => onChange({ ...e, items: e.items.filter((_, j) => j !== i) })} hitSlop={8}><Text style={{ color: th.sub, fontSize: 20 }}>×</Text></Pressable>
            </Row>
          ))}
          <Pressable onPress={() => onChange({ ...e, items: [...e.items, { name: '' }] })}><Text style={{ color: th.accent, fontWeight: '700', paddingVertical: 6 }}>+ {t('add')}</Text></Pressable>
        </View>
      ) : null}
      <Row style={{ flexWrap: 'nowrap' }}>
        {e.kind !== 'payment' ? <Field label={t('total') + ' ₹'} value={numStr(e.total)} onChangeText={(s) => onChange({ ...e, total: toNum(s), paid: e.kind === 'cash' ? toNum(s) : e.paid })} keyboardType="decimal-pad" /> : null}
        <Field label={t('paid') + ' ₹'} value={numStr(e.paid)} onChangeText={(s) => onChange({ ...e, paid: toNum(s) })} keyboardType="decimal-pad" />
      </Row>
      {e.kind !== 'cash' ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', backgroundColor: th.bg, borderRadius: 12, padding: 12 }}>
          <View>
            <Text style={{ color: th.sub, fontSize: 13 }}>{t('old_balance')}</Text>
            <Text style={{ color: th.ink, fontSize: 17, fontWeight: '700' }}>{rupees(old)}</Text>
          </View>
          <Text style={{ color: th.sub, fontSize: 22, alignSelf: 'center' }}>→</Text>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ color: th.sub, fontSize: 13 }}>{t('new_balance')}</Text>
            <Text style={{ color: after > 0 ? th.owe : th.adv, fontSize: 22, fontWeight: '900' }}>{rupees(after)}</Text>
          </View>
        </View>
      ) : null}
      </View>
      ) : null}
      {multi ? (
        <Pressable onPress={onRemove} hitSlop={8}>
          <Text style={{ color: th.sub, fontWeight: '600' }}>✕ {t('delete')}</Text>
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

const inp = (th: ReturnType<typeof useTheme>) => ({ fontSize: 16, color: th.ink, backgroundColor: th.bg, borderWidth: 1, borderColor: th.line, borderRadius: 10, paddingHorizontal: 8, minHeight: 44 });

export default function ConfirmSheet({ draft, onClose, onSaved }: { draft: Draft | null; onClose: () => void; onSaved: (txIds: string[], spokenAs: string[]) => void }) {
  const { t, commitDraft, update, data } = useStore();
  const th = useTheme();
  const ins = useSafeAreaInsets();
  const [entries, setEntries] = useState<DraftEntry[]>([]);
  useEffect(() => setEntries(draft?.entries || []), [draft]);
  if (!draft) return null;

  const save = () => {
    const clean = entries.map((e) => reconcile({ ...e, warnings: [] })).filter((e) => e.total || e.paid);
    if (!clean.length) return onClose();
    // Learn: if the shopkeeper moved an entry to a different customer than the AI guessed, remember
    // how the name was spoken so next time it matches on its own.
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
    onClose();
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={{ flex: 1, backgroundColor: th.bg }}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingTop: 16 + (ins.top ? 0 : 8) }} keyboardShouldPersistTaps="handled">
          <Row style={{ justifyContent: 'space-between' }}>
            <H2 style={{ marginTop: 0, fontSize: 22 }}>{t('check_save')}</H2>
            <Btn title={t('cancel')} kind="quiet" onPress={onClose} />
          </Row>
          {draft.transcript ? (
            <Card style={{ backgroundColor: th.chip }}>
              <Row style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
                <PlayButton uri={draft.audioUri} size={44} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: th.sub, fontSize: 13, fontWeight: '600' }}>{draft.source === 'voice' ? '🎙 ' : '⌨ '}{draft.engine === 'offline' ? 'Offline reading' : t('heard')}</Text>
                  <Text style={{ color: th.ink, fontSize: 17, lineHeight: 24 }}>“{draft.transcript}”</Text>
                </View>
              </Row>
            </Card>
          ) : null}
          {entries.map((e, i) => (
            <EntryEditor key={i} e={e} multi={entries.length > 1} onChange={(n) => setEntries(entries.map((x, j) => (j === i ? n : x)))} onRemove={() => setEntries(entries.filter((_, j) => j !== i))} />
          ))}
          <Pressable onPress={() => setEntries([...entries, { customerId: null, customerName: '', isNewCustomer: false, kind: 'credit', items: [], total: 0, paid: 0, confidence: 1, warnings: [] }])}>
            <Text style={{ color: th.accent, fontWeight: '700', textAlign: 'center', paddingVertical: 8 }}>+ {t('add')} {t('customer').toLowerCase()}</Text>
          </Pressable>
        </ScrollView>
        <View style={{ padding: 16, paddingBottom: 16 + ins.bottom, gap: 8, borderTopWidth: 1, borderTopColor: th.line }}>
          <Btn big title={`✓ ${t('save')}`} kind="track" onPress={save} disabled={!entries.some((e) => e.total || e.paid)} />
          {data.drafts.some((x) => x.id === draft.id) ? <Btn title={t('delete')} kind="ghost" onPress={discard} /> : null}
        </View>
      </View>
    </Modal>
  );
}
