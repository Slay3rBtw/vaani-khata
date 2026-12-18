import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { balances, DAY, dayStart, daysOwed, rupees, summary } from '../logic';
import { balancesCsv, ledgerCsv, openWhatsApp, reminderText, shareTextFile } from '../share';
import { useStore } from '../store';
import { Btn, Card, Chip, H1, H2, P, Row, useTheme, useToast } from '../ui';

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
      <Row>
        <Chip label={t('today')} on={range === 'today'} onPress={() => setRange('today')} />
        <Chip label={t('week')} on={range === 'week'} onPress={() => setRange('week')} />
        <Chip label={t('month')} on={range === 'month'} onPress={() => setRange('month')} />
      </Row>
      <Row style={{ flexWrap: 'nowrap' }}>
        <Card style={{ flex: 1 }}><P sub>{t('sales')}</P><Text style={{ color: th.ink, fontSize: 22, fontWeight: '900' }}>{rupees(s.sales)}</Text></Card>
        <Card style={{ flex: 1 }}><P sub>{t('collected')}</P><Text style={{ color: th.adv, fontSize: 22, fontWeight: '900' }}>{rupees(s.collected)}</Text></Card>
      </Row>
      <Row style={{ flexWrap: 'nowrap' }}>
        <Card style={{ flex: 1 }}><P sub>{t('credit_given')}</P><Text style={{ color: th.owe, fontSize: 22, fontWeight: '900' }}>{rupees(s.creditGiven)}</Text></Card>
        <Card style={{ flex: 1 }}><P sub>{t('cash_sale')}</P><Text style={{ color: th.ink, fontSize: 22, fontWeight: '900' }}>{rupees(s.cashSales)}</Text></Card>
      </Row>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={{ color: th.ink, fontWeight: '700' }}>7 {t('days')}</Text>
          <Row>
            <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: th.track }} /><Text style={{ color: th.sub, fontSize: 12 }}>{t('sales')}</Text>
            <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: th.saffron }} /><Text style={{ color: th.sub, fontSize: 12 }}>{t('collected')}</Text>
          </Row>
        </Row>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: 6 }}>
          {days.map((d, i) => (
            <View key={i} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 100 }}>
                <View style={{ width: 10, height: Math.max(2, (d.sales / max) * 100), backgroundColor: th.track, borderRadius: 3 }} />
                <View style={{ width: 10, height: Math.max(2, (d.collected / max) * 100), backgroundColor: th.saffron, borderRadius: 3 }} />
              </View>
              <Text style={{ color: th.sub, fontSize: 11 }}>{d.label}</Text>
            </View>
          ))}
        </View>
      </Card>

      <H2>{t('due_list')} ({due.length})</H2>
      {due.slice(0, 30).map(({ c, bal, days }) => (
        <Pressable key={c.id} onPress={() => openCustomer(c.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: th.line }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: th.ink, fontSize: 16, fontWeight: '700' }}>{c.name}</Text>
            <Text style={{ color: days > 30 ? th.owe : th.sub }}>{days} {t('days')}</Text>
          </View>
          <Text style={{ color: th.owe, fontWeight: '900', fontSize: 16 }}>{rupees(bal)}</Text>
          <Btn title="💬" kind="quiet" onPress={() => openWhatsApp(c.phone, reminderText(data, c))} />
        </Pressable>
      ))}

      {top.length ? (
        <>
          <H2>{t('top_items')}</H2>
          {top.map(([name, v]) => (
            <Row key={name} style={{ justifyContent: 'space-between', paddingVertical: 6 }}>
              <Text style={{ color: th.ink, fontSize: 15, flex: 1 }}>{name}</Text>
              <Text style={{ color: th.sub }}>{v.qty ? `${Math.round(v.qty * 100) / 100} ${v.unit || ''}` : ''}</Text>
              <Text style={{ color: th.ink, fontWeight: '700', width: 90, textAlign: 'right' }}>{v.amount ? rupees(v.amount) : ''}</Text>
            </Row>
          ))}
        </>
      ) : null}

      <H2>{t('export_csv')}</H2>
      <Row>
        <Btn title="Khata CSV" kind="ghost" onPress={() => shareTextFile('khata.csv', ledgerCsv(data), 'text/csv').catch(err)} />
        <Btn title={t('balance') + ' CSV'} kind="ghost" onPress={() => shareTextFile('balances.csv', balancesCsv(data), 'text/csv').catch(err)} />
      </Row>
      <P sub>Opens in Excel or Google Sheets.</P>
    </ScrollView>
  );
}
