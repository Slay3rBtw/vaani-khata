import { test } from 'node:test';
import assert from 'node:assert/strict';
import { romanize, normName, similarity, offlineParse, emptyData, demoData, balances, rupees, draftFromAi, normalizeDigits, statement, daysOwed } from '../src/logic.ts';

const d = demoData(emptyData());
const ctx = { customers: d.customers, products: d.products };
const raju = d.customers.find((c) => c.name === 'Raju')!;

test('romanize scripts', () => {
  assert.equal(normName('ರಾಜು'), 'raju');
  assert.equal(normName('राजू'), 'raju');
  assert.equal(normName('Raaju'), 'raju');
  assert.equal(normName('ഫാത്തിമ'), normName('Fatima'));
  assert.equal(normName('रमेश'), 'rames');
  assert.ok(similarity('Raju anna', 'Raju') > 0.9);
  assert.ok(similarity('ಲಕ್ಷ್ಮಿ ಅಕ್ಕ', 'Lakshmi Akka') > 0.8, String(similarity('ಲಕ್ಷ್ಮಿ ಅಕ್ಕ', 'Lakshmi Akka')));
  assert.ok(similarity('Suresh', 'Raju') < 0.5);
});

test('digits', () => {
  assert.equal(normalizeDigits('₹1,500 ೨೦೦'), ' rs 1500 200');
});

test('english example', () => {
  const [e] = offlineParse('Raju anna took 3 crates of water, paid 200, 150 balance', ctx);
  assert.equal(e.customerId, raju.id);
  assert.equal(e.paid, 200);
  assert.equal(e.total, 350);
  assert.equal(e.items[0].qty, 3);
  assert.equal(e.kind, 'credit');
});

test('hinglish payment', () => {
  const [e] = offlineParse('Raju ne 500 rupaye jama kiye', ctx);
  assert.equal(e.customerId, raju.id);
  assert.equal(e.paid, 500);
  assert.equal(e.kind, 'payment');
});

test('kannada native script', () => {
  const [e] = offlineParse('ರಾಜು ಅಣ್ಣ ಮೂರು ಕ್ರೇಟ್ ನೀರು ತಗೊಂಡ್ರು ಇನ್ನೂರು ಕೊಟ್ರು ನೂರೈವತ್ತು ಬಾಕಿ', ctx);
  assert.equal(e.customerId, raju.id);
  assert.equal(e.paid, 200); assert.equal(e.total, 350); assert.equal(e.items[0].qty, 3);
});

test('new customer + number words', () => {
  const [e] = offlineParse('Manoj bought 2 kg rice, five hundred balance', ctx);
  assert.equal(e.isNewCustomer, true);
  assert.equal(e.customerName, 'Manoj');
  assert.equal(e.total, 500);
  assert.equal(e.items[0].name, 'Rice');
});

test('ai draft checks', () => {
  const e = draftFromAi({ customer_id: raju.id, customer_name: 'ರಾಜು ಅಣ್ಣ', type: 'credit', items: [{ name: 'water', qty: 3, unit: 'crate' }], paid: 200, balance_stated: 150 }, ctx);
  assert.equal(e.total, 350);
  assert.equal(e.customerId, raju.id);
  assert.equal(e.items[0].amount, 350);
  assert.deepEqual(e.warnings, []);
  const bad = draftFromAi({ customer_id: raju.id, customer_name: 'Fatima', type: 'payment', paid: 100 }, ctx);
  assert.equal(bad.customerName, 'Fatima');
  assert.equal(bad.kind, 'payment');
});

test('balances', () => {
  const b = balances(d);
  assert.equal(b.get(raju.id), 250);
  assert.equal(rupees(123456.5), '₹1,23,456.50');
  const st = statement(d, raju.id);
  assert.equal(st.closing, 250);
  assert.ok(daysOwed(d, raju.id) >= 11);
});

test('typos are forgiven', () => {
  const [a] = offlineParse('Raju paod 200', ctx);
  assert.equal(a.customerId, raju.id);
  assert.equal(a.paid, 200);
  assert.equal(a.kind, 'payment');
  const [b] = offlineParse('Rajju took 2 kg rice, 300 balnce', ctx);
  assert.equal(b.customerId, raju.id);
  assert.equal(b.total, 300);
  const [c] = offlineParse('fatma 500 rupess payed', ctx);
  assert.equal(c.customerName, 'Fatima');
  assert.equal(c.paid, 500);
  const [d] = offlineParse('Suresh took one case of soda for 240', ctx);
  assert.equal(d.paid, 0);
  assert.equal(d.total, 240);
});

test('trigger word', async () => {
  const { hasTrigger } = await import('../src/logic.ts');
  assert.equal(hasTrigger('Khata, Raju 200 kotru', 'khata'), true);
  assert.equal(hasTrigger('ಖಾತಾ ರಾಜು ಇನ್ನೂರು', 'khata'), true);
  assert.equal(hasTrigger('how much is rice today', 'khata'), false);
  assert.equal(hasTrigger('anything', ''), true);
});

test('phone numbers in speech', async () => {
  const { extractPhone, cleanPhone } = await import('../src/logic.ts');
  assert.equal(extractPhone('Manoj number 98450 12345 took 2 kg rice 120 balance').phone, '9845012345');
  assert.equal(extractPhone('ravi nine eight four five zero one two three four five paid 300').phone, '9845012345');
  assert.equal(extractPhone('ravi +91 98450-12345').phone, '9845012345');
  assert.equal(extractPhone('ravi double nine eight four five zero one two three four').phone, '9984501234');
  assert.equal(extractPhone('Raju 3 crate water 350 paid 200').phone, null);
  assert.equal(cleanPhone('09845012345'), '9845012345');
  const [e] = offlineParse('Manoj number 98450 12345 took 2 kg rice, 500 baaki', ctx);
  assert.equal(e.phone, '9845012345');
  assert.equal(e.total, 500);
  assert.equal(e.customerName, 'Manoj');
});

test('talk-back answers', async () => {
  const { yesNo, spokenAmount, applyAnswer, nextAsk } = await import('../src/logic.ts');
  for (const y of ['yes', 'Haan', 'haan ji save karo', 'theek hai', 'ಹೌದು', 'sari', 'ok save', 'हाँ', 'avunu']) assert.equal(yesNo(y), 'yes', y);
  for (const n of ['no', 'nahi', 'ಇಲ್ಲ', 'beda', 'வேண்டாம்', 'cancel']) assert.equal(yesNo(n), 'no', n);
  for (const s of ['skip', 'chhodo', 'later']) assert.equal(yesNo(s), 'skip', s);
  assert.equal(yesNo('no paid 300'), null);
  assert.equal(yesNo('Raju took rice'), null);
  assert.equal(spokenAmount('three fifty'), 350);
  assert.equal(spokenAmount('₹1,200'), 1200);
  assert.equal(spokenAmount('aidu nooru'), 500);
  assert.equal(spokenAmount('number 98450 12345'), null);
  const base = { customerId: null, customerName: '', isNewCustomer: false, kind: 'credit' as const, items: [], total: 0, paid: 0, confidence: 0.6, warnings: [] };
  const asked = new Set<any>();
  assert.equal(nextAsk(base, d.customers, asked), 'customer');
  const a = applyAnswer(base, 'customer', 'Raju anna', d.customers)!;
  assert.equal(a.customerId, raju.id);
  assert.equal(nextAsk(a, d.customers, asked), 'total');
  const b = applyAnswer(a, 'total', 'four hundred', d.customers)!;
  assert.equal(b.total, 400);
  const withPhone = d.customers.find((c) => c.phone);
  const ask = nextAsk(b, d.customers, asked);
  assert.equal(ask, raju.phone ? null : 'phone');
  const nw = applyAnswer(base, 'customer', 'name is Manjunath', d.customers)!;
  assert.equal(nw.customerName, 'Manjunath');
  assert.equal(nw.isNewCustomer, true);
  assert.equal(nextAsk({ ...nw, total: 100 }, d.customers, asked), 'phone');
  const p = applyAnswer(nw, 'phone', 'nine eight four five zero one two three four five', d.customers)!;
  assert.equal(p.phone, '9845012345');
  assert.equal(nextAsk({ ...p, total: 100 }, d.customers, asked), null);
  assert.ok(withPhone || true);
});

test('talk-back fills a missing price from the bill total', async () => {
  const { applyAnswer, nextAsk } = await import('../src/logic.ts');
  const e = { customerId: raju.id, customerName: 'Raju', isNewCustomer: false, kind: 'credit' as const, items: [{ name: 'Rice', qty: 2, unit: 'kg', amount: 120 }, { name: 'Oil', qty: 1, unit: 'litre' }], total: 120, paid: 0, confidence: 0.8, warnings: [] };
  assert.equal(nextAsk(e, d.customers, new Set()), 'total');
  const f = applyAnswer(e, 'total', 'three fifty', d.customers)!;
  assert.equal(f.total, 350);
  assert.equal(f.items[1].amount, 230);
});

test('tab phrases put the amount on the customer', () => {
  for (const [s, name, amt] of [['Yohan owes me 20', 'Yohan', 20], ['Yohan bought one pack of chips for 20', 'Yohan', 20], ['put 50 on Raju tab', 'Raju', 50], ['Raju 30 udhaar likho', 'Raju', 30], ['Fatima ke khate mein 40 likho', 'Fatima', 40], ['Yohan has to give 20', 'Yohan', 20]] as const) {
    const [e] = offlineParse(s, ctx);
    assert.equal(e.customerName, name, s);
    assert.equal(e.kind, 'credit', s);
    assert.equal(e.total, amt, s);
    assert.equal(e.paid, 0, s);
  }
  assert.equal(offlineParse('Yohan bought one pack of chips for 20', ctx)[0].items[0].name, 'chips');
});

test('spoken name corrections', async () => {
  const { nameFix, renameEntry, draftFromAi } = await import('../src/logic.ts');
  assert.deepEqual(nameFix("no, the name is wrong, it's Yohan not Johan"), { right: 'Yohan', wrong: 'Johan' });
  assert.deepEqual(nameFix('not Johan, Yohan'), { right: 'Yohan', wrong: 'Johan' });
  assert.equal(nameFix('No it is wrong. Name is Yohan.')?.right, 'Yohan');
  assert.equal(nameFix('Raju took 3 crates not 4'), null);
  assert.equal(nameFix('paid 300 not 200'), null);
  const custs = [...d.customers, { id: 'j1', name: 'Johan', aliases: [], createdAt: 0 }];
  const e = { customerId: 'j1', customerName: 'Johan', isNewCustomer: false, kind: 'credit' as const, items: [], total: 20, paid: 0, confidence: 0.8, warnings: [] };
  const r = renameEntry(e, 'Yohan', custs);
  assert.equal(r.customerId, null);
  assert.equal(r.customerName, 'Yohan');
  assert.equal(r.isNewCustomer, true);
  assert.equal(renameEntry(e, 'raju', custs).customerId, raju.id);
  // A corrected name never snaps to a similar listed one.
  const ctx2 = { customers: custs, products: d.products };
  assert.equal(draftFromAi({ customer_id: null, customer_name: 'Yohan', type: 'credit', total: 20, paid: 0 }, ctx2, Date.now(), true).customerId, null);
  // A normal reading still matches, but asks to check a near miss.
  const n = draftFromAi({ customer_id: null, customer_name: 'Yohan', type: 'credit', total: 20, paid: 0 }, ctx2);
  assert.equal(n.customerId, 'j1');
  assert.ok(n.warnings.includes('check_customer'));
});
