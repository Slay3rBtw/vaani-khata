import React, { useMemo, useState } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import ConfirmSheet from '../ConfirmSheet';
import { LANGS } from '../i18n';
import { balances, Customer, DAY, dayStart, daysOwed, Draft, fmtDate, itemsText, Lang, lastPayment, newId, rupees, statement, Txn, TxnKind } from '../logic';
import { openWhatsApp, receiptText, reminderText, scheduleReminder, sharePdf, statementHtml, statementText } from '../share';
import { useStore } from '../store';
import { Btn, Card, Chip, Field, H1, H2, P, Row, useTheme, useToast } from '../ui';

type Sort = 'all' | 'owing' | 'oldest' | 'biggest';

function confirmDelete(msg: string, run: () => void) {
  if (Platform.OS === 'web') {
    if ((globalThis as any).confirm?.(msg)) run();
  } else Alert.alert(msg, undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: run }]);
}

export default function CustomersScreen({ openId, setOpenId }: { openId: string | null; setOpenId: (id: string | null) => void }) {
  const { data, t, update } = useStore();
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

  const open = openId ? data.customers.find((c) => c.id === openId) : undefined;
  if (open) return <CustomerDetail c={open} onBack={() => setOpenId(null)} />;

  const total = Array.from(bal.values()).reduce((s, v) => s + (v > 0 ? v : 0), 0);
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <H1>{t('tab_customers')}</H1>
      <P sub>{data.customers.length} · {t('to_collect')} <Text style={{ color: th.owe, fontWeight: '800' }}>{rupees(total)}</Text></P>
      <Field label={t('search')} value={q} onChangeText={setQ} />
      <Row>{(['owing', 'oldest', 'biggest', 'all'] as Sort[]).map((s) => <Chip key={s} label={t(s)} on={sort === s} onPress={() => setSort(s)} />)}</Row>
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
        <Btn title={'+ ' + t('add_customer')} kind="ghost" onPress={() => setAdding(true)} />
      )}
      {list.map((c) => {
        const b = bal.get(c.id) || 0;
        const days = b > 0 ? daysOwed(data, c.id) : 0;
        return (
          <Pressable key={c.id} onPress={() => setOpenId(c.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: th.line }}>
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: th.track, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 18 }}>{c.name.slice(0, 1).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: th.ink, fontSize: 17, fontWeight: '700' }}>{c.name}</Text>
              <Text style={{ color: days > 30 ? th.owe : th.sub }}>{b > 0 ? `${days} ${t('days')}` : b < 0 ? t('you_owe') : t('settled')}{c.phone ? ' · ' + c.phone : ''}</Text>
            </View>
            <Text style={{ fontSize: 18, fontWeight: '900', color: b > 0 ? th.owe : b < 0 ? th.adv : th.sub }}>{rupees(Math.abs(b))}</Text>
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
      toast({ text: `⏰ ${fmtDate(at, true)}`, tone: 'ok' });
    } catch (e: any) {
      toast({ text: e?.message || String(e), tone: 'warn' });
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Btn title="‹ " kind="quiet" onPress={onBack} />
          <Btn title={t('edit')} kind="quiet" onPress={() => setEditing(!editing)} />
        </Row>
        <H1>{c.name}</H1>
        {c.phone ? <P sub>{c.phone}</P> : null}
        <Card style={{ backgroundColor: bal > 0 ? th.owe : th.adv }}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>{bal > 0 ? t('owes_you') : bal < 0 ? t('you_owe') : t('settled')}</Text>
          <Text style={{ color: '#fff', fontSize: 40, fontWeight: '900' }}>{rupees(Math.abs(bal))}</Text>
          <Text style={{ color: '#fff', opacity: 0.9 }}>
            {bal > 0 ? `${days} ${t('days')}` : ''}{lp ? ` · ${t('got_payment')} ${fmtDate(lp.at)}` : ''}{c.creditLimit && bal > c.creditLimit ? ` · ⚠ limit ${rupees(c.creditLimit)}` : ''}
          </Text>
          {c.remindAt && c.remindAt > Date.now() ? <Text style={{ color: '#fff' }}>⏰ {fmtDate(c.remindAt, true)}</Text> : null}
        </Card>
        <Row style={{ flexWrap: 'nowrap' }}>
          <Btn title={'📦 ' + t('gave_credit')} style={{ flex: 1 }} kind="danger" onPress={() => manual('credit')} />
          <Btn title={'💰 ' + t('got_payment')} style={{ flex: 1 }} kind="track" onPress={() => manual('payment')} />
        </Row>
        <Row>
          {bal > 0 ? <Btn title={'💬 ' + t('send_reminder')} kind="ghost" onPress={() => openWhatsApp(c.phone, reminderText(data, c))} /> : null}
          <Btn title={'💬 ' + t('share_statement')} kind="ghost" onPress={() => openWhatsApp(c.phone, statementText(data, c))} />
          <Btn title="📄 PDF" kind="ghost" onPress={() => sharePdf(statementHtml(data, c), `${c.name}-statement.pdf`).catch((e) => toast({ text: String(e?.message || e), tone: 'warn' }))} />
          {c.phone ? <Btn title={'📞 ' + t('call')} kind="ghost" onPress={() => Linking.openURL('tel:' + c.phone)} /> : null}
        </Row>
        {bal > 0 ? (
          <Row>
            <P sub>⏰ {t('remind_me')}:</P>
            <Chip label="+1" onPress={() => remind(1)} />
            <Chip label="+3" onPress={() => remind(3)} />
            <Chip label="+7" onPress={() => remind(7)} />
            <Chip label="+30" onPress={() => remind(30)} />
          </Row>
        ) : null}

        {editing ? (
          <Card>
            <Field label={t('name')} value={edit.name} onChangeText={(s) => setEdit({ ...edit, name: s })} />
            <Field label={t('phone')} value={edit.phone} onChangeText={(s) => setEdit({ ...edit, phone: s })} keyboardType="phone-pad" />
            <Field label="Other names (comma separated)" value={edit.aliases} onChangeText={(s) => setEdit({ ...edit, aliases: s })} />
            <Field label="Credit limit ₹" value={edit.limit} onChangeText={(s) => setEdit({ ...edit, limit: s })} keyboardType="number-pad" />
            <P sub>{t('message_language')}</P>
            <Row>
              {LANGS.map((l) => <Chip key={l.id} label={l.label} on={(c.lang || data.settings.msgLang) === l.id} onPress={() => update((d) => ({ ...d, customers: d.customers.map((x) => (x.id === c.id ? { ...x, lang: l.id as Lang } : x)) }), 'lang')} />)}
            </Row>
            <Row>
              <Btn title={t('save')} onPress={() => {
                update((d) => ({ ...d, customers: d.customers.map((x) => (x.id === c.id ? { ...x, name: edit.name.trim() || x.name, phone: edit.phone.trim() || undefined, aliases: edit.aliases.split(',').map((s) => s.trim()).filter(Boolean), creditLimit: Number(edit.limit) || undefined } : x)) }), 'edit customer');
                setEditing(false);
              }} />
              <Btn title={t('delete')} kind="danger" onPress={() => confirmDelete(`${t('delete')} ${c.name}?`, () => { update((d) => ({ ...d, customers: d.customers.filter((x) => x.id !== c.id), txns: d.txns.filter((x) => x.customerId !== c.id) }), 'delete customer'); onBack(); })} />
            </Row>
          </Card>
        ) : null}

        <H2>Khata</H2>
        {[...st.lines].reverse().map(({ txn, balance }) => (
          <TxnRow key={txn.id} txn={txn} balance={balance} open={openTx === txn.id} onToggle={() => setOpenTx(openTx === txn.id ? null : txn.id)}
            onDelete={() => { update((d) => ({ ...d, txns: d.txns.filter((x) => x.id !== txn.id) }), 'delete entry'); toast({ text: t('delete'), action: { label: t('undo'), run: () => undo() } }); }}
            onReceipt={() => openWhatsApp(c.phone, receiptText(data, txn))}
            onEdit={() => setDraft({ id: newId(), at: txn.at, transcript: txn.transcript || '', source: 'text', engine: 'offline', audioUri: txn.audioUri, entries: [{ customerId: c.id, customerName: c.name, isNewCustomer: false, kind: txn.kind, items: txn.items, total: txn.total, paid: txn.paid, note: txn.note, confidence: 1, warnings: [] }], replaces: txn.id } as Draft & { replaces: string })}
          />
        ))}
        {!st.lines.length ? <P sub>{t('no_entries')}</P> : null}
      </ScrollView>
      <ConfirmSheet
        draft={draft}
        onClose={() => setDraft(null)}
        onSaved={() => {
          const rep = (draft as any)?.replaces as string | undefined;
          if (rep) update((d) => ({ ...d, txns: d.txns.filter((x) => x.id !== rep) }), 'edit entry');
          setDraft(null);
          toast({ text: '✓ ' + t('saved'), tone: 'ok', action: { label: t('undo'), run: () => { undo(); if (rep) undo(); } } });
        }}
      />
    </View>
  );
}

function TxnRow({ txn, balance, open, onToggle, onDelete, onReceipt, onEdit }: { txn: Txn; balance: number; open: boolean; onToggle: () => void; onDelete: () => void; onReceipt: () => void; onEdit: () => void }) {
  const th = useTheme();
  const { t } = useStore();
  return (
    <Pressable onPress={onToggle} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: th.line, gap: 6 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: th.ink, fontSize: 15, fontWeight: '600' }}>{itemsText(txn.items) || (txn.kind === 'payment' ? t('got_payment') : txn.kind === 'cash' ? t('cash_sale') : t('gave_credit'))}</Text>
          <Text style={{ color: th.sub, fontSize: 13 }}>{fmtDate(txn.at, true)}{txn.source === 'voice' ? ' · 🎙' : ''}{txn.note ? ' · ' + txn.note : ''}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          {txn.total ? <Text style={{ color: th.owe, fontWeight: '700' }}>{rupees(txn.total)}</Text> : null}
          {txn.paid ? <Text style={{ color: th.adv, fontWeight: '700' }}>✓ {rupees(txn.paid)}</Text> : null}
          <Text style={{ color: th.sub, fontSize: 12 }}>{t('balance')} {rupees(balance)}</Text>
        </View>
      </View>
      {open ? (
        <View style={{ gap: 8 }}>
          {txn.transcript ? <P sub>“{txn.transcript}”</P> : null}
          <Row>
            <Btn title={'💬 ' + t('receipt')} kind="quiet" onPress={onReceipt} />
            <Btn title={t('edit')} kind="quiet" onPress={onEdit} />
            <Btn title={t('delete')} kind="quiet" onPress={onDelete} />
          </Row>
        </View>
      ) : null}
    </Pressable>
  );
}
