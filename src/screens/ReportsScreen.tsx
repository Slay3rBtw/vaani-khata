import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { balances, DAY, dayStart, daysOwed, rupees, summary } from '../logic';
import { balancesCsv, ledgerCsv, openWhatsApp, reminderText, shareTextFile } from '../share';
import { useStore } from '../store';
import { Avatar, Btn, Card, H1, H2, IconBtn, P, Row, Segmented, useTheme, useToast } from '../ui';

type Range = 'today' | 'week' | 'month';

export default function ReportsScreen({ openCustomer }: { openCustomer: (id: string) => void }) {
  const { data, t } = useStore();
  const th = useTheme();
  const toast = useToast();
  const [range, setRange] = useState<Range>('week');
  const now = Date.now();
  const from = range === 'today' ? dayStart(now) : range === 'week' ? dayStart(now) - 6 * DAY : dayStart(now) - 29 * DAY;
  const s = summary(data, from, now);

  const days = useMemo(() => {
    const out: { label: string; sales: number; collected: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const a = dayStart(now) - i * DAY;
      const x = summary(data, a, a + DAY - 1);
      out.push({ label: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][new Date(a).getDay()], sales: x.sales, collected: x.collected });
    }
    return out;
  }, [data, now]);
  const max = Math.max(1, ...days.map((d) => Math.max(d.sales, d.collected)));

  const due = useMemo(() => {
    const b = balances(data);
    return data.customers
      .map((c) => ({ c, bal: b.get(c.id) || 0, days: daysOwed(data, c.id) }))
      .filter((x) => x.bal > 0)
      .sort((a, b) => b.days - a.days || b.bal - a.bal);
  }, [data]);

  const top = useMemo(() => {
    const m = new Map<string, { qty: number; amount: number; unit?: string }>();
    for (const x of data.txns) {
      if (x.at < from) continue;
      for (const it of x.items) {
        const k = it.name.trim();
        if (!k) continue;
        const e = m.get(k) || { qty: 0, amount: 0, unit: it.unit };
        e.qty += it.qty || 0;
        e.amount += it.amount || 0;
        m.set(k, e);
      }
    }
    return Array.from(m.entries()).sort((a, b) => b[1].amount - a[1].amount || b[1].qty - a[1].qty).slice(0, 8);
  }, [data, from]);

  const err = (e: any) => toast({ text: String(e?.message || e), tone: 'warn' });

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
      <H1>{t('tab_reports')}</H1>
      <Segmented value={range} options={[{ v: 'today' as Range, label: t('today') }, { v: 'week' as Range, label: t('week') }, { v: 'month' as Range, label: t('month') }]} onChange={setRange} />
      <Row style={{ flexWrap: 'nowrap' }}>
        <Card style={{ flex: 1, backgroundColor: th.card, borderWidth: 0, gap: 4 }}><P sub style={{ fontSize: 13 }}>{t('sales')}</P><Text style={{ color: th.ink, fontSize: 22, fontWeight: '700', letterSpacing: -0.5, fontVariant: ['tabular-nums'] }}>{rupees(s.sales)}</Text></Card>
        <Card style={{ flex: 1, backgroundColor: th.card, borderWidth: 0, gap: 4 }}><P sub style={{ fontSize: 13 }}>{t('collected')}</P><Text style={{ color: th.adv, fontSize: 22, fontWeight: '700', letterSpacing: -0.5, fontVariant: ['tabular-nums'] }}>{rupees(s.collected)}</Text></Card>
      </Row>
      <Row style={{ flexWrap: 'nowrap' }}>
        <Card style={{ flex: 1, backgroundColor: th.card, borderWidth: 0, gap: 4 }}><P sub style={{ fontSize: 13 }}>{t('credit_given')}</P><Text style={{ color: th.owe, fontSize: 22, fontWeight: '700', letterSpacing: -0.5, fontVariant: ['tabular-nums'] }}>{rupees(s.creditGiven)}</Text></Card>
        <Card style={{ flex: 1, backgroundColor: th.card, borderWidth: 0, gap: 4 }}><P sub style={{ fontSize: 13 }}>{t('cash_sale')}</P><Text style={{ color: th.ink, fontSize: 22, fontWeight: '700', letterSpacing: -0.5, fontVariant: ['tabular-nums'] }}>{rupees(s.cashSales)}</Text></Card>
      </Row>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={{ color: th.ink, fontWeight: '600' }}>7 {t('days')}</Text>
          <Row>
            <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: th.track }} /><Text style={{ color: th.sub, fontSize: 12 }}>{t('sales')}</Text>
            <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: th.faint }} /><Text style={{ color: th.sub, fontSize: 12 }}>{t('collected')}</Text>
          </Row>
        </Row>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: 6 }}>
          {days.map((d, i) => (
            <View key={i} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 100 }}>
                <View style={{ width: 10, height: Math.max(2, (d.sales / max) * 100), backgroundColor: th.track, borderRadius: 3 }} />
                <View style={{ width: 10, height: Math.max(2, (d.collected / max) * 100), backgroundColor: th.faint, borderRadius: 3 }} />
              </View>
              <Text style={{ color: th.sub, fontSize: 11 }}>{d.label}</Text>
            </View>
          ))}
        </View>
      </Card>

      <H2>{t('due_list')} ({due.length})</H2>
      {due.slice(0, 30).map(({ c, bal, days }) => (
        <Pressable key={c.id} onPress={() => openCustomer(c.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: th.line }}>
          <Avatar name={c.name} tone="owe" size={38} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: th.ink, fontSize: 16, fontWeight: '600' }}>{c.name}</Text>
            <Text style={{ color: days > 30 ? th.owe : th.sub, fontSize: 13 }}>{days} {t('days')}</Text>
          </View>
          <Text style={{ color: th.owe, fontWeight: '600', fontSize: 16, fontVariant: ['tabular-nums'] }}>{rupees(bal)}</Text>
          <IconBtn icon="bell" size={38} label={t('send_reminder')} onPress={() => openWhatsApp(c.phone, reminderText(data, c)).catch(err)} />
        </Pressable>
      ))}

      {top.length ? (
        <>
          <H2>{t('top_items')}</H2>
          {top.map(([name, v]) => (
            <Row key={name} style={{ justifyContent: 'space-between', paddingVertical: 6 }}>
              <Text style={{ color: th.ink, fontSize: 15, flex: 1 }}>{name}</Text>
              <Text style={{ color: th.sub }}>{v.qty ? `${Math.round(v.qty * 100) / 100} ${v.unit || ''}` : ''}</Text>
              <Text style={{ color: th.ink, fontWeight: '600', width: 90, textAlign: 'right' }}>{v.amount ? rupees(v.amount) : ''}</Text>
            </Row>
          ))}
        </>
      ) : null}

      <H2>{t('export_csv')}</H2>
      <Row>
        <Btn icon="download" title="Khata CSV" kind="quiet" onPress={() => shareTextFile('khata.csv', ledgerCsv(data), 'text/csv').catch(err)} />
        <Btn icon="download" title={t('balance') + ' CSV'} kind="quiet" onPress={() => shareTextFile('balances.csv', balancesCsv(data), 'text/csv').catch(err)} />
      </Row>
      <P sub>Opens in Excel or Google Sheets.</P>
    </ScrollView>
  );
}
