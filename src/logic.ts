// Pure data model and helpers. No React or native imports here, so it can be unit tested with plain Node.

export type Lang = 'en' | 'hi' | 'kn' | 'ml' | 'ta' | 'te';
/** Speech languages Sarvam Saaras understands. 'unknown' = detect automatically. */
export type SpeechLang = 'unknown' | 'hi-IN' | 'kn-IN' | 'ml-IN' | 'ta-IN' | 'te-IN' | 'en-IN' | 'mr-IN' | 'bn-IN' | 'gu-IN' | 'pa-IN' | 'od-IN';

export interface Customer {
  id: string;
  name: string;
  phone?: string;
  /** Other ways people say this name ("Raju anna", "ರಾಜು"). Learnt when the shopkeeper corrects a match. */
  aliases: string[];
  note?: string;
  /** Language for WhatsApp messages to this customer. Falls back to the shop's language. */
  lang?: Lang;
  creditLimit?: number;
  /** Next reminder (ms). */
  remindAt?: number;
  /** The shopkeeper said to skip this customer's number, so talk-back stops asking for it. */
  noPhone?: boolean;
  createdAt: number;
}

export interface Product {
  id: string;
  name: string;
  aliases: string[];
  unit?: string;
  price?: number;
}

export interface Item {
  name: string;
  qty?: number;
  unit?: string;
  rate?: number;
  amount?: number;
}

export type TxnKind = 'credit' | 'payment' | 'cash';

/**
 * One ledger line. `total` is the value of goods given, `paid` is money received.
 * The customer's balance moves by (total - paid). Positive balance = customer owes the shop.
 */
export interface Txn {
  id: string;
  customerId: string | null;
  kind: TxnKind;
  items: Item[];
  total: number;
  paid: number;
  note?: string;
  at: number;
  source: 'voice' | 'text' | 'manual';
  transcript?: string;
  audioUri?: string;
  speechLang?: string;
  dueAt?: number;
}

/** A voice note waiting to be read (recorded offline or when reading failed). */
export interface VoiceNote {
  id: string;
  uri: string;
  at: number;
  durationMs: number;
  speechLang: SpeechLang;
  status: 'pending' | 'working' | 'failed';
  error?: string;
  /** Captured by Shop mode: may be ordinary chatter, so it is dropped unless it is clearly a khata entry. */
  handsFree?: boolean;
  /** The phone already heard the keyword in this clip, so Sarvam's text needn't repeat it. */
  keywordOk?: boolean;
}

/** What the AI (or the offline parser) thinks one entry is, before the shopkeeper confirms it. */
export interface DraftEntry {
  customerId: string | null;
  customerName: string; // as spoken / as matched
  isNewCustomer: boolean;
  kind: TxnKind;
  items: Item[];
  total: number;
  paid: number;
  note?: string;
  dueAt?: number;
  /** Customer's mobile number if it was spoken (10 digits). Saved on the customer for WhatsApp receipts. */
  phone?: string;
  /** The shopkeeper said to skip the number for this customer (talk-back). */
  noPhone?: boolean;
  confidence: number; // 0..1
  warnings: string[];
}

export interface Draft {
  id: string;
  at: number;
  transcript: string;
  speechLang?: string;
  audioUri?: string;
  source: 'voice' | 'text';
  entries: DraftEntry[];
  engine: 'ai' | 'offline';
}

export interface Settings {
  shopName: string;
  ownerName: string;
  shopPhone: string;
  upiId: string;
  uiLang: Lang;
  msgLang: Lang;
  speechLang: SpeechLang;
  llmModel: string;
  speakBack: boolean;
  autoSave: boolean; // save high-confidence entries without asking
  /** Shop mode: only keep clips that start with this word (empty = keep any khata talk). */
  triggerWord: string;
  /** Talk-back: read the entry aloud, ask for anything missing, and save on a spoken "yes". */
  talkBack: boolean;
  /** Talk-back also asks for a customer's WhatsApp number when it isn't known. */
  askPhone: boolean;
  onboarded: boolean;
}

export interface AppData {
  version: 1;
  customers: Customer[];
  txns: Txn[];
  products: Product[];
  notes: VoiceNote[];
  drafts: Draft[];
  settings: Settings;
}

export const defaultSettings: Settings = {
  shopName: '',
  ownerName: '',
  shopPhone: '',
  upiId: '',
  uiLang: 'en',
  msgLang: 'en',
  speechLang: 'unknown',
  llmModel: 'sarvam-105b',
  speakBack: true,
  autoSave: false,
  triggerWord: 'khata',
  talkBack: true,
  askPhone: true,
  onboarded: false,
};

export const emptyData = (): AppData => ({ version: 1, customers: [], txns: [], products: [], notes: [], drafts: [], settings: { ...defaultSettings } });

let idc = 0;
export const newId = () => Date.now().toString(36) + (idc++ % 1296).toString(36).padStart(2, '0') + Math.random().toString(36).slice(2, 6);

// ---------------------------------------------------------------- money & dates

export const round2 = (n: number) => Math.round(n * 100) / 100;

/** ₹1,23,456 in Indian grouping. */
export function rupees(n: number, opts: { sign?: boolean } = {}): string {
  const neg = n < 0;
  const a = Math.abs(round2(n));
  const [int, dec] = a.toFixed(2).split('.');
  let s = int;
  if (int.length > 3) {
    const last3 = int.slice(-3);
    const rest = int.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    s = rest + ',' + last3;
  }
  const out = '₹' + s + (dec !== '00' ? '.' + dec : '');
  return (neg ? '−' : opts.sign && n > 0 ? '+' : '') + out;
}

export const dayStart = (t: number) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
export const DAY = 86400000;

export function fmtDate(t: number, withTime = false): string {
  const d = new Date(t);
  const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
  const s = `${d.getDate()} ${m} ${d.getFullYear()}`;
  if (!withTime) return s;
  const h = d.getHours();
  return `${s}, ${((h + 11) % 12) + 1}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export function fmtTime(t: number): string {
  const d = new Date(t);
  const h = d.getHours();
  return `${((h + 11) % 12) + 1}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

// ---------------------------------------------------------------- ledger maths

export const delta = (x: Pick<Txn, 'total' | 'paid'>) => round2((x.total || 0) - (x.paid || 0));

export function balances(d: Pick<AppData, 'txns'>): Map<string, number> {
  const m = new Map<string, number>();
  for (const x of d.txns) if (x.customerId) m.set(x.customerId, round2((m.get(x.customerId) || 0) + delta(x)));
  return m;
}

export function balanceOf(d: Pick<AppData, 'txns'>, customerId: string, upTo = Infinity): number {
  let b = 0;
  for (const x of d.txns) if (x.customerId === customerId && x.at <= upTo) b += delta(x);
  return round2(b);
}

/** Ledger lines for one customer, oldest first, with the running balance after each line. */
export function statement(d: Pick<AppData, 'txns'>, customerId: string, from = 0, to = Infinity) {
  const all = d.txns.filter((x) => x.customerId === customerId).sort((a, b) => a.at - b.at);
  let run = 0;
  let opening = 0;
  const lines: { txn: Txn; balance: number }[] = [];
  for (const x of all) {
    run = round2(run + delta(x));
    if (x.at < from) opening = run;
    else if (x.at <= to) lines.push({ txn: x, balance: run });
  }
  return { opening, lines, closing: lines.length ? lines[lines.length - 1].balance : opening };
}

/** Days since the customer's balance was last zero or below (how long money has been owed). */
export function daysOwed(d: Pick<AppData, 'txns'>, customerId: string, now = Date.now()): number {
  const all = d.txns.filter((x) => x.customerId === customerId).sort((a, b) => a.at - b.at);
  let run = 0;
  let since: number | null = null;
  for (const x of all) {
    const before = run;
    run = round2(run + delta(x));
    if (before <= 0 && run > 0) since = x.at;
    if (run <= 0) since = null;
  }
  return since == null ? 0 : Math.floor((now - since) / DAY);
}

export function lastPayment(d: Pick<AppData, 'txns'>, customerId: string): Txn | undefined {
  return d.txns.filter((x) => x.customerId === customerId && x.paid > 0).sort((a, b) => b.at - a.at)[0];
}

export function summary(d: Pick<AppData, 'txns'>, from: number, to: number) {
  let sales = 0, collected = 0, credit = 0, cashSales = 0, count = 0;
  for (const x of d.txns) {
    if (x.at < from || x.at > to) continue;
    count++;
    sales += x.total;
    collected += x.paid;
    if (x.kind === 'cash') cashSales += x.total;
    const dl = delta(x);
    if (dl > 0) credit += dl;
  }
  return { sales: round2(sales), collected: round2(collected), creditGiven: round2(credit), cashSales: round2(cashSales), count };
}

export function itemsText(items: Item[]): string {
  return items
    .map((i) => [i.qty != null ? fmtQty(i.qty) : '', i.unit || '', i.name].filter(Boolean).join(' ') + (i.amount ? ` (${rupees(i.amount)})` : ''))
    .join(', ');
}
const fmtQty = (q: number) => (Number.isInteger(q) ? String(q) : String(round2(q)));

/** Fill in missing numbers so total, paid and balance agree, and flag anything that doesn't add up. */
export function reconcile(e: DraftEntry, spokenBalance?: number | null): DraftEntry {
  // Amounts worked out from catalogue prices are guesses; spoken amounts are facts.
  const derived = e.items.map((i) => i.amount == null && i.rate != null && i.qty != null);
  const items = e.items.map((i) => {
    const it = { ...i };
    if (it.amount == null && it.rate != null && it.qty != null) it.amount = round2(it.rate * it.qty);
    if (it.rate == null && it.amount != null && it.qty) it.rate = round2(it.amount / it.qty);
    return it;
  });
  const itemSum = round2(items.reduce((s, i) => s + (i.amount || 0), 0));
  let total = e.total || 0;
  let paid = e.paid || 0;
  const warnings = [...e.warnings];
  // Spoken numbers beat catalogue prices: "paid 200, 150 balance" means the bill was 350.
  if (spokenBalance != null && spokenBalance >= 0) {
    if (!total) total = round2(paid + spokenBalance);
    else if (Math.abs(total - paid - spokenBalance) > 0.5) warnings.push('numbers_mismatch');
  }
  if (!total && itemSum) total = itemSum;
  if (itemSum && total && Math.abs(itemSum - total) > 0.5) {
    if (items.length === 1 && (derived[0] || items[0].amount == null)) {
      // One item and a spoken bill: the bill is the item's price today.
      items[0].amount = total;
      if (items[0].qty) items[0].rate = round2(total / items[0].qty);
    } else if (!derived.some(Boolean) && items.every((i) => i.amount != null)) warnings.push('items_total_mismatch');
  }
  let kind = e.kind;
  if (total === 0 && paid > 0) kind = 'payment';
  else if (total > 0 && Math.abs(total - paid) < 0.005 && !e.customerId && !e.customerName) kind = 'cash';
  else if (total > 0 && kind === 'payment') kind = 'credit';
  if (paid > total && total > 0) warnings.push('paid_more');
  return { ...e, items, total: round2(total), paid: round2(paid), kind, warnings: Array.from(new Set(warnings)) };
}

// ---------------------------------------------------------------- Indic script handling

// All the main Indic scripts share one Unicode layout (ISCII order), 128 code points per script.
// So one table, indexed by the offset inside the block, romanizes Devanagari, Bengali, Gurmukhi,
// Gujarati, Odia, Tamil, Telugu, Kannada and Malayalam well enough for fuzzy name matching.
const VOW: Record<number, string> = { 0x05: 'a', 0x06: 'aa', 0x07: 'i', 0x08: 'ii', 0x09: 'u', 0x0a: 'uu', 0x0b: 'ru', 0x0e: 'e', 0x0f: 'e', 0x10: 'ai', 0x12: 'o', 0x13: 'o', 0x14: 'au' };
const CON: Record<number, string> = {
  0x15: 'k', 0x16: 'kh', 0x17: 'g', 0x18: 'gh', 0x19: 'ng', 0x1a: 'ch', 0x1b: 'chh', 0x1c: 'j', 0x1d: 'jh', 0x1e: 'ny',
  0x1f: 't', 0x20: 'th', 0x21: 'd', 0x22: 'dh', 0x23: 'n', 0x24: 't', 0x25: 'th', 0x26: 'd', 0x27: 'dh', 0x28: 'n', 0x29: 'n',
  0x2a: 'p', 0x2b: 'ph', 0x2c: 'b', 0x2d: 'bh', 0x2e: 'm', 0x2f: 'y', 0x30: 'r', 0x31: 'r', 0x32: 'l', 0x33: 'l', 0x34: 'zh',
  0x35: 'v', 0x36: 'sh', 0x37: 'sh', 0x38: 's', 0x39: 'h', 0x58: 'q', 0x59: 'kh', 0x5a: 'g', 0x5b: 'z', 0x5c: 'd', 0x5d: 'rh', 0x5e: 'f', 0x5f: 'y',
};
const MATRA: Record<number, string> = { 0x3e: 'aa', 0x3f: 'i', 0x40: 'ii', 0x41: 'u', 0x42: 'uu', 0x43: 'ru', 0x44: 'ru', 0x46: 'e', 0x47: 'e', 0x48: 'ai', 0x4a: 'o', 0x4b: 'o', 0x4c: 'au', 0x57: 'au' };
const CHILLU: Record<number, string> = { 0x7a: 'n', 0x7b: 'n', 0x7c: 'r', 0x7d: 'l', 0x7e: 'l', 0x7f: 'k', 0x54: 'm', 0x55: 'y', 0x56: 'zh' };

const isIndic = (c: number) => c >= 0x0900 && c <= 0x0dff;

/** Romanize any Indic-script text (rough, for matching only). Latin text passes through lowercased. */
export function romanize(s: string): string {
  let out = '';
  const cps = Array.from(s.normalize('NFC')).map((ch) => ch.codePointAt(0)!);
  for (let i = 0; i < cps.length; i++) {
    const c = cps[i];
    if (!isIndic(c)) {
      out += String.fromCodePoint(c).toLowerCase();
      continue;
    }
    const o = c & 0x7f;
    if (o >= 0x66 && o <= 0x6f) { out += String(o - 0x66); continue; } // native digits
    if (VOW[o]) { out += VOW[o]; continue; }
    if (CHILLU[o] && (c & 0xff80) === 0x0d00) { out += CHILLU[o]; continue; }
    if (o === 0x02 || o === 0x01) { out += 'n'; continue; }
    if (o === 0x03) { out += 'h'; continue; }
    if (CON[o]) {
      out += CON[o];
      let n = cps[i + 1];
      if (n != null && isIndic(n) && (n & 0x7f) === 0x3c) { i++; n = cps[i + 1]; } // nukta
      const no = n != null && isIndic(n) ? n & 0x7f : -1;
      if (MATRA[no]) { out += MATRA[no]; i++; }
      else if (no === 0x4d) { i++; } // virama: no vowel
      else out += 'a';
      continue;
    }
    if (MATRA[o]) { out += MATRA[o]; continue; }
    // anything else (virama alone, danda, signs): ignore
    if (o === 0x64 || o === 0x65) out += ' ';
  }
  return out;
}

/** Collapse spelling variation: "Raaju", "Raju", "ರಾಜು" and "राजू" all become "raju". */
export function normName(s: string): string {
  let r = romanize(s)
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  r = r
    .replace(/aa/g, 'a').replace(/ee|ii/g, 'i').replace(/oo|uu/g, 'u')
    .replace(/w/g, 'v').replace(/(ch|c)h/g, 'ch').replace(/([kgjtdpb])h/g, '$1')
    .replace(/sh/g, 's').replace(/zh/g, 'l').replace(/z/g, 'j').replace(/ph|f/g, 'p').replace(/q/g, 'k').replace(/y/g, 'i')
    .replace(/(.)\1+/g, '$1');
  // Drop the inherent vowel left at the end of words ("ramesha" -> "ramesh") and a final h.
  r = r.split(' ').map((w) => (w.length > 3 ? w.replace(/a$/, '') : w).replace(/h$/, '')).join(' ');
  return r;
}

// Words people put around a name: honorifics and kinship terms in several languages.
const HONORIFICS = new Set(
  ['anna', 'ana', 'akka', 'aka', 'bhai', 'bai', 'bhaiya', 'bhaia', 'baiya', 'ji', 'jee', 'sir', 'saar', 'sar', 'madam', 'mam', 'amma', 'ama', 'appa', 'apa', 'chechi', 'checi', 'chetta', 'cheta', 'ettan', 'etan', 'didi', 'bhabhi', 'babi', 'uncle', 'aunty', 'anti', 'garu', 'gaaru', 'avaru', 'aunty', 'mama', 'mami', 'thatha', 'tata', 'bhau', 'dada', 'kaka', 'mr', 'mrs', 'shri', 'sri', 'shree', 'avare', 'avaru', 'saab', 'sahab', 'saheb', 'sab']
    .map((w) => normName(w))
);

export function stripHonorifics(name: string): string {
  const parts = name.trim().split(/\s+/);
  const kept = parts.filter((p) => !HONORIFICS.has(normName(p)));
  return (kept.length ? kept : parts).join(' ');
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

export function similarity(a: string, b: string): number {
  const x = normName(stripHonorifics(a)), y = normName(stripHonorifics(b));
  if (!x || !y) return 0;
  if (x === y) return 1;
  // first-name match ("Raju" vs "Raju Kumar")
  const xf = x.split(' ')[0], yf = y.split(' ')[0];
  const whole = 1 - levenshtein(x, y) / Math.max(x.length, y.length);
  const first = xf === yf ? 0.9 : 1 - levenshtein(xf, yf) / Math.max(xf.length, yf.length);
  const contains = x.includes(y) || y.includes(x) ? 0.85 : 0;
  return Math.max(whole, first * 0.95, contains);
}

export function matchCustomer(customers: Customer[], spoken: string): { customer: Customer; score: number } | null {
  let best: { customer: Customer; score: number } | null = null;
  for (const c of customers) {
    for (const n of [c.name, ...c.aliases]) {
      const s = similarity(spoken, n);
      if (!best || s > best.score) best = { customer: c, score: s };
    }
  }
  return best && best.score >= 0.72 ? best : null;
}

export function matchProduct(products: Product[], spoken: string): Product | null {
  let best: { p: Product; s: number } | null = null;
  for (const p of products)
    for (const n of [p.name, ...p.aliases]) {
      const s = similarity(spoken, n);
      if (!best || s > best.s) best = { p, s };
    }
  return best && best.s >= 0.75 ? best.p : null;
}

// ---------------------------------------------------------------- offline parser
// Used when there is no internet or no AI key, for typed notes and for already-transcribed text.
// It is deliberately simple; the AI path handles free-form speech much better.

const NUM_WORDS: Record<string, number> = {};
const addNums = (words: string, vals: number[]) => words.split(' ').forEach((w, i) => (NUM_WORDS[normName(w)] = vals[i]));
const ONE_TO_TEN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
addNums('one two three four five six seven eight nine ten', ONE_TO_TEN);
addNums('eleven twelve fifteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand half dozen', [11, 12, 15, 20, 30, 40, 50, 60, 70, 80, 90, 100, 1000, 0.5, 12]);
addNums('ek do teen char paanch chhe saat aath nau das', ONE_TO_TEN); // Hindi
addNums('bees tees chalis pachaas saath sattar assi nabbe sau hazaar aadha derh dhai', [20, 30, 40, 50, 60, 70, 80, 90, 100, 1000, 0.5, 1.5, 2.5]);
addNums('ondu eradu mooru naalku aidu aaru elu entu ombattu hattu', ONE_TO_TEN); // Kannada
addNums('ippattu muvattu nalavattu aivattu nooru saavira ardha innooru munnooru naanooru ainooru nooraivattu', [20, 30, 40, 50, 100, 1000, 0.5, 200, 300, 400, 500, 150]);
addNums('onnu randu moonnu naalu anchu aaru ezhu ettu ombathu pathu', ONE_TO_TEN); // Malayalam
addNums('irupathu muppathu nalpathu anpathu nooru aayiram ara', [20, 30, 40, 50, 100, 1000, 0.5]);
addNums('onru irandu moonru naangu ainthu aaru ezhu ettu onbathu pathu', ONE_TO_TEN); // Tamil
addNums('okati rendu moodu naalugu aidu aaru edu enimidi tommidi padi', ONE_TO_TEN); // Telugu
addNums('iravai muppai nalabhai yabhai vanda veyyi', [20, 30, 40, 50, 100, 1000]);

const PAID_WORDS = new Set(
  ['paid', 'pay', 'payed', 'gave', 'given', 'received', 'got', 'deposit', 'jama', 'diya', 'diye', 'di', 'de', 'diyaa', 'chukaya', 'kotta', 'kottaru', 'kotru', 'kottru', 'kottidare', 'kottiddare', 'kottu', 'kodthaare', 'koduthu', 'koduttu', 'koduthu', 'thannu', 'tannu', 'kuduthanga', 'kuduthaar', 'ichadu', 'ichharu', 'ichindi', 'icharu', 'advance', 'upi', 'gpay', 'phonepe', 'paytm', 'cash']
    .map(normName)
);
const DUE_WORDS = new Set(['owes', 'owe', 'owing', 'owed', 'tab', 'udhari', 'khate', 'khaate', 'khatey', 'account', 'likho', 'likh', 'likhdo', 'likhna', 'bareyiri', 'bari', 'baredu', 'ezhuthu', 'ezhuthiko', 'rasko', 'raayi', 'balance', 'bal', 'baaki', 'baki', 'bakki', 'baakhi', 'udhaar', 'udhar', 'udaar', 'credit', 'due', 'pending', 'remaining', 'kadan', 'kadam', 'saala', 'baaki ide', 'baaky', 'bakhi'].map(normName));
const TOTAL_WORDS = new Set(['total', 'bill', 'worth', 'mottam', 'motha', 'kul', 'ottu', 'ellam', 'motham'].map(normName));
const TOOK_WORDS = new Set(['took', 'take', 'bought', 'buy', 'liya', 'liye', 'le', 'gaya', 'thogondu', 'togondu', 'tagondru', 'thagondru', 'tagondaru', 'tagondu', 'thagondu', 'vangi', 'vaangi', 'vaangichu', 'eduthu', 'teesukunnadu', 'konnu', 'tegedukondu', 'kondu', 'kondhu'].map(normName));
const RS_WORDS = new Set(['rs', 'rupees', 'rupee', 'rupaye', 'rupay', 'rupai', 'rupya', 'roopai', 'rupa', 'rupayi', 'inr'].map(normName));
const UNITS = new Set(['pack', 'packs', 'pkts', 'kg', 'kilo', 'kilos', 'g', 'gram', 'grams', 'litre', 'liter', 'litres', 'l', 'ltr', 'packet', 'packets', 'pkt', 'crate', 'crates', 'box', 'boxes', 'dozen', 'piece', 'pieces', 'pcs', 'bottle', 'bottles', 'bag', 'bags', 'bundle', 'plate', 'plates', 'cup', 'cups', 'meter', 'metre', 'mora', 'muzhan', 'tin', 'can', 'tray', 'trays', 'sack'].map(normName));
const FILLER = new Set(['put', 'add', 'write', 'me', 'my', 'mere', 'mera', 'mein', 'on', 'in', 'pe', 'par', 'his', 'her', 'their', 'and', 'aur', 'mattu', 'um', 'the', 'a', 'of', 'to', 'for', 'is', 'has', 'he', 'she', 'ne', 'ko', 'ka', 'ki', 'ke', 'se', 'hai', 'tha', 'avanu', 'avalu', 'ivanu', 'avaru', 'avan', 'aval', 'adu', 'ide', 'ittu', 'and', 'with', 'today', 'aaj', 'ivattu', 'innu', 'indru', 'eroju', 'ivatu', 'ivaga', 'now', 'abhi', 'also', 'bhi', 'u', 'mele', 'mela'].map(normName));

// Typing slips ("paod", "balnce", "rupess") should still count. Short words need the first and last
// letters to match so "case" doesn't turn into "cash".
const fuzzyCache = new Map<string, boolean>();
function closeTo(word: string, n: string): boolean {
  if (word === n) return true;
  if (n.length < 4 || word.length < 4 || n[0] !== word[0]) return false;
  const d = levenshtein(word, n);
  if (n.length === 4) return d === 1 && n[3] === word[word.length - 1] && word.length === 4;
  return d <= (n.length >= 7 ? 2 : 1);
}
export function fuzzyIn(set: Set<string>, n: string, tag = ''): boolean {
  if (set.has(n)) return true;
  if (n.length < 4 || /\d/.test(n)) return false;
  const k = tag + '|' + n;
  let r = fuzzyCache.get(k);
  if (r == null) {
    r = false;
    for (const w of set) if (closeTo(w, n)) { r = true; break; }
    fuzzyCache.set(k, r);
  }
  return r;
}
function numWord(n: string): number | undefined {
  if (NUM_WORDS[n] != null) return NUM_WORDS[n];
  if (n.length < 5) return undefined;
  for (const w in NUM_WORDS) if (w.length >= 5 && closeTo(w, n)) return NUM_WORDS[w];
  return undefined;
}

/** Turn Indic digits into ASCII and "1,500" / "₹1500" / "1.5k" into plain numbers. */
export function normalizeDigits(s: string): string {
  let out = '';
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    if (isIndic(c) && (c & 0x7f) >= 0x66 && (c & 0x7f) <= 0x6f) out += String((c & 0x7f) - 0x66);
    else out += ch;
  }
  return out
    .replace(/(\d),(?=\d{2,3}\b)/g, '$1')
    .replace(/₹\s*/g, ' rs ')
    .replace(/(\d+(?:\.\d+)?)\s*k\b/gi, (_, n) => String(Number(n) * 1000))
    .replace(/(\d)([a-zA-Z\u0900-\u0dff])/g, '$1 $2')
    .replace(/([a-zA-Z\u0900-\u0dff])(\d)/g, '$1 $2');
}

interface Tok { raw: string; n: string; num?: number }

function tokenize(text: string): Tok[] {
  const toks: Tok[] = normalizeDigits(text)
    .split(/[\s,;:!?।॥()"“”'‘’]+|(?<=\D)\.(?=\s|$)/)
    .filter(Boolean)
    .map((raw) => {
      const clean = raw.replace(/[.]+$/, '');
      const n = normName(clean);
      const num = /^\d+(\.\d+)?$/.test(clean) ? Number(clean) : numWord(n);
      return { raw: clean, n, num };
    });
  // Merge "two hundred", "3 hundred", "paanch sau", "1 thousand 500", "hundred fifty"
  const out: Tok[] = [];
  for (const t of toks) {
    const prev = out[out.length - 1];
    if (prev?.num != null && t.num != null) {
      if ((t.num === 100 || t.num === 1000) && prev.num < t.num) { prev.num = prev.num * t.num; prev.raw += ' ' + t.raw; continue; }
      if (((prev.num % 1000 === 0 && t.num < 1000) || (prev.num % 100 === 0 && t.num < 100)) && prev.num >= 100 && t.num >= 1) { prev.num += t.num; prev.raw += ' ' + t.raw; continue; }
      if (prev.num >= 20 && prev.num % 10 === 0 && t.num < 10 && t.num >= 1) { prev.num += t.num; prev.raw += ' ' + t.raw; continue; }
    }
    out.push({ ...t });
  }
  return out;
}

const DIGIT_WORDS: Record<string, string> = { zero: '0', oh: '0', o: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9' };

/** A valid Indian mobile number as 10 digits, or null. */
export function cleanPhone(p?: string | null): string | null {
  if (!p) return null;
  let d = normalizeDigits(String(p)).replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

/** Find a spoken mobile number ("98450 12345", "nine eight four…", "double five") and take it out of the text. */
export function extractPhone(text: string): { phone: string | null; rest: string } {
  // Spell out digit words so "nine eight four five..." becomes digits.
  let t = normalizeDigits(text).replace(/\b(double|triple)\s+(\w+)/gi, (m, k, w) => {
    const d = DIGIT_WORDS[w.toLowerCase()] ?? (/^\d$/.test(w) ? w : null);
    return d ? d.repeat(k.toLowerCase() === 'double' ? 2 : 3) : m;
  });
  t = t.replace(/\b(zero|oh|one|two|three|four|five|six|seven|eight|nine)\b/gi, (w) => DIGIT_WORDS[w.toLowerCase()]);
  const re = /(?:\+?91[\s-]*)?(?:0[\s-]*)?([6-9](?:[\s-]*\d){9})(?!\s*\d)/;
  const m = t.match(re);
  if (!m) return { phone: null, rest: text };
  const phone = cleanPhone(m[1]);
  if (!phone) return { phone: null, rest: text };
  const rest = (t.slice(0, m.index) + ' ' + t.slice((m.index || 0) + m[0].length)).replace(/\b(number|no|num|phone|mobile|nambar|namber|sankhya|nambaru)\b\.?/gi, ' ');
  return { phone, rest };
}

export interface ParseContext {
  customers: Customer[];
  products: Product[];
}

/** Best-effort parse of one note into one entry, without any network. */
export function offlineParse(text: string, ctx: ParseContext): DraftEntry[] {
  // "has to give 20", "dena hai", "kodbeku" all mean the customer owes it.
  text = text.replace(/\b(has|have|had|will|needs?) to (give|pay)\b|\b(dena|dene|deni) (hai|hain|he)\b|\b(kodbeku|kodabeku|kodbekagide|tharanam|tharanum|kodukkanum|kudukkanum|ivvali|ivvaali)\b/gi, ' owes ');
  const ph = extractPhone(text);
  const toks = tokenize(ph.rest);
  const used = new Set<number>();
  // 1. Customer: best fuzzy match over 1- and 2-word windows.
  let cust: { c: Customer; score: number; at: number; len: number } | null = null;
  for (let i = 0; i < toks.length; i++)
    for (const len of [2, 1]) {
      const span = toks.slice(i, i + len);
      if (span.length < len || span.some((t) => t.num != null)) continue;
      const m = matchCustomer(ctx.customers, span.map((t) => t.raw).join(' '));
      if (m && (!cust || m.score > cust.score)) cust = { c: m.customer, score: m.score, at: i, len };
    }
  let customerName = '';
  if (cust) {
    for (let k = 0; k < cust.len; k++) used.add(cust.at + k);
    customerName = cust.c.name;
  } else {
    // No known customer: take the first word(s) that aren't numbers or keywords as a new name.
    const first = toks.findIndex((t) => t.num == null && !isKeyword(t.n) && /[a-z]/.test(t.n));
    if (first >= 0 && toks.length > 1) {
      used.add(first);
      customerName = toks[first].raw;
      const next = toks[first + 1];
      if (next && HONORIFICS.has(next.n)) { used.add(first + 1); customerName += ' ' + next.raw; }
    }
  }
  // 2. Numbers by role.
  let paid: number | null = null, due: number | null = null, total: number | null = null;
  const items: Item[] = [];
  const near = (i: number, set: Set<string>) => [i - 2, i - 1, i + 1, i + 2, i + 3].some((j) => toks[j] && set.has(toks[j].n) && !used.has(j));
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.num == null || used.has(i)) continue;
    const nxt = toks[i + 1];
    const isMoney = (nxt && fuzzyIn(RS_WORDS, nxt.n, 'r')) || (toks[i - 1] && fuzzyIn(RS_WORDS, toks[i - 1].n, 'r'));
    // The nearest keyword decides what a number means: "paid 200, 150 balance".
    let role: 'due' | 'paid' | 'total' | null = null;
    for (let dd = 1; dd <= 3 && !role; dd++)
      for (const j of [i - dd, i + dd]) {
        const k = toks[j];
        if (!k || used.has(j) || role) continue;
        if (fuzzyIn(DUE_WORDS, k.n, 'd') && due == null) role = 'due';
        else if (fuzzyIn(PAID_WORDS, k.n, 'p') && paid == null) role = 'paid';
        else if (fuzzyIn(TOTAL_WORDS, k.n, 't') && total == null) role = 'total';
      }
    if (role === 'due' && due == null) { due = t.num; used.add(i); continue; }
    if (role === 'paid' && paid == null) { paid = t.num; used.add(i); continue; }
    if (role === 'total' && total == null) { total = t.num; used.add(i); continue; }
    if (!isMoney && nxt && (fuzzyIn(UNITS, nxt.n, 'u') || !isKeyword(nxt.n)) && nxt.num == null) {
      // "3 crates of water", "2 kg rice"
      let j = i + 1;
      let unit: string | undefined;
      if (fuzzyIn(UNITS, toks[j].n, 'u')) { unit = toks[j].raw; used.add(j); j++; }
      while (toks[j] && FILLER.has(toks[j].n)) j++;
      const nameToks: string[] = [];
      while (toks[j] && toks[j].num == null && !isKeyword(toks[j].n) && !FILLER.has(toks[j].n) && nameToks.length < 3) { nameToks.push(toks[j].raw); used.add(j); j++; }
      const name = nameToks.join(' ') || unit || '';
      if (name) {
        const p = matchProduct(ctx.products, name);
        const it: Item = { name: p?.name || name, qty: t.num, unit: unit || p?.unit };
        if (p?.price != null) { it.rate = p.price; it.amount = round2(p.price * t.num); }
        // "3 crates water 150" -> trailing money is the item amount
        const m = toks[j];
        if (m?.num != null && !near(j, PAID_WORDS) && !near(j, DUE_WORDS)) { it.amount = m.num; used.add(j); }
        items.push(it);
        used.add(i);
        continue;
      }
    }
    if (total == null) { total = t.num; used.add(i); }
  }
  const tookSomething = toks.some((t) => fuzzyIn(TOOK_WORDS, t.n, 'k')) || items.length > 0;
  let entry: DraftEntry = {
    customerId: cust?.c.id ?? null,
    customerName,
    isNewCustomer: !cust && !!customerName,
    kind: !tookSomething && total == null && due == null && paid != null ? 'payment' : 'credit',
    items,
    total: total ?? 0,
    paid: paid ?? 0,
    confidence: cust ? Math.min(0.75, cust.score * 0.75) : 0.4,
    warnings: [],
  };
  entry = reconcile(entry, due);
  if (ph.phone) entry.phone = ph.phone;
  if (!entry.total && !entry.paid) entry.warnings.push('no_amount');
  if (!entry.customerName) entry.warnings.push('no_customer');
  return [entry];
}

function isKeyword(n: string) {
  return fuzzyIn(PAID_WORDS, n, 'p') || fuzzyIn(DUE_WORDS, n, 'd') || fuzzyIn(TOTAL_WORDS, n, 't') || fuzzyIn(TOOK_WORDS, n, 'k') || fuzzyIn(RS_WORDS, n, 'r') || FILLER.has(n) || fuzzyIn(UNITS, n, 'u');
}

// ---------------------------------------------------------------- AI result -> drafts

export interface AiEntry {
  customer_id?: string | null;
  customer_name?: string | null;
  type?: string;
  items?: { name?: string; qty?: number | null; unit?: string | null; rate?: number | null; amount?: number | null }[];
  total?: number | null;
  paid?: number | null;
  balance_stated?: number | null;
  due_in_days?: number | null;
  note?: string | null;
  phone?: string | null;
  confidence?: number | null;
}

const num = (x: unknown): number | null => (typeof x === 'number' && isFinite(x) ? x : typeof x === 'string' && x.trim() && isFinite(Number(x)) ? Number(x) : null);

/** Check the AI's answer against the real customer list and fix up the numbers. */
export function draftFromAi(e: AiEntry, ctx: ParseContext, now = Date.now(), exactNames = false): DraftEntry {
  const spokenName = (e.customer_name || '').trim();
  let c = e.customer_id ? ctx.customers.find((x) => x.id === e.customer_id) : undefined;
  const warnings: string[] = [];
  if (exactNames) {
    // A name the shopkeeper corrected: only an exact (same-sounding spelling) match counts, never a near one.
    c = spokenName ? findExact(ctx.customers, spokenName) : c;
  } else if (c && spokenName && similarity(spokenName, c.name) < 0.5 && !c.aliases.some((a) => similarity(spokenName, a) >= 0.72)) {
    // The model picked an id whose name doesn't sound like what was said. Trust the sound.
    const m = matchCustomer(ctx.customers, spokenName);
    c = m?.customer;
    if (!c) warnings.push('check_customer');
  }
  if (!c && spokenName && !exactNames) {
    const m = matchCustomer(ctx.customers, spokenName);
    c = m?.customer;
    // A near match ("Yohan" heard, "Johan" in the list) might be a different person: ask to check.
    if (m && m.score < 0.88 && !findExact(ctx.customers, spokenName)) warnings.push('check_customer');
  }
  const items: Item[] = (e.items || [])
    .filter((i) => i && i.name)
    .map((i) => {
      const p = matchProduct(ctx.products, String(i.name));
      const it: Item = { name: p?.name || String(i.name), qty: num(i.qty) ?? undefined, unit: i.unit || p?.unit || undefined, rate: num(i.rate) ?? undefined, amount: num(i.amount) ?? undefined };
      if (it.rate == null && p?.price != null && it.amount == null) it.rate = p.price;
      return it;
    });
  const t = (e.type || '').toLowerCase();
  const kind: TxnKind = t.startsWith('pay') ? 'payment' : t.startsWith('cash') ? 'cash' : 'credit';
  const conf = Math.max(0, Math.min(1, num(e.confidence) ?? 0.8));
  const due = num(e.due_in_days);
  return reconcile(
    {
      customerId: c?.id ?? null,
      customerName: c?.name || stripHonorifics(spokenName),
      isNewCustomer: !c && !!spokenName,
      kind,
      items,
      total: num(e.total) ?? 0,
      paid: num(e.paid) ?? 0,
      note: e.note || undefined,
      dueAt: due && due > 0 ? dayStart(now) + due * DAY + 10 * 3600000 : undefined,
      phone: cleanPhone(e.phone) || undefined,
      confidence: c ? conf : conf * 0.85,
      warnings,
    },
    num(e.balance_stated)
  );
}

// ---------------------------------------------------------------- demo data

export function demoData(base: AppData): AppData {
  const now = Date.now();
  const mk = (name: string, phone: string, aliases: string[] = []): Customer => ({ id: newId(), name, phone, aliases, createdAt: now - 30 * DAY });
  const raju = mk('Raju', '9876543210', ['ರಾಜು', 'राजू']);
  const lakshmi = mk('Lakshmi Akka', '9812345678', ['ಲಕ್ಷ್ಮಿ']);
  const suresh = mk('Suresh Auto', '9900112233');
  const fatima = mk('Fatima', '9845098450', ['ഫാത്തിമ']);
  const products: Product[] = [
    { id: newId(), name: 'Water crate', aliases: ['water', 'neeru', 'paani', 'vellam'], unit: 'crate', price: 120 },
    { id: newId(), name: 'Rice', aliases: ['akki', 'chawal', 'ari'], unit: 'kg', price: 60 },
    { id: newId(), name: 'Milk', aliases: ['haalu', 'doodh', 'paal'], unit: 'packet', price: 28 },
    { id: newId(), name: 'Jasmine flowers', aliases: ['mallige', 'mogra', 'mulla'], unit: 'mora', price: 40 },
  ];
  const tx = (c: Customer | null, daysAgo: number, kind: TxnKind, items: Item[], total: number, paid: number, transcript?: string): Txn => ({
    id: newId(), customerId: c?.id ?? null, kind, items, total, paid, at: now - daysAgo * DAY - Math.random() * 3 * 3600000, source: transcript ? 'voice' : 'manual', transcript,
  });
  const txns: Txn[] = [
    tx(raju, 12, 'credit', [{ name: 'Rice', qty: 5, unit: 'kg', rate: 60, amount: 300 }], 300, 0),
    tx(raju, 6, 'payment', [], 0, 200),
    tx(raju, 0.1, 'credit', [{ name: 'Water crate', qty: 3, unit: 'crate', rate: 116.67, amount: 350 }], 350, 200, 'ರಾಜು ಅಣ್ಣ ಮೂರು ಕ್ರೇಟ್ ನೀರು ತಗೊಂಡ್ರು, ಇನ್ನೂರು ಕೊಟ್ರು, ನೂರೈವತ್ತು ಬಾಕಿ'),
    tx(lakshmi, 20, 'credit', [{ name: 'Jasmine flowers', qty: 10, unit: 'mora', rate: 40, amount: 400 }], 400, 100),
    tx(lakshmi, 9, 'credit', [{ name: 'Milk', qty: 10, unit: 'packet', rate: 28, amount: 280 }], 280, 0),
    tx(suresh, 3, 'credit', [{ name: 'Tea and snacks' }], 180, 0, 'सुरेश ऑटो वाले ने चाय नाश्ता लिया 180 रुपये उधार'),
    tx(suresh, 1, 'payment', [], 0, 180),
    tx(fatima, 2, 'credit', [{ name: 'Rice', qty: 10, unit: 'kg', rate: 60, amount: 600 }], 600, 500, 'ഫാത്തിമ പത്തു കിലോ അരി വാങ്ങി, അഞ്ഞൂറ് തന്നു, നൂറ് ബാക്കി'),
    tx(null, 0.2, 'cash', [{ name: 'Milk', qty: 2, unit: 'packet', rate: 28, amount: 56 }], 56, 56),
  ];
  return { ...base, customers: [raju, lakshmi, suresh, fatima], products, txns, settings: { ...base.settings, shopName: base.settings.shopName || 'Sri Lakshmi Stores', onboarded: true } };
}

/** "3 crate water, 2 kg rice +1" — short enough for one line. */
export function itemsShort(items: Item[], max = 2): string {
  const named = items.filter((i) => i.name && i.name.trim());
  const parts = named.slice(0, max).map((i) => [i.qty != null ? (Number.isInteger(i.qty) ? String(i.qty) : String(round2(i.qty))) : '', i.unit && !i.name.toLowerCase().includes(i.unit.toLowerCase()) ? i.unit : '', i.name].filter(Boolean).join(' '));
  return parts.join(', ') + (named.length > max ? ` +${named.length - max}` : '');
}

/** Does the transcript contain the trigger word (any script, small slips allowed)? */
export function hasTrigger(transcript: string, word: string): boolean {
  const w = normName(word);
  if (!w) return true;
  return normName(transcript).split(' ').some((t) => t === w || (w.length >= 4 && levenshtein(t, w) <= 1));
}


// ---------------------------------------------------------------- talk-back (spoken check)
// After a voice note the app can read the entry back, ask for what is missing (bill total, who it was
// for, the customer's WhatsApp number) and save when the shopkeeper says "yes" in any language.

export type AskField = 'customer' | 'total' | 'paid' | 'phone';

/** What to ask next for this entry, or null if nothing is missing. `asked` holds fields already asked twice/skipped. */
export function nextAsk(e: DraftEntry, customers: Customer[], asked: Set<AskField>, askPhone = true): AskField | null {
  if (e.kind !== 'cash' && !e.customerName.trim() && !asked.has('customer')) return 'customer';
  // No bill total, or some item has no price: ask for the bill total.
  if (e.kind === 'credit' && !asked.has('total') && (!e.total || e.items.some((i) => i.name.trim() && !i.amount))) return 'total';
  if (e.kind === 'payment' && !e.paid && !asked.has('paid')) return 'paid';
  if (askPhone && e.kind !== 'cash' && e.customerName.trim() && !asked.has('phone') && !e.noPhone) {
    const c = e.customerId ? customers.find((x) => x.id === e.customerId) : undefined;
    if (!cleanPhone(e.phone) && !cleanPhone(c?.phone) && !c?.noPhone) return 'phone';
  }
  return null;
}

const words = (list: string) => new Set(list.split(/\s*,\s*/).map(normName).filter(Boolean));
const YES = words('yes, yeah, yep, yup, ok, okay, okey, save, saved, correct, right, done, sure, confirm, fine, good, haan, han, haa, ha, haanji, ji, theek, thik, sahi, bilkul, kar do, karo, houdu, haudu, howdu, hoon, sari, seri, saree, aamaa, aama, sheri, athe, ate, avunu, aunu, ounu, sare, హా, అవును, సరే, ಹೌದು, ಸರಿ, ಹಾ, हाँ, हां, हा, ठीक, सही, சரி, ஆமா, ஆமாம், ശരി, അതെ');
const NO = words('no, nope, nahi, nahin, nai, na, mat, illa, illai, alla, beda, venda, vendam, venam, vaddu, kaadu, ledu, cancel, wrong, galat, thappu, tappu, wait, ruko, stop, नहीं, नही, मत, ಇಲ್ಲ, ಬೇಡ, ತಪ್ಪು, இல்லை, வேண்டாம், ഇല്ല, വേണ്ട, తప్పు, వద్దు, కాదు, లేదు');
const SKIP = words('skip, leave, later, chhodo, chodo, chhod, baad, baadme, nanthara, mele, aparam, tarvata, छोड़ो, छोड़, बाद, ಬಿಡಿ, ಬಿಡು, ವിടൂ, വിട്, விடு, విడు, వదిలేయి');

/** "yes" / "no" / "skip" for short replies, or null when the reply carries real content. */
export function yesNo(text: string): 'yes' | 'no' | 'skip' | null {
  const ws = normName(normalizeDigits(text)).split(' ').filter(Boolean);
  if (!ws.length || /\d/.test(text)) return null;
  const isW = (set: Set<string>) => ws.some((w) => set.has(w));
  const rest = ws.filter((w) => !YES.has(w) && !NO.has(w) && !SKIP.has(w) && !FILLER.has(w));
  if (isW(SKIP) && rest.length <= 1) return 'skip';
  if (isW(NO) && rest.length <= 1) return 'no';
  if (isW(YES) && !isW(NO) && ws.length <= 5 && rest.length <= 2) return 'yes';
  return null;
}

/** The first spoken amount in a short reply ("three fifty", "₹450", "aidu nooru"), ignoring phone numbers. */
export function spokenAmount(text: string): number | null {
  const { rest } = extractPhone(text);
  const toks = tokenize(rest);
  const i = toks.findIndex((t) => t.num != null && t.num > 0);
  if (i < 0) return null;
  const a = toks[i].num as number;
  const b = toks[i + 1]?.num;
  // "three fifty" / "teen pachaas" is how prices are said: 350.
  if (Number.isInteger(a) && a >= 1 && a <= 9 && b != null && Number.isInteger(b) && b >= 10 && b <= 99) return a * 100 + b;
  return a;
}

const NAME_FILLER = words('name, naam, customer, grahak, hesaru, per, peru, peyar, is, hai, he, avaru, ivaru, avanu, its, it, for, ka, ki, ke, ge, ige, ಹೆಸರು, नाम, ग्राहक, பெயர், പേര്, పేరు');

/** Put a spoken reply into the field that was asked about. Returns null if the reply didn't fit. */
export function applyAnswer(e: DraftEntry, field: AskField, text: string, customers: Customer[]): DraftEntry | null {
  if (field === 'phone') {
    const p = extractPhone(text).phone || cleanPhone(text);
    return p ? { ...e, phone: p } : null;
  }
  if (field === 'total' || field === 'paid') {
    const n = spokenAmount(text);
    if (n == null) return null;
    if (field === 'paid') return { ...e, paid: n };
    // One item without a price takes what's left of the bill.
    const open = e.items.filter((i) => i.name.trim() && !i.amount);
    const known = round2(e.items.reduce((s, i) => s + (i.amount || 0), 0));
    const items = open.length === 1 && n > known ? e.items.map((i) => (i === open[0] ? { ...i, amount: round2(n - known), rate: i.qty ? round2((n - known) / i.qty) : i.rate } : i)) : e.items;
    return { ...e, items, total: n, warnings: e.warnings.filter((w) => w !== 'no_amount') };
  }
  const m = matchCustomer(customers, text);
  if (m && m.score >= 0.8) return { ...e, customerId: m.customer.id, customerName: m.customer.name, isNewCustomer: false, warnings: e.warnings.filter((w) => w !== 'no_customer' && w !== 'check_customer') };
  const name = text
    .replace(/[.,!?।]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !NAME_FILLER.has(normName(w)) && !FILLER.has(normName(w)))
    .slice(0, 3)
    .map((w) => (/^[a-z]/.test(w) ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');
  if (!name) return null;
  const again = matchCustomer(customers, name);
  if (again && again.score >= 0.8) return { ...e, customerId: again.customer.id, customerName: again.customer.name, isNewCustomer: false, warnings: e.warnings.filter((w) => w !== 'no_customer') };
  return { ...e, customerId: null, customerName: name, isNewCustomer: true, warnings: e.warnings.filter((w) => w !== 'no_customer') };
}


/** A customer whose name or other name is this name (honorifics aside), not just a similar one. */
export function findExact(customers: Customer[], name: string): Customer | undefined {
  const n = normName(stripHonorifics(name));
  if (!n) return undefined;
  return customers.find((c) => [c.name, ...c.aliases].some((x) => normName(stripHonorifics(x)) === n));
}

const titleCase = (w: string) => (/^[a-z]/.test(w) ? w[0].toUpperCase() + w.slice(1) : w);

/**
 * Spoken name corrections: "it's Yohan not Johan", "no, the name is Yohan", "Yohan, not Johan",
 * "not Johan, Yohan", "naam Yohan hai". Returns the right name (and the wrong one if said).
 */
export function nameFix(text: string): { right: string; wrong?: string } | null {
  const t = ' ' + text.replace(/[.,!?।"“”]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
  const W = "([\\p{L}\\p{M}][\\p{L}\\p{M}']*)";
  const skip = new Set(['the', 'his', 'her', 'name', 'it', 'its', 'is', 'not', 'no', 'yes', 'customer', 'naam', 'hai', 'nahi', 'wrong', 'correct', 'spelled', 'spelling', 'and', 'but', 'a']);
  const ok = (w?: string) => !!w && !skip.has(w.toLowerCase()) && !/^\d/.test(w) && numWord(normName(w)) == null && !isKeyword(normName(w));
  const tries: [RegExp, (m: RegExpMatchArray) => { right: string; wrong?: string }][] = [
    [new RegExp(`\\bnot ${W}\\s+(?:it'?s |its |it is |but |the name is |name is )?${W}\\s`, 'iu'), (m) => ({ wrong: m[1], right: m[2] })],
    [new RegExp(`\\b(?:name is|name's|it'?s|its|it is|call (?:him|her)|naam|hesaru|peru|per|peyar)\\s+${W}(?:\\s+(?:hai|ide|aanu|anu))?(?:\\s+(?:not|nahi|alla|illa|kaadu)\\s+${W})?`, 'iu'), (m) => ({ right: m[1], wrong: m[2] })],
    [new RegExp(`\\s${W}\\s+(?:not|nahi|alla|illa|kaadu)\\s+${W}\\s`, 'iu'), (m) => (ok(m[2]) ? { right: m[1], wrong: m[2] } : { right: '' })],
  ];
  for (const [re, f] of tries) {
    for (const m of t.matchAll(new RegExp(re.source, re.flags + 'g'))) {
      const r = f(m);
      if (ok(r.right)) return { right: titleCase(r.right), wrong: ok(r.wrong) ? r.wrong : undefined };
    }
  }
  return null;
}

/** Point an entry at the corrected name: an exact existing customer, or a new one spelled as said. */
export function renameEntry(e: DraftEntry, name: string, customers: Customer[]): DraftEntry {
  const c = findExact(customers, name);
  const clean = e.warnings.filter((w) => w !== 'no_customer' && w !== 'check_customer');
  return c
    ? { ...e, customerId: c.id, customerName: c.name, isNewCustomer: false, warnings: clean, confidence: Math.max(e.confidence, 0.9) }
    : { ...e, customerId: null, customerName: name, isNewCustomer: true, warnings: clean, confidence: Math.max(e.confidence, 0.9) };
}
